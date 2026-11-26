import type {
  TransactionContext,
  TrustedExecutionContext,
} from '../../../common/application/security-context';
import type { KnowledgeClaimId } from '../../knowledge/domain';
import { KnowledgeClaimId as ClaimId } from '../../knowledge/domain';
import { VillageId } from '../../village/domain';
import {
  evaluateIndependentAssessment,
  VerificationDenialReason,
  VerificationEvidenceAdequacy,
} from '../domain';
import type { CurrentKnowledgeAssessmentTarget } from '../domain';
import type {
  AssessKnowledgeIntent,
  AssessKnowledgeResult,
  VerificationApplicationDependencies,
  VerificationTargetLoad,
} from './assess-knowledge.ports';

class Rejected extends Error {
  constructor(
    readonly status: Exclude<AssessKnowledgeResult['status'], 'assessed'>,
  ) {
    super('Assessment rejected.');
  }
}

function ownData(input: unknown, allowed: readonly string[]) {
  if (
    input === null ||
    typeof input !== 'object' ||
    Array.isArray(input) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(input))
  ) {
    throw new Error('Invalid assessment record.');
  }
  const fields: Record<string, unknown> = Object.create(null);
  for (const key of Reflect.ownKeys(input)) {
    const descriptor = Object.getOwnPropertyDescriptor(input, key);
    if (
      typeof key !== 'string' ||
      !allowed.includes(key) ||
      !descriptor ||
      !('value' in descriptor)
    ) {
      throw new Error('Invalid assessment record.');
    }
    fields[key] = descriptor.value;
  }
  return fields;
}

function intentSnapshot(input: unknown): AssessKnowledgeIntent {
  const fields = ownData(input, [
    'villageId',
    'claimId',
    'expectedMeaningRevision',
    'expectedEvidenceVersion',
    'reason',
  ]);
  if (
    !VillageId.isFactoryCreated(fields.villageId) ||
    !ClaimId.isFactoryCreated(fields.claimId) ||
    typeof fields.expectedMeaningRevision !== 'number' ||
    !Number.isSafeInteger(fields.expectedMeaningRevision) ||
    fields.expectedMeaningRevision < 1 ||
    typeof fields.expectedEvidenceVersion !== 'number' ||
    !Number.isSafeInteger(fields.expectedEvidenceVersion) ||
    fields.expectedEvidenceVersion < 0 ||
    typeof fields.reason !== 'string' ||
    !fields.reason.trim()
  ) {
    throw new Error('Invalid assessment intent.');
  }
  return Object.freeze({
    villageId: fields.villageId as VillageId,
    claimId: fields.claimId as KnowledgeClaimId,
    expectedMeaningRevision: fields.expectedMeaningRevision,
    expectedEvidenceVersion: fields.expectedEvidenceVersion,
    reason: fields.reason.trim(),
  });
}

function currentTarget(
  response: VerificationTargetLoad,
  intent: AssessKnowledgeIntent,
): CurrentKnowledgeAssessmentTarget {
  const fields = ownData(response, ['status', 'villageId', 'target']);
  if (
    fields.status === 'missing' ||
    fields.status === 'denied' ||
    fields.status === 'unavailable'
  ) {
    if ('villageId' in fields || 'target' in fields)
      throw new Rejected('unavailable');
    throw new Rejected(fields.status);
  }
  if (
    fields.status !== 'current' ||
    !VillageId.isFactoryCreated(fields.villageId) ||
    fields.villageId.value !== intent.villageId.value
  ) {
    throw new Rejected('unavailable');
  }
  const data = ownData(fields.target, [
    'claimId',
    'meaningRevision',
    'evidenceVersion',
    'authorPrincipalId',
    'materialEditorPrincipalIds',
  ]);
  if (
    !ClaimId.isFactoryCreated(data.claimId) ||
    !data.claimId.equals(intent.claimId)
  ) {
    throw new Rejected('unavailable');
  }
  return Object.freeze({
    claimId: data.claimId,
    meaningRevision: data.meaningRevision,
    evidenceVersion: data.evidenceVersion,
    authorPrincipalId: data.authorPrincipalId,
    materialEditorPrincipalIds: data.materialEditorPrincipalIds,
  }) as CurrentKnowledgeAssessmentTarget;
}

/**
 * VER-01 application composition, NOT a live endpoint or registered provider.
 * Deliberately fails closed without authoritative target/evidence/persistence/
 * typed audit adapters; the current real IdentityStore still has no material
 * editor source, so operational V remains denied.
 */
export class AssessKnowledgeApplication {
  constructor(
    private readonly dependencies: VerificationApplicationDependencies,
  ) {}

