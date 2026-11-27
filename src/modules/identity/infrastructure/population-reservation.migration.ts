import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Explicit isolated migration. Owning runtime migration lists do not include it. */
export class PopulationReservation1795900000000 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    if (!runner.isTransactionActive)
      throw new Error('Reservation migration requires a transaction.');
    await runner.query(`
      CREATE TABLE iam_population_reservation (
        id uuid PRIMARY KEY,
        principal_id uuid NOT NULL REFERENCES iam_principal(id) ON DELETE RESTRICT,
        actor_id uuid NOT NULL REFERENCES iam_principal(id) ON DELETE RESTRICT,
        village_id text NOT NULL REFERENCES village(id) ON DELETE RESTRICT,
        source_id text NOT NULL REFERENCES information_source(id) ON DELETE RESTRICT,
        observation_id text NOT NULL UNIQUE CHECK (btrim(observation_id) <> ''),
        grant_id uuid NOT NULL UNIQUE REFERENCES iam_authority(id) ON DELETE RESTRICT,
        purpose text NOT NULL CHECK (purpose = 'initial-population-admission'),
        assigned_by uuid NOT NULL REFERENCES iam_principal(id) ON DELETE RESTRICT,
        approved_by uuid NOT NULL REFERENCES iam_principal(id) ON DELETE RESTRICT,
        approval_ref text NOT NULL CHECK (btrim(approval_ref) <> ''),
        delegation_ref text NOT NULL CHECK (btrim(delegation_ref) <> ''),
        issued_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        valid_from timestamptz NOT NULL,
        expires_at timestamptz NOT NULL,
        state text NOT NULL DEFAULT 'available',
        changed_at timestamptz,
        consumed_observation_id text REFERENCES population_observation(id) ON DELETE RESTRICT,
        consumed_by_xact xid8,
        CHECK (principal_id = actor_id AND assigned_by <> principal_id
          AND approved_by <> assigned_by AND approved_by <> principal_id),
        CHECK (isfinite(valid_from) AND isfinite(expires_at)
          AND valid_from <= issued_at AND issued_at < expires_at),
        CHECK (
          (state = 'available' AND changed_at IS NULL
            AND consumed_observation_id IS NULL AND consumed_by_xact IS NULL)
          OR (state = 'revoked' AND changed_at IS NOT NULL
            AND consumed_observation_id IS NULL AND consumed_by_xact IS NULL)
          OR (state = 'consumed' AND changed_at IS NOT NULL
            AND consumed_observation_id IS NOT NULL AND consumed_observation_id = observation_id
            AND consumed_by_xact IS NOT NULL)
        )
      );

      CREATE FUNCTION iam_guard_population_reservation() RETURNS trigger
      LANGUAGE plpgsql AS $$
      BEGIN
        IF TG_OP = 'INSERT' THEN
          IF NEW.state = 'available'
            AND NOT EXISTS (SELECT 1 FROM population_observation p WHERE p.id = NEW.observation_id)
            AND EXISTS (
              SELECT 1 FROM iam_authority a WHERE a.id = NEW.grant_id
                AND a."principalId" = NEW.principal_id AND a.revoked = false
                AND a.responsibility = 'Contributor' AND a.operation = 'Maintain Source Attribution'
                AND a.permission = 'W' AND a."informationType" = 'Source Attribution'
                AND a."validFrom" <= NEW.valid_from AND a."expiresAt" >= NEW.expires_at
                AND a.scope = jsonb_build_object('kind','object', 'objectType','population-observation',
                  'objectId',NEW.observation_id, 'villageId',NEW.village_id)
            ) THEN RETURN NEW;
          END IF;
        ELSIF TG_OP = 'UPDATE' THEN
          IF OLD.state = 'available'
            AND (to_jsonb(NEW) - ARRAY['state','changed_at','consumed_observation_id','consumed_by_xact'])
              = (to_jsonb(OLD) - ARRAY['state','changed_at','consumed_observation_id','consumed_by_xact'])
          THEN
            NEW.changed_at := clock_timestamp();
            IF NEW.state = 'revoked' AND EXISTS (
              SELECT 1 FROM iam_authority a WHERE a.id = OLD.grant_id
                AND a.revoked = true FOR SHARE
            ) THEN RETURN NEW; END IF;
            IF NEW.state = 'consumed' AND NEW.changed_at >= OLD.valid_from
              AND NEW.changed_at < OLD.expires_at
              AND NEW.consumed_by_xact = pg_current_xact_id()
              AND EXISTS (
                SELECT 1 FROM population_observation p
                WHERE p.id = OLD.observation_id AND p.village_id = OLD.village_id
                  AND p.xmin = pg_current_xact_id()::xid
              ) THEN RETURN NEW;
            END IF;
          END IF;
        END IF;
        RAISE EXCEPTION 'Protected Population reservation transition denied' USING ERRCODE = '55000';
      END;
      $$;

      CREATE TRIGGER iam_population_reservation_guard
        BEFORE INSERT OR UPDATE OR DELETE ON iam_population_reservation
        FOR EACH ROW EXECUTE FUNCTION iam_guard_population_reservation();
      CREATE TRIGGER iam_population_reservation_no_truncate
        BEFORE TRUNCATE ON iam_population_reservation
        FOR EACH STATEMENT EXECUTE FUNCTION iam_guard_population_reservation();

      CREATE FUNCTION iam_lock_population_observation_id(target text) RETURNS void
      LANGUAGE sql AS $$
        SELECT pg_advisory_xact_lock(hashtextextended(target, 1795900000000));
      $$;

      CREATE FUNCTION iam_lock_population_observation_insert() RETURNS trigger
      LANGUAGE plpgsql AS $$
      BEGIN
        PERFORM iam_lock_population_observation_id(NEW.id);
        RETURN NEW;
      END;
      $$;
      CREATE TRIGGER iam_population_observation_insert_lock
        BEFORE INSERT ON population_observation
        FOR EACH ROW EXECUTE FUNCTION iam_lock_population_observation_insert();

      CREATE FUNCTION iam_check_population_observation_reservation() RETURNS trigger
      LANGUAGE plpgsql AS $$
      BEGIN
        IF EXISTS (
          SELECT 1 FROM iam_population_reservation r WHERE r.observation_id = NEW.id
            AND (r.state <> 'consumed' OR r.village_id <> NEW.village_id
              OR r.consumed_by_xact IS DISTINCT FROM pg_current_xact_id())
        ) THEN
          RAISE EXCEPTION 'Reserved Population observation requires owning consumption'
            USING ERRCODE = '55000';
        END IF;
        RETURN NEW;
      END;
      $$;
      CREATE CONSTRAINT TRIGGER iam_population_observation_requires_consumption
        AFTER INSERT ON population_observation DEFERRABLE INITIALLY DEFERRED
        FOR EACH ROW EXECUTE FUNCTION iam_check_population_observation_reservation();
    `);
  }

  async down(): Promise<void> {
    throw new Error(
      'Population reservation rollback requires a reviewed retention migration.',
    );
  }
}
