import { randomUUID } from 'node:crypto';
import type {
  TransactionContext,
  TrustedPrincipal,
} from '../../../../common/application/security-context';
import { AuthenticationService } from '../../../identity/application/authentication';
import { IdentityUnitOfWork } from '../../../identity/infrastructure/unit-of-work';
import { KnowledgeClaimId } from '../../../knowledge/domain';
import { VillageId } from '../../../village/domain';
import type { VerificationAssessmentWriter } from '../../application/assess-knowledge.ports';
import type { VerificationAssessmentCandidate } from '../../domain';

export class VerificationAssessmentPersistenceError extends Error {
  constructor() {
    super('Required verification assessment append failed.');
    this.name = 'VerificationAssessmentPersistenceError';
  }
}

/**
 * The existing caller owns the physical transaction and required D11 audit.
 * This unregistered primitive MUST NOT be composed without the typed audit
 * provider and authoritative knowledge/evidence admission adapters.
 */
export class PostgresVerificationAssessment implements VerificationAssessmentWriter {
  constructor(
    private readonly authentication: AuthenticationService,
    private readonly work: IdentityUnitOfWork,
  ) {}

  async append(
    candidate: VerificationAssessmentCandidate,
    villageId: VillageId,
    principal: TrustedPrincipal,
    reason: string,
    transaction: TransactionContext,
  ): Promise<void> {
    try {
      const manager = this.work.manager(transaction);
      if (
        !manager.queryRunner?.isTransactionActive ||
        manager.queryRunner.isReleased
      )
        throw new Error('Inactive transaction.');

      const actor = this.authentication.actor(principal);
      if (
        !actor ||
        actor.kind !== 'human' ||
        !VillageId.isFactoryCreated(villageId) ||
        !KnowledgeClaimId.isFactoryCreated(candidate?.claimId) ||
        !Number.isSafeInteger(candidate.meaningRevision) ||
        candidate.meaningRevision < 1 ||
        !Number.isSafeInteger(candidate.assessedEvidenceVersion) ||
        candidate.assessedEvidenceVersion < 1 ||
        actor.id !== candidate.verifierPrincipalId ||
        typeof reason !== 'string' ||
        reason.trim().length === 0
      ) {
        throw new Error('Invalid trusted assessment.');
      }

      // Ordered target lock first: concurrent Knowledge revisions/citation
      // appends must observe the same claim-row serialization discipline.
      const claims: { id: string }[] = await manager.query(
        'SELECT id FROM knowledge_claim WHERE id = $1 FOR UPDATE',
        [candidate.claimId.value],
      );
      if (claims.length !== 1 || claims[0].id !== candidate.claimId.value)
        throw new Error('Missing protected claim.');

      const revisions: { revision: string | null }[] = await manager.query(
        'SELECT max(meaning_revision) AS revision FROM knowledge_revision WHERE claim_id = $1',
        [candidate.claimId.value],
      );
      if (
        revisions.length !== 1 ||
        revisions[0].revision !== String(candidate.meaningRevision)
      )
        throw new Error('Stale meaning revision.');

      const heads: { evidence_version: string }[] = await manager.query(
        'SELECT evidence_version FROM knowledge_citation_head WHERE claim_id = $1 FOR UPDATE',
        [candidate.claimId.value],
      );
      if (
        heads.length !== 1 ||
        heads[0].evidence_version !== String(candidate.assessedEvidenceVersion)
      )
        throw new Error('Stale evidence head.');

      await manager.query(
        `INSERT INTO verification_assessment
          (id, claim_id, village_id, meaning_revision, evidence_version,
           verifier_principal_id, reason)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          randomUUID(),
          candidate.claimId.value,
          villageId.value,
          candidate.meaningRevision,
          candidate.assessedEvidenceVersion,
          actor.id,
          reason.trim(),
        ],
      );
    } catch {
      try {
        this.work.deny(transaction);
      } catch {
        // Closed/foreign unit cannot commit through this transaction handle.
      }
      throw new VerificationAssessmentPersistenceError();
    }
  }
}
