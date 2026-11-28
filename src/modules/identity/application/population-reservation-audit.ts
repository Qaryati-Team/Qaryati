import type { TransactionContext } from '../../../common/application/security-context';
import { AuthorizationDeniedError } from '../domain/authorization';
import type {
  PopulationReservationAssignmentApproval,
  PopulationReservationAssignmentOperation,
  PopulationReservationAssignmentProvenance,
  PopulationReservationAudit,
  PopulationReservationAuditEvidence,
} from './population-reservation.ports';

export function approvalProvenance(
  approval: PopulationReservationAssignmentApproval<PopulationReservationAssignmentOperation>,
): PopulationReservationAssignmentProvenance {
  return Object.freeze({
    executorId: approval.request.executorId,
    approverId: approval.approverId,
    approvalReference: approval.approvalReference,
    delegationReference: approval.delegationReference,
    expiresAt: approval.expiresAt,
  });
}

export function sameProvenance(
  first: PopulationReservationAssignmentProvenance,
  second: PopulationReservationAssignmentProvenance,
): boolean {
  return (
    first.executorId === second.executorId &&
    first.approverId === second.approverId &&
    first.approvalReference === second.approvalReference &&
    first.delegationReference === second.delegationReference &&
    first.expiresAt === second.expiresAt
  );
}

export async function appendRequiredReservationAudit(
  audit: PopulationReservationAudit,
  evidence: PopulationReservationAuditEvidence,
  actorId: string,
  tx: TransactionContext,
): Promise<void> {
  const { approval, assignmentProvenance: original } = evidence;
  if (!original || !Number.isFinite(original.expiresAt)) {
    throw new AuthorizationDeniedError();
  }
  if (evidence.operation === 'consumption') {
    if ('approval' in evidence || actorId !== evidence.recipientId)
      throw new AuthorizationDeniedError();
  } else {
    const revoking = evidence.operation === 'revocation';
    if (
      (!revoking &&
        evidence.operation !== 'assignment' &&
        evidence.operation !== 'issuance') ||
      !approval?.request ||
      approval.request.operation !== (revoking ? 'revoke' : 'issue') ||
      approval.request.executor !== evidence.actor ||
      approval.request.executorId !== actorId ||
      approval.request.recipientId !== evidence.recipientId ||
      approval.request.reservationId !== evidence.reservationId ||
      approval.request.originalGrantId !== evidence.originalGrantId ||
      approval.request.target !== evidence.target ||
      (revoking
        ? approval.approvalReference === original.approvalReference
        : !sameProvenance(original, approvalProvenance(approval)))
    ) {
      throw new AuthorizationDeniedError();
    }
  }
  if ((await audit.append(Object.freeze(evidence), tx)) !== true) {
    throw new Error('Required reservation Audit unavailable.');
  }
}
