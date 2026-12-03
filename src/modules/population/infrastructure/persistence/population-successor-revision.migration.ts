import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Opt-in after initial revision persistence and before exact-revision Citation. */
export class PopulationSuccessorRevision1800010000000 implements MigrationInterface {
  name = 'PopulationSuccessorRevision1800010000000';

  async up(runner: QueryRunner): Promise<void> {
    this.requireTransaction(runner);
    // Match initial admission's observation-first locking during schema changes.
    await runner.query(
      'LOCK TABLE population_observation IN ACCESS EXCLUSIVE MODE',
    );
    await runner.query(`
      ALTER TABLE population_revision
        DROP CONSTRAINT ck_population_revision_initial,
        ADD CONSTRAINT ck_population_revision_positive CHECK (revision_number >= 1),
        ADD COLUMN predecessor_number integer GENERATED ALWAYS AS
          (CASE WHEN revision_number > 1 THEN revision_number - 1 END) STORED,
        ADD CONSTRAINT fk_population_revision_predecessor
          FOREIGN KEY (observation_id, predecessor_number)
          REFERENCES population_revision(observation_id, revision_number)
          ON UPDATE RESTRICT ON DELETE RESTRICT
    `);
    await runner.query(`
      CREATE FUNCTION guard_population_successor_insert() RETURNS trigger AS $$
      DECLARE
        current_revision integer;
        observation_village text;
      BEGIN
        -- Preserve the existing Revision 1 insert path.
        IF NEW.revision_number > 1 THEN
          EXECUTE format('SELECT village_id FROM %I.population_observation WHERE id = $1 FOR UPDATE',
            TG_TABLE_SCHEMA) INTO observation_village USING NEW.observation_id;
          IF observation_village IS DISTINCT FROM NEW.village_id THEN
            RAISE EXCEPTION 'Population successor does not match its observation Village.'
              USING ERRCODE = '23514';
          END IF;
          EXECUTE format(
            'SELECT revision_number FROM %I.population_revision_head WHERE observation_id = $1 FOR UPDATE',
            TG_TABLE_SCHEMA
          ) INTO current_revision USING NEW.observation_id;
          IF current_revision IS DISTINCT FROM NEW.revision_number - 1 THEN
            RAISE EXCEPTION 'Population successor does not follow the current head.'
              USING ERRCODE = '23514';
          END IF;
        END IF;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql
    `);
    await runner.query(`
      CREATE TRIGGER trg_population_successor_insert
      BEFORE INSERT ON population_revision
      FOR EACH ROW EXECUTE FUNCTION guard_population_successor_insert()
    `);
    await runner.query(`
      CREATE FUNCTION guard_population_revision_advance() RETURNS trigger AS $$
      BEGIN
        IF NEW.observation_id IS DISTINCT FROM OLD.observation_id
          OR NEW.revision_number::bigint <> OLD.revision_number::bigint + 1 THEN
          RAISE EXCEPTION 'Population current head must advance exactly one revision.'
            USING ERRCODE = '23514';
        END IF;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql
    `);
    await runner.query(`
      DROP TRIGGER trg_population_revision_immutable ON population_revision_head;
      CREATE TRIGGER trg_population_revision_immutable
        BEFORE DELETE ON population_revision_head
        FOR EACH ROW EXECUTE FUNCTION reject_population_revision_mutation();
      CREATE TRIGGER trg_population_revision_advance
        BEFORE UPDATE ON population_revision_head
        FOR EACH ROW EXECUTE FUNCTION guard_population_revision_advance()
    `);
    await runner.query(`
      CREATE FUNCTION require_population_successor_head() RETURNS trigger AS $$
      DECLARE current_revision integer;
      BEGIN
        EXECUTE format('SELECT revision_number FROM %I.population_revision_head WHERE observation_id = $1',
          TG_TABLE_SCHEMA) INTO current_revision USING NEW.observation_id;
        IF current_revision IS NULL OR current_revision < NEW.revision_number THEN
          RAISE EXCEPTION 'Population successor was staged without advancing its head.'
            USING ERRCODE = '23514';
        END IF;
        RETURN NULL;
      END;
      $$ LANGUAGE plpgsql
    `);
    await runner.query(`
      CREATE CONSTRAINT TRIGGER trg_population_successor_head
      AFTER INSERT ON population_revision DEFERRABLE INITIALLY DEFERRED
      FOR EACH ROW WHEN (NEW.revision_number > 1)
      EXECUTE FUNCTION require_population_successor_head()
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    this.requireTransaction(runner);
    await runner.query(
      'LOCK TABLE population_observation, population_revision, population_revision_head IN ACCESS EXCLUSIVE MODE',
    );
    await runner.query(`
      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM population_revision WHERE revision_number > 1) THEN
          RAISE EXCEPTION 'Population successors exist; reversal would remove history.'
            USING ERRCODE = '55000';
        END IF;
      END
      $$
    `);
    await runner.query(`
      DROP TRIGGER trg_population_successor_head ON population_revision;
      DROP TRIGGER trg_population_successor_insert ON population_revision;
      DROP TRIGGER trg_population_revision_advance ON population_revision_head;
      DROP TRIGGER trg_population_revision_immutable ON population_revision_head;
      CREATE TRIGGER trg_population_revision_immutable
        BEFORE UPDATE OR DELETE ON population_revision_head
        FOR EACH ROW EXECUTE FUNCTION reject_population_revision_mutation();
      DROP FUNCTION require_population_successor_head();
      DROP FUNCTION guard_population_successor_insert();
      DROP FUNCTION guard_population_revision_advance();
      ALTER TABLE population_revision
        DROP CONSTRAINT fk_population_revision_predecessor,
        DROP COLUMN predecessor_number,
        DROP CONSTRAINT ck_population_revision_positive,
        ADD CONSTRAINT ck_population_revision_initial CHECK (revision_number = 1)
    `);
  }

  private requireTransaction(runner: QueryRunner): void {
    if (!runner.isTransactionActive) {
      throw new Error(
        'Population successor persistence requires a migration transaction.',
      );
    }
  }
}
