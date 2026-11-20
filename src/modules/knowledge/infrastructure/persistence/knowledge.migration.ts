import { MigrationInterface, QueryRunner } from 'typeorm';

/** PROPOSED physical schema. Requires actual Identity/Village migrations first.
 * Unregistered, additive infrastructure; NOT an authorized production rollout.
 */
export class KnowledgeStorage1795160000000 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    if (!runner.isTransactionActive)
      throw new Error('Knowledge migration requires a transaction.');
    await runner.query(`
      CREATE TABLE knowledge_claim (
        id text CONSTRAINT pk_knowledge_claim PRIMARY KEY CHECK (btrim(id) <> ''),
        author_principal_id uuid NOT NULL REFERENCES iam_principal(id) ON DELETE RESTRICT
      );
      CREATE TABLE knowledge_revision (
        claim_id text NOT NULL REFERENCES knowledge_claim(id) ON DELETE RESTRICT,
        meaning_revision bigint NOT NULL CHECK (meaning_revision BETWEEN 1 AND 9007199254740991),
        statement text NOT NULL CHECK (btrim(statement) <> ''),
        editor_principal_id uuid NOT NULL REFERENCES iam_principal(id) ON DELETE RESTRICT,
        reason text NOT NULL CHECK (btrim(reason) <> ''),
        recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        CONSTRAINT pk_knowledge_revision PRIMARY KEY (claim_id, meaning_revision)
      );
      CREATE TABLE knowledge_claim_village (
        claim_id text NOT NULL REFERENCES knowledge_claim(id) ON DELETE RESTRICT,
        village_id text NOT NULL REFERENCES village(id) ON DELETE RESTRICT,
        CONSTRAINT pk_knowledge_claim_village PRIMARY KEY (claim_id, village_id)
      );
      CREATE INDEX knowledge_village_claim_idx ON knowledge_claim_village(village_id, claim_id);
      CREATE FUNCTION knowledge_reject_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'immutable knowledge storage'; END $$;
    `);
    for (const table of [
      'knowledge_claim',
      'knowledge_revision',
      'knowledge_claim_village',
    ]) {
      await runner.query(
        `CREATE TRIGGER knowledge_immutable_rows BEFORE UPDATE OR DELETE ON ${table} FOR EACH ROW EXECUTE FUNCTION knowledge_reject_mutation(); CREATE TRIGGER knowledge_immutable_truncate BEFORE TRUNCATE ON ${table} FOR EACH STATEMENT EXECUTE FUNCTION knowledge_reject_mutation()`,
      );
    }
  }
  async down(runner: QueryRunner): Promise<void> {
    if (!runner.isTransactionActive)
      throw new Error('Knowledge migration requires a transaction.');
    await runner.query(
      'LOCK TABLE knowledge_claim, knowledge_revision, knowledge_claim_village IN ACCESS EXCLUSIVE MODE',
    );
    const rows: { populated: boolean }[] = await runner.query(
      'SELECT EXISTS(SELECT 1 FROM knowledge_claim) OR EXISTS(SELECT 1 FROM knowledge_revision) OR EXISTS(SELECT 1 FROM knowledge_claim_village) AS populated',
    );
    if (rows[0]?.populated !== false)
      throw new Error('Refusing to remove populated Knowledge storage.');
    await runner.query(
      'DROP TABLE knowledge_claim_village; DROP TABLE knowledge_revision; DROP TABLE knowledge_claim; DROP FUNCTION knowledge_reject_mutation()',
    );
  }
}
