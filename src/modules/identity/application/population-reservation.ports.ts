import type {
  TransactionContext,
  TrustedPrincipal,
} from '../../../common/application/security-context';
import type { PopulationObservationId } from '../../population/domain';
import type { SourceId } from '../../sources/domain/source-id';
import type { VillageId } from '../../village/domain';
import type { PolicyRequest } from '../domain/authorization';

export interface PopulationReservationTarget {
  readonly villageId: VillageId;
  readonly sourceId: SourceId;
  readonly observationId: PopulationObservationId;
  readonly purpose: 'initial-population-admission';
}

export interface PopulationReservationAssignmentRequest {
  readonly operation: 'issue' | 'revoke';
  readonly executor: TrustedPrincipal;
  readonly executorId: string;
  readonly recipientId: string;
  readonly reservationId: string;
  readonly target: PopulationReservationTarget;
  readonly authority: PolicyRequest;
}

export interface PopulationReservationAssignmentApproval {
  readonly request: PopulationReservationAssignmentRequest;
  readonly approverId: string;
  readonly approvalReference: string;
  readonly delegationReference: string;
  readonly expiresAt: number;
}

/** Trusted, isolated authority. An approval binds exactly the supplied request.
 * Recheck is read-only and uses the same transaction and original approval.
 */
export interface PopulationReservationAssignmentAuthority {
  authorize(
    request: PopulationReservationAssignmentRequest,
    transaction: TransactionContext,
  ): Promise<PopulationReservationAssignmentApproval | undefined>;
  recheck(
    approval: PopulationReservationAssignmentApproval,
    transaction: TransactionContext,
  ): Promise<boolean>;
}

export interface PopulationReservationAuditEvidence {
  /** Consumer intent. Member 4 owns the canonical D11 action and target mapping. */
  readonly operation: 'assignment' | 'issuance' | 'revocation' | 'consumption';
  readonly reservationId: string;
  readonly originalGrantId: string;
  readonly recipientId: string;
  readonly target: PopulationReservationTarget;
  readonly actor: TrustedPrincipal;
  readonly reason: string;
  readonly approval?: PopulationReservationAssignmentApproval;
}

/** A successful append acknowledges required evidence in the exact owning unit. */
export interface PopulationReservationAudit {
  append(
    evidence: PopulationReservationAuditEvidence,
    transaction: TransactionContext,
  ): Promise<true>;
}
