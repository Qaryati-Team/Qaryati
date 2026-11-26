import { randomUUID } from 'node:crypto';
import { Module } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { configureApp } from '../src/config/configure-app';
import {
  FieldClassification,
  PublicEligibility,
} from '../src/modules/identity/application/public-eligibility';
import { VillageId } from '../src/modules/village/domain';
import { VILLAGE_ENTITIES } from '../src/modules/village/infrastructure/persistence';
import {
  VILLAGE_READ_VISIBILITY,
  VillageReadVisibility,
} from '../src/modules/village/infrastructure/persistence/typeorm-village-read.repository';
import { VillageNameRoleIntegrity1794760000000 } from '../src/modules/village/infrastructure/persistence/village-role-integrity.migration';
import { VillagePersistence1794750000000 } from '../src/modules/village/infrastructure/persistence/village.migration';
import { VillageIntegrationModule } from '../src/modules/village/village-integration.module';
import { runCleanup, villageHttpCleanupSteps } from './support/cleanup';
import { OwnedTestSchema } from './support/owned-test-schema';

const publicationSchema = {
  schemaPrefix: 'village_read_test_',
  markerPrefix: 'qaryati-village-read-owner:',
};

@Module({})
class FixtureDatabaseModule {}

@Module({})
class FixtureVisibilityModule {}

const describeWithPostgres =
  process.env.VILLAGE_READ_TEST_ALLOW_SCHEMA === 'true'
    ? describe
    : describe.skip;

