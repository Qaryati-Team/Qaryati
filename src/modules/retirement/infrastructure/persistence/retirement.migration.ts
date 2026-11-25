import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Opt-in Knowledge retirement storage. Unregistered in runtime migrations.
 * Requires Identity, Village and KnowledgeStorage migrations.
 *
 * Retirement is an immutable event, not a destructive or editable flag.
 */
export class KnowledgeRetirement1795530000000 implements MigrationInterface {
  readonly name = 'KnowledgeRetirement1795530000000';

  async up(runner: QueryRunner): Promise<void> {
    if (!runner.isTransactionActive) {
      throw new Error('Retirement migration requires an owning transaction.');
    }
    await runner.query(`
      CREATE TABLE knowledge_retirement (
        claim_id text CONSTRAINT pk_knowledge_retirement PRIMARY KEY,
        village_id text NOT NULL,
        meaning_revision bigint NOT NULL
          CHECK (meaning_revision BETWEEN 1 AND 9007199254740991),
        retired_by uuid NOT NULL REFERENCES iam_principal(id) ON DELETE RESTRICT,
        reason text NOT NULL CHECK (btrim(reason) <> ''),
        retired_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        CONSTRAINT fk_retirement_claim FOREIGN KEY (claim_id)
          REFERENCES knowledge_claim(id) ON DELETE RESTRICT,
        CONSTRAINT fk_retirement_village FOREIGN KEY (claim_id, village_id)
          REFERENCES knowledge_claim_village(claim_id, village_id)
          ON DELETE RESTRICT,
        CONSTRAINT fk_retirement_revision FOREIGN KEY (claim_id, meaning_revision)
          REFERENCES knowledge_revision(claim_id, meaning_revision)
          ON DELETE RESTRICT
      )
    `);
    await runner.query(`
      CREATE FUNCTION knowledge_retirement_reject_mutation() RETURNS trigger
      LANGUAGE plpgsql AS $$
      BEGIN
        RAISE EXCEPTION 'Retirement history is immutable.'
          USING ERRCODE = '55000';
      END
      $$
    `);
    await runner.query(`
      CREATE TRIGGER knowledge_retirement_immutable
      BEFORE UPDATE OR DELETE ON knowledge_retirement
      FOR EACH ROW EXECUTE FUNCTION knowledge_retirement_reject_mutation()
    `);
    await runner.query(`
      CREATE TRIGGER knowledge_retirement_no_truncate
      BEFORE TRUNCATE ON knowledge_retirement
      FOR EACH STATEMENT EXECUTE FUNCTION knowledge_retirement_reject_mutation()
    `);

    // Retiring and appending a new meaning revision must serialize on the same
    // Knowledge claim row. Existing revision persistence has no DB-level
    // retirement guard; this prevents post-retirement meaning resurrection.
    await runner.query(`
      CREATE FUNCTION knowledge_reject_post_retirement_revision()
      RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        PERFORM 1 FROM knowledge_claim WHERE id = NEW.claim_id FOR UPDATE;
        IF EXISTS (
          SELECT 1 FROM knowledge_retirement
          WHERE claim_id = NEW.claim_id
        ) THEN
          RAISE EXCEPTION 'Retired Knowledge cannot receive new revisions.'
            USING ERRCODE = '55000';
        END IF;
        RETURN NEW;
      END
      $$
    `);
    await runner.query(`
      CREATE TRIGGER knowledge_no_revision_after_retirement
      BEFORE INSERT ON knowledge_revision
      FOR EACH ROW EXECUTE FUNCTION knowledge_reject_post_retirement_revision()
    `);
  }

  async down(): Promise<void> {
    throw new Error('Retirement history cannot be removed by auto-rollback.');
  }
}
