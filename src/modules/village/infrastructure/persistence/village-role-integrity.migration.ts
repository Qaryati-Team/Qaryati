import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Forward-only remediation of VillagePersistence1794750000000, which is
 * already merged and may already be applied. It must never be edited in place.
 *
 * - Every persisted Village name must keep at least one role at commit,
 *   including names inserted, updated or deleted through `village_name`.
 * - Village writes are accepted only under READ COMMITTED or SERIALIZABLE.
 *   REPEATABLE READ is rejected (SQLSTATE 0A000) because its transaction
 *   snapshot cannot observe a concurrent committed role deletion, so two
 *   transactions could each leave the other's assumption broken.
 * - TRUNCATE is rejected on every Village persistence table because it fires
 *   no row-level triggers and would bypass the deferred integrity checks.
 *
 * Atomicity: `up()` and `down()` refuse to run outside a transaction. The
 * project's runtime and CLI default (`migrationsTransactionMode` unset, so
 * TypeORM uses "all") supplies one. `up()` locks every Village table in
 * parent-first order before its preflight, so no writer can commit a roleless
 * name between the preflight and the trigger installation. The locks are held
 * until the migration transaction commits or rolls back.
 */
const VILLAGE_TABLES = Object.freeze([
  'village',
  'village_name',
  'village_name_role',
  'village_identity_fact',
  'village_administrative_affiliation',
  'village_geographic_proximity',
  'village_geographic_proximity_place',
]);

const PREFLIGHT_ROLELESS_NAMES = `
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1
          FROM village_name AS name
          WHERE NOT EXISTS (
            SELECT 1
            FROM village_name_role AS role
            WHERE role.village_id = name.village_id
              AND role.name_ordinal = name.name_ordinal
          )
        ) THEN
          RAISE EXCEPTION 'Existing Village names without roles must be remediated before applying VillageNameRoleIntegrity1794760000000.'
            USING ERRCODE = '23514', CONSTRAINT = 'village_name_requires_role';
        END IF;
      END
      $$
    `;

const GUARDED_INTEGRITY_FUNCTION = `
      CREATE OR REPLACE FUNCTION assert_village_persistence_complete() RETURNS trigger AS $$
      DECLARE
        target_village_id text;
        new_village_id text;
        old_village_id text;
        proximity_state text;
      BEGIN
        IF current_setting('transaction_isolation') = 'repeatable read' THEN
          RAISE EXCEPTION 'Village writes require READ COMMITTED or SERIALIZABLE isolation.'
            USING ERRCODE = '0A000',
              HINT = 'REPEATABLE READ cannot guarantee Village aggregate integrity under concurrent writes.';
        END IF;

        IF TG_OP <> 'DELETE' THEN
          new_village_id := COALESCE(to_jsonb(NEW)->>'village_id', to_jsonb(NEW)->>'id');
        END IF;

        IF TG_OP <> 'INSERT' THEN
          old_village_id := COALESCE(to_jsonb(OLD)->>'village_id', to_jsonb(OLD)->>'id');
        END IF;

        FOR target_village_id IN
          SELECT DISTINCT affected.village_id
          FROM unnest(ARRAY[new_village_id, old_village_id]) AS affected(village_id)
          WHERE affected.village_id IS NOT NULL
          ORDER BY affected.village_id
        LOOP
          PERFORM 1 FROM village WHERE id = target_village_id FOR UPDATE;
          IF NOT FOUND THEN
            CONTINUE;
          END IF;

          IF NOT EXISTS (
            SELECT 1
            FROM village_name_role
            WHERE village_id = target_village_id AND role_code = 'current-common'
          ) THEN
            RAISE EXCEPTION 'Village requires a current/common name role.' USING ERRCODE = '23514';
          END IF;

          IF EXISTS (
            SELECT 1
            FROM village_name AS name
            WHERE name.village_id = target_village_id
              AND NOT EXISTS (
                SELECT 1
                FROM village_name_role AS role
                WHERE role.village_id = name.village_id
                  AND role.name_ordinal = name.name_ordinal
              )
          ) THEN
            RAISE EXCEPTION 'Every Village name requires at least one role.'
              USING ERRCODE = '23514', CONSTRAINT = 'village_name_requires_role';
          END IF;

          IF NOT EXISTS (
            SELECT 1 FROM village_identity_fact WHERE village_id = target_village_id
          ) THEN
            RAISE EXCEPTION 'Village requires resolved identity facts.' USING ERRCODE = '23514';
          END IF;

          IF NOT EXISTS (
            SELECT 1 FROM village_administrative_affiliation WHERE village_id = target_village_id
          ) OR NOT EXISTS (
            SELECT 1 FROM village_geographic_proximity WHERE village_id = target_village_id
          ) THEN
            RAISE EXCEPTION 'Village requires explicit geography states.' USING ERRCODE = '23514';
          END IF;

          SELECT knowledge_state INTO proximity_state
          FROM village_geographic_proximity
          WHERE village_id = target_village_id;

          IF proximity_state IN ('known', 'not-verified') AND NOT EXISTS (
            SELECT 1 FROM village_geographic_proximity_place WHERE village_id = target_village_id
          ) THEN
            RAISE EXCEPTION 'Known or not-verified proximity requires a place.' USING ERRCODE = '23514';
          END IF;

          IF proximity_state IN ('unknown', 'not-applicable') AND EXISTS (
            SELECT 1 FROM village_geographic_proximity_place WHERE village_id = target_village_id
          ) THEN
            RAISE EXCEPTION 'Unknown or not-applicable proximity cannot contain places.' USING ERRCODE = '23514';
          END IF;
        END LOOP;

        IF TG_OP = 'DELETE' THEN
          RETURN OLD;
        END IF;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql
    `;

