import { randomUUID } from 'node:crypto';
import type {
  TransactionContext,
  TrustedPrincipal,
} from '../../../common/application/security-context';
import type { AuthenticationService } from '../../identity/application/authentication';
import type {
  PopulationReservationAudit,
  PopulationReservationAuditEvidence,
  PopulationReservationAssignmentProvenance,
} from '../../identity/application/population-reservation.ports';
import type { IdentityUnitOfWork } from '../../identity/infrastructure/unit-of-work';
import { PopulationObservationId } from '../../population/domain';
import { SourceId } from '../../sources/domain/source-id';
import { VillageId } from '../../village/domain';

type Row = {
  readonly id: string;
  readonly grant_id: string;
  readonly principal_id: string;
  readonly actor_id: string;
  readonly village_id: string;
  readonly source_id: string;
  readonly observation_id: string;
  readonly assigned_by: string;
  readonly approved_by: string;
  readonly approval_ref: string;
  readonly delegation_ref: string;
  readonly approval_expires_at: Date;
  readonly state: 'available' | 'revoked' | 'consumed';
  readonly consumed_observation_id: string | null;
  readonly consumed_by_xact: string | null;
};

const nonblank = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

/**
 * Member 4 real PostgreSQL mandatory lifecycle Audit.
 * Isolated and never registered. Approval and original grant are issued by
 * independent Member 1 participants; this adapter creates neither.
 */
export class PostgresPopulationReservationD11Audit implements PopulationReservationAudit {
  constructor(
    private readonly authentication: AuthenticationService,
    private readonly work: IdentityUnitOfWork,
  ) {}

