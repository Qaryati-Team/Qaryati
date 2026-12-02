import { DataSource } from 'typeorm';
import { FieldClassification } from '../../src/modules/identity/application/public-eligibility';
import { VillageId } from '../../src/modules/village/domain';
import { VillageReadVisibility } from '../../src/modules/village/infrastructure/persistence/typeorm-village-read.repository';

export const VILLAGE_READ_FIXTURE_NAME = 'Synthetic Shared Name';

export function classifyVillageReadFixture(field: string): FieldClassification {
  return ['id', 'displayName', 'names.roles'].includes(field)
    ? 'Public'
    : 'Unknown';
}

export async function seedVillageReadFixture(
  source: DataSource,
): Promise<void> {
  await source.transaction(async (manager) => {
    // This table and registry are fixture-only. Production has no such provider.
    await manager.query(`
      CREATE TABLE fixture_village_publication (
        id text PRIMARY KEY,
        classification text NOT NULL,
        retired boolean NOT NULL,
        display_name text NOT NULL
      )
    `);
    for (const [id, name] of [
      ['eligible-b', VILLAGE_READ_FIXTURE_NAME],
      ['eligible-a', VILLAGE_READ_FIXTURE_NAME],
      ['protected', 'Synthetic Protected'],
      ['unknown', 'Synthetic Unknown'],
      ['retired', 'Synthetic Retired'],
      ['unclassified', 'Synthetic No Decision'],
      ['mismatch', 'Synthetic Stored Current Name'],
    ]) {
      await manager.query("INSERT INTO village VALUES ($1, 'resolved')", [id]);
      await manager.query(
        'INSERT INTO village_name (village_id, name_ordinal, name_text) VALUES ($1, 0, $2), ($1, 1, $3)',
        [id, name, 'Synthetic Historical Name'],
      );
      await manager.query(
        "INSERT INTO village_name_role VALUES ($1, 0, 'current-common'), ($1, 1, 'historical')",
        [id],
      );
      await manager.query(
        "INSERT INTO village_identity_fact VALUES ($1, 0, 'place', 'Synthetic private identity fact')",
        [id],
      );
      await manager.query(
        "INSERT INTO village_administrative_affiliation VALUES ($1, 'not-verified', 'Synthetic unclassified affiliation', NULL)",
        [id],
      );
      await manager.query(
        "INSERT INTO village_geographic_proximity VALUES ($1, 'not-applicable')",
        [id],
      );
    }
    for (const decision of [
      ['eligible-b', 'Public', false, VILLAGE_READ_FIXTURE_NAME],
      ['eligible-a', 'Public', false, VILLAGE_READ_FIXTURE_NAME],
      ['protected', 'Protected', false, 'Synthetic Protected'],
      ['unknown', 'Unknown', false, 'Synthetic Unknown'],
      ['retired', 'Public', true, 'Synthetic Retired'],
      ['mismatch', 'Public', false, 'Synthetic Historical Name'],
      ['absent', 'Public', false, 'Synthetic Missing Record'],
    ]) {
      await manager.query(
        'INSERT INTO fixture_village_publication VALUES ($1, $2, $3, $4)',
        decision,
      );
    }
  });
}

export const resolveVillageReadFixture: VillageReadVisibility['resolve'] =
  async (manager, target) => {
    const rows = await manager.query<
      {
        id: string;
        classification: FieldClassification;
        retired: boolean;
        display_name: string | null;
      }[]
    >(
      `
      SELECT id, classification, retired,
        CASE WHEN classification = 'Public' AND retired = false
          THEN display_name END AS display_name
      FROM fixture_village_publication
      WHERE $1::text IS NULL OR id = $1
    `,
      [target?.value ?? null],
    );
    return rows.map(({ id, classification, retired, display_name }) => ({
      id: VillageId.from(id),
      classification,
      retired,
      displayName: display_name ?? undefined,
    }));
  };