/** Exact function body created by VillagePersistence1794750000000. */
const PREVIOUS_INTEGRITY_FUNCTION = `
      CREATE OR REPLACE FUNCTION assert_village_persistence_complete() RETURNS trigger AS $$
      DECLARE
        target_village_id text;
        new_village_id text;
        old_village_id text;
        proximity_state text;
      BEGIN
        IF TG_OP <> 'DELETE' THEN
          new_village_id := COALESCE(to_jsonb(NEW)->>'village_id', to_jsonb(NEW)->>'id');
        END IF;

        IF TG_OP <> 'INSERT' THEN
          old_village_id := COALESCE(to_jsonb(OLD)->>'village_id', to_jsonb(OLD)->>'id');
        END IF;

        FOR target_village_id IN
          SELECT DISTINCT affected.village_id
          FROM unnest(ARRAY[new_village_id, old_village_id]) AS affected(village_id)
          WHERE affected.village_id IS NOT NULL
          ORDER BY affected.village_id
        LOOP
          PERFORM 1 FROM village WHERE id = target_village_id FOR UPDATE;
          IF NOT FOUND THEN
            CONTINUE;
          END IF;

          IF NOT EXISTS (
            SELECT 1
            FROM village_name_role
            WHERE village_id = target_village_id AND role_code = 'current-common'
          ) THEN
            RAISE EXCEPTION 'Village requires a current/common name role.' USING ERRCODE = '23514';
          END IF;

          IF NOT EXISTS (
            SELECT 1 FROM village_identity_fact WHERE village_id = target_village_id
          ) THEN
            RAISE EXCEPTION 'Village requires resolved identity facts.' USING ERRCODE = '23514';
          END IF;

          IF NOT EXISTS (
            SELECT 1 FROM village_administrative_affiliation WHERE village_id = target_village_id
          ) OR NOT EXISTS (
            SELECT 1 FROM village_geographic_proximity WHERE village_id = target_village_id
          ) THEN
            RAISE EXCEPTION 'Village requires explicit geography states.' USING ERRCODE = '23514';
          END IF;

          SELECT knowledge_state INTO proximity_state
          FROM village_geographic_proximity
          WHERE village_id = target_village_id;

          IF proximity_state IN ('known', 'not-verified') AND NOT EXISTS (
            SELECT 1 FROM village_geographic_proximity_place WHERE village_id = target_village_id
          ) THEN
            RAISE EXCEPTION 'Known or not-verified proximity requires a place.' USING ERRCODE = '23514';
          END IF;

          IF proximity_state IN ('unknown', 'not-applicable') AND EXISTS (
            SELECT 1 FROM village_geographic_proximity_place WHERE village_id = target_village_id
          ) THEN
            RAISE EXCEPTION 'Unknown or not-applicable proximity cannot contain places.' USING ERRCODE = '23514';
          END IF;
        END LOOP;

        IF TG_OP = 'DELETE' THEN
          RETURN OLD;
        END IF;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql
    `;

