import type { MigrationInterface, QueryRunner } from 'typeorm';

/** PROPOSED isolated schema; NOT registered centrally or run at startup.
 * Requires real KnowledgeStorage1795160000000; never backfills retained rows.
 */
export class KnowledgeCurrentMeaning1795700000000 implements MigrationInterface {
  async up(r: QueryRunner): Promise<void> {
    if (!r.isTransactionActive)
      throw new Error('Current meaning migration requires a transaction.');
    await r.query(`CREATE TABLE knowledge_current_meaning (
      claim_id text CONSTRAINT pk_knowledge_current_meaning PRIMARY KEY REFERENCES knowledge_claim(id) ON DELETE RESTRICT,
      meaning_revision bigint NOT NULL CHECK(meaning_revision BETWEEN 1 AND 9007199254740991),
      CONSTRAINT fk_current_meaning_revision FOREIGN KEY(claim_id,meaning_revision)
        REFERENCES knowledge_revision(claim_id,meaning_revision) ON DELETE RESTRICT
    );
    CREATE FUNCTION knowledge_current_meaning_guard() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
      IF TG_OP <> 'UPDATE' THEN RAISE EXCEPTION 'Current meaning removal prohibited'; END IF;
      IF NEW.claim_id IS DISTINCT FROM OLD.claim_id OR NEW.meaning_revision = OLD.meaning_revision
        THEN RAISE EXCEPTION 'Invalid current meaning transition'; END IF;
      RETURN NEW;
    END $$;
    CREATE TRIGGER current_meaning_rows BEFORE UPDATE OR DELETE ON knowledge_current_meaning
      FOR EACH ROW EXECUTE FUNCTION knowledge_current_meaning_guard();
    CREATE TRIGGER current_meaning_truncate BEFORE TRUNCATE ON knowledge_current_meaning
      FOR EACH STATEMENT EXECUTE FUNCTION knowledge_current_meaning_guard();`);
  }
  async down(r: QueryRunner): Promise<void> {
    if (!r.isTransactionActive)
      throw new Error('Current meaning migration requires a transaction.');
    await r.query(
      'LOCK TABLE knowledge_current_meaning IN ACCESS EXCLUSIVE MODE',
    );
    const rows = await r.query(
      'SELECT EXISTS(SELECT 1 FROM knowledge_current_meaning) AS populated',
    );
    if (rows.length !== 1 || rows[0].populated !== false)
      throw new Error('Refusing populated current meaning rollback.');
    await r.query(
      'DROP TABLE knowledge_current_meaning; DROP FUNCTION knowledge_current_meaning_guard()',
    );
  }
}
