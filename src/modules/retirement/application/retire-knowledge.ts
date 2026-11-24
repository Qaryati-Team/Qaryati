import type { TrustedExecutionContext } from '../../../common/application/security-context';
import { KnowledgeClaimId } from '../../knowledge/domain';
import { VillageId } from '../../village/domain';
import type {
  LockedRetirementTarget,
  RetireKnowledgeIntent,
  RetireKnowledgeResult,
  RetirementDependencies,
  RetirementLoad,
} from './retire-knowledge.ports';

type Failure = Exclude<RetireKnowledgeResult['status'], 'retired'>;

class RetirementRejected extends Error {
  constructor(readonly status: Failure) {
    super('Retirement rejected.');
  }
}

/** Copy own data descriptors; never execute getters or trust inherited keys. */
function ownData(
  value: unknown,
  keys: readonly string[],
): Record<string, unknown> {
  if (
    value === null ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  ) {
    throw new Error('Invalid retirement record.');
  }
  const result: Record<string, unknown> = Object.create(null);
  for (const key of Reflect.ownKeys(value)) {
    const d = Object.getOwnPropertyDescriptor(value, key);
    if (
      typeof key !== 'string' ||
      !keys.includes(key) ||
      !d ||
      !('value' in d)
    ) {
      throw new Error('Invalid retirement record.');
    }
    result[key] = d.value;
  }
  return result;
}

function checkedIntent(input: unknown): RetireKnowledgeIntent {
  const fields = ownData(input, [
    'villageId',
    'claimId',
    'expectedMeaningRevision',
    'reason',
  ]);
  if (
    !VillageId.isFactoryCreated(fields.villageId) ||
    !KnowledgeClaimId.isFactoryCreated(fields.claimId) ||
    !Number.isSafeInteger(fields.expectedMeaningRevision) ||
    (fields.expectedMeaningRevision as number) < 1 ||
    typeof fields.reason !== 'string' ||
    !fields.reason.trim()
  ) {
    throw new Error('Invalid retirement intent.');
  }
  return Object.freeze({
    villageId: fields.villageId as VillageId,
    claimId: fields.claimId as KnowledgeClaimId,
    expectedMeaningRevision: fields.expectedMeaningRevision as number,
    reason: (fields.reason as string).trim(),
  });
}

function checkedTarget(
  input: RetirementLoad,
  intent: RetireKnowledgeIntent,
): LockedRetirementTarget {
  const fields = ownData(input, ['status', 'target']);
  if (
    fields.status === 'missing' ||
    fields.status === 'denied' ||
    fields.status === 'unavailable'
  ) {
    if ('target' in fields) throw new RetirementRejected('unavailable');
    throw new RetirementRejected(fields.status);
  }
  if (fields.status !== 'current') throw new RetirementRejected('unavailable');
  const t = ownData(fields.target, [
    'claimId',
    'villageId',
    'meaningRevision',
    'lifecycle',
  ]);
  if (
    !KnowledgeClaimId.isFactoryCreated(t.claimId) ||
    !t.claimId.equals(intent.claimId) ||
    !VillageId.isFactoryCreated(t.villageId) ||
    !t.villageId.equals(intent.villageId) ||
    !Number.isSafeInteger(t.meaningRevision) ||
    (t.meaningRevision as number) < 1 ||
    !['active', 'retired'].includes(t.lifecycle as string)
  ) {
    throw new RetirementRejected('unavailable');
  }
  return Object.freeze({
    claimId: t.claimId,
    villageId: t.villageId,
    meaningRevision: t.meaningRevision,
    lifecycle: t.lifecycle,
  }) as LockedRetirementTarget;
}

/**
 * PA-21/22/33: a fail-closed, unregistered retirement application boundary.
 * Runtime PolicyDecision currently blocks T_C/G without real U01 approvals,
 * so synthetic test success MUST NOT be interpreted as a live grant.
 */
export class RetireKnowledgeApplication {
  constructor(private readonly d: RetirementDependencies) {}

  async execute(
    input: RetireKnowledgeIntent,
    context: TrustedExecutionContext,
  ): Promise<RetireKnowledgeResult> {
    let intent: RetireKnowledgeIntent;
    try {
      intent = checkedIntent(input);
    } catch {
      return Object.freeze({ status: 'invalid-intent' });
    }

    try {
      if (
        !this.d.targets ||
        !this.d.writer ||
        !this.d.audit ||
        !this.d.participation
      ) {
        throw new RetirementRejected('unavailable');
      }
      const resolved = await this.d.authentication.resolve(context);
      if (resolved.status !== 'resolved')
        throw new RetirementRejected('denied');
      const actor = this.d.authentication.actor(resolved.principal);
      if (!actor || actor.kind !== 'human')
        throw new RetirementRejected('denied');

      const policyRequest = Object.freeze({
        operation: 'Retire Information' as const,
        permission: 'T_C' as const,
        informationType: 'Historical Knowledge' as const,
        scope: Object.freeze({
          kind: 'object' as const,
          villageId: intent.villageId.value,
          objectType: 'knowledge-claim',
          objectId: intent.claimId.value,
        }),
      });

      return await this.d.work.run(async (transaction) => {
        try {
          const granted = await this.d.policy.evaluate(policyRequest, {
            principal: resolved.principal,
            transaction,
          });
          if (granted.effect !== 'allow')
            throw new RetirementRejected('denied');

          const participate = async () => {
            if ((await this.d.participation!.verify(transaction)) !== true) {
              throw new RetirementRejected('unavailable');
            }
          };
          const load = async () =>
            checkedTarget(
              await this.d.targets!.loadLocked(
                intent.villageId,
                intent.claimId,
                transaction,
              ),
              intent,
            );
          await participate();
          const target = await load();
          if (
            target.meaningRevision !== intent.expectedMeaningRevision ||
            target.lifecycle !== 'active'
          ) {
            throw new RetirementRejected('conflict');
          }

          const checkRetired = async () => {
            await participate();
            const latest = await load();
            if (
              latest.meaningRevision !== intent.expectedMeaningRevision ||
              latest.lifecycle !== 'retired'
            ) {
              throw new RetirementRejected('conflict');
            }
          };

          // These checks must also run at commit. PolicyDecision already
          // independently rechecks session validity, T_C grant and scope.
          this.d.work.register(transaction, checkRetired);

          await this.d.writer!.markRetired(
            target,
            intent.reason,
            resolved.principal,
            transaction,
          );
          await checkRetired();
          await this.d.audit!.append(
            target,
            intent.reason,
            resolved.principal,
            transaction,
          );
          await participate();
          return Object.freeze({
            status: 'retired' as const,
            claimId: intent.claimId,
          });
        } catch (e) {
          this.d.work.deny(transaction);
          throw e;
        }
      });
    } catch (e) {
      if (e instanceof RetirementRejected) {
        return Object.freeze({ status: e.status });
      }
      return Object.freeze({ status: 'unavailable' });
    }
  }
}
