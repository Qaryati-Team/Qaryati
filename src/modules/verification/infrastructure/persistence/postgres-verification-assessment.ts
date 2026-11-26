import { randomUUID } from 'node:crypto';
import type {
  TransactionContext,
  TrustedPrincipal,
} from '../../../../common/application/security-context';
import { AuthenticationService } from '../../../identity/application/authentication';
import { IdentityUnitOfWork } from '../../../identity/infrastructure/unit-of-work';
import { KnowledgeClaimId } from '../../../knowledge/domain';
import { VillageId } from '../../../village/domain';
import type {
  PersistedVerificationAssessment,
  VerificationAssessmentWriter,
} from '../../application/assess-knowledge.ports';
import type { VerificationAssessmentCandidate } from '../../domain';
import type { CurrentMeaningDecisionProvider } from './postgres-verification-target';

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
    private readonly currentMeaning?: CurrentMeaningDecisionProvider,
  ) {}

  async append(
    candidate: VerificationAssessmentCandidate,
    villageId: VillageId,
    principal: TrustedPrincipal,
    reason: string,
    transaction: TransactionContext,
  ): Promise<PersistedVerificationAssessment> {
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

      // An out-of-order supplied revision number is not evidence of the
      // authoritative current meaning. Never infer it from MAX() or time.
      if (!this.currentMeaning) {
        throw new Error('Authoritative current meaning unavailable.');
      }
      const selected = await this.currentMeaning.resolveLocked(
        villageId,
        candidate.claimId,
        transaction,
      );
      if (
        !selected ||
        selected.status !== 'current' ||
        !Number.isSafeInteger(selected.meaningRevision) ||
        selected.meaningRevision < 1 ||
        selected.meaningRevision !== candidate.meaningRevision
      ) {
        throw new Error('Stale or unavailable current meaning.');
      }

      // Verify the selected meaning is retained and belongs to this exact
      // Village-linked claim; the provider selects, storage only validates.
      const revisions: { meaning_revision: string }[] = await manager.query(
        `SELECT r.meaning_revision
           FROM knowledge_revision r
           JOIN knowledge_claim_village v ON v.claim_id = r.claim_id
          WHERE r.claim_id = $1 AND v.village_id = $2
            AND r.meaning_revision = $3`,
        [candidate.claimId.value, villageId.value, candidate.meaningRevision],
      );
      if (
        revisions.length !== 1 ||
        revisions[0].meaning_revision !== String(candidate.meaningRevision)
      ) {
        throw new Error('Missing selected current meaning.');
      }

      const heads: { evidence_version: string }[] = await manager.query(
        'SELECT evidence_version FROM knowledge_citation_head WHERE claim_id = $1 FOR UPDATE',
        [candidate.claimId.value],
      );
      if (
        heads.length !== 1 ||
        heads[0].evidence_version !== String(candidate.assessedEvidenceVersion)
      )
        throw new Error('Stale evidence head.');

      // evidence_version is a claim-wide watermark, not an assertion that
      // the head event itself cites the selected revision. Require retained
      // citation evidence for the exact selected meaning at or before it.
      // Adequacy and U04 source-use decisions still belong to the separate
      // trusted evidence reviewer; this check never substitutes for them.
      const citations: { event_id: string }[] = await manager.query(
        `SELECT event_id FROM knowledge_citation_event
          WHERE claim_id = $1 AND village_id = $2
            AND meaning_revision = $3 AND evidence_version <= $4
          LIMIT 1`,
        [
          candidate.claimId.value,
          villageId.value,
          candidate.meaningRevision,
          candidate.assessedEvidenceVersion,
        ],
      );
      if (
        citations.length !== 1 ||
        typeof citations[0].event_id !== 'string' ||
        !citations[0].event_id.trim()
      ) {
        throw new Error('No retained citation for selected meaning.');
      }

      const assessmentId = randomUUID();
      await manager.query(
        `INSERT INTO verification_assessment
          (id, claim_id, village_id, meaning_revision, evidence_version,
           verifier_principal_id, reason)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          assessmentId,
          candidate.claimId.value,
          villageId.value,
          candidate.meaningRevision,
          candidate.assessedEvidenceVersion,
          actor.id,
          reason.trim(),
        ],
      );
      return Object.freeze({ assessmentId });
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
