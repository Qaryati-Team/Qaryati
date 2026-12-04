import type { EntityManager, MigrationInterface, QueryRunner } from 'typeorm';

/** Coursework-only coordinates. An absent row represents unknown location. */
export class CourseworkVillageLocation1800040000000 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      CREATE TABLE coursework_village_location (
        village_id text PRIMARY KEY REFERENCES village(id),
        latitude double precision NOT NULL CHECK (latitude BETWEEN -90 AND 90),
        longitude double precision NOT NULL CHECK (longitude BETWEEN -180 AND 180),
        terrain text NOT NULL CHECK (length(btrim(terrain)) > 0),
        description text NOT NULL CHECK (length(btrim(description)) > 0)
      )
    `);
  }

  async down(): Promise<void> {
    throw new Error(
      'Remove the isolated coursework database to reset location fixtures.',
    );
  }
}

export async function seedCourseworkVillageLocations(
  manager: EntityManager,
): Promise<void> {
  await manager.query(
    `INSERT INTO coursework_village_location
         (village_id, latitude, longitude, terrain, description)
     VALUES ($1, $2, $3, $4, $5), ($6, $7, $8, $9, $10)
     ON CONFLICT (village_id) DO NOTHING`,
    [
      'final01-demo-orchard',
      31.55,
      35.12,
      'Valley',
      'Fictional settlement on the eastern side of the training valley',
      'final01-demo-ridge',
      31.59,
      35.15,
      'Ridge',
      'Fictional settlement above the northern trail',
    ],
  );
}
