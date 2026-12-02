import { randomUUID } from 'node:crypto';
import type {
  TransactionContext,
  TrustedPrincipal,
} from '../../../common/application/security-context';
import { AuthenticationService } from '../../identity/application/authentication';
import { IdentityUnitOfWork } from '../../identity/infrastructure/unit-of-work';
import { KnowledgeClaimId } from '../../knowledge/domain';
import type {
  PersistedVerificationAssessment,
  VerificationAssessmentAudit,
} from '../../verification/application/assess-knowledge.ports';
import type { VerificationAssessmentCandidate } from '../../verification/domain';

/**
 * Isolated mandatory D11 append adapter; never registered or granted V.
 * Called only after the actual assessment writer returns its persisted ID.
 */
export class PostgresVerificationD11Audit implements VerificationAssessmentAudit {
  constructor(
    private readonly auth: AuthenticationService,
    private readonly work: IdentityUnitOfWork,
  ) {}

  async append(
    assessment: PersistedVerificationAssessment,
    candidate: VerificationAssessmentCandidate,
    reason: string,
    principal: TrustedPrincipal,
    transaction: TransactionContext,
  ): Promise<void> {
    try {
      const manager = this.work.manager(transaction);
      if (
        !manager.queryRunner?.isTransactionActive ||
        manager.queryRunner.isReleased
      )
        throw new Error('Inactive assessment transaction.');
      const resolved = this.auth.actor(principal);
      if (
        !resolved ||
        resolved.kind !== 'human' ||
        !assessment ||
        typeof assessment.assessmentId !== 'string' ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          assessment.assessmentId,
        ) ||
        !KnowledgeClaimId.isFactoryCreated(candidate?.claimId) ||
        !Number.isSafeInteger(candidate.meaningRevision) ||
        candidate.meaningRevision < 1 ||
        !Number.isSafeInteger(candidate.assessedEvidenceVersion) ||
        candidate.assessedEvidenceVersion < 1 ||
        candidate.verifierPrincipalId !== resolved.id ||
        typeof reason !== 'string' ||
        !reason.trim()
      )
        throw new Error('Invalid trusted assessment provenance.');

      // The persisted ID, exact retained meaning and claim-wide evidence
      // watermark must agree with the writer receipt on this same manager.
      const rows: { id: string }[] = await manager.query(
        `SELECT id FROM verification_assessment
         WHERE id = $1 AND claim_id = $2
           AND meaning_revision = $3 AND evidence_version = $4
           AND verifier_principal_id = $5 AND reason = $6`,
        [
          assessment.assessmentId,
          candidate.claimId.value,
          candidate.meaningRevision,
          candidate.assessedEvidenceVersion,
          resolved.id,
          reason.trim(),
        ],
      );
      if (rows.length !== 1)
        throw new Error('Assessment target/provenance mismatch.');
      await manager.query(
        `INSERT INTO verification_d11_audit_event
           (id, action, assessment_id, actor_id, reason)
         VALUES ($1, 'KnowledgeAssessmentRecorded', $2, $3, $4)`,
        [randomUUID(), assessment.assessmentId, resolved.id, reason.trim()],
      );
    } catch {
      try {
        this.work.deny(transaction);
      } catch {
        // Closed/foreign handles cannot commit through this owning unit.
      }
      throw new Error('Required Verification D11 Audit failed.');
    }
  }
}
