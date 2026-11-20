import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Explicit opt-in isolated migration, NOT registered in application startup.
 * Up adds only this slice's table/guards. Down refuses to discard source data.
 */
export class ProtectedSources1795110000000 implements MigrationInterface {
  readonly name = 'ProtectedSources1795110000000';
  async up(runner: QueryRunner): Promise<void> {
    if (!runner.isTransactionActive)
      throw new Error('Source migration requires a transaction.');
    await runner.query(`CREATE TABLE information_source (
      id text CONSTRAINT pk_information_source PRIMARY KEY CHECK (length(btrim(id)) > 0),
      origin_type text NOT NULL CHECK (origin_type IN ('publication', 'archive', 'oral_testimony', 'official_record', 'other')),
      origin_context text NOT NULL CHECK (length(btrim(origin_context)) > 0),
      title text CHECK (title IS NULL OR length(btrim(title)) > 0)
    )`);
    await runner.query(`CREATE FUNCTION reject_protected_source_mutation() RETURNS trigger AS $$
      BEGIN
        RAISE EXCEPTION 'Protected source metadata is immutable in this slice.' USING ERRCODE = '0A000';
      END;
    $$ LANGUAGE plpgsql`);
    await runner.query(`CREATE TRIGGER trg_source_immutable BEFORE UPDATE OR DELETE ON information_source
      FOR EACH ROW EXECUTE FUNCTION reject_protected_source_mutation()`);
    await runner.query(`CREATE TRIGGER trg_source_no_truncate BEFORE TRUNCATE ON information_source
      FOR EACH STATEMENT EXECUTE FUNCTION reject_protected_source_mutation()`);
  }
  async down(runner: QueryRunner): Promise<void> {
    if (!runner.isTransactionActive)
      throw new Error('Source migration requires a transaction.');
    await runner.query(
      'LOCK TABLE information_source IN ACCESS EXCLUSIVE MODE',
    );
    await runner.query(`DO $$ BEGIN
      IF EXISTS (SELECT 1 FROM information_source) THEN
        RAISE EXCEPTION 'Cannot remove nonempty protected source storage.' USING ERRCODE = '0A000';
      END IF;
    END $$`);
    await runner.query('DROP TABLE information_source');
    await runner.query('DROP FUNCTION reject_protected_source_mutation()');
  }
}
