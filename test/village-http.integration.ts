import { existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { Module } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource, type MigrationInterface } from 'typeorm';
import { configureApp } from '../src/config/configure-app';
import { DATABASE_MIGRATIONS } from '../src/database/database-options';
import { AuditModule } from '../src/modules/audit/audit.module';
import { AUDIT_ENTITIES } from '../src/modules/audit/infrastructure/change-audit.entity';
import { VillageUpdatedAudit1795810000000 } from '../src/modules/audit/infrastructure/village-updated-audit.migration';
import { SessionIssuer } from '../src/modules/identity/application/authentication';
import { AuthorizationDeniedError } from '../src/modules/identity/domain/authorization';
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
 * Village POST and PATCH against real PostgreSQL with the actual guard,
 * session store, scoped policy, TypeORM repository and AuditModule.
 * Synthetic principals, grants and sessions only, in a disposable schema.
 */
describe('Village protected HTTP on real PostgreSQL (synthetic identities)', () => {
  const schema = `village_http_test_${randomUUID().replaceAll('-', '')}`;
  let bootstrap: DataSource;
  let owned: OwnedTestSchema | undefined;
  let source: DataSource;
  let app: NestExpressApplication;
  let grantedId: string;
  let grantedToken: string;
  let ungrantedToken: string;
  let legacyVillageId: string;

  const body = () => ({
    names: [
      { text: 'Synthetic HTTP Village', roles: ['current-common'] },
      {
        text: 'Synthetic Older Name',
        roles: ['historical'],
        context: {
          language: 'en',
          script: 'Latn',
          temporalContext: 'Synthetic archive period',
        },
      },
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
    const patchMigrations = source.migrations.splice(
      DATABASE_MIGRATIONS.length - 2,
    );
    expect(await source.runMigrations()).toHaveLength(
      DATABASE_MIGRATIONS.length - 2,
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
    const legacy = await post(body(), grantedToken).expect(201);
    legacyVillageId = legacy.body.villageId as string;
    source.migrations.push(...patchMigrations);
    expect(
      (await source.runMigrations()).map((migration) => migration.name),
    ).toEqual([
      'VillageRevision1795800000000',
      'VillageUpdatedAudit1795810000000',
    ]);
    expect(await source.runMigrations()).toHaveLength(0);
  }, 30000);

  // Shared teardown: every step runs even if an earlier one fails; failures
  // are reported together. The drop is marker-verified and never skipped
  // silently while an owner exists.
  afterAll(() =>
    runCleanup(villageHttpCleanupSteps({ app, source, owned, bootstrap })),
  );

  describe('protected Village PATCH', () => {
    const change = (
      text = 'Synthetic Revised Village',
      expectedRevision = 1,
    ) => ({
      expectedRevision,
      changeReason: 'Synthetic revision',
      names: [{ text, roles: ['current-common'] }, body().names[1]],
    });

    const patch = (id: string, payload: object, token?: string) => {
      const call = request(app.getHttpServer()).patch(
        `/api/v1/villages/${encodeURIComponent(id)}`,
      );
      if (token) call.set('Authorization', `Bearer ${token}`);
      return call.send(payload);
    };

    async function editableVillage(input = body()) {
      const {
        body: { villageId },
      } = await post(input, grantedToken).expect(201);
      const id = villageId as string;
      await grantEdit(id);
      return id;
    }

    async function grantEdit(
      id: string,
      options: { expired?: boolean; revoked?: boolean } = {},
    ) {
      const grantId = randomUUID();
      await source.query(
        `
        INSERT INTO iam_authority
          (id, "principalId", responsibility, operation, permission, "informationType",
            scope, "validFrom", "expiresAt", revoked)
        VALUES ($1, $2, 'Contributor', 'Edit Village / Geography / Economy', 'W',
          'Village Information', $3::jsonb, $4, $5, $6)
      `,
        [
          grantId,
          grantedId,
          JSON.stringify({ kind: 'village', villageId: id }),
          new Date(Date.now() - 60000),
          new Date(Date.now() + (options.expired ? -1000 : 300000)),
          options.revoked ?? false,
        ],
      );
      return grantId;
    }

    async function snapshot(
      id: string,
      reader: Pick<DataSource, 'query'> = source,
    ) {
      const [row] = await reader.query(
        `
        SELECT revision,
          (SELECT jsonb_agg(name_text ORDER BY name_ordinal) FROM village_name WHERE village_id = $1) AS names,
          (SELECT jsonb_agg(role_code ORDER BY name_ordinal, role_code) FROM village_name_role WHERE village_id = $1) AS roles,
          (SELECT jsonb_agg(description ORDER BY fact_ordinal) FROM village_identity_fact WHERE village_id = $1) AS facts,
          (SELECT knowledge_state FROM village_administrative_affiliation WHERE village_id = $1) AS affiliation,
          (SELECT knowledge_state FROM village_geographic_proximity WHERE village_id = $1) AS proximity,
          (SELECT jsonb_agg(designation ORDER BY place_ordinal) FROM village_geographic_proximity_place WHERE village_id = $1) AS places
        FROM village WHERE id = $1
      `,
        [id],
      );
      return row;
    }

    async function assertionRows(id: string) {
      const [rows] = await source.query<Record<string, unknown[]>[]>(
        `
        SELECT
          ARRAY(SELECT to_jsonb(n) || jsonb_build_object('row', n.ctid::text)
                FROM village_name n WHERE village_id = $1 ORDER BY name_ordinal) AS names,
          ARRAY(SELECT to_jsonb(r) || jsonb_build_object('row', r.ctid::text)
                FROM village_name_role r WHERE village_id = $1 ORDER BY name_ordinal, role_code) AS roles,
          ARRAY(SELECT to_jsonb(f) || jsonb_build_object('row', f.ctid::text)
                FROM village_identity_fact f WHERE village_id = $1 ORDER BY fact_ordinal) AS facts,
          ARRAY(SELECT to_jsonb(p) || jsonb_build_object('row', p.ctid::text)
                FROM village_geographic_proximity p WHERE village_id = $1) AS proximity,
          ARRAY(SELECT to_jsonb(p) || jsonb_build_object('row', p.ctid::text)
                FROM village_geographic_proximity_place p WHERE village_id = $1 ORDER BY place_ordinal) AS places
        `,
        [id],
      );
      return rows;
    }

    const audits = (id: string, reader: Pick<DataSource, 'query'> = source) =>
      reader.query(
        `
      SELECT action, actor_id, reason FROM change_audit_event
      WHERE village_id = $1 ORDER BY action
    `,
        [id],
      );

    it('backfills an existing Village without losing earlier Audit and keeps database constraints', async () => {
      expect(await snapshot(legacyVillageId)).toMatchObject({
        revision: 1,
        names: ['Synthetic HTTP Village', 'Synthetic Older Name'],
      });
      expect(await audits(legacyVillageId)).toEqual([
        {
          action: 'VillageCreated',
          actor_id: grantedId,
          reason: 'Synthetic HTTP admission',
        },
      ]);
      await expect(
        source.query('UPDATE village SET revision = 0 WHERE id = $1', [
          legacyVillageId,
        ]),
      ).rejects.toMatchObject({ driverError: { code: '23514' } });
      await expect(
        source.query(
          "UPDATE change_audit_event SET reason = 'rewrite' WHERE village_id = $1",
          [legacyVillageId],
        ),
      ).rejects.toMatchObject({ driverError: { code: '55000' } });
    });

    it('returns 401 for missing and invalid authentication and 403 for wrong or missing W', async () => {
      const id = await editableVillage();
      const {
        body: { villageId: other },
      } = await post(body(), grantedToken).expect(201);
      await patch(id, change()).expect(401);
      await patch(id, change(), 'invalid-synthetic-token').expect(401);
      await patch(id, change(), ungrantedToken)
        .set('x-actor-id', grantedId)
        .expect(403);
      await patch(other, change(), grantedToken).expect(403);
      expect(await snapshot(id)).toMatchObject({ revision: 1 });
      expect(await snapshot(other)).toMatchObject({ revision: 1 });
    });

    it.each(['expired', 'revoked'] as const)(
      'denies a %s exact grant with no update',
      async (state) => {
        const {
          body: { villageId: id },
        } = await post(body(), grantedToken).expect(201);
        await grantEdit(id, { [state]: true });
        await patch(id, change(), grantedToken).expect(403);
        expect(await snapshot(id)).toMatchObject({ revision: 1 });
      },
    );

    it('rejects invalid shape, injected fields and invalid semantic changes', async () => {
      const id = await editableVillage();
      for (const key of [
        'actorId',
        'principalId',
        'scope',
        'grant',
        'verified',
        'classification',
        'occurredAt',
        'publish',
        'revision',
      ]) {
        await patch(
          id,
          { ...change(), [key]: 'synthetic' },
          grantedToken,
        ).expect(400);
      }
      await patch(
        id,
        { ...change(), expectedRevision: '1' },
        grantedToken,
      ).expect(400);
      await patch(
        id,
        { ...change(), expectedRevision: 0 },
        grantedToken,
      ).expect(400);
      await patch(
        id,
        {
          ...change(),
          names: [{ ...change().names[0], principalId: 'synthetic' }],
        },
        grantedToken,
      ).expect(400);
      await patch(
        id,
        {
          ...change(),
          geography: { proximity: { state: 'unknown', places: [] } },
        },
        grantedToken,
      ).expect(400);
      await patch(id, { ...change(), changeReason: ' ' }, grantedToken).expect(
        422,
      );
      await patch(id, { ...change(), names: [] }, grantedToken).expect(422);
      await patch(
        id,
        { expectedRevision: 1, changeReason: 'Reason' },
        grantedToken,
      ).expect(422);
      expect(await snapshot(id)).toMatchObject({ revision: 1 });
      expect(await audits(id)).toHaveLength(1);
    });

    it('returns 404 for an authorized absent ID and 409 for a stale revision', async () => {
      const id = await editableVillage();
      const missing = 'absent-synthetic-village';
      await patch(missing, change(), grantedToken).expect(403);
      await grantEdit(missing);
      await patch(missing, change(), grantedToken)
        .expect('Content-Type', /problem\+json/)
        .expect(404);
      await patch(id, change('Stale', 2), grantedToken)
        .expect('Content-Type', /problem\+json/)
        .expect(409, {
          type: 'about:blank',
          title: 'Conflict',
          status: 409,
          detail: 'Conflict',
        });
      expect(await snapshot(id)).toMatchObject({ revision: 1 });
      expect(await audits(id)).toHaveLength(1);
    });

    it('returns only the update receipt and preserves prior facts, roles and explicit geography', async () => {
      const id = await editableVillage();
      await patch(
        id,
        {
          expectedRevision: 1,
          changeReason: 'Synthetic geography change',
          geography: {
            administrativeAffiliation: { state: 'not-applicable' },
            proximity: {
              state: 'not-verified',
              places: [{ designation: 'Synthetic nearby place' }],
            },
          },
        },
        grantedToken,
      )
        .expect('Cache-Control', 'no-store')
        .expect(200, { villageId: id, revision: 2 });
      expect(await snapshot(id)).toEqual({
        revision: 2,
        names: ['Synthetic HTTP Village', 'Synthetic Older Name'],
        roles: ['current-common', 'historical'],
        facts: ['Synthetic place context'],
        affiliation: 'not-applicable',
        proximity: 'not-verified',
        places: ['Synthetic nearby place'],
      });
      expect(
        await source.query(
          `SELECT name_text, language, script, temporal_context
         FROM village_name JOIN village_name_role USING (village_id, name_ordinal)
         WHERE village_id = $1 AND role_code = 'historical'`,
          [id],
        ),
      ).toEqual([
        {
          name_text: 'Synthetic Older Name',
          language: 'en',
          script: 'Latn',
          temporal_context: 'Synthetic archive period',
        },
      ]);
      await patch(
        id,
        {
          ...change('Synthetic New Name', 2),
          identityContext: {
            status: 'resolved',
            facts: [
              ...body().identityContext.facts,
              {
                kind: 'geographic-context',
                description: 'Synthetic updated context',
              },
            ],
          },
        },
        grantedToken,
      ).expect(200, { villageId: id, revision: 3 });
      expect(await snapshot(id)).toEqual({
        revision: 3,
        names: ['Synthetic New Name', 'Synthetic Older Name'],
        roles: ['current-common', 'historical'],
        facts: ['Synthetic place context', 'Synthetic updated context'],
        affiliation: 'not-applicable',
        proximity: 'not-verified',
        places: ['Synthetic nearby place'],
      });
      expect(await audits(id)).toEqual(
        expect.arrayContaining([
          {
            action: 'VillageCreated',
            actor_id: grantedId,
            reason: 'Synthetic HTTP admission',
          },
          {
            action: 'VillageUpdated',
            actor_id: grantedId,
            reason: 'Synthetic geography change',
          },
          {
            action: 'VillageUpdated',
            actor_id: grantedId,
            reason: 'Synthetic revision',
          },
        ]),
      );
    });

    const knownPlaces = [
      { designation: 'Synthetic first place' },
      { designation: 'Synthetic second place' },
    ];

    function villageWithAssertions() {
      const input = body();
      return {
        ...input,
        identityContext: {
          ...input.identityContext,
          facts: [
            ...input.identityContext.facts,
            {
              kind: 'geographic-context',
              description: 'Synthetic second fact',
            },
          ],
        },
        geography: {
          ...input.geography,
          proximity: { state: 'known', places: knownPlaces },
        },
      };
    }

    it.each([
      [
        'historical name replacement',
        {
          names: [body().names[0], { ...body().names[1], text: 'Replacement' }],
        },
      ],
      ['historical name removal', { names: [body().names[0]] }],
      [
        'historical name reclassification',
        {
          names: [
            body().names[0],
            { ...body().names[1], roles: ['alternative'] },
          ],
        },
      ],
      ['historical name reordering', { names: [...body().names].reverse() }],
      [
        'identity fact replacement',
        {
          identityContext: {
            ...body().identityContext,
            facts: [{ kind: 'place', description: 'Replacement' }],
          },
        },
      ],
      ['identity fact removal', { identityContext: body().identityContext }],
      [
        'known proximity replacement',
        {
          geography: {
            proximity: {
              state: 'known',
              places: [knownPlaces[0], { designation: 'Replacement' }],
            },
          },
        },
      ],
      [
        'known proximity place removal',
        {
          geography: {
            proximity: { state: 'known', places: [knownPlaces[0]] },
          },
        },
      ],
      [
        'known proximity removal',
        { geography: { proximity: { state: 'unknown' } } },
      ],
    ] satisfies [string, object][])(
      'rejects %s without changing rows, revision or Audit',
      async (_case, sections) => {
        const id = await editableVillage(villageWithAssertions());
        const before = await snapshot(id);
        const assertions = await assertionRows(id);
        const evidence = await audits(id);
        await patch(
          id,
          {
            expectedRevision: 1,
            changeReason: 'Synthetic prohibited edit',
            ...sections,
          },
          grantedToken,
        )
          .expect('Content-Type', /problem\+json/)
          .expect(422, {
            type: 'about:blank',
            title: 'Unprocessable Entity',
            status: 422,
            detail: 'Unprocessable Entity',
          });
        expect(await snapshot(id)).toEqual(before);
        expect(await assertionRows(id)).toEqual(assertions);
        expect(await audits(id)).toEqual(evidence);
      },
    );

    it('appends names, identity facts and known places without rewriting their existing rows', async () => {
      const input = villageWithAssertions();
      const id = await editableVillage(input);
      const before = await assertionRows(id);
      await patch(
        id,
        {
          expectedRevision: 1,
          changeReason: 'Synthetic additive information',
          names: [
            ...input.names,
            { text: 'Synthetic additional name', roles: ['alternative'] },
          ],
          identityContext: {
            ...input.identityContext,
            facts: [
              ...input.identityContext.facts,
              {
                kind: 'geographic-context',
                description: 'Synthetic additional fact',
              },
            ],
          },
          geography: {
            proximity: {
              state: 'known',
              places: [
                ...knownPlaces,
                { designation: 'Synthetic additional place' },
              ],
            },
          },
        },
        grantedToken,
      ).expect(200, { villageId: id, revision: 2 });
      const after = await assertionRows(id);
      expect(after.names).toEqual([
        ...before.names,
        expect.objectContaining({
          name_ordinal: 2,
          name_text: 'Synthetic additional name',
        }),
      ]);
      expect(after.roles).toEqual([
        ...before.roles,
        expect.objectContaining({ name_ordinal: 2, role_code: 'alternative' }),
      ]);
      expect(after.facts).toEqual([
        ...before.facts,
        expect.objectContaining({
          fact_ordinal: 2,
          description: 'Synthetic additional fact',
        }),
      ]);
      expect(after.proximity).toEqual(before.proximity);
      expect(after.places).toEqual([
        ...before.places,
        expect.objectContaining({
          place_ordinal: 2,
          designation: 'Synthetic additional place',
        }),
      ]);
      expect(await audits(id)).toHaveLength(2);
    });

    it('fails closed when persisted ordinals cannot be reconciled without re-keying', async () => {
      const id = await editableVillage();
      await source.query(
        'UPDATE village_identity_fact SET fact_ordinal = 2 WHERE village_id = $1',
        [id],
      );
      const before = await assertionRows(id);

      await patch(id, change(), grantedToken).expect(503);
      expect(await snapshot(id)).toMatchObject({ revision: 1 });
      expect(await assertionRows(id)).toEqual(before);
      expect(await audits(id)).toHaveLength(1);
    });

    it('refuses rollback of the VillageUpdated Audit migration and preserves both Audit actions', async () => {
      const id = await editableVillage();
      await patch(id, change(), grantedToken).expect(200);
      const before = await audits(id);
      expect(before).toEqual([
        {
          action: 'VillageCreated',
          actor_id: grantedId,
          reason: 'Synthetic HTTP admission',
        },
        {
          action: 'VillageUpdated',
          actor_id: grantedId,
          reason: 'Synthetic revision',
        },
      ]);

      const migration: MigrationInterface =
        new VillageUpdatedAudit1795810000000();
      await expect(
        source.transaction(async ({ queryRunner }) => {
          if (!queryRunner) throw new Error('Expected a transaction runner.');
          await migration.down(queryRunner);
        }),
      ).rejects.toThrow(
        'Protected Village update evidence requires a separately reviewed retention migration.',
      );

      expect(await audits(id)).toEqual(before);
      await patch(
        id,
        change('Synthetic subsequent revision', 2),
        grantedToken,
      ).expect(200, { villageId: id, revision: 3 });
      expect(await audits(id)).toHaveLength(3);
    });

    it('keeps the revision and Audit count for a semantic no-op', async () => {
      const id = await editableVillage();
      await patch(
        id,
        {
          expectedRevision: 1,
          changeReason: 'Same state',
          geography: { proximity: { state: 'unknown' } },
        },
        grantedToken,
      ).expect(200, { villageId: id, revision: 1 });
      expect(await audits(id)).toHaveLength(1);
    });

    it('commits exactly one concurrent revision and one update Audit', async () => {
      const id = await editableVillage();
      const [a, b] = await Promise.all([
        patch(id, change('Concurrent A'), grantedToken),
        patch(id, change('Concurrent B'), grantedToken),
      ]);
      expect([a.status, b.status].sort()).toEqual([200, 409]);
      expect(await snapshot(id)).toMatchObject({
        revision: 2,
        names: [
          a.status === 200 ? 'Concurrent A' : 'Concurrent B',
          'Synthetic Older Name',
        ],
      });
      const entries = await audits(id);
      expect(entries).toHaveLength(2);
      expect(entries[1]).toMatchObject({
        action: 'VillageUpdated',
        actor_id: grantedId,
      });
    });

    it('rolls back the revision, Village child rows and real Audit when final authorization expires', async () => {
      const { body: created } = await post(body(), grantedToken).expect(201);
      const id = created.villageId as string;
      const grantId = await grantEdit(id);
      const before = await snapshot(id);
      const beforeAudit = await audits(id);
      const payload = {
        ...change('Synthetic staged name'),
        identityContext: {
          status: 'resolved',
          facts: [
            ...body().identityContext.facts,
            {
              kind: 'geographic-context',
              description: 'Synthetic staged fact',
            },
          ],
        },
        geography: {
          administrativeAffiliation: { state: 'not-applicable' },
          proximity: {
            state: 'known',
            places: [{ designation: 'Synthetic staged place' }],
          },
        },
      };

      const work = app.get(IdentityUnitOfWork);
      const register = work.registerAuthorization.bind(work);
      let stagedVillage: unknown;
      let stagedAudit: unknown;
      let expired: boolean | undefined;
      let finalFailure: unknown;

      // Wrap the real SEC-02 callback to change the fixture grant only after
      // the host write, actual Audit append and deferred integrity checks.
      const hook = jest
        .spyOn(work, 'registerAuthorization')
        .mockImplementationOnce((transaction, check) =>
          register(transaction, async () => {
            const manager = work.manager(transaction);
            stagedVillage = await snapshot(id, manager);
            stagedAudit = await audits(id, manager);
            await manager.query(
              `UPDATE iam_authority SET "expiresAt" = clock_timestamp() - interval '1 second'
             WHERE id = $1`,
              [grantId],
            );
            const [grant] = await manager.query<{ expired: boolean }[]>(
              'SELECT "expiresAt" <= clock_timestamp() AS expired FROM iam_authority WHERE id = $1',
              [grantId],
            );
            expired = grant.expired;
            try {
              await check();
            } catch (error) {
              finalFailure = error;
              throw error;
            }
          }),
        );

      try {
        await patch(id, payload, grantedToken)
          .expect('Content-Type', /problem\+json/)
          .expect(503, {
            type: 'about:blank',
            title: 'Service Unavailable',
            status: 503,
            detail: 'The request could not be completed.',
          });
      } finally {
        hook.mockRestore();
      }

      expect(stagedVillage).toEqual({
        revision: 2,
        names: ['Synthetic staged name', 'Synthetic Older Name'],
        roles: ['current-common', 'historical'],
        facts: ['Synthetic place context', 'Synthetic staged fact'],
        affiliation: 'not-applicable',
        proximity: 'known',
        places: ['Synthetic staged place'],
      });
      expect(stagedAudit).toEqual([
        ...beforeAudit,
        {
          action: 'VillageUpdated',
          actor_id: grantedId,
          reason: payload.changeReason,
        },
      ]);
      expect(expired).toBe(true);
      expect(finalFailure).toBeInstanceOf(AuthorizationDeniedError);
      expect(await snapshot(id)).toEqual(before);
      expect(await audits(id)).toEqual(beforeAudit);

      // The test's in-transaction expiry and its staged writes rolled back.
      await patch(id, payload, grantedToken).expect(200, {
        villageId: id,
        revision: 2,
      });
      expect(await snapshot(id)).toEqual(stagedVillage);
      expect(await audits(id)).toEqual(stagedAudit);
    });

    it('rolls back both revision and child writes when the real Audit insert fails', async () => {
      const id = await editableVillage();
      const before = await snapshot(id);
      await source.query(`
        CREATE FUNCTION fixture_reject_update_audit() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
          RAISE EXCEPTION 'private synthetic Audit diagnostic';
        END;
        $$;
        CREATE TRIGGER fixture_force_update_audit_failure BEFORE INSERT ON change_audit_event
          FOR EACH ROW WHEN (NEW.action = 'VillageUpdated' AND NEW.reason = 'Synthetic forced audit failure')
          EXECUTE FUNCTION fixture_reject_update_audit();
      `);
      const response = await patch(
        id,
        {
          ...change(),
          changeReason: 'Synthetic forced audit failure',
          geography: {
            proximity: {
              state: 'known',
              places: [{ designation: 'Synthetic attempted place' }],
            },
          },
        },
        grantedToken,
      )
        .expect('Content-Type', /problem\+json/)
        .expect(503);
      expect(JSON.stringify(response.body)).not.toContain('diagnostic');
      expect(await snapshot(id)).toEqual(before);
      expect(await audits(id)).toHaveLength(1);
      await patch(id, change(), grantedToken).expect(200, {
        villageId: id,
        revision: 2,
      });
    });
  });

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
