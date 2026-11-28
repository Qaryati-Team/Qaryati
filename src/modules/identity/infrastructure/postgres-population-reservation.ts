import { randomUUID } from 'node:crypto';
import type { EntityManager } from 'typeorm';
import type {
  TransactionContext,
  TrustedPrincipal,
} from '../../../common/application/security-context';
import type {
  InitialPopulationBinding,
  InitialPopulationReservation,
  ReservedPopulationTarget,
} from '../../population/application/initial-population-admission.ports';
import { PopulationObservationId } from '../../population/domain';
import { SourceId } from '../../sources/domain/source-id';
import { citationPolicyRequest } from '../../sources/infrastructure/citation-identity-policy';
import { VillageId } from '../../village/domain';
import type { AuthenticationService } from '../application/authentication';
import type { PolicyDecision } from '../application/policy';
import {
  appendRequiredReservationAudit,
  approvalProvenance,
  sameProvenance,
} from '../application/population-reservation-audit';
import type {
  PopulationReservationAssignmentApproval,
  PopulationReservationAssignmentAuthority,
  PopulationReservationAssignmentOperation,
  PopulationReservationAssignmentProvenance,
  PopulationReservationAssignmentRequest,
  PopulationReservationAudit,
  PopulationReservationTarget,
} from '../application/population-reservation.ports';
import {
  AuthorizationDeniedError,
  matchingAuthority,
} from '../domain/authorization';
import { AuthorityEntity } from './entities';
import type { IdentityStore } from './identity-store';
import type { IdentityUnitOfWork } from './unit-of-work';

interface ReservationRow {
  readonly id: string;
  readonly principal_id: string;
  readonly actor_id: string;
  readonly village_id: string;
  readonly source_id: string;
  readonly observation_id: string;
  readonly grant_id: string;
  readonly purpose: PopulationReservationTarget['purpose'];
  readonly assigned_by: string;
  readonly approved_by: string;
  readonly approval_ref: string;
  readonly delegation_ref: string;
  readonly approval_expires_at: Date;
  readonly issued_at: Date;
  readonly valid_from: Date;
  readonly expires_at: Date;
  readonly state: 'available' | 'consumed' | 'revoked';
}

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const reservationColumns = `id, principal_id, actor_id, village_id, source_id,
  observation_id, grant_id, purpose, assigned_by, approved_by, approval_ref,
  delegation_ref, approval_expires_at, issued_at, valid_from, expires_at, state`;

