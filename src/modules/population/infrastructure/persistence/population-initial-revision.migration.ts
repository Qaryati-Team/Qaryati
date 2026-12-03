import { MigrationInterface, QueryRunner } from 'typeorm';
import { PopulationRevision } from '../../domain';
import type { PopulationObservationRow } from './population-observation.entities';
import { PopulationObservationMapper } from './population-observation.mapper';

const meaningColumns = `
  village_id, population_count, reference_period_state, reference_period_value,
  reference_period_precision, source_state, source_reference, citation_context,
  contextual_evidence, definition, coverage, recorded_at
`;

function requireTransaction(runner: QueryRunner): void {
  if (!runner.isTransactionActive) {
    throw new Error(
      'Population revision persistence requires a migration transaction.',
    );
  }
}

export class PopulationInitialRevision1800000000000 implements MigrationInterface {
  name = 'PopulationInitialRevision1800000000000';

  async up(runner: QueryRunner): Promise<void> {
    requireTransaction(runner);
    // Serialize backfill and trigger installation against observation inserts.
    await runner.query(
      'LOCK TABLE population_observation IN SHARE ROW EXCLUSIVE MODE',
    );
    const observations = (await runner.query(`
      SELECT id, village_id AS "villageId", population_count::text AS "populationCount",
        reference_period_state AS "referencePeriodState",
        reference_period_value AS "referencePeriodValue",
        reference_period_precision AS "referencePeriodPrecision",
        source_state AS "sourceState", source_reference AS "sourceReference",
        citation_context AS "citationContext", contextual_evidence AS "contextualEvidence",
        definition, coverage
      FROM population_observation
    `)) as PopulationObservationRow[];
    for (const row of observations) {
      const initial = PopulationRevision.initial(
        PopulationObservationMapper.toDomain(row),
      );
      const meaning = PopulationObservationMapper.toRow(initial.observation);
      if (
        Object.entries(meaning).some(
          ([key, value]) =>
            row[key as keyof PopulationObservationRow] !== value,
        )
      ) {
        throw new Error(
          'Stored Population observation cannot be backfilled exactly.',
        );
      }
    }

    // Retain the existing meaning checks. Copy timestamps in SQL at full precision.
    await runner.query(`
      CREATE TABLE population_revision (
        LIKE population_observation INCLUDING CONSTRAINTS,
        revision_number integer NOT NULL,
        CONSTRAINT pk_population_revision PRIMARY KEY (id, revision_number),
        CONSTRAINT fk_population_revision_observation FOREIGN KEY (id)
          REFERENCES population_observation(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
        CONSTRAINT ck_population_revision_initial CHECK (revision_number = 1),
        CONSTRAINT ck_population_revision_recorded_at CHECK (
          recorded_at >= TIMESTAMPTZ '0001-01-01 00:00:00Z'
          AND recorded_at < TIMESTAMPTZ '10000-01-01 00:00:00Z'
        )
      )
    `);
    await runner.query(
      'ALTER TABLE population_revision RENAME COLUMN id TO observation_id',
    );
    await runner.query(`
      CREATE TABLE population_revision_head (
        observation_id text CONSTRAINT pk_population_revision_head PRIMARY KEY,
        revision_number integer NOT NULL,
        CONSTRAINT fk_population_revision_head_revision
          FOREIGN KEY (observation_id, revision_number)
          REFERENCES population_revision(observation_id, revision_number)
          ON UPDATE RESTRICT ON DELETE RESTRICT
      )
    `);
    await runner.query(`
      INSERT INTO population_revision (observation_id, ${meaningColumns}, revision_number)
      SELECT id, ${meaningColumns}, 1 FROM population_observation
    `);
    await runner.query(`
      INSERT INTO population_revision_head (observation_id, revision_number)
      SELECT observation_id, revision_number FROM population_revision
    `);
    await runner.query(`
      CREATE FUNCTION initialize_population_revision() RETURNS trigger AS $$
      BEGIN
        EXECUTE format(
          'INSERT INTO %I.population_revision (observation_id, ${meaningColumns}, revision_number)
           SELECT id, ${meaningColumns}, 1 FROM (SELECT ($1).*) AS observation',
          TG_TABLE_SCHEMA
        ) USING NEW;
        EXECUTE format(
          'INSERT INTO %I.population_revision_head (observation_id, revision_number) VALUES ($1, 1)',
          TG_TABLE_SCHEMA
        ) USING NEW.id;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql
    `);
    await runner.query(`
      CREATE TRIGGER trg_population_observation_initial_revision
      AFTER INSERT ON population_observation
      FOR EACH ROW EXECUTE FUNCTION initialize_population_revision()
    `);
    await runner.query(`
      CREATE FUNCTION reject_population_revision_mutation() RETURNS trigger AS $$
      BEGIN
        RAISE EXCEPTION 'Population revision and initial head are immutable.'
          USING ERRCODE = '0A000';
      END;
      $$ LANGUAGE plpgsql
    `);
    for (const table of ['population_revision', 'population_revision_head']) {
      await runner.query(`
        CREATE TRIGGER trg_population_revision_immutable
        BEFORE UPDATE OR DELETE ON ${table}
        FOR EACH ROW EXECUTE FUNCTION reject_population_revision_mutation()
      `);
      await runner.query(`
        CREATE TRIGGER trg_population_revision_reject_truncate
        BEFORE TRUNCATE ON ${table}
        FOR EACH STATEMENT EXECUTE FUNCTION reject_population_revision_mutation()
      `);
    }
  }

  async down(runner: QueryRunner): Promise<void> {
    requireTransaction(runner);
    await runner.query(
      'LOCK TABLE population_observation IN ACCESS EXCLUSIVE MODE',
    );
    await runner.query(
      'LOCK TABLE population_revision, population_revision_head IN ACCESS EXCLUSIVE MODE',
    );
    await runner.query(`
      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM population_revision) THEN
          RAISE EXCEPTION 'Reversing initial Population revision persistence would remove revision history.'
            USING ERRCODE = '55000';
        END IF;
      END
      $$
    `);
    await runner.query(
      'DROP TRIGGER trg_population_observation_initial_revision ON population_observation',
    );
    await runner.query(
      'DROP TABLE population_revision_head, population_revision',
    );
    await runner.query('DROP FUNCTION initialize_population_revision()');
    await runner.query('DROP FUNCTION reject_population_revision_mutation()');
  }
}
