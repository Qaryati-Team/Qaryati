import type {
  TransactionContext,
  TrustedPrincipal,
} from '../../../common/application/security-context';
import type { AuthenticationService } from '../../identity/application/authentication';
import type { PolicyDecision } from '../../identity/application/policy';
import type { IdentityUnitOfWork } from '../../identity/infrastructure/unit-of-work';
import type { KnowledgeClaimId } from '../../knowledge/domain';
import type { VillageId } from '../../village/domain';
import type { RetirementLifecycle } from '../domain';

/** Only the target and expected version/reason are caller intent. */
export interface RetireKnowledgeIntent {
  readonly villageId: VillageId;
  readonly claimId: KnowledgeClaimId;
  readonly expectedMeaningRevision: number;
  readonly reason: string;
}

export type RetireKnowledgeResult =
  | Readonly<{ status: 'retired'; claimId: KnowledgeClaimId }>
  | Readonly<{
      status:
        'invalid-intent' | 'denied' | 'missing' | 'conflict' | 'unavailable';
    }>;

export interface LockedRetirementTarget {
  readonly claimId: KnowledgeClaimId;
  readonly villageId: VillageId;
  readonly meaningRevision: number;
  readonly lifecycle: RetirementLifecycle;
}

export type RetirementLoad =
  | Readonly<{ status: 'current'; target: LockedRetirementTarget }>
  | Readonly<{ status: 'missing' | 'denied' | 'unavailable' }>;

/**
 * The real implementation must lock the Knowledge claim/visibility row,
 * verify its owning Village and preserve every revision/source/citation.
 */
export interface RetirementTargetStore {
  loadLocked(
    villageId: VillageId,
    claimId: KnowledgeClaimId,
    transaction: TransactionContext,
  ): Promise<RetirementLoad>;
}

/**
 * Only a reviewed, non-destructive atomic compare-and-set may change
 * active -> retired. Never DELETE the claim, revisions or shared sources.
 */
export interface RetirementWriter {
  markRetired(
    target: LockedRetirementTarget,
    reason: string,
    principal: TrustedPrincipal,
    transaction: TransactionContext,
  ): Promise<void>;
}

/** Required new typed D11 retirement audit, NOT VillageCreated. */
export interface RetirementAudit {
  append(
    target: LockedRetirementTarget,
    reason: string,
    principal: TrustedPrincipal,
    transaction: TransactionContext,
  ): Promise<void>;
}

export interface RetirementDependencies {
  readonly authentication: AuthenticationService;
  readonly policy: PolicyDecision;
  readonly work: IdentityUnitOfWork;
  readonly targets?: RetirementTargetStore;
  readonly writer?: RetirementWriter;
  readonly audit?: RetirementAudit;
  /** Concrete adapters must prove the exact live physical transaction. */
  readonly participation?: {
    verify(transaction: TransactionContext): Promise<boolean>;
  };
}
