import type {
  TransactionContext,
  TrustedExecutionContext,
} from '../../../common/application/security-context';
import { AuthenticationService } from '../../identity/application/authentication';
import { PolicyDecision } from '../../identity/application/policy';
import { IdentityUnitOfWork } from '../../identity/infrastructure/unit-of-work';
import { PostgresKnowledgeD11Audit } from '../../audit/infrastructure/postgres-knowledge-d11-audit';
import { PostgresRetirementStore } from '../../retirement/infrastructure/persistence/postgres-retirement-store';
import { CitationIdentityPolicy } from '../../sources/infrastructure/citation-identity-policy';
import { TransactionalCitationSourceUse } from '../../sources/infrastructure/citation-source-use';
import {
  KnowledgeCreationParticipation,
  type KnowledgeCreationParticipant,
} from '../../sources/infrastructure/citation-persistence-guards';
import {
  citationData,
  type CitationSourceUseBinding,
  type CitationSourceUseDecisionProvider,
} from '../../sources/application/citation-source-use.ports';
import { TypeOrmCitationEvidenceRepository } from '../../sources/infrastructure/persistence/typeorm-citation-evidence.repository';
import { KnowledgeAdmission } from '../application/knowledge-admission';
import type {
  ReviseKnowledgeCommand,
  KnowledgeActor,
  KnowledgeWriteTarget,
  KnowledgeMeaningSnapshot,
  KnowledgeAdmissionReview,
} from '../application/knowledge-admission.ports';
import type { CurrentMeaningAuthority } from '../application/current-meaning.ports';
import type {
  KnowledgeMaterialRevisionBinding,
  KnowledgeMaterialRevisionPolicy,
} from '../application/knowledge-material-revision-policy.ports';
import { KnowledgeAuthorization } from './knowledge-authorization';
import { KnowledgeMaterialRevisionPreparation } from './knowledge-material-revision-preparation';
import { TypeOrmKnowledgeRepository } from './persistence/typeorm-knowledge.repository';
import { TypeOrmKnowledgeCurrentMeaning } from './persistence/typeorm-current-meaning';
import { TypeOrmKnowledgeMaterialRevisionContent } from './persistence/typeorm-knowledge-material-revision-content';
import { KnowledgeMaterialRevisionEvidence } from './knowledge-material-revision-evidence';

/** All external policies are trusted, mandatory and PROPOSED. manager() reports
 * the manager ACTUALLY used; it is not a proof for arbitrary dishonest providers.
 * Real Audit is constructed here with the exact owner, without private access. */
export interface KnowledgeMaterialRevisionIntegrationOptions {
  work: IdentityUnitOfWork;
  authentication: AuthenticationService;
  policy: PolicyDecision;
  eventIds: { next(): string };
  admission?: KnowledgeAdmissionReview & KnowledgeCreationParticipant;
  sourceUse?: CitationSourceUseDecisionProvider & KnowledgeCreationParticipant;
  currentAuthority?: CurrentMeaningAuthority & KnowledgeCreationParticipant;
  transition?: KnowledgeMaterialRevisionPolicy & KnowledgeCreationParticipant;
  lifecycle?: KnowledgeMaterialRevisionPolicy & KnowledgeCreationParticipant;
}
interface SourceDecision {
  binding: CitationSourceUseBinding;
  decision: object;
  expiresAt: number;
}
interface Owner {
  target: KnowledgeWriteTarget;
  actor: KnowledgeActor;
  sources: Map<string, SourceDecision>;
  previous?: KnowledgeMeaningSnapshot;
  binding?: KnowledgeMaterialRevisionBinding;
  retirement?: PostgresRetirementStore;
  advanced: boolean;
}
function sameSnapshot(
  a: KnowledgeMeaningSnapshot,
  b: KnowledgeMeaningSnapshot,
): boolean {
  return (
    a.revision.claimId.equals(b.revision.claimId) &&
    a.revision.meaningRevision === b.revision.meaningRevision &&
    a.revision.statement.text === b.revision.statement.text &&
    a.evidenceVersion === b.evidenceVersion &&
    a.authorId === b.authorId &&
    a.villages.length === 1 &&
    b.villages.length === 1 &&
    a.villages[0].equals(b.villages[0]) &&
    a.materialEditorIds.length === b.materialEditorIds.length &&
    a.materialEditorIds.every((id, i) => id === b.materialEditorIds[i])
  );
}
/** Isolated creation of the REAL merged revise orchestration. No runtime host,
 * current inference, new grants, global ABA claim or operational rights provider. */