const TRUNCATE_REJECTION_FUNCTION = `
      CREATE FUNCTION reject_village_persistence_truncate() RETURNS trigger AS $$
      BEGIN
        RAISE EXCEPTION 'TRUNCATE bypasses Village aggregate integrity checks.'
          USING ERRCODE = '0A000',
            HINT = 'Use row-level DELETE statements or reverse the Village migrations.';
        RETURN NULL;
      END;
      $$ LANGUAGE plpgsql
    `;

/**
 * SHARE ROW EXCLUSIVE blocks every concurrent INSERT/UPDATE/DELETE (ROW
 * EXCLUSIVE) while still allowing plain reads. It is also the mode CREATE
 * TRIGGER needs, so `up()` never upgrades a lock mid-migration.
 */
const LOCK_FOR_UPGRADE = `LOCK TABLE ${VILLAGE_TABLES.join(', ')} IN SHARE ROW EXCLUSIVE MODE`;
/** DROP TRIGGER requires ACCESS EXCLUSIVE; take it up front in the same order. */
const LOCK_FOR_DOWNGRADE = `LOCK TABLE ${VILLAGE_TABLES.join(', ')} IN ACCESS EXCLUSIVE MODE`;

function requireMigrationTransaction(queryRunner: QueryRunner): void {
  if (!queryRunner.isTransactionActive) {
    throw new Error(
      'VillageNameRoleIntegrity1794760000000 must run inside a migration transaction; do not use migrationsTransactionMode "none".',
    );
  }
}

export class VillageNameRoleIntegrity1794760000000 implements MigrationInterface {
  name = 'VillageNameRoleIntegrity1794760000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    requireMigrationTransaction(queryRunner);
    await queryRunner.query(LOCK_FOR_UPGRADE);
    await queryRunner.query(PREFLIGHT_ROLELESS_NAMES);
    await queryRunner.query(GUARDED_INTEGRITY_FUNCTION);
    await queryRunner.query(`
      CREATE CONSTRAINT TRIGGER trg_village_name_persistence_complete
      AFTER INSERT OR UPDATE OR DELETE ON village_name
      DEFERRABLE INITIALLY DEFERRED
      FOR EACH ROW EXECUTE FUNCTION assert_village_persistence_complete()
    `);
    await queryRunner.query(TRUNCATE_REJECTION_FUNCTION);
    for (const table of VILLAGE_TABLES) {
      await queryRunner.query(`
        CREATE TRIGGER trg_${table}_reject_truncate
        BEFORE TRUNCATE ON ${table}
        FOR EACH STATEMENT EXECUTE FUNCTION reject_village_persistence_truncate()
      `);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    requireMigrationTransaction(queryRunner);
    await queryRunner.query(LOCK_FOR_DOWNGRADE);
    for (const table of [...VILLAGE_TABLES].reverse()) {
      await queryRunner.query(
        `DROP TRIGGER trg_${table}_reject_truncate ON ${table}`,
      );
    }
    await queryRunner.query(
      'DROP FUNCTION reject_village_persistence_truncate()',
    );
    await queryRunner.query(
      'DROP TRIGGER trg_village_name_persistence_complete ON village_name',
    );
    await queryRunner.query(PREVIOUS_INTEGRITY_FUNCTION);
  }
}
