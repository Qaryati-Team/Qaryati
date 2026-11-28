import type {
  TransactionContext,
  TrustedPrincipal,
} from '../src/common/application/security-context';
import { appendRequiredReservationAudit } from '../src/modules/identity/application/population-reservation-audit';
import type {
  PopulationReservationAssignmentApproval,
  PopulationReservationAudit,
  PopulationReservationAuditEvidence,
  PopulationReservationTarget,
} from '../src/modules/identity/application/population-reservation.ports';
import { PopulationObservationId } from '../src/modules/population/domain';
import { SourceId } from '../src/modules/sources/domain/source-id';
import { citationPolicyRequest } from '../src/modules/sources/infrastructure/citation-identity-policy';
import { VillageId } from '../src/modules/village/domain';

const executor = Object.freeze({}) as TrustedPrincipal;
const recipient = Object.freeze({}) as TrustedPrincipal;
const transaction = Object.freeze({}) as TransactionContext;
const target: PopulationReservationTarget = {
  villageId: VillageId.from('village'),
  sourceId: SourceId.from('source'),
  observationId: PopulationObservationId.from('observation'),
  purpose: 'initial-population-admission',
};
const binding = {
  reservationId: 'reservation',
  originalGrantId: 'grant',
  recipientId: 'recipient',
  target,
};
const assignmentProvenance = {
  executorId: 'executor',
  approverId: 'approver',
  approvalReference: 'issue-approval',
  delegationReference: 'delegation',
  expiresAt: 1000,
};
const issueApproval: PopulationReservationAssignmentApproval<'issue'> = {
  ...assignmentProvenance,
  request: {
    ...binding,
    operation: 'issue',
    executor,
    executorId: 'executor',
    authority: citationPolicyRequest({
      kind: 'population-observation',
      observationId: target.observationId,
      villageId: target.villageId,
    }),
  },
};
const revokeApproval: PopulationReservationAssignmentApproval<'revoke'> = {
  ...issueApproval,
  approvalReference: 'fresh-revoke-approval',
  request: { ...issueApproval.request, operation: 'revoke' },
};
const evidenceBase = {
  ...binding,
  actor: executor,
  reason: 'Fixture lifecycle change',
  assignmentProvenance,
};
const assignment = {
  ...evidenceBase,
  operation: 'assignment',
  approval: issueApproval,
} as const;
const issuance = { ...assignment, operation: 'issuance' } as const;
const revocation = {
  ...evidenceBase,
  operation: 'revocation',
  approval: revokeApproval,
} as const;
const consumption = {
  ...evidenceBase,
  actor: recipient,
  operation: 'consumption',
} as const;

function compileTimeContracts(
  accept: (event: PopulationReservationAuditEvidence) => void,
) {
  accept(assignment);
  accept(issuance);
  accept(revocation);
  accept(consumption);
  // @ts-expect-error Assignment requires issue approval.
  accept({ ...evidenceBase, operation: 'assignment' });
  // @ts-expect-error Issuance requires issue approval.
  accept({ ...evidenceBase, operation: 'issuance' });
  // @ts-expect-error Revocation requires fresh revoke approval.
  accept({ ...evidenceBase, operation: 'revocation' });
  // @ts-expect-error An issue request cannot authorize revocation.
  accept({ ...revocation, approval: issueApproval });
  // @ts-expect-error A revoke request cannot authorize assignment.
  accept({ ...assignment, approval: revokeApproval });
  // @ts-expect-error A revoke request cannot authorize issuance.
  accept({ ...issuance, approval: revokeApproval });
  // @ts-expect-error Consumption carries historical provenance only.
  accept({ ...consumption, approval: issueApproval });
  // @ts-expect-error Consumption requires historical provenance.
  accept({ ...consumption, assignmentProvenance: undefined });
}
void compileTimeContracts;

describe('reservation lifecycle Audit contract', () => {
  it.each([assignment, issuance, revocation, consumption])(
    'passes $operation with its exact binding to the owning Audit participant',
    async (event) => {
      const append = jest
        .fn<
          ReturnType<PopulationReservationAudit['append']>,
          Parameters<PopulationReservationAudit['append']>
        >()
        .mockResolvedValue(true);
      const actorId =
        event.operation === 'consumption' ? 'recipient' : 'executor';
      await appendRequiredReservationAudit(
        { append },
        event,
        actorId,
        transaction,
      );
      expect(append).toHaveBeenCalledWith(event, transaction);
    },
  );

  it.each([
    { ...evidenceBase, operation: 'assignment' },
    { ...evidenceBase, operation: 'issuance' },
    { ...evidenceBase, operation: 'revocation' },
    { ...revocation, approval: issueApproval },
    { ...assignment, approval: revokeApproval },
    { ...assignment, originalGrantId: 'other-grant' },
    { ...issuance, recipientId: 'other-recipient' },
    { ...issuance, target: { ...target } },
    { ...issuance, actor: recipient },
    {
      ...issuance,
      assignmentProvenance: { ...assignmentProvenance, expiresAt: 999 },
    },
    {
      ...revocation,
      approval: { ...revokeApproval, approvalReference: 'issue-approval' },
    },
    { ...consumption, approval: issueApproval },
    { ...consumption, approval: undefined },
    { ...assignment, operation: 'invalid-operation' },
  ])(
    'denies invalid $operation approval or binding before calling Audit',
    async (event) => {
      const append = jest.fn();
      await expect(
        appendRequiredReservationAudit(
          { append },
          event as PopulationReservationAuditEvidence,
          event.operation === 'consumption' ? 'recipient' : 'executor',
          transaction,
        ),
      ).rejects.toThrow('Authorization denied.');
      expect(append).not.toHaveBeenCalled();
    },
  );

  it('requires the consuming actor to be the reserved recipient', async () => {
    const append = jest.fn();
    await expect(
      appendRequiredReservationAudit(
        { append },
        consumption,
        'executor',
        transaction,
      ),
    ).rejects.toThrow('Authorization denied.');
    expect(append).not.toHaveBeenCalled();
  });
});