export function createKnowledgeMaterialRevisionIntegration(
  options: KnowledgeMaterialRevisionIntegrationOptions,
) {
  const {
    work,
    authentication,
    policy,
    admission,
    sourceUse,
    currentAuthority,
    transition,
    lifecycle,
    eventIds,
  } = options;
  return Object.freeze({
    async reviseMaterialMeaning(
      raw: ReviseKnowledgeCommand,
      context: TrustedExecutionContext,
    ) {
      if (
        !admission ||
        !sourceUse ||
        !currentAuthority ||
        !transition ||
        !lifecycle
      )
        return Object.freeze({ status: 'unavailable' as const });
      // Capture array DATA entries without executing caller iterators/accessors.
      let input: ReviseKnowledgeCommand;
      try {
        const f = citationData(raw, [
          'villageId',
          'claimId',
          'expectedRevision',
          'statement',
          'origins',
          'reason',
        ]);
        if (!Array.isArray(f.origins)) throw new Error('Invalid');
        const descriptors = Object.getOwnPropertyDescriptors(f.origins),
          length = Object.getOwnPropertyDescriptor(f.origins, 'length')?.value;
        if (
          !Number.isSafeInteger(length) ||
          length < 1 ||
          Reflect.ownKeys(descriptors).length !== length + 1
        )
          throw new Error('Invalid');
        const origins = [];
        for (let i = 0; i < length; i++) {
          const d = descriptors[String(i)];
          if (!d || !('value' in d)) throw new Error('Invalid');
          origins.push(
            Object.freeze(
              citationData(d.value, ['sourceId', 'locator', 'usageContext']),
            ),
          );
        }
        input = Object.freeze({
          ...f,
          origins: Object.freeze(origins),
        }) as unknown as ReviseKnowledgeCommand;
      } catch {
        return Object.freeze({ status: 'invalid-intent' as const });
      }
      const owners = new WeakMap<TransactionContext, Owner>();
      let staleExpectedCurrent = false;
      const participation = new KnowledgeCreationParticipation(work, [
        admission,
        sourceUse,
        currentAuthority,
        transition,
        lifecycle,
      ]);
      const actualAuthorization = new KnowledgeAuthorization(
        authentication,
        policy,
        work,
      );
      let resolved: KnowledgeActor | undefined;
      const fail = (tx: TransactionContext): never => {
        work.deny(tx);
        throw new Error('Knowledge material revision unavailable.');
      };
      const owner = (tx: TransactionContext) => {
        const s = owners.get(tx);
        if (!s) return fail(tx);
        return s;
      };
      const verify = async (tx: TransactionContext) => {
        if (!(await participation.verify(tx))) return fail(tx);
      };
      const clock = async (tx: TransactionContext, expiresAt: number) => {
        const [{ now }] = await work
          .manager(tx)
          .query('SELECT clock_timestamp() AS now');
        if (
          !(now instanceof Date) ||
          !Number.isSafeInteger(expiresAt) ||
          expiresAt <= now.getTime()
        )
          return fail(tx);
      };
      const checkSource = async (
        record: SourceDecision,
        tx: TransactionContext,
      ) => {
        await verify(tx);
        if (
          (await sourceUse.recheck(record.decision, record.binding, tx)) !==
          true
        )
          return fail(tx);
        await clock(tx, record.expiresAt);
        await verify(tx);
      };
      const source = new TransactionalCitationSourceUse(
        authentication,
        policy,
        work,
        {
          evaluate: async (binding, tx) => {
            const s = owner(tx);
            if (
              binding.principal !== s.actor.principal ||
              binding.actorId !== s.actor.actorId ||
              binding.target.kind !== 'knowledge-claim' ||
              !binding.target.claimId.equals(s.target.claimId) ||
              !binding.target.villageId.equals(s.target.villageId)
            )
              return fail(tx);
            const result = await sourceUse.evaluate(binding, tx);
            if (result.status === 'allowed') {
              const f = citationData(result, [
                'status',
                'binding',
                'decision',
                'expiresAt',
              ]);
              if (
                f.binding !== binding ||
                !f.decision ||
                typeof f.decision !== 'object' ||
                Array.isArray(f.decision) ||
                typeof f.expiresAt !== 'number'
              )
                return fail(tx);
              s.sources.set(binding.sourceId.value, {
                binding,
                decision: f.decision,
                expiresAt: f.expiresAt,
              });
            }
            return result;
          },
          recheck: async (d, b, tx) => {
            const record = owner(tx).sources.get(b.sourceId.value);
            return (
              !!record &&
              record.binding === b &&
              record.decision === d &&
              (await sourceUse.recheck(d, b, tx)) === true
            );
          },
        },
      );
      const citationPolicy = new CitationIdentityPolicy(
        authentication,
        policy,
        work,
        source,
      );
      const authorization = {
        resolve: async (c: TrustedExecutionContext) => {
          if (c !== context) return undefined;
          if (!resolved) resolved = await actualAuthorization.resolve(c);
          return resolved;
        },
        authorize: async (
          target: KnowledgeWriteTarget,
          actor: KnowledgeActor,
          tx: TransactionContext,
        ) => {
          try {
            if (target.action !== 'material-revision') return fail(tx);
            const previous = owners.get(tx);
            if (previous) {
              if (
                previous.actor.principal !== actor.principal ||
                previous.actor.actorId !== actor.actorId ||
                !previous.target.claimId.equals(target.claimId) ||
                !previous.target.villageId.equals(target.villageId)
              )
                return fail(tx);
              await verify(tx);
              return true; // Original IAM callbacks remain installed.
            }
            if (!(await actualAuthorization.authorize(target, actor, tx)))
              return fail(tx);
            const state: Owner = {
              target,
              actor,
              sources: new Map(),
              advanced: false,
            };
            owners.set(tx, state);
            await verify(tx);
            for (const origin of input.origins)
              if (!state.sources.has(origin.sourceId.value)) {
                if (
                  !(await citationPolicy.mayCite(
                    origin.sourceId,
                    {
                      kind: 'knowledge-claim',
                      claimId: target.claimId,
                      villageId: target.villageId,
                    },
                    actor.principal,
                    tx,
                  ))
                )
                  return fail(tx);
              }
            return true;
          } catch {
            work.deny(tx);
            return false;
          }
        },
      };
      const pointerAuthority: CurrentMeaningAuthority = {
        authorize: async (request, tx) => {
          const s = owner(tx);
          await verify(tx);
          if (
            !request.claimId.equals(s.target.claimId) ||
            !request.villageId.equals(s.target.villageId) ||
            request.operation === 'initialize'
          )
            return fail(tx);
          return currentAuthority.authorize(request, tx); // MUST be pre-established/reentrant.
        },
        recheck: async (request, tx) => {
          await verify(tx);
          return currentAuthority.recheck(request, tx);
        },
      };
      const preparation = new KnowledgeMaterialRevisionPreparation(
        work,
        authentication,
        policy,
        pointerAuthority,
        {
          authorization,
          afterCurrentLocked: async (village, claim, tx, reader) => {
            const s = owner(tx);
            s.retirement = new PostgresRetirementStore(
              authentication,
              work,
              reader,
            );
            const read = await s.retirement.loadLocked(village, claim, tx);
            return (
              read.status === 'current' &&
              read.target.lifecycle === 'active' &&
              read.target.meaningRevision === input.expectedRevision
            );
          },
        },
      );
      const pointer = new TypeOrmKnowledgeCurrentMeaning(
        work,
        pointerAuthority,
      );
      const audit = new PostgresKnowledgeD11Audit(authentication, work);
      const requireBinding = async (tx: TransactionContext) => {
        const s = owner(tx);
        await verify(tx);
        if (!s.previous || !s.binding || !s.retirement) return fail(tx);
        const read = await s.retirement.loadLocked(
          s.target.villageId,
          s.target.claimId,
          tx,
        );
        if (
          read.status !== 'current' ||
          read.target.lifecycle !== 'active' ||
          read.target.meaningRevision !==
            (s.advanced
              ? s.binding.next.meaningRevision
              : s.previous.revision.meaningRevision)
        )
          return fail(tx);
        return s;
      };
      const content = new TypeOrmKnowledgeMaterialRevisionContent(
        work,
        new TypeOrmKnowledgeRepository(work),
        pointer,
        async (target, tx) => {
          const s = owner(tx);
          const result = await preparation.prepare(
            {
              claimId: target.claimId,
              villageId: target.villageId,
              expectedRevision: input.expectedRevision,
            },
            context,
            tx,
          );
          if (result.status !== 'prepared') {
            if (result.status === 'conflict') staleExpectedCurrent = true;
            return {
              status:
                result.status === 'unsupported'
                  ? 'denied'
                  : result.status === 'conflict'
                    ? 'unavailable'
                    : result.status === 'invalid-intent'
                      ? 'unavailable'
                      : result.status,
            };
          }
          s.previous = result.snapshot;
          return { status: 'current', snapshot: s.previous };
        },
        async (expected, next, tx) => {
          const s = await requireBinding(tx);
          if (
            !sameSnapshot(expected, s.previous!) ||
            !s.binding ||
            next.meaningRevision !== s.binding.next.meaningRevision ||
            next.statement.text !== s.binding.next.statement.text
          )
            return fail(tx);
        },
      );
      const citations = new TypeOrmCitationEvidenceRepository(
        work,
        {
          authorize: async (target, sourceId, principal, tx) => {
            const s = await requireBinding(tx),
              record = s.sources.get(sourceId.value);
            if (
              !record ||
              target.kind !== 'knowledge' ||
              principal !== s.actor.principal ||
              !target.claimId.equals(s.target.claimId) ||
              !target.villageId.equals(s.target.villageId) ||
              target.meaningRevision !== s.binding!.next.meaningRevision
            )
              return fail(tx);
            await checkSource(record, tx);
            audit.bindCitationActor(tx, principal);
            return { actorId: s.actor.actorId };
          },
          participates: async (tx) => {
            await verify(tx);
            return true;
          },
          recheck: async (tx) => {
            const s = await requireBinding(tx);
            for (const r of s.sources.values()) await checkSource(r, tx);
            return true;
          },
        },
        audit,
      );
      const evaluatePolicy = async (
        provider: KnowledgeMaterialRevisionPolicy,
        binding: KnowledgeMaterialRevisionBinding,
        tx: TransactionContext,
      ) => {
        const f = citationData(await provider.evaluate(binding, tx), [
          'status',
          'binding',
          'decision',
          'expiresAt',
        ]);
        if (
          f.status !== 'allowed' ||
          f.binding !== binding ||
          !f.decision ||
          typeof f.decision !== 'object' ||
          Array.isArray(f.decision) ||
          typeof f.expiresAt !== 'number'
        )
          return fail(tx);
        const decision = f.decision,
          expiresAt = f.expiresAt;
        const check = async () => {
          await verify(tx);
          if ((await provider.recheck(decision, binding, tx)) !== true)
            return fail(tx);
          await clock(tx, expiresAt);
          await verify(tx);
        };
        await check();
        work.registerAuthorization(tx, check);
      };
      const handler = new KnowledgeAdmission({
        authorization,
        work,
        claimIds: {
          next: () => {
            throw new Error('Revision only');
          },
        },
        participation,
        content,
        evidence: new KnowledgeMaterialRevisionEvidence(
          work,
          citations,
          eventIds,
          async (target, next, actor, tx) => {
            const s = await requireBinding(tx);
            if (
              s.actor.principal !== actor.principal ||
              !next.claimId.equals(target.claimId) ||
              next.meaningRevision !== s.binding!.next.meaningRevision
            )
              return fail(tx);
            return s.previous!.evidenceVersion;
          },
        ),
        admission: {
          evaluate: async (target, next, previous, origins, tx) => {
            const s = owner(tx);
            if (
              !previous ||
              !s.previous ||
              !sameSnapshot(previous, s.previous) ||
              !Number.isSafeInteger(next.meaningRevision) ||
              previous.revision.meaningRevision === Number.MAX_SAFE_INTEGER ||
              next.meaningRevision !== previous.revision.meaningRevision + 1
            )
              return fail(tx);
            s.binding = Object.freeze({
              target: s.target,
              actor: s.actor,
              previous: s.previous,
              next,
              evidencePolicy: 'locked-claim-watermark',
            });
            await requireBinding(tx);
            await evaluatePolicy(transition, s.binding, tx);
            await evaluatePolicy(lifecycle, s.binding, tx);
            const result = await admission.evaluate(
              target,
              next,
              previous,
              origins,
              tx,
            );
            const f = citationData(result, ['status', 'review']);
            if (
              f.status !== 'sufficient' ||
              !f.review ||
              typeof f.review !== 'object' ||
              Array.isArray(f.review)
            )
              return fail(tx);
            const review = f.review;
            work.registerAuthorization(tx, async () => {
              await requireBinding(tx);
              if ((await admission.recheck(review, tx)) !== true)
                return fail(tx);
              await verify(tx);
            });
            return { status: 'sufficient', review };
          },
          recheck: (review, tx) => admission.recheck(review, tx),
        },
        audit: {
          append: async (target, next, actor, reason, tx) => {
            const s = await requireBinding(tx);
            await audit.append(target, next, actor, reason, tx);
            await content.advance(s.previous!, tx);
            s.advanced = true;
            await requireBinding(tx);
          },
        },
      });
      const result = await handler.reviseMaterialMeaning(input, context);
      // The existing content.prepare port has no conflict variant. Preserve the
      // known preparation conflict ONLY AFTER the owning transaction has rejected.
      return staleExpectedCurrent && result.status === 'unavailable'
        ? Object.freeze({ status: 'conflict' as const })
        : result;
    },
  });
}