describeWithPostgres('Village read HTTP and TypeORM on PostgreSQL', () => {
  const schema =
    publicationSchema.schemaPrefix + randomUUID().replaceAll('-', '');
  const path = '/api/v1/villages';
  let bootstrap: DataSource | undefined;
  let owned: OwnedTestSchema | undefined;
  let source: DataSource;
  let app: NestExpressApplication | undefined;
  let afterApproval: (() => Promise<void>) | undefined;
  let denyFields: boolean;
  let authorityUnavailable: boolean;
  const resolve = jest.fn<
    ReturnType<VillageReadVisibility['resolve']>,
    Parameters<VillageReadVisibility['resolve']>
  >();
  const sharedName = 'Synthetic Shared Name';

  beforeAll(async () => {
    const host = process.env.DB_HOST;
    const port = Number(process.env.DB_PORT);
    const database = process.env.DB_NAME;
    const username = process.env.DB_USER;
    const password = process.env.DB_PASSWORD;
    if (
      host !== '127.0.0.1' ||
      !Number.isInteger(port) ||
      port < 1 ||
      port > 65535 ||
      database !== 'qaryati_village_read_test' ||
      username !== 'qaryati_test_user' ||
      !password
    ) {
      throw new Error(
        'Village reads require the isolated loopback qaryati_village_read_test database, restricted test role, password and VILLAGE_READ_TEST_ALLOW_SCHEMA=true.',
      );
    }
    const connection = {
      type: 'postgres' as const,
      host,
      port,
      database,
      username,
      password,
      synchronize: false,
      logging: false as const,
      migrationsRun: false,
      extra: { connectionTimeoutMillis: 5000, statement_timeout: 5000 },
    };
    bootstrap = await new DataSource(connection).initialize();
    const [role] = await bootstrap.query<
      {
        rolsuper: boolean;
        rolcreatedb: boolean;
        rolcreaterole: boolean;
        rolreplication: boolean;
        rolbypassrls: boolean;
        can_create_public: boolean;
      }[]
    >(`
      SELECT rolsuper, rolcreatedb, rolcreaterole, rolreplication, rolbypassrls,
        has_schema_privilege('public', 'CREATE') AS can_create_public
      FROM pg_roles WHERE rolname = current_user
    `);
    expect(role).toEqual({
      rolsuper: false,
      rolcreatedb: false,
      rolcreaterole: false,
      rolreplication: false,
      rolbypassrls: false,
      can_create_public: false,
    });
    owned = new OwnedTestSchema(bootstrap, schema, publicationSchema);
    await owned.create();
    source = await new DataSource({
      ...connection,
      schema,
      extra: { ...connection.extra, options: `-c search_path=${schema}` },
      entities: [...VILLAGE_ENTITIES],
      migrations: [
        VillagePersistence1794750000000,
        VillageNameRoleIntegrity1794760000000,
      ],
    }).initialize();
    expect(await source.runMigrations()).toHaveLength(2);

    // This table and registry are fixture-only. Production has no such provider.
    await source.query(`
      CREATE TABLE fixture_village_publication (
        id text PRIMARY KEY,
        classification text NOT NULL,
        retired boolean NOT NULL,
        display_name text NOT NULL
      )
    `);
    await source.transaction(async (manager) => {
      for (const [id, name] of [
        ['eligible-b', sharedName],
        ['eligible-a', sharedName],
        ['protected', 'Synthetic Protected'],
        ['unknown', 'Synthetic Unknown'],
        ['retired', 'Synthetic Retired'],
        ['unclassified', 'Synthetic No Decision'],
        ['mismatch', 'Synthetic Stored Current Name'],
      ]) {
        await manager.query("INSERT INTO village VALUES ($1, 'resolved')", [
          id,
        ]);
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
        ['eligible-b', 'Public', false, sharedName],
        ['eligible-a', 'Public', false, sharedName],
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

    const compiled = await Test.createTestingModule({
      imports: [
        {
          module: FixtureDatabaseModule,
          global: true,
          providers: [{ provide: DataSource, useValue: source }],
          exports: [DataSource],
        },
        VillageIntegrationModule.register([
          {
            module: FixtureVisibilityModule,
            providers: [
              { provide: VILLAGE_READ_VISIBILITY, useValue: { resolve } },
            ],
            exports: [VILLAGE_READ_VISIBILITY],
          },
        ]),
      ],
    })
      .overrideProvider(PublicEligibility)
      .useValue(
        new PublicEligibility({
          classify: async (_type, field) =>
            !denyFields && ['id', 'displayName', 'names.roles'].includes(field)
              ? 'Public'
              : 'Unknown',
        }),
      )
      .compile();
    app = compiled.createNestApplication<NestExpressApplication>({
      logger: false,
    });
    configureApp(app);
    await app.init();
  }, 30000);

  beforeEach(() => {
    afterApproval = undefined;
    denyFields = false;
    authorityUnavailable = false;
    resolve.mockReset().mockImplementation(async (manager, target) => {
      if (authorityUnavailable) return undefined;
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
      await afterApproval?.();
      return rows.map(({ id, classification, retired, display_name }) => ({
        id: VillageId.from(id),
        classification,
        retired,
        displayName: display_name ?? undefined,
      }));
    });
  });

  afterAll(() =>
    runCleanup(villageHttpCleanupSteps({ app, source, owned, bootstrap })),
  );

  const http = () => request(app!.getHttpServer());
  const view = (id: string) => ({ id, displayName: sharedName });
  const page = (items: { id: string; displayName: string }[]) => ({
    items,
    page: { nextCursor: null, hasMore: false },
  });

  it('lists only affirmative active record/value pairs and keeps same-name IDs distinct', async () => {
    await http()
      .get(path)
      .expect(200, page([view('eligible-a'), view('eligible-b')]));
    await http().get(`${path}/eligible-a`).expect(200, view('eligible-a'));
    await http().get(`${path}/eligible-b`).expect(200, view('eligible-b'));
  });

  it('returns identical 404 responses for ineligible, stale, nonexistent and name-only lookups', async () => {
    const missing = await http().get(`${path}/missing`).expect(404);
    for (const id of [
      'retired',
      'protected',
      'unknown',
      'unclassified',
      'mismatch',
      'absent',
      sharedName,
    ]) {
      await http()
        .get(`${path}/${encodeURIComponent(id)}`)
        .expect(404, missing.body);
    }
  });

  it('returns a true empty collection when the authority has no visible records', async () => {
    await source.query(
      "UPDATE fixture_village_publication SET retired = true WHERE id IN ('eligible-a', 'eligible-b')",
    );
    try {
      await http().get(path).expect(200, page([]));
    } finally {
      await source.query(
        "UPDATE fixture_village_publication SET retired = false WHERE id IN ('eligible-a', 'eligible-b')",
      );
    }
  });

  it('rejects protected filters, sorting, counts and paging before opening a read transaction', async () => {
    const transaction = jest.spyOn(source, 'transaction');
    try {
      for (const query of [
        'fields=source',
        'q=protected',
        'sort=actor',
        'totalCount=true',
        'limit=1',
        'cursor=protected',
      ]) {
        await http().get(`${path}?${query}`).expect(400);
      }
      denyFields = true;
      await http().get(path).expect(503);
      await http().get(`${path}/eligible-a`).expect(503);
      expect(transaction).not.toHaveBeenCalled();
      expect(resolve).not.toHaveBeenCalled();
    } finally {
      transaction.mockRestore();
    }
  });

  it('reads decisions and names from one snapshot and applies committed retirement to subsequent reads', async () => {
    afterApproval = async () => {
      afterApproval = undefined;
      await source.transaction(async (manager) => {
        await manager.query(
          "UPDATE village_name SET name_text = 'Replacement' WHERE village_id = 'eligible-a' AND name_ordinal = 0",
        );
        await manager.query(
          "UPDATE fixture_village_publication SET retired = true WHERE id = 'eligible-a'",
        );
      });
    };
    try {
      await http().get(`${path}/eligible-a`).expect(200, view('eligible-a'));
      await http().get(`${path}/eligible-a`).expect(404);
      await http()
        .get(path)
        .expect(200, page([view('eligible-b')]));
    } finally {
      await source.transaction(async (manager) => {
        await manager.query(
          "UPDATE village_name SET name_text = $1 WHERE village_id = 'eligible-a' AND name_ordinal = 0",
          [sharedName],
        );
        await manager.query(
          "UPDATE fixture_village_publication SET retired = false WHERE id = 'eligible-a'",
        );
      });
    }
  });

  it('returns sanitized unavailable responses for missing authority and actual SQL failures', async () => {
    authorityUnavailable = true;
    const unavailable = await http().get(path).expect(503);
    authorityUnavailable = false;
    resolve.mockImplementationOnce(async (manager) => {
      await manager.query(
        'SELECT unpublished_column FROM fixture_village_publication',
      );
      return [];
    });
    await http().get(`${path}/eligible-a`).expect(503, unavailable.body);
    expect(JSON.stringify(unavailable.body)).not.toContain(
      'unpublished_column',
    );
    await http()
      .get(path)
      .expect(200, page([view('eligible-a'), view('eligible-b')]));
  });

  it('rejects an empty decision result from an aborted PostgreSQL snapshot', async () => {
    resolve.mockImplementationOnce(async (manager) => {
      try {
        await manager.query('SELECT 1 / 0');
      } catch {
        return [];
      }
      throw new Error('Expected the synthetic database error.');
    });
    await http().get(path).expect(503);
  });
});
