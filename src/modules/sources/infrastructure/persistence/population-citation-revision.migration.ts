import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Opt-in after PopulationSuccessorRevision1800010000000. */
export class PopulationCitationRevision1800020000000 implements MigrationInterface {
  name = 'PopulationCitationRevision1800020000000';

  async up(runner: QueryRunner): Promise<void> {
    if (!runner.isTransactionActive)
      throw new Error(
        'Population Citation revision migration requires a transaction.',
      );
    await runner.query(
      'LOCK TABLE population_observation, population_revision, population_citation_event IN ACCESS EXCLUSIVE MODE',
    );
    await runner.query(`
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1 FROM population_citation_event e
          WHERE NOT EXISTS (
            SELECT 1 FROM population_revision r
            WHERE r.observation_id = e.observation_id AND r.revision_number = 1
          )
        ) THEN
          RAISE EXCEPTION 'Population Citation history is missing its original revision.'
            USING ERRCODE = '23503';
        END IF;
      END
      $$
    `);
    // PostgreSQL adds the constant to historical rows without updating them.
    // The legacy initial/observation Citation paths retain the original revision.
    await runner.query(`
      ALTER TABLE population_citation_event
        ADD COLUMN revision_number integer NOT NULL DEFAULT 1,
        ADD CONSTRAINT fk_population_citation_revision
          FOREIGN KEY (observation_id, revision_number)
          REFERENCES population_revision(observation_id, revision_number)
          ON UPDATE RESTRICT ON DELETE RESTRICT
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    if (!runner.isTransactionActive)
      throw new Error(
        'Population Citation revision migration requires a transaction.',
      );
    await runner.query(
      'LOCK TABLE population_citation_event IN ACCESS EXCLUSIVE MODE',
    );
    await runner.query(`
      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM population_citation_event) THEN
          RAISE EXCEPTION 'Refusing to remove exact revision links from Population Citation history.'
            USING ERRCODE = '55000';
        END IF;
      END
      $$
    `);
    await runner.query(`
      ALTER TABLE population_citation_event
        DROP CONSTRAINT fk_population_citation_revision,
        DROP COLUMN revision_number
    `);
  }
}