  async assess(
    input: AssessKnowledgeIntent,
    context: TrustedExecutionContext,
  ): Promise<AssessKnowledgeResult> {
    let intent: AssessKnowledgeIntent;
    try {
      intent = intentSnapshot(input);
    } catch {
      return Object.freeze({ status: 'invalid-intent' });
    }

    const d = this.dependencies;
    try {
      if (
        !d.targets ||
        !d.evidence ||
        !d.writer ||
        !d.audit ||
        !d.participation
      ) {
        throw new Rejected('unavailable');
      }
      const resolved = await d.authentication.resolve(context);
      if (resolved.status !== 'resolved') throw new Rejected('denied');
      const actor = d.authentication.actor(resolved.principal);
      if (!actor || actor.kind !== 'human') throw new Rejected('denied');
      const request = Object.freeze({
        operation: 'Verify Information' as const,
        permission: 'V' as const,
        informationType: 'Historical Knowledge' as const,
        scope: Object.freeze({
          kind: 'object' as const,
          villageId: intent.villageId.value,
          objectType: 'knowledge-claim',
          objectId: intent.claimId.value,
        }),
      });
      return await d.work.run(async (transaction: TransactionContext) => {
        try {
          if (
            (
              await d.policy.evaluate(request, {
                principal: resolved.principal,
                transaction,
              })
            ).effect !== 'allow'
          ) {
            throw new Rejected('denied');
          }
          const participate = async () => {
            if ((await d.participation!.verify(transaction)) !== true) {
              throw new Rejected('unavailable');
            }
          };
          await participate();

          const load = async () =>
            currentTarget(
              await d.targets!.loadLocked(
                intent.villageId,
                intent.claimId,
                transaction,
              ),
              intent,
            );

          const target = await load();
          const reviewed = ownData(
            await d.evidence!.evaluate(target, transaction),
            ['status', 'review'],
          );
          if (
            reviewed.status !== 'sufficient' ||
            !reviewed.review ||
            typeof reviewed.review !== 'object' ||
            Array.isArray(reviewed.review)
          ) {
            throw new Rejected('denied');
          }
          const evidenceReview = reviewed.review;
          const evaluate = (snapshot: CurrentKnowledgeAssessmentTarget) =>
            evaluateIndependentAssessment({
              target: snapshot,
              trustedVerifierPrincipalId: actor.id,
              scopedAuthority: 'allow',
              expectedMeaningRevision: intent.expectedMeaningRevision,
              expectedEvidenceVersion: intent.expectedEvidenceVersion,
              evidenceAdequacy: VerificationEvidenceAdequacy.Sufficient,
            });
          const decision = evaluate(target);
          if (decision.outcome === 'denied') {
            throw new Rejected(
              decision.reason === VerificationDenialReason.StaleMeaning ||
                decision.reason === VerificationDenialReason.StaleEvidence
                ? 'conflict'
                : 'denied',
            );
          }
          const candidate = decision.candidate;

          const recheck = async () => {
            await participate();
            const latest = await load();
            const next = evaluate(latest);
            if (
              next.outcome !== 'eligible' ||
              next.candidate.verifierPrincipalId !==
                candidate.verifierPrincipalId
            ) {
              throw new Rejected('conflict');
            }
            if (
              (await d.evidence!.recheck(
                evidenceReview,
                latest,
                transaction,
              )) !== true
            ) {
              throw new Rejected('denied');
            }
          };

          // PolicyDecision separately registers trusted session, exact V-scope
          // and editor-history precommit checks; never re-register them here.
          d.work.register(transaction, recheck);
          await recheck();
          const persisted = await d.writer!.append(
            candidate,
            intent.villageId,
            resolved.principal,
            intent.reason,
            transaction,
          );
          // Never let a missing/forged persistence receipt redirect the D11
          // target to an unverified row or silently skip mandatory Audit.
          if (
            !persisted ||
            typeof persisted.assessmentId !== 'string' ||
            !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
              persisted.assessmentId,
            )
          ) {
            throw new Rejected('unavailable');
          }
          await d.audit!.append(
            Object.freeze({ assessmentId: persisted.assessmentId }),
            candidate,
            intent.reason,
            resolved.principal,
            transaction,
          );
          await participate();
          return Object.freeze({
            status: 'assessed' as const,
            claimId: candidate.claimId,
            meaningRevision: candidate.meaningRevision,
            assessedEvidenceVersion: candidate.assessedEvidenceVersion,
          });
        } catch (error) {
          d.work.deny(transaction);
          throw error;
        }
      });
    } catch (error) {
      if (error instanceof Rejected) {
        return Object.freeze({ status: error.status });
      }
      return Object.freeze({ status: 'unavailable' });
    }
  }
}
