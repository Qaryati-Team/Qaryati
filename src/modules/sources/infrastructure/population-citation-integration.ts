import type { EntityManager } from 'typeorm';
import type { TransactionContext } from '../../../common/application/security-context';
import { AuthenticationService } from '../../identity/application/authentication';
import { PolicyDecision } from '../../identity/application/policy';
import { IdentityUnitOfWork } from '../../identity/infrastructure/unit-of-work';
import { AttachPopulationCitationHandler } from '../application/attach-population-citation';
import type {
  CitationPersistenceAudit,
  CitationPersistenceGuards,
} from '../application/citation-persistence.ports';
import type { CitationSourceUseDecisionProvider } from '../application/citation-source-use.ports';
import { CitationIdentityPolicy } from './citation-identity-policy';
import { TransactionalCitationSourceUse } from './citation-source-use';
import { TypeOrmCitationEvidenceRepository } from './persistence/typeorm-citation-evidence.repository';

/** PROPOSED physical-participation contract, not a production rights/Audit
 * provider. Implementations must actually use this manager for ALL protected
 * state and writes. Identity equality alone cannot prove honest adapter behavior;
 * each real adapter still requires same-backend/transaction integration evidence.
 */
export interface PopulationCitationParticipant {
  manager(tx: TransactionContext): EntityManager;
}
export interface PopulationCitationIntegrationOptions {
  readonly work: IdentityUnitOfWork;
  readonly authentication: AuthenticationService;
  readonly policy: PolicyDecision;
  readonly eventIds: { next(): string };
  readonly sourceUse?: CitationSourceUseDecisionProvider &
    PopulationCitationParticipant;
  readonly audit?: CitationPersistenceAudit & PopulationCitationParticipant;
}

/** Unregistered PROPOSED composition. Existing immutable observation only.
 * Lock order: IAM shared authorization -> observation row -> evidence-head CAS
 * -> typed Citation Audit. Precommit callbacks are pure; PolicyDecision installs
 * SEC-02 final authorization checks ONLY during the business phase.
 */
export function createPopulationCitationIntegration(
  options: PopulationCitationIntegrationOptions,
) {
  const { work, authentication, policy, sourceUse, audit, eventIds } = options;
  const identity = new CitationIdentityPolicy(
    authentication,
    policy,
    work,
    new TransactionalCitationSourceUse(authentication, policy, work, sourceUse),
  );
  if (!sourceUse || !audit)
    return new AttachPopulationCitationHandler({ work, identity, eventIds });

  const active = new WeakMap<TransactionContext, EntityManager>();
  const participates = async (tx: TransactionContext): Promise<boolean> => {
    try {
      const manager = work.manager(tx),
        runner = manager.queryRunner;
      if (
        active.get(tx) !== manager ||
        !runner ||
        runner.manager !== manager ||
        runner.connection !== manager.connection ||
        runner.isReleased ||
        !runner.isTransactionActive ||
        sourceUse.manager(tx) !== manager ||
        audit.manager(tx) !== manager
      )
        throw new Error('Unavailable.');
      await manager.query('SELECT 1');
      return true;
    } catch {
      try {
        work.deny(tx);
      } catch {
        /* foreign/closed unit */
      }
      return false;
    }
  };
  const guards: CitationPersistenceGuards = {
    authorize: async (target, source, principal, tx) => {
      try {
        if (target.kind !== 'population') throw new Error('Unavailable.');
        active.set(tx, work.manager(tx));
        if (!(await participates(tx))) throw new Error('Unavailable.');
        const scoped = Object.freeze({
          kind: 'population-observation' as const,
          observationId: target.observationId,
          villageId: target.villageId,
        });
        // Real exact policy precedes protected source/observation reads.
        if (!(await identity.mayCite(source, scoped, principal, tx)))
          throw new Error('Denied.');
        const actor = authentication.actor(principal);
        if (!actor) throw new Error('Denied.');
        return Object.freeze({ actorId: actor.id });
      } catch {
        try {
          work.deny(tx);
        } catch {
          /* foreign/closed unit */
        }
        return undefined;
      }
    },
    participates,
    // Do NOT re-enter mayCite/evaluate here: SEC-02 registration is closed.
    recheck: participates,
  };
  return new AttachPopulationCitationHandler({
    work,
    identity,
    eventIds,
    evidence: new TypeOrmCitationEvidenceRepository(work, guards, audit),
  });
}
