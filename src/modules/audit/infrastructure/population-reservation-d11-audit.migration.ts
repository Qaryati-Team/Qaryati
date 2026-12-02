import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Isolated, forward-only Member 4 reservation lifecycle D11 storage.
 * Requires PopulationReservation1795900000000; NEVER runtime registered.
 */
export class PopulationReservationD11Audit1795920000000 implements MigrationInterface {
  readonly name = 'PopulationReservationD11Audit1795920000000';

  async up(runner: QueryRunner): Promise<void> {
    if (!runner.isTransactionActive)
      throw new Error('Reservation D11 migration requires a transaction.');
    // A distinct operation-owned authorization receipt must already exist
    // before the D11 revocation event is appended. The Audit adapter does
    // NOT write this receipt: the independently appointed assignment authority
    // participating in the SAME transaction owns its creation.
    await runner.query(`
      CREATE TABLE population_reservation_d11_revocation_approval (
        reservation_id uuid PRIMARY KEY REFERENCES iam_population_reservation(id)
          ON DELETE RESTRICT ON UPDATE RESTRICT,
        original_grant_id uuid NOT NULL REFERENCES iam_authority(id)
          ON DELETE RESTRICT ON UPDATE RESTRICT,
        recipient_id uuid NOT NULL REFERENCES iam_principal(id)
          ON DELETE RESTRICT ON UPDATE RESTRICT,
        executor_id uuid NOT NULL REFERENCES iam_principal(id)
          ON DELETE RESTRICT ON UPDATE RESTRICT,
        approver_id uuid NOT NULL REFERENCES iam_principal(id)
          ON DELETE RESTRICT ON UPDATE RESTRICT,
        approval_ref text NOT NULL CHECK (approval_ref ~ '[^[:space:]]'),
        delegation_ref text NOT NULL CHECK (delegation_ref ~ '[^[:space:]]'),
        approval_expires_at timestamptz NOT NULL
          CHECK (isfinite(approval_expires_at)),
        authorized_xact xid8 NOT NULL DEFAULT pg_current_xact_id(),
        CHECK (executor_id <> recipient_id AND approver_id <> executor_id
          AND approver_id <> recipient_id)
      )
    `);
    await runner.query(`
      CREATE FUNCTION population_reservation_d11_validate_revocation_proof()
      RETURNS trigger LANGUAGE plpgsql AS $reservation_d11$
      BEGIN
        IF NEW.authorized_xact <> pg_current_xact_id() OR NOT EXISTS (
          SELECT 1 FROM iam_population_reservation r
          JOIN iam_authority g ON g.id = r.grant_id
          JOIN iam_principal a ON a.id = NEW.approver_id
          WHERE r.id = NEW.reservation_id
            AND r.grant_id = NEW.original_grant_id
            AND r.principal_id = NEW.recipient_id
            AND r.state = 'available' AND g.revoked = false
            AND NEW.executor_id <> r.principal_id
            AND NEW.approval_ref <> r.approval_ref
            AND NEW.approval_expires_at > clock_timestamp()
            AND a.kind = 'human' AND NOT a.disabled
        ) THEN
          RAISE EXCEPTION 'Unbound reservation revocation authorization'
            USING ERRCODE = '23503';
        END IF;
        RETURN NEW;
      END $reservation_d11$
    `);
    await runner.query(`
      CREATE TRIGGER population_reservation_d11_revocation_proof_insert
      BEFORE INSERT ON population_reservation_d11_revocation_approval
      FOR EACH ROW EXECUTE FUNCTION population_reservation_d11_validate_revocation_proof()
    `);
    await runner.query(`
      CREATE FUNCTION population_reservation_d11_immutable_revocation_proof()
      RETURNS trigger LANGUAGE plpgsql AS $reservation_d11$
      BEGIN
        RAISE EXCEPTION 'Reservation revocation authorization is immutable'
          USING ERRCODE = '55000';
      END $reservation_d11$
    `);
    await runner.query(`
      CREATE TRIGGER population_reservation_d11_revocation_proof_no_mutation
      BEFORE UPDATE OR DELETE ON population_reservation_d11_revocation_approval
      FOR EACH ROW EXECUTE FUNCTION population_reservation_d11_immutable_revocation_proof()
    `);
    await runner.query(`
      CREATE TRIGGER population_reservation_d11_revocation_proof_no_truncate
      BEFORE TRUNCATE ON population_reservation_d11_revocation_approval
      FOR EACH STATEMENT EXECUTE FUNCTION population_reservation_d11_immutable_revocation_proof()
    `);
    await runner.query(`
      CREATE TABLE population_reservation_d11_audit_event (
        id uuid PRIMARY KEY,
        action varchar(64) NOT NULL CHECK (action IN (
          'PopulationReservationGrantAssigned',
          'PopulationReservationIssued',
          'PopulationReservationRevoked',
          'PopulationReservationConsumed'
        )),
        reservation_id uuid NOT NULL REFERENCES iam_population_reservation(id)
          ON DELETE RESTRICT ON UPDATE RESTRICT,
        original_grant_id uuid NOT NULL REFERENCES iam_authority(id)
          ON DELETE RESTRICT ON UPDATE RESTRICT,
        recipient_id uuid NOT NULL REFERENCES iam_principal(id)
          ON DELETE RESTRICT ON UPDATE RESTRICT,
        actor_id uuid NOT NULL REFERENCES iam_principal(id)
          ON DELETE RESTRICT ON UPDATE RESTRICT,
        original_executor_id uuid NOT NULL REFERENCES iam_principal(id)
          ON DELETE RESTRICT ON UPDATE RESTRICT,
        original_approver_id uuid NOT NULL REFERENCES iam_principal(id)
          ON DELETE RESTRICT ON UPDATE RESTRICT,
        original_approval_ref text NOT NULL CHECK (original_approval_ref ~ '[^[:space:]]'),
        original_delegation_ref text NOT NULL CHECK (original_delegation_ref ~ '[^[:space:]]'),
        original_approval_expires_at timestamptz NOT NULL,
        operation_approver_id uuid REFERENCES iam_principal(id)
          ON DELETE RESTRICT ON UPDATE RESTRICT,
        operation_approval_ref text,
        operation_delegation_ref text,
        operation_approval_expires_at timestamptz,
        consumed_observation_id text REFERENCES population_observation(id)
          ON DELETE RESTRICT ON UPDATE RESTRICT,
        reason text NOT NULL CHECK (reason ~ '[^[:space:]]'),
        occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        CONSTRAINT uq_reservation_d11_action UNIQUE (reservation_id, action),
        CONSTRAINT ck_reservation_d11_shape CHECK (
          (
            action = 'PopulationReservationConsumed'
            AND actor_id = recipient_id
            AND consumed_observation_id IS NOT NULL
            AND operation_approver_id IS NULL AND operation_approval_ref IS NULL
            AND operation_delegation_ref IS NULL
            AND operation_approval_expires_at IS NULL
          ) OR (
            action <> 'PopulationReservationConsumed'
            AND actor_id <> recipient_id
            AND consumed_observation_id IS NULL
            AND operation_approver_id IS NOT NULL
            AND operation_approver_id <> actor_id
            AND operation_approver_id <> recipient_id
            AND operation_approval_ref IS NOT NULL
            AND operation_delegation_ref IS NOT NULL
            AND operation_approval_expires_at IS NOT NULL
            AND operation_approval_ref ~ '[^[:space:]]'
            AND operation_delegation_ref ~ '[^[:space:]]'
            AND isfinite(operation_approval_expires_at)
          )
        ),
        CHECK (isfinite(original_approval_expires_at))
      )
    `);
    await runner.query(`
      CREATE FUNCTION population_reservation_d11_guard()
      RETURNS trigger LANGUAGE plpgsql AS $reservation_d11$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM iam_population_reservation r
          JOIN iam_authority g ON g.id = r.grant_id
          WHERE r.id = NEW.reservation_id
            AND r.grant_id = NEW.original_grant_id
            AND r.principal_id = NEW.recipient_id
            AND r.actor_id = NEW.recipient_id
            AND r.assigned_by = NEW.original_executor_id
            AND r.approved_by = NEW.original_approver_id
            AND r.approval_ref = NEW.original_approval_ref
            AND r.delegation_ref = NEW.original_delegation_ref
            AND r.approval_expires_at = NEW.original_approval_expires_at
            AND g.approval = jsonb_build_object(
              'approver', r.approved_by, 'executor', r.assigned_by,
              'recipient', r.principal_id, 'evidence', r.approval_ref,
              'delegation', r.delegation_ref,
              'expiresAt', EXTRACT(epoch FROM r.approval_expires_at) * 1000
            )
            AND (
              (NEW.action IN (
                'PopulationReservationGrantAssigned','PopulationReservationIssued'
               ) AND r.state = 'available' AND NEW.actor_id = r.assigned_by
                 AND NEW.operation_approver_id = r.approved_by
                 AND NEW.operation_approval_ref = r.approval_ref
                 AND NEW.operation_delegation_ref = r.delegation_ref
                 AND NEW.operation_approval_expires_at = r.approval_expires_at)
              OR (NEW.action = 'PopulationReservationRevoked'
                  AND r.state = 'revoked'
                  AND g.revoked = true
                  AND EXISTS (
                    SELECT 1 FROM population_reservation_d11_revocation_approval a
                    WHERE a.reservation_id = r.id
                      AND a.original_grant_id = r.grant_id
                      AND a.recipient_id = r.principal_id
                      AND a.executor_id = NEW.actor_id
                      AND a.approver_id = NEW.operation_approver_id
                      AND a.approval_ref = NEW.operation_approval_ref
                      AND a.delegation_ref = NEW.operation_delegation_ref
                      AND a.approval_expires_at = NEW.operation_approval_expires_at
                      AND a.approval_ref <> r.approval_ref
                      AND a.authorized_xact = pg_current_xact_id()
                  ))
              OR (NEW.action = 'PopulationReservationConsumed'
                  AND r.state = 'consumed'
                  AND r.consumed_observation_id = NEW.consumed_observation_id
                  AND r.consumed_by_xact = pg_current_xact_id())
            )
        ) THEN
          RAISE EXCEPTION 'Reservation D11 target/provenance mismatch'
            USING ERRCODE = '23503';
        END IF;
        NEW.occurred_at := clock_timestamp();
        RETURN NEW;
      END $reservation_d11$
    `);
    await runner.query(`
      CREATE TRIGGER population_reservation_d11_validate
      BEFORE INSERT ON population_reservation_d11_audit_event
      FOR EACH ROW EXECUTE FUNCTION population_reservation_d11_guard()
    `);
    await runner.query(`
      CREATE FUNCTION population_reservation_d11_immutable()
      RETURNS trigger LANGUAGE plpgsql AS $reservation_d11$
      BEGIN
        RAISE EXCEPTION 'Reservation D11 evidence is append-only'
          USING ERRCODE = '55000';
      END $reservation_d11$
    `);
    await runner.query(`
      CREATE TRIGGER population_reservation_d11_no_update_delete
      BEFORE UPDATE OR DELETE ON population_reservation_d11_audit_event
      FOR EACH ROW EXECUTE FUNCTION population_reservation_d11_immutable()
    `);
    await runner.query(`
      CREATE TRIGGER population_reservation_d11_no_truncate
      BEFORE TRUNCATE ON population_reservation_d11_audit_event
      FOR EACH STATEMENT EXECUTE FUNCTION population_reservation_d11_immutable()
    `);
  }

  async down(): Promise<void> {
    throw new Error(
      'Reservation D11 evidence requires a separately reviewed retention migration.',
    );
  }
}
