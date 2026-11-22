import { existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { Module } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { configureApp } from '../src/config/configure-app';
import { DATABASE_MIGRATIONS } from '../src/database/database-options';
import { AuditModule } from '../src/modules/audit/audit.module';
import { AUDIT_ENTITIES } from '../src/modules/audit/infrastructure/change-audit.entity';
import { SessionIssuer } from '../src/modules/identity/application/authentication';
import { IDENTITY_ENTITIES } from '../src/modules/identity/infrastructure/entities';
import { IdentityStore } from '../src/modules/identity/infrastructure/identity-store';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import { VILLAGE_ENTITIES } from '../src/modules/village/infrastructure/persistence';
import { VillageIntegrationModule } from '../src/modules/village/village-integration.module';
import { runCleanup, villageHttpCleanupSteps } from './support/cleanup';
import {
  OwnedTestSchema,
  VILLAGE_HTTP_TEST_SCHEMA,
} from './support/owned-test-schema';

@Module({})
class IsolatedDatabaseModule {}

/**
 * POST /api/v1/villages end to end against real PostgreSQL: real guard,
 * session store, CreateVillagePolicy, TypeORM repository and AuditModule.
 * Synthetic principals, grants and sessions only, in a disposable schema.
 */
describe('POST /api/v1/villages on real PostgreSQL (synthetic identities)', () => {
  const schema = `village_http_test_${randomUUID().replaceAll('-', '')}`;
  let bootstrap: DataSource;
  let owned: OwnedTestSchema | undefined;
  let source: DataSource;
  let app: NestExpressApplication;
  let grantedId: string;
  let grantedToken: string;
  let ungrantedToken: string;

  const body = () => ({
    names: [
      { text: 'Synthetic HTTP Village', roles: ['current-common'] },
      { text: 'Synthetic Older Name', roles: ['historical'] },
    ],
    identityContext: {
      status: 'resolved',
      facts: [{ kind: 'place', description: 'Synthetic place context' }],
    },
    geography: {
      administrativeAffiliation: {
        state: 'known',
        place: { designation: 'Synthetic Governorate' },
      },
      proximity: { state: 'unknown' },
    },
    changeReason: 'Synthetic HTTP admission',
  });

  const connection = () => ({
    type: 'postgres' as const,
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    username: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    synchronize: false,
    migrationsRun: false,
    logging: false as const,
  });

  const counts = async () => {
    const [{ villages, events }] = await source.query(
      `SELECT (SELECT count(*) FROM village)::int AS villages,
              (SELECT count(*) FROM change_audit_event)::int AS events`,
    );
    return { villages, events };
  };

  const post = (payload: unknown, token?: string) => {
    const call = request(app.getHttpServer()).post('/api/v1/villages');
    if (token) call.set('Authorization', `Bearer ${token}`);
    return call.send(payload as object);
  };

  async function addPrincipal(): Promise<string> {
    const id = randomUUID();
    await source.query(
      'INSERT INTO iam_principal(id, kind, disabled) VALUES ($1, $2, false)',
      [id, 'human'],
    );
    return id;
  }

  beforeAll(async () => {
    if (existsSync('.env')) process.loadEnvFile('.env');
    if (
      process.env.IDENTITY_TEST_ALLOW_SCHEMA !== 'true' ||
      !process.env.DB_NAME?.endsWith('_test')
    ) {
      throw new Error(
        'Village HTTP integration requires an isolated _test database and IDENTITY_TEST_ALLOW_SCHEMA=true.',
      );
    }
    bootstrap = await new DataSource(connection()).initialize();
    // Created together with a per-run ownership marker; never reuses a name.
    owned = new OwnedTestSchema(bootstrap, schema, VILLAGE_HTTP_TEST_SCHEMA);
    await owned.create();
    source = await new DataSource({
      ...connection(),
      schema,
      entities: [...IDENTITY_ENTITIES, ...VILLAGE_ENTITIES, ...AUDIT_ENTITIES],
      migrations: [...DATABASE_MIGRATIONS],
      extra: {
        options: `-c search_path=${schema}`,
        max: 6,
        statement_timeout: 5000,
      },
    }).initialize();
    expect(await source.runMigrations()).toHaveLength(
      DATABASE_MIGRATIONS.length,
    );

    grantedId = await addPrincipal();
    const ungrantedId = await addPrincipal();
    await source.query(
      `INSERT INTO iam_authority
        (id, "principalId", responsibility, operation, permission, "informationType",
          scope, "validFrom", "expiresAt", revoked)
       VALUES ($1, $2, 'Contributor', 'Create Village Information', 'W',
         'Village Information', $3::jsonb, $4, $5, false)`,
      [
        randomUUID(),
        grantedId,
        JSON.stringify({
          kind: 'creation',
          authorityScope: 'synthetic-http-scope',
        }),
        new Date(Date.now() - 1000),
        new Date(Date.now() + 300000),
      ],
    );
    const issuer = new SessionIssuer(
      new IdentityStore(source, new IdentityUnitOfWork(source)),
      () => true,
    );
    grantedToken = (await issuer.issue(grantedId, 300000)).token;
    ungrantedToken = (await issuer.issue(ungrantedId, 300000)).token;

    const compiled = await Test.createTestingModule({
      imports: [
        {
          module: IsolatedDatabaseModule,
          global: true,
          providers: [{ provide: DataSource, useValue: source }],
          exports: [DataSource],
        },
        VillageIntegrationModule.register([AuditModule]),
      ],
    }).compile();
    app = compiled.createNestApplication<NestExpressApplication>({
      logger: false,
    });
    configureApp(app);
    await app.init();
  }, 30000);

  // Shared teardown: every step runs even if an earlier one fails; failures
  // are reported together. The drop is marker-verified and never skipped
  // silently while an owner exists.
  afterAll(() =>
    runCleanup(villageHttpCleanupSteps({ app, source, owned, bootstrap })),
  );

  it('creates the Village and its VillageCreated audit atomically (201)', async () => {
    const before = await counts();
    const response = await post(body(), grantedToken).expect(201);
    expect(Object.keys(response.body)).toEqual(['villageId']);
    const { villageId } = response.body as { villageId: string };

    expect(
      await source.query('SELECT id FROM village WHERE id = $1', [villageId]),
    ).toHaveLength(1);
    expect(
      await source.query(
        'SELECT name_text FROM village_name WHERE village_id = $1 ORDER BY name_ordinal',
        [villageId],
      ),
    ).toEqual([
      { name_text: 'Synthetic HTTP Village' },
      { name_text: 'Synthetic Older Name' },
    ]);
    const events: { actor_id: string; action: string; reason: string }[] =
      await source.query(
        'SELECT actor_id, action, reason FROM change_audit_event WHERE village_id = $1',
        [villageId],
      );
    expect(events).toEqual([
      {
        actor_id: grantedId,
        action: 'VillageCreated',
        reason: 'Synthetic HTTP admission',
      },
    ]);
    expect(await counts()).toEqual({
      villages: before.villages + 1,
      events: before.events + 1,
    });
  });

  it('rejects an anonymous request (401) without writing', async () => {
    const before = await counts();
    const response = await post(body()).set('x-role', 'Contributor');
    expect(response.status).toBe(401);
    expect(response.headers['content-type']).toMatch(
      /^application\/problem\+json/,
    );
    expect(await counts()).toEqual(before);
  });

  it('denies an authenticated principal without the grant, despite spoofed headers (403), without writing', async () => {
    const before = await counts();
    const response = await post(body(), ungrantedToken)
      .set('x-role', 'Contributor')
      .set('x-actor-id', grantedId)
      .set('x-principal-id', grantedId);
    expect(response.status).toBe(403);
    expect(await counts()).toEqual(before);
  });

  it('rejects caller-supplied actor fields (400) and domain-invalid content (422) without writing', async () => {
    const before = await counts();
    await post({ ...body(), actorId: grantedId }, grantedToken).expect(400);
    await post({ ...body(), changeReason: '   ' }, grantedToken).expect(422);
    expect(await counts()).toEqual(before);
  });
});
