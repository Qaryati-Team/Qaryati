import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Opt-in, forward-only typed retirement D11 Audit foundation.
 * Requires KnowledgeRetirement1795530000000; never registered in runtime.
 */
export class KnowledgeRetirementD11Audit1795930000000
  implements MigrationInterface
{
  readonly name = 'KnowledgeRetirementD11Audit1795930000000';

  async up(runner: QueryRunner): Promise<void> {
    if (!runner.isTransactionActive)
      throw new Error('Retirement D11 migration requires a transaction.');
    await runner.query(`
      CREATE TABLE knowledge_retirement_d11_audit_event (
        id uuid PRIMARY KEY,
        action varchar(64) NOT NULL CHECK (action = 'KnowledgeRetired'),
        retired_claim_id text NOT NULL UNIQUE
          REFERENCES knowledge_retirement(claim_id)
          ON DELETE RESTRICT ON UPDATE RESTRICT,
        village_id text NOT NULL,
        meaning_revision bigint NOT NULL CHECK (
          meaning_revision BETWEEN 1 AND 9007199254740991
        ),
        actor_id uuid NOT NULL REFERENCES iam_principal(id)
          ON DELETE RESTRICT ON UPDATE RESTRICT,
        reason text NOT NULL CHECK (reason ~ '[^[:space:]]'),
        occurred_at timestamptz NOT NULL DEFAULT clock_timestamp()
      )
    `);
    await runner.query(`
      CREATE FUNCTION knowledge_retirement_d11_validate()
      RETURNS trigger LANGUAGE plpgsql AS $retirement_d11$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM knowledge_retirement r
          WHERE r.claim_id = NEW.retired_claim_id
            AND r.village_id = NEW.village_id
            AND r.meaning_revision = NEW.meaning_revision
            AND r.retired_by = NEW.actor_id
            AND r.reason = NEW.reason
            AND r.xmin = pg_current_xact_id()::xid
        ) THEN
          RAISE EXCEPTION 'Knowledge retirement D11 target/provenance mismatch'
            USING ERRCODE = '23503';
        END IF;
        NEW.occurred_at := clock_timestamp();
        RETURN NEW;
      END $retirement_d11$
    `);
    await runner.query(`
      CREATE TRIGGER knowledge_retirement_d11_validate_insert
      BEFORE INSERT ON knowledge_retirement_d11_audit_event
      FOR EACH ROW EXECUTE FUNCTION knowledge_retirement_d11_validate()
    `);
    await runner.query(`
      CREATE FUNCTION knowledge_retirement_d11_reject_mutation()
      RETURNS trigger LANGUAGE plpgsql AS $retirement_d11$
      BEGIN
        RAISE EXCEPTION 'Knowledge retirement D11 history is immutable'
          USING ERRCODE = '55000';
      END $retirement_d11$
    `);
    await runner.query(`
      CREATE TRIGGER knowledge_retirement_d11_no_update_delete
      BEFORE UPDATE OR DELETE ON knowledge_retirement_d11_audit_event
      FOR EACH ROW EXECUTE FUNCTION knowledge_retirement_d11_reject_mutation()
    `);
    await runner.query(`
      CREATE TRIGGER knowledge_retirement_d11_no_truncate
      BEFORE TRUNCATE ON knowledge_retirement_d11_audit_event
      FOR EACH STATEMENT EXECUTE FUNCTION knowledge_retirement_d11_reject_mutation()
    `);
  }

  async down(): Promise<void> {
    throw new Error(
      'Knowledge retirement D11 evidence requires reviewed retention migration.',
    );
  }
}
