import type { MigrationInterface, QueryRunner } from 'typeorm';

export class VillageRevision1795800000000 implements MigrationInterface {
  readonly name = 'VillageRevision1795800000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      ALTER TABLE village
      ADD COLUMN revision integer NOT NULL DEFAULT 1
      CONSTRAINT ck_village_revision_positive CHECK (revision >= 1)
    `);
  }

  async down(): Promise<void> {
    throw new Error(
      'Village revision state requires a separately reviewed migration.',
    );
  }
}