  async append(
    evidence: PopulationReservationAuditEvidence,
    tx: TransactionContext,
  ): Promise<true> {
    try {
      const manager = this.work.manager(tx);
      const runner = manager.queryRunner;
      if (!runner?.isTransactionActive || runner.isReleased)
        throw new Error('Inactive owning Audit transaction');
      const actor = this.human(evidence?.actor);
      const target = evidence.target;
      const original = evidence.assignmentProvenance;
      if (
        !uuid.test(evidence.reservationId) ||
        !uuid.test(evidence.originalGrantId) ||
        !uuid.test(evidence.recipientId) ||
        !VillageId.isFactoryCreated(target?.villageId) ||
        !SourceId.isFactoryCreated(target?.sourceId) ||
        !PopulationObservationId.isFactoryCreated(target?.observationId) ||
        target.purpose !== 'initial-population-admission' ||
        !this.originalProvenance(original) ||
        !nonblank(evidence.reason)
      )
        throw new Error('Invalid exact reservation Audit binding');

      const rows: Row[] = await manager.query(
        `SELECT id, grant_id, principal_id, actor_id, village_id, source_id,
           observation_id, assigned_by, approved_by, approval_ref,
           delegation_ref, approval_expires_at, state,
           consumed_observation_id, consumed_by_xact::text
           FROM iam_population_reservation WHERE id=$1 AND grant_id=$2`,
        [evidence.reservationId, evidence.originalGrantId],
      );
      const [row] = rows;
      if (
        rows.length !== 1 ||
        row.principal_id !== evidence.recipientId ||
        row.actor_id !== evidence.recipientId ||
        row.village_id !== target.villageId.value ||
        row.source_id !== target.sourceId.value ||
        row.observation_id !== target.observationId.value ||
        row.assigned_by !== original.executorId ||
        row.approved_by !== original.approverId ||
        row.approval_ref !== original.approvalReference ||
        row.delegation_ref !== original.delegationReference ||
        row.approval_expires_at.getTime() !== original.expiresAt
      )
        throw new Error('Wrong persisted reservation or original grant');

      const op = evidence.operation;
      const consumed = op === 'consumption';
      const action =
        op === 'assignment'
          ? 'PopulationReservationGrantAssigned'
          : op === 'issuance'
            ? 'PopulationReservationIssued'
            : op === 'revocation'
              ? 'PopulationReservationRevoked'
              : 'PopulationReservationConsumed';
      let approvalData:
        | {
            approver: string;
            reference: string;
            delegation: string;
            expiresAt: number;
          }
        | undefined;
      if (consumed) {
        if (
          'approval' in evidence ||
          actor !== evidence.recipientId ||
          row.state !== 'consumed' ||
          row.consumed_observation_id !== target.observationId.value
        )
          throw new Error('Invalid consumption provenance');
        const txid: { id: string }[] = await manager.query(
          'SELECT pg_current_xact_id()::text AS id',
        );
        if (row.consumed_by_xact !== txid[0]?.id)
          throw new Error('Wrong consuming transaction');
      } else {
        const approval = evidence.approval;
        const req = approval?.request;
        if (
          !approval ||
          !req ||
          req.executor !== evidence.actor ||
          req.executorId !== actor ||
          req.recipientId !== evidence.recipientId ||
          req.reservationId !== evidence.reservationId ||
          req.originalGrantId !== evidence.originalGrantId ||
          req.target !== target ||
          req.operation !== (op === 'revocation' ? 'revoke' : 'issue') ||
          !uuid.test(approval.approverId) ||
          approval.approverId === actor ||
          approval.approverId === evidence.recipientId ||
          !nonblank(approval.approvalReference) ||
          !nonblank(approval.delegationReference) ||
          !Number.isSafeInteger(approval.expiresAt)
        )
          throw new Error('Missing independent approval provenance');
        if (
          op === 'revocation'
            ? row.state !== 'revoked' ||
              approval.approvalReference === original.approvalReference
            : row.state !== 'available' ||
              actor !== original.executorId ||
              approval.approverId !== original.approverId ||
              approval.approvalReference !== original.approvalReference ||
              approval.delegationReference !== original.delegationReference ||
              approval.expiresAt !== original.expiresAt
        )
          throw new Error('Wrong operation-specific approval');
        approvalData = {
          approver: approval.approverId,
          reference: approval.approvalReference,
          delegation: approval.delegationReference,
          expiresAt: approval.expiresAt,
        };
      }

      if (op === 'revocation' && approvalData) {
        // The independently authorized revocation proof is persisted by the
        // operation authority, not by this Audit writer. Require exact binding
        // before appending, in addition to the DB-enforced INSERT trigger.
        const proofs: { reservation_id: string }[] = await manager.query(
          `SELECT reservation_id
             FROM population_reservation_d11_revocation_approval
            WHERE reservation_id=$1 AND original_grant_id=$2
              AND recipient_id=$3 AND executor_id=$4
              AND approver_id=$5 AND approval_ref=$6
              AND delegation_ref=$7 AND approval_expires_at=$8
              AND authorized_xact=pg_current_xact_id()`,
          [
            evidence.reservationId,
            evidence.originalGrantId,
            evidence.recipientId,
            actor,
            approvalData.approver,
            approvalData.reference,
            approvalData.delegation,
            new Date(approvalData.expiresAt),
          ],
        );
        if (
          proofs.length !== 1 ||
          proofs[0].reservation_id !== evidence.reservationId
        )
          throw new Error('Missing persisted fresh revocation approval');
      }

      await manager.query(
        `INSERT INTO population_reservation_d11_audit_event (
           id, action, reservation_id, original_grant_id, recipient_id,
           actor_id, original_executor_id, original_approver_id,
           original_approval_ref, original_delegation_ref,
           original_approval_expires_at, operation_approver_id,
           operation_approval_ref, operation_delegation_ref,
           operation_approval_expires_at, consumed_observation_id, reason
         ) VALUES (
           $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17
         )`,
        [
          randomUUID(),
          action,
          evidence.reservationId,
          evidence.originalGrantId,
          evidence.recipientId,
          actor,
          original.executorId,
          original.approverId,
          original.approvalReference,
          original.delegationReference,
          new Date(original.expiresAt),
          approvalData?.approver ?? null,
          approvalData?.reference ?? null,
          approvalData?.delegation ?? null,
          approvalData ? new Date(approvalData.expiresAt) : null,
          consumed ? target.observationId.value : null,
          evidence.reason.trim(),
        ],
      );
      return true;
    } catch {
      try {
        this.work.deny(tx);
      } catch {
        // A closed/foreign transaction cannot commit through this owner.
      }
      throw new Error('Required Population reservation lifecycle D11 failed.');
    }
  }

  private human(principal: TrustedPrincipal): string {
    const actor = this.authentication.actor(principal);
    if (!actor || actor.kind !== 'human')
      throw new Error('A trusted human principal is mandatory');
    return actor.id;
  }

  private originalProvenance(
    value: PopulationReservationAssignmentProvenance | undefined,
  ): value is PopulationReservationAssignmentProvenance {
    return (
      !!value &&
      uuid.test(value.executorId) &&
      uuid.test(value.approverId) &&
      value.executorId !== value.approverId &&
      nonblank(value.approvalReference) &&
      nonblank(value.delegationReference) &&
      Number.isSafeInteger(value.expiresAt)
    );
  }
}
