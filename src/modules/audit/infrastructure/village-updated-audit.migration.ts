import type { MigrationInterface, QueryRunner } from 'typeorm';

export class VillageUpdatedAudit1795810000000 implements MigrationInterface {
  readonly name = 'VillageUpdatedAudit1795810000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      ALTER TABLE change_audit_event
        DROP CONSTRAINT ck_change_audit_action,
        ADD CONSTRAINT ck_change_audit_action
          CHECK (action IN ('VillageCreated', 'VillageUpdated'))
    `);
  }

  async down(): Promise<void> {
    throw new Error(
      'Protected Village update evidence requires a separately reviewed retention migration.',
    );
  }
}
