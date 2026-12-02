import type {
  TransactionContext,
  TrustedExecutionContext,
} from '../../../common/application/security-context';
import { AuthenticationService } from '../../identity/application/authentication';
import { PolicyDecision } from '../../identity/application/policy';
import { IdentityUnitOfWork } from '../../identity/infrastructure/unit-of-work';
import { CitationIdentityPolicy } from '../../sources/infrastructure/citation-identity-policy';
import { TransactionalCitationSourceUse } from '../../sources/infrastructure/citation-source-use';
import {
  KnowledgeCreationParticipant,
  KnowledgeCreationParticipation,
  KnowledgeCitationPersistenceGuards,
} from '../../sources/infrastructure/citation-persistence-guards';
import type { CitationSourceUseDecisionProvider } from '../../sources/application/citation-source-use.ports';
import type { CitationPersistenceAudit } from '../../sources/application/citation-persistence.ports';
import { TypeOrmCitationEvidenceRepository } from '../../sources/infrastructure/persistence/typeorm-citation-evidence.repository';
import { KnowledgeAdmission } from '../application/knowledge-admission';
import type {
  CreateKnowledgeCommand,
  KnowledgeActor,
  KnowledgeWriteTarget,
  KnowledgeAdmissionReview,
  KnowledgeAdmissionAudit,
} from '../application/knowledge-admission.ports';
import type { KnowledgeClaimId } from '../domain';
import { KnowledgeAuthorization } from './knowledge-authorization';
import { TypeOrmKnowledgeRepository } from './persistence/typeorm-knowledge.repository';
import { TypeOrmKnowledgeClaimLock } from './persistence/typeorm-knowledge-claim-lock';
import { TypeOrmKnowledgeCreationContent } from './persistence/typeorm-knowledge-creation-content';
import { KnowledgeInitialCitationEvidence } from './knowledge-initial-evidence';

/** PROPOSED composition only; deliberately absent from runtime. Required external
 * implementations must be real reviewed authority/Audit adapters before activation.
 * Creation-only revision-1 pointer mapping; no grants, D16 algorithm or revision
 * allocation policy. Member 4's persisted-pointer Audit check is a separate dependency.
 */
export interface KnowledgeCreationIntegrationOptions {
  readonly work: IdentityUnitOfWork;
  readonly authentication: AuthenticationService;
  readonly policy: PolicyDecision;
  readonly claimIds: { next(): KnowledgeClaimId };
  readonly eventIds: { next(): string };
  readonly admission?: KnowledgeAdmissionReview & KnowledgeCreationParticipant;
  readonly sourceUse?: CitationSourceUseDecisionProvider &
    KnowledgeCreationParticipant;
  readonly knowledgeAudit?: KnowledgeAdmissionAudit &
    KnowledgeCreationParticipant;
  readonly citationAudit?: CitationPersistenceAudit &
    KnowledgeCreationParticipant;
  readonly villageEligibility?: KnowledgeCreationParticipant & {
    permits(
      target: KnowledgeWriteTarget,
      actor: KnowledgeActor,
      tx: TransactionContext,
    ): Promise<boolean>;
  };
}

export function createKnowledgeCreationIntegration(
  options: KnowledgeCreationIntegrationOptions,
) {
  const {
    work,
    authentication,
    policy,
    admission,
    sourceUse,
    knowledgeAudit,
    citationAudit,
    villageEligibility,
  } = options;
  // Capture dependencies once. Absence is not replaced by a permissive adapter.
  if (
    !admission ||
    !sourceUse ||
    !knowledgeAudit ||
    !citationAudit ||
    !villageEligibility
  )
    return Object.freeze({
      create: async (
        _input: CreateKnowledgeCommand,
        _context: TrustedExecutionContext,
      ) => {
        void _input;
        void _context;
        return Object.freeze({ status: 'unavailable' as const });
      },
    });
  const participation = new KnowledgeCreationParticipation(work, [
    admission,
    sourceUse,
    knowledgeAudit,
    citationAudit,
    villageEligibility,
  ]);
  const authorization = new KnowledgeAuthorization(
    authentication,
    policy,
    work,
  );
  const actors = new WeakMap<
    TransactionContext,
    { target: KnowledgeWriteTarget; actor: KnowledgeActor }
  >();
  const eligibilityChecks = new WeakSet<TransactionContext>();
  const authorized = async (
    target: KnowledgeWriteTarget,
    tx: TransactionContext,
    actor?: KnowledgeActor,
  ) => {
    const entry = actors.get(tx);
    const allowed =
      !!entry &&
      target.action === 'create' &&
      entry.target === target &&
      (!actor || actor === entry.actor) &&
      (await authorization.authorize(target, entry.actor, tx)) &&
      (await participation.verify(tx)) &&
      (await villageEligibility.permits(target, entry.actor, tx)) === true;
    if (allowed && entry && !eligibilityChecks.has(tx)) {
      eligibilityChecks.add(tx);
      work.register(tx, async () => {
        if (
          (await villageEligibility.permits(target, entry.actor, tx)) !== true
        ) {
          work.deny(tx);
          throw new Error('Knowledge creation unavailable.');
        }
      });
    }
    return allowed;
  };
  const source = new TransactionalCitationSourceUse(
    authentication,
    policy,
    work,
    sourceUse,
  );
  const citationPolicy = new CitationIdentityPolicy(
    authentication,
    policy,
    work,
    source,
  );
  const guards = new KnowledgeCitationPersistenceGuards(
    authentication,
    citationPolicy,
    work,
    participation,
  );
  const evidence = new TypeOrmCitationEvidenceRepository(
    work,
    guards,
    citationAudit,
  );
  const content = new TypeOrmKnowledgeCreationContent(
    work,
    new TypeOrmKnowledgeRepository(work),
    new TypeOrmKnowledgeClaimLock(work),
    authorized,
  );
  const handler = new KnowledgeAdmission({
    work: {
      // Delegates ONCE to the existing owner, never opens a nested transaction.
      // The final local liveness probe follows checks registered during business
      // execution, including Audit. External rechecks must be pure: this does not
      // replace #86's closed registration window or final authorization phase.
      run: (callback) =>
        work.run(async (tx) => {
          const result = await callback(tx);
          work.register(tx, async () => {
            if (!(await participation.verify(tx)))
              throw new Error('Knowledge creation unavailable.');
          });
          return result;
        }),
      register: (tx, check) => work.register(tx, check),
      deny: (tx) => work.deny(tx),
    },
    claimIds: options.claimIds,
    authorization: {
      resolve: (context) => authorization.resolve(context),
      authorize: async (target, actor, tx) => {
        if (target.action !== 'create') {
          work.deny(tx);
          return false;
        }
        const allowed = await authorization.authorize(target, actor, tx);
        if (allowed) actors.set(tx, { target, actor });
        return allowed;
      },
    },
    content,
    admission,
    audit: knowledgeAudit,
    participation,
    evidence: new KnowledgeInitialCitationEvidence(
      work,
      evidence,
      options.eventIds,
      (target, next, actor, tx) =>
        content.ownsCreation(target, next, actor, tx),
    ),
  });
  // Expose no material revision entry point or raw persistence/guard capability.
  return Object.freeze({
    create: (input: CreateKnowledgeCommand, context: TrustedExecutionContext) =>
      handler.create(input, context),
  });
}
