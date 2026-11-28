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

export type PopulationReservationAssignmentOperation = 'issue' | 'revoke';

export interface PopulationReservationAssignmentRequest<
  Operation extends PopulationReservationAssignmentOperation,
> {
  readonly operation: Operation;
  readonly executor: TrustedPrincipal;
  readonly executorId: string;
  readonly recipientId: string;
  readonly reservationId: string;
  readonly originalGrantId: string;
  readonly target: PopulationReservationTarget;
  readonly authority: PolicyRequest;
}

export interface PopulationReservationAssignmentProvenance {
  readonly executorId: string;
  readonly approverId: string;
  readonly approvalReference: string;
  readonly delegationReference: string;
  readonly expiresAt: number;
}

export interface PopulationReservationAssignmentApproval<
  Operation extends PopulationReservationAssignmentOperation,
> extends Omit<PopulationReservationAssignmentProvenance, 'executorId'> {
  readonly request: PopulationReservationAssignmentRequest<Operation>;
}

/** Trusted, isolated authority. An approval binds exactly the supplied request.
 * Recheck is read-only and uses the same transaction and original approval.
 */
export interface PopulationReservationAssignmentAuthority {
  authorize<Operation extends PopulationReservationAssignmentOperation>(
    request: PopulationReservationAssignmentRequest<Operation>,
    transaction: TransactionContext,
  ): Promise<PopulationReservationAssignmentApproval<Operation> | undefined>;
  recheck<Operation extends PopulationReservationAssignmentOperation>(
    approval: PopulationReservationAssignmentApproval<Operation>,
    transaction: TransactionContext,
  ): Promise<boolean>;
}

interface PopulationReservationAuditBinding {
  readonly reservationId: string;
  readonly originalGrantId: string;
  readonly recipientId: string;
  readonly target: PopulationReservationTarget;
  readonly actor: TrustedPrincipal;
  readonly reason: string;
  readonly assignmentProvenance: PopulationReservationAssignmentProvenance;
}

/** Consumer intent. Member 4 owns the canonical D11 action and target mapping. */
export type PopulationReservationAuditEvidence =
  PopulationReservationAuditBinding &
    (
      | {
          readonly operation: 'assignment' | 'issuance';
          readonly approval: PopulationReservationAssignmentApproval<'issue'>;
        }
      | {
          readonly operation: 'revocation';
          readonly approval: PopulationReservationAssignmentApproval<'revoke'>;
        }
      | { readonly operation: 'consumption'; readonly approval?: never }
    );

/** A successful append acknowledges required evidence in the exact owning unit. */
export interface PopulationReservationAudit {
  append(
    evidence: PopulationReservationAuditEvidence,
    transaction: TransactionContext,
  ): Promise<true>;
}
