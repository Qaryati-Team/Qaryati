import type {
  TransactionContext,
  TrustedPrincipal,
} from '../../../common/application/security-context';
import type { AuthenticationService } from '../../identity/application/authentication';
import type { PolicyDecision } from '../../identity/application/policy';
import type { IdentityUnitOfWork } from '../../identity/infrastructure/unit-of-work';
import type { KnowledgeClaimId } from '../../knowledge/domain';
import type { VillageId } from '../../village/domain';
import type {
  CurrentKnowledgeAssessmentTarget,
  VerificationAssessmentCandidate,
} from '../domain';

/** Only the caller's expected version and reason are accepted as intent. */
export interface AssessKnowledgeIntent {
  readonly villageId: VillageId;
  readonly claimId: KnowledgeClaimId;
  readonly expectedMeaningRevision: number;
  readonly expectedEvidenceVersion: number;
  readonly reason: string;
}

export type AssessKnowledgeResult =
  | Readonly<{
      status: 'assessed';
      claimId: KnowledgeClaimId;
      meaningRevision: number;
      assessedEvidenceVersion: number;
    }>
  | Readonly<{
      status:
        'invalid-intent' | 'denied' | 'missing' | 'conflict' | 'unavailable';
    }>;

export type VerificationTargetLoad =
  | Readonly<{
      status: 'current';
      villageId: VillageId;
      target: CurrentKnowledgeAssessmentTarget;
    }>
  | Readonly<{
      status: 'missing' | 'denied' | 'unavailable';
    }>;

/** Must lock/recheck the exact Village/claim/revision/evidence head in one tx. */
export interface VerificationTargetStore {
  loadLocked(
    villageId: VillageId,
    claimId: KnowledgeClaimId,
    transaction: TransactionContext,
  ): Promise<VerificationTargetLoad>;
}

export interface VerificationEvidenceReview {
  /** Evaluate only permitted source/citation context, never client adequacy. */
  evaluate(
    target: CurrentKnowledgeAssessmentTarget,
    transaction: TransactionContext,
  ): Promise<
    | Readonly<{ status: 'sufficient'; review: object }>
    | Readonly<{ status: 'insufficient' | 'unavailable' }>
  >;
  /** Recheck the same authoritative decision at write/commit boundaries. */
  recheck(
    review: object,
    target: CurrentKnowledgeAssessmentTarget,
    transaction: TransactionContext,
  ): Promise<boolean>;
}

/** Opaque persisted identity; never reconstructed by the D11 audit adapter. */
export interface PersistedVerificationAssessment {
  readonly assessmentId: string;
}

export interface VerificationAssessmentWriter {
  /** Required protected insert, in this same physical transaction. */
  append(
    candidate: VerificationAssessmentCandidate,
    villageId: VillageId,
    actor: TrustedPrincipal,
    reason: string,
    transaction: TransactionContext,
  ): Promise<PersistedVerificationAssessment>;
}

export interface VerificationAssessmentAudit {
  /** A future typed KnowledgeAssessment D11 event, NOT VillageCreated. */
  append(
    assessment: PersistedVerificationAssessment,
    candidate: VerificationAssessmentCandidate,
    reason: string,
    actor: TrustedPrincipal,
    transaction: TransactionContext,
  ): Promise<void>;
}

export interface VerificationApplicationDependencies {
  readonly authentication: AuthenticationService;
  readonly policy: PolicyDecision;
  readonly work: IdentityUnitOfWork;
  /** Intentionally unregistered until trusted concrete adapters exist. */
  readonly targets?: VerificationTargetStore;
  readonly evidence?: VerificationEvidenceReview;
  readonly writer?: VerificationAssessmentWriter;
  readonly audit?: VerificationAssessmentAudit;
  /** Verify all adapters join this exact live manager/transaction. */
  readonly participation?: {
    verify(transaction: TransactionContext): Promise<boolean>;
  };
}
