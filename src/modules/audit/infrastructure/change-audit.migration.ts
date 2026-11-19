import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Forward-only D11 audit storage. Apply explicitly in an isolated development
 * database; application startup and schema synchronization remain disabled.
 */
export class AuditVillageCreated1794770000000 implements MigrationInterface {
  name = 'AuditVillageCreated1794770000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      CREATE TABLE change_audit_event (
        id uuid CONSTRAINT pk_change_audit_event PRIMARY KEY,
        actor_id uuid NOT NULL,
        action varchar(64) NOT NULL,
        village_id text NOT NULL,
        reason text NOT NULL,
        occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        CONSTRAINT fk_change_audit_actor FOREIGN KEY (actor_id)
          REFERENCES iam_principal(id) ON DELETE RESTRICT,
        CONSTRAINT fk_change_audit_village FOREIGN KEY (village_id)
          REFERENCES village(id) ON DELETE RESTRICT,
        CONSTRAINT ck_change_audit_action CHECK (action = 'VillageCreated'),
        CONSTRAINT ck_change_audit_reason CHECK (btrim(reason) <> '')
      )
    `);
    await runner.query(
      'CREATE INDEX idx_change_audit_village_time ON change_audit_event (village_id, occurred_at DESC)',
    );
    await runner.query(`
      CREATE FUNCTION reject_change_audit_event_mutation() RETURNS trigger AS $$
      BEGIN
        RAISE EXCEPTION 'Protected audit evidence is append-only.'
          USING ERRCODE = '55000';
      END;
      $$ LANGUAGE plpgsql
    `);
    await runner.query(`
      CREATE TRIGGER trg_change_audit_no_update_delete
      BEFORE UPDATE OR DELETE ON change_audit_event
      FOR EACH ROW EXECUTE FUNCTION reject_change_audit_event_mutation()
    `);
    await runner.query(`
      CREATE TRIGGER trg_change_audit_no_truncate
      BEFORE TRUNCATE ON change_audit_event
      FOR EACH STATEMENT EXECUTE FUNCTION reject_change_audit_event_mutation()
    `);
  }

  async down(): Promise<void> {
    throw new Error(
      'Protected audit history requires a separately reviewed retention migration; automatic rollback is forbidden.',
    );
  }
}