function nonblank(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function timestamp(value: unknown): number {
  return value instanceof Date ? value.getTime() : NaN;
}

function assignmentProvenance(
  row: ReservationRow,
): PopulationReservationAssignmentProvenance {
  const expiresAt = timestamp(row.approval_expires_at);
  const issuedAt = timestamp(row.issued_at);
  const validFrom = timestamp(row.valid_from);
  const reservationExpiresAt = timestamp(row.expires_at);
  if (
    !uuid.test(row.grant_id) ||
    !uuid.test(row.principal_id) ||
    !uuid.test(row.assigned_by) ||
    !uuid.test(row.approved_by) ||
    row.principal_id !== row.actor_id ||
    row.assigned_by === row.principal_id ||
    row.approved_by === row.assigned_by ||
    row.approved_by === row.principal_id ||
    !nonblank(row.approval_ref) ||
    !nonblank(row.delegation_ref) ||
    !(
      validFrom <= issuedAt &&
      issuedAt < reservationExpiresAt &&
      reservationExpiresAt <= expiresAt
    )
  ) {
    throw new AuthorizationDeniedError();
  }
  return Object.freeze({
    executorId: row.assigned_by,
    approverId: row.approved_by,
    approvalReference: row.approval_ref,
    delegationReference: row.delegation_ref,
    expiresAt,
  });
}

function captureTarget(
  target: PopulationReservationTarget,
): PopulationReservationTarget {
  if (!target) throw new AuthorizationDeniedError();
  const { villageId, sourceId, observationId, purpose } = target;
  if (
    !VillageId.isFactoryCreated(villageId) ||
    !SourceId.isFactoryCreated(sourceId) ||
    !PopulationObservationId.isFactoryCreated(observationId) ||
    purpose !== 'initial-population-admission'
  )
    throw new AuthorizationDeniedError();
  return Object.freeze({ villageId, sourceId, observationId, purpose });
}

function citationRequest(target: PopulationReservationTarget) {
  const request = citationPolicyRequest({
    kind: 'population-observation',
    observationId: target.observationId,
    villageId: target.villageId,
  });
  return Object.freeze({ ...request, scope: Object.freeze(request.scope) });
}

function matchesTarget(
  row: ReservationRow,
  target: PopulationReservationTarget,
) {
  return (
    row.village_id === target.villageId.value &&
    row.source_id === target.sourceId.value &&
    row.observation_id === target.observationId.value &&
    row.purpose === target.purpose
  );
}

function sameReservation(
  original: ReservationRow,
  current: ReservationRow,
  target: PopulationReservationTarget,
): boolean {
  return (
    matchesTarget(current, target) &&
    original.grant_id === current.grant_id &&
    original.principal_id === current.principal_id &&
    original.actor_id === current.actor_id &&
    timestamp(original.issued_at) === timestamp(current.issued_at) &&
    timestamp(original.valid_from) === timestamp(current.valid_from) &&
    timestamp(original.expires_at) === timestamp(current.expires_at) &&
    sameProvenance(
      assignmentProvenance(original),
      assignmentProvenance(current),
    )
  );
}

function activeAt(row: ReservationRow, now: number): boolean {
  return (
    timestamp(row.valid_from) <= now &&
    now < timestamp(row.expires_at) &&
    now < timestamp(row.approval_expires_at)
  );
}

async function hasBoundGrant(
  manager: EntityManager,
  id: string,
  revoked: boolean,
): Promise<boolean> {
  const [row]: { bound: boolean }[] = await manager.query(
    `SELECT iam_population_reservation_grant_matches(r, $2) AS bound
      FROM iam_population_reservation r WHERE r.id = $1`,
    [id, revoked],
  );
  return row?.bound === true;
}

async function lockRow(
  manager: EntityManager,
  id: string,
): Promise<ReservationRow | undefined> {
  const rows: ReservationRow[] = await manager.query(
    `SELECT ${reservationColumns} FROM iam_population_reservation WHERE id = $1 FOR UPDATE`,
    [id],
  );
  return rows[0];
}

/** Isolated issuer and revoker. Neither the provider nor this service is registered. */
export class PostgresPopulationReservationIssuer {
  constructor(
    private readonly work: IdentityUnitOfWork,
    private readonly iam: IdentityStore,
    private readonly authentication: AuthenticationService,
    private readonly policy: PolicyDecision,
    private readonly assignments: PopulationReservationAssignmentAuthority,
    private readonly audit: PopulationReservationAudit,
  ) {}

  async issue(
    executor: TrustedPrincipal,
    recipient: TrustedPrincipal,
    input: PopulationReservationTarget,
    lifetimeMs: number,
    reason: string,
  ): Promise<ReservedPopulationTarget> {
    const target = captureTarget(input);
    const intended = this.authentication.identity(recipient);
    if (
      !intended ||
      intended.kind !== 'human' ||
      !nonblank(reason) ||
      !Number.isSafeInteger(lifetimeMs) ||
      lifetimeMs <= 0
    ) {
      throw new AuthorizationDeniedError();
    }
    const reservationId = randomUUID();
    const originalGrantId = randomUUID();
    return this.work.run(async (tx) => {
      await this.iam.lockExclusive(tx);
      const approval = await this.authorize(
        'issue',
        executor,
        intended.principalId,
        reservationId,
        originalGrantId,
        target,
        tx,
      );
      const manager = this.work.manager(tx);
      const now = await this.iam.now(tx);
      const expiresAt = Math.min(now + lifetimeMs, approval.expiresAt);
      if (
        expiresAt <= now ||
        !Number.isFinite(new Date(expiresAt).getTime()) ||
        !(await this.iam.activeIdentity(intended, tx, now))
      ) {
        throw new AuthorizationDeniedError();
      }
      // Serialize with any Observation insert, including an older unreserved path.
      await manager.query('SELECT iam_lock_population_observation_id($1)', [
        target.observationId.value,
      ]);
      const sourceAndVillage: { eligible: boolean }[] = await manager.query(
        `SELECT EXISTS (SELECT 1 FROM village WHERE id = $1)
          AND EXISTS (SELECT 1 FROM information_source WHERE id = $2)
          AND NOT EXISTS (SELECT 1 FROM population_observation WHERE id = $3)
          AND NOT EXISTS (SELECT 1 FROM iam_population_reservation WHERE observation_id = $3)
          AS eligible`,
        [
          target.villageId.value,
          target.sourceId.value,
          target.observationId.value,
        ],
      );
      if (sourceAndVillage[0]?.eligible !== true)
        throw new AuthorizationDeniedError();

      const request = approval.request.authority;
      const grants = await this.iam.authorities(intended.principalId, tx);
      if (
        grants.some(
          (grant) =>
            grant.validFrom < expiresAt &&
            matchingAuthority(
              request,
              grant,
              intended.principalId,
              Math.max(now, grant.validFrom),
            ),
        )
      ) {
        throw new AuthorizationDeniedError();
      }
      const provenance = approvalProvenance(approval);
      const grantApproval = {
        approver: provenance.approverId,
        executor: provenance.executorId,
        recipient: intended.principalId,
        evidence: provenance.approvalReference,
        delegation: provenance.delegationReference,
        expiresAt: provenance.expiresAt,
      };
      await manager.getRepository(AuthorityEntity).insert({
        ...request,
        id: originalGrantId,
        principalId: intended.principalId,
        responsibility: 'Contributor',
        validFrom: new Date(now),
        expiresAt: new Date(expiresAt),
        revoked: false,
        approval: grantApproval,
      });
      await manager.query(
        `INSERT INTO iam_population_reservation
          (id, principal_id, actor_id, village_id, source_id, observation_id, grant_id, purpose,
           assigned_by, approved_by, approval_ref, delegation_ref, valid_from, expires_at, approval_expires_at)
         VALUES ($1,$2,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
        [
          reservationId,
          intended.principalId,
          target.villageId.value,
          target.sourceId.value,
          target.observationId.value,
          originalGrantId,
          target.purpose,
          provenance.executorId,
          provenance.approverId,
          provenance.approvalReference,
          provenance.delegationReference,
          new Date(now),
          new Date(expiresAt),
          new Date(provenance.expiresAt),
        ],
      );
      const evidence = {
        reservationId,
        originalGrantId,
        recipientId: intended.principalId,
        target,
        actor: executor,
        reason,
        approval,
        assignmentProvenance: provenance,
      };
      await appendRequiredReservationAudit(
        this.audit,
        { ...evidence, operation: 'assignment' },
        provenance.executorId,
        tx,
      );
      await appendRequiredReservationAudit(
        this.audit,
        { ...evidence, operation: 'issuance' },
        provenance.executorId,
        tx,
      );
      this.work.registerAuthorization(tx, async () => {
        const [current]: ReservationRow[] = await manager.query(
          `SELECT ${reservationColumns} FROM iam_population_reservation WHERE id = $1`,
          [reservationId],
        );
        const checkedAt = await this.iam.now(tx);
        if (
          !current ||
          current.state !== 'available' ||
          !matchesTarget(current, target) ||
          current.grant_id !== originalGrantId ||
          current.principal_id !== intended.principalId ||
          timestamp(current.valid_from) !== now ||
          timestamp(current.expires_at) !== expiresAt ||
          !sameProvenance(assignmentProvenance(current), provenance) ||
          !(await hasBoundGrant(manager, reservationId, false)) ||
          !activeAt(current, checkedAt) ||
          !(await this.iam.activeIdentity(intended, tx, checkedAt))
        ) {
          throw new AuthorizationDeniedError();
        }
      });
      return Object.freeze({
        reservationId,
        observationId: target.observationId,
        sourceId: target.sourceId,
      });
    });
  }

  async revoke(
    executor: TrustedPrincipal,
    reservationId: string,
    reason: string,
  ): Promise<void> {
    if (
      typeof reservationId !== 'string' ||
      !uuid.test(reservationId) ||
      !nonblank(reason)
    )
      throw new AuthorizationDeniedError();
    await this.work.run(async (tx) => {
      await this.iam.lockExclusive(tx);
      const manager = this.work.manager(tx);
      const row = await lockRow(manager, reservationId);
      if (!row || row.state !== 'available')
        throw new AuthorizationDeniedError();
      const original = assignmentProvenance(row);
      const target = Object.freeze({
        villageId: VillageId.from(row.village_id),
        sourceId: SourceId.from(row.source_id),
        observationId: PopulationObservationId.from(row.observation_id),
        purpose: row.purpose,
      });
      const approval = await this.authorize(
        'revoke',
        executor,
        row.principal_id,
        reservationId,
        row.grant_id,
        target,
        tx,
      );
      if (approval.approvalReference === original.approvalReference)
        throw new AuthorizationDeniedError();
      const grant = await manager
        .getRepository(AuthorityEntity)
        .update(
          { id: row.grant_id, principalId: row.principal_id },
          { revoked: true },
        );
      if (grant.affected !== 1) throw new AuthorizationDeniedError();
      await manager.query(
        'UPDATE iam_population_reservation SET state = $2 WHERE id = $1',
        [reservationId, 'revoked'],
      );
      await appendRequiredReservationAudit(
        this.audit,
        {
          operation: 'revocation',
          reservationId,
          originalGrantId: row.grant_id,
          recipientId: row.principal_id,
          target,
          actor: executor,
          approval,
          assignmentProvenance: original,
          reason,
        },
        approval.request.executorId,
        tx,
      );
      this.work.registerAuthorization(tx, async () => {
        const [current]: ReservationRow[] = await manager.query(
          `SELECT ${reservationColumns} FROM iam_population_reservation WHERE id = $1`,
          [reservationId],
        );
        if (
          !current ||
          current.state !== 'revoked' ||
          !sameReservation(row, current, target) ||
          !(await hasBoundGrant(manager, reservationId, true))
        ) {
          throw new AuthorizationDeniedError();
        }
      });
    });
  }

  private async authorize<
    Operation extends PopulationReservationAssignmentOperation,
  >(
    operation: Operation,
    executor: TrustedPrincipal,
    recipientId: string,
    reservationId: string,
    originalGrantId: string,
    target: PopulationReservationTarget,
    tx: TransactionContext,
  ): Promise<PopulationReservationAssignmentApproval<Operation>> {
    const actor = this.authentication.actor(executor);
    if (
      !this.assignments ||
      !this.audit ||
      actor?.kind !== 'human' ||
      actor.id === recipientId
    ) {
      throw new AuthorizationDeniedError();
    }
    const authority = citationRequest(target);
    if (
      (
        await this.policy.evaluate(
          {
            operation: 'Manage Access Assignments',
            permission: 'S',
            informationType: 'Access Assignment',
            scope: authority.scope,
          },
          { principal: executor, transaction: tx },
        )
      ).effect !== 'allow'
    ) {
      throw new AuthorizationDeniedError();
    }
    const request: PopulationReservationAssignmentRequest<Operation> =
      Object.freeze({
        operation,
        executor,
        executorId: actor.id,
        recipientId,
        reservationId,
        originalGrantId,
        target,
        authority,
      });
    const approval = await this.assignments.authorize(request, tx);
    if (
      !approval ||
      !Object.isFrozen(approval) ||
      approval.request !== request ||
      !uuid.test(approval.approverId) ||
      approval.approverId === actor.id ||
      approval.approverId === recipientId ||
      !nonblank(approval.approvalReference) ||
      !nonblank(approval.delegationReference) ||
      !Number.isSafeInteger(approval.expiresAt) ||
      !Number.isFinite(timestamp(new Date(approval.expiresAt)))
    ) {
      throw new AuthorizationDeniedError();
    }
    const recheck = async () => {
      const manager = this.work.manager(tx);
      const approver: { active: boolean }[] = await manager.query(
        `SELECT EXISTS (SELECT 1 FROM iam_principal WHERE id = $1
          AND kind = 'human' AND NOT disabled) AS active`,
        [approval.approverId],
      );
      if (
        approver[0]?.active !== true ||
        (await this.assignments.recheck(approval, tx)) !== true ||
        approval.expiresAt <= (await this.iam.now(tx))
      )
        throw new AuthorizationDeniedError();
    };
    await recheck();
    this.work.registerAuthorization(tx, recheck);
    return approval;
  }
}

interface LockedReservation {
  readonly row: ReservationRow;
  readonly binding: InitialPopulationBinding;
  readonly manager: EntityManager;
  readonly assignmentProvenance: PopulationReservationAssignmentProvenance;
  consumed: boolean;
}

/** Implements only the Member 1 side of the existing Population consumer port. */
export class PostgresInitialPopulationReservation implements InitialPopulationReservation {
  private readonly locked = new WeakMap<
    TransactionContext,
    LockedReservation
  >();

  constructor(
    private readonly work: IdentityUnitOfWork,
    private readonly iam: IdentityStore,
    private readonly authentication: AuthenticationService,
    private readonly policy: PolicyDecision,
    private readonly audit: PopulationReservationAudit,
  ) {}

  async lockAndAuthorize(
    binding: InitialPopulationBinding,
    tx: TransactionContext,
  ): ReturnType<InitialPopulationReservation['lockAndAuthorize']> {
    try {
      const target = captureTarget(binding);
      const actor = this.authentication.actor(binding.principal);
      if (
        !Object.isFrozen(binding) ||
        !uuid.test(binding.reservationId) ||
        actor?.kind !== 'human' ||
        this.locked.has(tx)
      )
        throw new AuthorizationDeniedError();
      if (!this.audit)
        throw new Error('Required reservation Audit unavailable.');
      await this.iam.lock(tx);
      const manager = this.work.manager(tx);
      const row = await lockRow(manager, binding.reservationId);
      if (
        !row ||
        row.state !== 'available' ||
        !matchesTarget(row, target) ||
        row.principal_id !== actor.id ||
        row.actor_id !== actor.id ||
        !activeAt(row, await this.iam.now(tx))
      )
        throw new AuthorizationDeniedError();
      const original = assignmentProvenance(row);
      if (!(await hasBoundGrant(manager, row.id, false)))
        throw new AuthorizationDeniedError();
      if (
        (
          await this.policy.evaluateOriginalGrant(
            citationRequest(target),
            {
              principal: binding.principal,
              transaction: tx,
            },
            row.grant_id,
          )
        ).effect !== 'allow'
      )
        throw new AuthorizationDeniedError();

      const locked = {
        row,
        binding,
        manager,
        assignmentProvenance: original,
        consumed: false,
      };
      this.locked.set(tx, locked);
      this.work.register(tx, async () => {
        if (!locked.consumed) throw new AuthorizationDeniedError();
      });
      return Object.freeze({ status: 'locked', binding });
    } catch (error) {
      this.deny(tx);
      return {
        status:
          error instanceof AuthorizationDeniedError ? 'denied' : 'unavailable',
      };
    }
  }

  async stageConsumption(
    binding: InitialPopulationBinding,
    tx: TransactionContext,
  ): Promise<() => Promise<boolean>> {
    try {
      const locked = this.locked.get(tx);
      if (
        !locked ||
        locked.binding !== binding ||
        locked.consumed ||
        this.work.manager(tx) !== locked.manager
      )
        throw new AuthorizationDeniedError();
      const { row, manager } = locked;
      const actor = this.authentication.actor(binding.principal);
      if (actor?.kind !== 'human' || actor.id !== row.principal_id)
        throw new AuthorizationDeniedError();
      const changed: { id: string }[] = await manager.query(
        `WITH consumed AS (
          UPDATE iam_population_reservation SET state = 'consumed',
            consumed_observation_id = observation_id, consumed_by_xact = pg_current_xact_id()
          WHERE id = $1 AND state = 'available' AND valid_from <= clock_timestamp()
            AND expires_at > clock_timestamp() RETURNING id
        ) SELECT id FROM consumed`,
        [row.id],
      );
      if (changed[0]?.id !== row.id) throw new AuthorizationDeniedError();
      await appendRequiredReservationAudit(
        this.audit,
        {
          operation: 'consumption',
          reservationId: row.id,
          originalGrantId: row.grant_id,
          recipientId: row.principal_id,
          target: captureTarget(binding),
          actor: binding.principal,
          assignmentProvenance: locked.assignmentProvenance,
          reason: 'Consumed by initial Population observation admission.',
        },
        actor.id,
        tx,
      );
      locked.consumed = true;
      return async () => {
        try {
          if (
            this.locked.get(tx) !== locked ||
            this.work.manager(tx) !== manager ||
            !locked.consumed
          )
            throw new AuthorizationDeniedError();
          const result: ReservationRow[] = await manager.query(
            `SELECT ${reservationColumns} FROM iam_population_reservation
             WHERE id = $1 AND state = 'consumed' AND consumed_by_xact = pg_current_xact_id_if_assigned()
               AND consumed_observation_id = observation_id`,
            [row.id],
          );
          const current = result[0];
          if (
            !current ||
            !sameReservation(row, current, binding) ||
            !(await hasBoundGrant(manager, row.id, false)) ||
            !activeAt(current, await this.iam.now(tx))
          )
            throw new AuthorizationDeniedError();
          return true;
        } catch {
          this.deny(tx);
          return false;
        }
      };
    } catch (error) {
      this.deny(tx);
      throw error;
    }
  }

  private deny(tx: TransactionContext): void {
    try {
      this.work.deny(tx);
    } catch {
      // A foreign or closed context has no transaction to poison here.
    }
  }
}
