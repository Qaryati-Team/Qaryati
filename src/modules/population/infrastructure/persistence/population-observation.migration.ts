import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * POP-02 forward migration: initial, append-only Population observations.
 *
 * - One row per independent assertion; there is deliberately no uniqueness on
 *   Village and reference period (D03, PA-12).
 * - `population_count` is exact `numeric` with integer, nonnegative and finite
 *   checks (D08). Reference-period precision, source context, contextual
 *   evidence, definition and coverage are stored exactly as admitted.
 * - D08 is repeated as row-local defence in depth: an unknown period requires
 *   a traceable source with sufficient contextual evidence.
 * - Observations are immutable: UPDATE, DELETE and TRUNCATE are rejected
 *   (SQLSTATE 0A000). Corrections belong to the deferred revision workflow.
 * - The Village foreign key uses ON DELETE/UPDATE RESTRICT; nothing cascades.
 */
const MUTATION_REJECTION_FUNCTION = `
      CREATE FUNCTION reject_population_observation_mutation() RETURNS trigger AS $$
      BEGIN
        RAISE EXCEPTION 'Population observations are append-only; % is rejected.', TG_OP
          USING ERRCODE = '0A000',
            HINT = 'Corrections require the deferred Population revision workflow.';
        RETURN NULL;
      END;
      $$ LANGUAGE plpgsql
    `;

function requireMigrationTransaction(queryRunner: QueryRunner): void {
  if (!queryRunner.isTransactionActive) {
    throw new Error(
      'PopulationObservationPersistence1794780000000 must run inside a migration transaction; do not use migrationsTransactionMode "none".',
    );
  }
}

export class PopulationObservationPersistence1794780000000 implements MigrationInterface {
  name = 'PopulationObservationPersistence1794780000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    requireMigrationTransaction(queryRunner);
    await queryRunner.query(`
      CREATE TABLE population_observation (
        id text CONSTRAINT pk_population_observation PRIMARY KEY,
        village_id text NOT NULL,
        population_count numeric NOT NULL,
        reference_period_state varchar(16) NOT NULL,
        reference_period_value text,
        reference_period_precision varchar(16),
        source_state varchar(16) NOT NULL,
        source_reference text,
        citation_context text,
        contextual_evidence varchar(16) NOT NULL,
        definition text,
        coverage text,
        recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        CONSTRAINT fk_population_observation_village FOREIGN KEY (village_id)
          REFERENCES village(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
        CONSTRAINT ck_population_observation_id CHECK (id ~ '[^[:space:]]'),
        CONSTRAINT ck_population_observation_count CHECK (
          population_count >= 0
          AND population_count < 'Infinity'::numeric
          AND scale(population_count) = 0
        ),
        CONSTRAINT ck_population_observation_period CHECK (
          (
            reference_period_state = 'known'
            /* Explicit IS NOT NULL keeps the CHECK TRUE or FALSE, never NULL. */
            AND reference_period_precision IS NOT NULL
            AND reference_period_value IS NOT NULL
            AND (
              (reference_period_precision = 'year'
                AND reference_period_value ~ '^[0-9]{4}$')
              OR (reference_period_precision = 'month'
                AND reference_period_value ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')
              OR (reference_period_precision = 'day'
                /* Calendar validity mirrors the domain: month lengths and the
                   Gregorian leap-year rule, with no date parsing. CASE ensures
                   the integer casts run only after the shape has matched. */
                AND CASE
                  WHEN reference_period_value ~ '^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'
                  THEN substr(reference_period_value, 9, 2)::int <=
                    CASE substr(reference_period_value, 6, 2)::int
                      WHEN 2 THEN CASE
                        WHEN substr(reference_period_value, 1, 4)::int % 400 = 0
                          OR (substr(reference_period_value, 1, 4)::int % 4 = 0
                            AND substr(reference_period_value, 1, 4)::int % 100 <> 0)
                        THEN 29
                        ELSE 28
                      END
                      WHEN 4 THEN 30
                      WHEN 6 THEN 30
                      WHEN 9 THEN 30
                      WHEN 11 THEN 30
                      ELSE 31
                    END
                  ELSE false
                END)
            )
          ) OR (
            reference_period_state = 'unknown'
            AND reference_period_value IS NULL
            AND reference_period_precision IS NULL
          )
        ),
        CONSTRAINT ck_population_observation_source CHECK (
          (
            source_state = 'traceable'
            /* Explicit IS NOT NULL keeps the CHECK TRUE or FALSE, never NULL. */
            AND source_reference IS NOT NULL
            AND citation_context IS NOT NULL
            AND source_reference ~ '[^[:space:]]'
            AND citation_context ~ '[^[:space:]]'
          ) OR (
            source_state = 'unknown'
            AND source_reference IS NULL
            AND citation_context IS NULL
          )
        ),
        CONSTRAINT ck_population_observation_evidence CHECK (
          contextual_evidence IN ('sufficient', 'insufficient')
        ),
        CONSTRAINT ck_population_observation_d08 CHECK (
          reference_period_state = 'known'
          OR (source_state = 'traceable' AND contextual_evidence = 'sufficient')
        ),
        CONSTRAINT ck_population_observation_definition CHECK (
          definition IS NULL OR definition ~ '[^[:space:]]'
        ),
        CONSTRAINT ck_population_observation_coverage CHECK (
          coverage IS NULL OR coverage ~ '[^[:space:]]'
        )
      )
    `);
    await queryRunner.query(
      'CREATE INDEX population_observation_village_idx ON population_observation (village_id)',
    );
    await queryRunner.query(MUTATION_REJECTION_FUNCTION);
    await queryRunner.query(`
      CREATE TRIGGER trg_population_observation_immutable
      BEFORE UPDATE OR DELETE ON population_observation
      FOR EACH ROW EXECUTE FUNCTION reject_population_observation_mutation()
    `);
    await queryRunner.query(`
      CREATE TRIGGER trg_population_observation_reject_truncate
      BEFORE TRUNCATE ON population_observation
      FOR EACH STATEMENT EXECUTE FUNCTION reject_population_observation_mutation()
    `);
  }

  /** Reversible only while empty: historical evidence is never destroyed. */
  async down(queryRunner: QueryRunner): Promise<void> {
    requireMigrationTransaction(queryRunner);
    await queryRunner.query(
      'LOCK TABLE population_observation IN ACCESS EXCLUSIVE MODE',
    );
    await queryRunner.query(`
      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM population_observation) THEN
          RAISE EXCEPTION 'Population observations exist; reversing PopulationObservationPersistence1794780000000 would destroy historical evidence.'
            USING ERRCODE = '55000';
        END IF;
      END
      $$
    `);
    await queryRunner.query('DROP TABLE population_observation');
    await queryRunner.query(
      'DROP FUNCTION reject_population_observation_mutation()',
    );
  }
}
