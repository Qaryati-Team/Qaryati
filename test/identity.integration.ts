import { existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { IdentityModule } from '../src/modules/identity/identity.module';
import {
  IMPORTANT_CHANGE_EVIDENCE,
  ImportantChangeEvidence,
} from '../src/modules/identity/application/important-change-evidence';
import { VillageIntegrationModule } from '../src/modules/village/village-integration.module';
import {
  AuthenticationService,
  SessionIssuer,
  tokenDigest,
} from '../src/modules/identity/application/authentication';
import {
  CreateVillagePolicy,
  CreationScopeResolver,
  PolicyDecision,
} from '../src/modules/identity/application/policy';
import {
  AuthorityEntity,
  IDENTITY_ENTITIES,
  PrincipalEntity,
  SessionEntity,
} from '../src/modules/identity/infrastructure/entities';
import { DATABASE_MIGRATIONS } from '../src/database/database-options';
import { IdentityStore } from '../src/modules/identity/infrastructure/identity-store';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import {
  CreateVillageCommand,
  CreateVillageHandler,
} from '../src/modules/village/application';
import {
  GeographicKnowledgeState,
  IdentityContextKind,
  IdentityResolutionStatus,
  VillageId,
  VillageNameRole,
} from '../src/modules/village/domain';
import { CREATE_REQUEST } from './support/identity-fixture';
import {
  TypeOrmVillageRepository,
  VILLAGE_ENTITIES,
} from '../src/modules/village/infrastructure/persistence';

/**
 * Village tables reject TRUNCATE (VillageNameRoleIntegrity1794760000000), so
 * they are cleaned with child-first DELETEs in one READ COMMITTED transaction.
 * The deferred integrity checks skip Villages whose row was deleted.
 */
const VILLAGE_CLEANUP_ORDER = [
  'village_geographic_proximity_place',
  'village_geographic_proximity',
  'village_administrative_affiliation',
  'village_identity_fact',
  'village_name_role',
  'village_name',
  'village',
];

@Module({})
class DatabaseFixtureModule {}
@Module({})
class EvidenceFixtureModule {}

describe('Isolated PostgreSQL identity/session/authorization integration', () => {
  const schema = `iam_test_${randomUUID().replaceAll('-', '')}`;
  let bootstrap: DataSource;
  let source: DataSource;
  let work: IdentityUnitOfWork;
  let store: IdentityStore;
  let auth: AuthenticationService;
  let policy: PolicyDecision;
  let create: CreateVillagePolicy;
  let principalId: string;
  let grantId: string;
  let issued: { token: string; sessionId: string };
  let principal: Parameters<PolicyDecision['evaluate']>[1]['principal'];
  beforeAll(async () => {
    if (existsSync('.env')) process.loadEnvFile('.env');
    if (
      process.env.IDENTITY_TEST_ALLOW_SCHEMA !== 'true' ||
      !process.env.DB_NAME?.endsWith('_test')
    )
      throw new Error(
        'Identity integration requires IDENTITY_TEST_ALLOW_SCHEMA=true and an isolated DB_NAME ending in _test.',
      );
    const connection = {
      type: 'postgres' as const,
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT),
      username: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      logging: false as const,
      synchronize: false,
      migrationsRun: false,
    };
    bootstrap = await new DataSource(connection).initialize();
    await bootstrap.query(`CREATE SCHEMA ${schema}`);
    source = await new DataSource({
      ...connection,
      schema,
      extra: {
        options: `-c search_path=${schema}`,
        max: 6,
        statement_timeout: 5000,
      },
      entities: [...IDENTITY_ENTITIES, ...VILLAGE_ENTITIES],
      migrations: [...DATABASE_MIGRATIONS],
    }).initialize();
    expect(DATABASE_MIGRATIONS).toHaveLength(4);
    expect(await source.runMigrations()).toHaveLength(
      DATABASE_MIGRATIONS.length,
    );
    expect(await source.runMigrations()).toHaveLength(0);
    await source.query('CREATE TABLE synthetic_content (id text PRIMARY KEY)');
    await source.query(
      'CREATE TABLE synthetic_audit (target text NOT NULL REFERENCES synthetic_content(id), actor uuid NOT NULL REFERENCES iam_principal(id), reason text NOT NULL)',
    );
    await source.query(
      'CREATE TABLE synthetic_village_audit (target text NOT NULL REFERENCES village(id), actor uuid NOT NULL REFERENCES iam_principal(id), reason text NOT NULL)',
    );
    work = new IdentityUnitOfWork(source);
    store = new IdentityStore(source, work);
    auth = new AuthenticationService(store);
    policy = new PolicyDecision(auth, store, work);
    create = new CreateVillagePolicy(
      new CreationScopeResolver(auth, store, work),
      policy,
      work,
    );
  }, 20000);
  afterAll(async () => {
    if (source?.isInitialized) await source.destroy();
    if (bootstrap?.isInitialized) {
      await bootstrap.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
      await bootstrap.destroy();
    }
  });
  beforeEach(async () => {
    await source.transaction('READ COMMITTED', async (manager) => {
      const truncatable = source.entityMetadatas
        .map((metadata) => metadata.tableName)
        .filter(
          (table) =>
            !VILLAGE_CLEANUP_ORDER.includes(table) && table !== 'iam_principal',
        );
      // Referencing synthetic tables are truncated in the same statement.
      await manager.query(
        'TRUNCATE synthetic_audit, synthetic_content, synthetic_village_audit, ' +
          truncatable.map((table) => `"${schema}"."${table}"`).join(', '),
      );
      for (const table of VILLAGE_CLEANUP_ORDER) {
        await manager.query(`DELETE FROM "${schema}"."${table}"`);
      }
      // Required audit FK references principals even when the audit table is empty;
      // delete principals after their dependents rather than TRUNCATE CASCADE.
      await manager.query(`DELETE FROM "${schema}"."iam_principal"`);
    });
    principalId = randomUUID();
    grantId = randomUUID();
    await source
      .getRepository(PrincipalEntity)
      .insert({ id: principalId, kind: 'human', disabled: false });
    await source.getRepository(AuthorityEntity).insert({
      id: grantId,
      principalId,
      responsibility: 'Contributor',
      operation: CREATE_REQUEST.operation,
      permission: 'W',
      informationType: CREATE_REQUEST.informationType,
      scope: CREATE_REQUEST.scope,
      validFrom: new Date(Date.now() - 1000),
      expiresAt: new Date(Date.now() + 60000),
      revoked: false,
      approval: null,
    });
    issued = await new SessionIssuer(store, () => true).issue(
      principalId,
      60000,
    );
    const result = await auth.authenticate(`Bearer ${issued.token}`);
    if (result.status !== 'authenticated')
      throw new Error('Authentication failed');
    principal = result.principal;
  });
  it('applies the authoritative migration sequence, including Village role integrity', async () => {
    const executed: { name: string }[] = await source.query(
      `SELECT name FROM "${schema}"."migrations" ORDER BY id`,
    );
    expect(executed.map((row) => row.name)).toEqual(
      DATABASE_MIGRATIONS.map((migration) => migration.name),
    );
    const triggers: { name: string }[] = await source.query(
      `SELECT t.tgname AS name
         FROM pg_trigger t
         JOIN pg_class c ON c.oid = t.tgrelid
         JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = $1
          AND t.tgname IN (
            'trg_village_name_persistence_complete',
            'trg_village_name_role_reject_truncate'
          )`,
      [schema],
    );
    expect(triggers.map((row) => row.name).sort()).toEqual([
      'trg_village_name_persistence_complete',
      'trg_village_name_role_reject_truncate',
    ]);
    await expect(
      source.query('TRUNCATE village_name_role'),
    ).rejects.toMatchObject({
      driverError: {
        code: '0A000',
        message: 'TRUNCATE bypasses Village aggregate integrity checks.',
      },
    });
  });
  it('persists only digests, authenticates through PostgreSQL, revokes and disables', async () => {
    const row = await source
      .getRepository(SessionEntity)
      .createQueryBuilder('s')
      .addSelect('s.digest')
      .getOneOrFail();
    expect(row.digest).toBe(tokenDigest(issued.token));
    expect(row.digest).not.toContain(issued.token);
    await store.revokeSession(issued.sessionId);
    expect((await auth.authenticate(`Bearer ${issued.token}`)).status).toBe(
      'not-authenticated',
    );
    const fresh = await new SessionIssuer(store, () => true).issue(
      principalId,
      60000,
    );
    await store.disablePrincipal(principalId);
    expect((await auth.authenticate(`Bearer ${fresh.token}`)).status).toBe(
      'not-authenticated',
    );
    await expect(
      new SessionIssuer(store, () => true).issue(principalId, 60000),
    ).rejects.toThrow();
  });
  it('enforces DB constraints, expired sessions and wrong authority', async () => {
    await expect(
      source.getRepository(SessionEntity).insert({
        id: randomUUID(),
        principalId,
        digest: 'raw-token',
        expiresAt: new Date(),
        revokedAt: null,
      }),
    ).rejects.toThrow();
    await source
      .getRepository(SessionEntity)
      .update({ id: issued.sessionId }, { expiresAt: new Date(0) });
    expect((await auth.authenticate(`Bearer ${issued.token}`)).status).toBe(
      'not-authenticated',
    );
    await expect(
      work.run((tx) =>
        policy.evaluate(CREATE_REQUEST, { principal, transaction: tx }),
      ),
    ).rejects.toThrow();
    await source
      .getRepository(SessionEntity)
      .update(
        { id: issued.sessionId },
        { expiresAt: new Date(Date.now() + 60000) },
      );
    await source
      .getRepository(AuthorityEntity)
      .update(
        { id: grantId },
        { scope: { kind: 'creation', authorityScope: 'wrong' } },
      );
    await expect(
      work.run((tx) =>
        policy.evaluate(CREATE_REQUEST, { principal, transaction: tx }),
      ),
    ).rejects.toThrow();
  });
  const command: CreateVillageCommand = {
    names: [
      { text: 'Synthetic village', roles: [VillageNameRole.CurrentCommon] },
    ],
    identityContext: {
      status: IdentityResolutionStatus.Resolved,
      facts: [
        {
          kind: IdentityContextKind.Place,
          description: 'Synthetic distinguishing context',
        },
      ],
    },
    geography: {
      administrativeAffiliation: { state: GeographicKnowledgeState.Unknown },
      proximity: { state: GeographicKnowledgeState.Unknown },
    },
    changeReason: 'Synthetic admission',
  };
  function handler(failAudit: boolean, realVillage = false) {
    return new CreateVillageHandler({
      principalResolver: auth,
      authorization: create,
      unitOfWork: work,
      idSupplier: { next: () => VillageId.from(randomUUID()) },
      repository: realVillage
        ? new TypeOrmVillageRepository(work)
        : {
            insert: async (village, tx) => {
              await work
                .manager(tx)
                .query('INSERT INTO synthetic_content(id) VALUES ($1)', [
                  village.id.value,
                ]);
            },
          },
      audit: {
        appendVillageCreated: async (input) => {
          const identity = auth.identity(input.actor);
          await work
            .manager(input.transaction)
            .query(
              `INSERT INTO ${realVillage ? 'synthetic_village_audit' : 'synthetic_audit'}(target,actor,reason) VALUES ($1,$2,$3)`,
              [
                failAudit ? 'missing-target' : input.target.id.value,
                identity?.principalId,
                input.reason,
              ],
            );
        },
      },
    });
  }
  it('integrates the real Member 2 handler and commits content with trusted audit atomically', async () => {
    const result = await auth.authenticate(`Bearer ${issued.token}`);
    if (result.status !== 'authenticated') throw new Error();
    const receipt = await handler(false).execute(command, result.context);
    expect(Object.keys(receipt)).toEqual(['villageId']);
    expect(
      await source.query('SELECT actor, reason FROM synthetic_audit'),
    ).toEqual([{ actor: principalId, reason: command.changeReason }]);
    expect(await source.query('SELECT id FROM synthetic_content')).toEqual([
      { id: receipt.villageId.value },
    ]);
  });
  it.each([false, true])(
    'uses the merged Village repository with the shared IAM transaction (audit failure=%s)',
    async (failAudit) => {
      const result = await auth.authenticate(`Bearer ${issued.token}`);
      if (result.status !== 'authenticated')
        throw new Error('Fixture authentication failed');
      const operation = handler(failAudit, true).execute(
        command,
        result.context,
      );
      if (failAudit) {
        await expect(operation).rejects.toMatchObject({
          outcome: 'unavailable',
        });
        for (const entity of VILLAGE_ENTITIES)
          expect(await source.getRepository(entity.options.name).count()).toBe(
            0,
          );
        expect(
          await source.query('SELECT * FROM synthetic_village_audit'),
        ).toEqual([]);
      } else {
        const receipt = await operation;
        expect(await source.query('SELECT id FROM village')).toEqual([
          { id: receipt.villageId.value },
        ]);
        expect(
          await source.query(
            'SELECT actor, reason FROM synthetic_village_audit',
          ),
        ).toEqual([{ actor: principalId, reason: command.changeReason }]);
      }
    },
  );
  it.each(['success', 'missing', 'failure', 'revoked', 'expiry', 'concurrent'])(
    'composes the registered business handler with real persistence (AUD-01 %s)',
    async (mode) => {
      let actorResolver!: AuthenticationService;
      let transactionOwner!: IdentityUnitOfWork;
      let pendingRevocation: Promise<void> | undefined;
      const evidence: ImportantChangeEvidence = {
        append: async (input) => {
          expect(input.action).toBe('VillageCreated');
          expect(input.target.kind).toBe('Village');
          const actor = actorResolver.actor(input.actor);
          await transactionOwner
            .manager(input.transaction)
            .query(
              'INSERT INTO synthetic_village_audit(target, actor, reason) VALUES ($1, $2, $3)',
              [
                mode === 'failure' ? 'missing-target' : input.target.id,
                actor?.id,
                input.reason,
              ],
            );
          if (mode === 'expiry')
            await transactionOwner
              .manager(input.transaction)
              .query('SELECT pg_sleep(1.1)');
          if (mode === 'concurrent')
            pendingRevocation = store.revokeAuthority(grantId);
        },
      };
      const module = await Test.createTestingModule({
        imports: [
          {
            module: DatabaseFixtureModule,
            global: true,
            providers: [{ provide: DataSource, useValue: source }],
            exports: [DataSource],
          },
          VillageIntegrationModule.register(
            mode === 'missing'
              ? []
              : [
                  {
                    module: EvidenceFixtureModule,
                    imports: [IdentityModule],
                    providers: [
                      {
                        provide: IMPORTANT_CHANGE_EVIDENCE,
                        useValue: evidence,
                      },
                    ],
                    exports: [IMPORTANT_CHANGE_EVIDENCE],
                  },
                ],
          ),
        ],
      }).compile();
      try {
        actorResolver = module.get(AuthenticationService);
        transactionOwner = module.get(IdentityUnitOfWork);
        const context = await actorResolver.authenticate(
          `Bearer ${issued.token}`,
        );
        if (context.status !== 'authenticated')
          throw new Error('Fixture authentication failed');
        if (mode === 'revoked') await store.revokeAuthority(grantId);
        if (mode === 'expiry')
          await source
            .getRepository(SessionEntity)
            .update(
              { id: issued.sessionId },
              { expiresAt: new Date(Date.now() + 1000) },
            );
        const execute = module
          .get(CreateVillageHandler)
          .execute(command, context.context);
        if (mode === 'success' || mode === 'concurrent') {
          const result = await execute;
          expect(
            await source.query(
              'SELECT target, actor FROM synthetic_village_audit',
            ),
          ).toEqual([{ target: result.villageId.value, actor: principalId }]);
          if (mode === 'concurrent') {
            await pendingRevocation;
            await expect(
              module
                .get(CreateVillageHandler)
                .execute(command, context.context),
            ).rejects.toMatchObject({ outcome: 'not-authorized' });
            expect(await source.query('SELECT id FROM village')).toHaveLength(
              1,
            );
          }
        } else {
          await expect(execute).rejects.toMatchObject({
            outcome: mode === 'revoked' ? 'not-authorized' : 'unavailable',
          });
          expect(
            await source.query('SELECT * FROM synthetic_village_audit'),
          ).toEqual([]);
          for (const entity of VILLAGE_ENTITIES)
            expect(
              await source.getRepository(entity.options.name).count(),
            ).toBe(0);
        }
      } finally {
        await pendingRevocation;
        await module.close();
      }
    },
  );
  it('rolls back insertion on required audit target failure', async () => {
    const result = await auth.authenticate(`Bearer ${issued.token}`);
    if (result.status !== 'authenticated') throw new Error();
    await expect(
      handler(true).execute(command, result.context),
    ).rejects.toMatchObject({ outcome: 'unavailable' });
    expect(await source.query('SELECT * FROM synthetic_content')).toEqual([]);
    expect(await source.query('SELECT * FROM synthetic_audit')).toEqual([]);
  });
  it('rechecks expiry after writes and rolls back at the commit authorization boundary', async () => {
    await expect(
      work.run(async (transaction) => {
        expect(
          (await policy.evaluate(CREATE_REQUEST, { principal, transaction }))
            .effect,
        ).toBe('allow');
        await source
          .getRepository(AuthorityEntity)
          .update(
            { id: grantId },
            { validFrom: new Date(0), expiresAt: new Date(1) },
          );
        await work
          .manager(transaction)
          .query("INSERT INTO synthetic_content VALUES ('expiry')");
      }),
    ).rejects.toThrow();
    expect(await source.query('SELECT * FROM synthetic_content')).toEqual([]);
  });
  it('serializes concurrent revocation after authorized work, then denies replay', async () => {
    let release!: () => void;
    let entered!: () => void;
    const hold = new Promise<void>((resolve) => {
      release = resolve;
    });
    const ready = new Promise<void>((resolve) => {
      entered = resolve;
    });
    const write = work.run(async (transaction) => {
      expect(
        (await policy.evaluate(CREATE_REQUEST, { principal, transaction }))
          .effect,
      ).toBe('allow');
      await work
        .manager(transaction)
        .query("INSERT INTO synthetic_content VALUES ('before-revocation')");
      entered();
      await hold;
    });
    await ready;
    const revocation = store.revokeAuthority(grantId);
    try {
      let waiting = false;
      for (let i = 0; i < 100; i++) {
        const rows: { waiting: boolean }[] = await bootstrap.query(
          "SELECT EXISTS (SELECT 1 FROM pg_locks WHERE locktype='advisory' AND NOT granted AND classid=72619 AND objid=26) AS waiting",
        );
        if (rows[0].waiting) {
          waiting = true;
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
      expect(waiting).toBe(true);
    } finally {
      release();
      await write;
      await revocation;
    }
    await expect(
      work.run((tx) =>
        policy.evaluate(CREATE_REQUEST, { principal, transaction: tx }),
      ),
    ).rejects.toThrow();
    expect(await source.query('SELECT id FROM synthetic_content')).toEqual([
      { id: 'before-revocation' },
    ]);
  });
  it('denies when revocation precedes authorization and rejects closed contexts', async () => {
    await store.revokeAuthority(grantId);
    await expect(
      work.run((tx) =>
        policy.evaluate(CREATE_REQUEST, { principal, transaction: tx }),
      ),
    ).rejects.toThrow();
    let saved!: Parameters<IdentityUnitOfWork['manager']>[0];
    await work.run(async (tx) => {
      saved = tx;
    });
    expect(() => work.manager(saved)).toThrow();
  });
  it('rolls back a write when the session naturally expires during the transaction', async () => {
    await source
      .getRepository(SessionEntity)
      .update(
        { id: issued.sessionId },
        { expiresAt: new Date(Date.now() + 2000) },
      );
    await expect(
      work.run(async (transaction) => {
        expect(
          (await policy.evaluate(CREATE_REQUEST, { principal, transaction }))
            .effect,
        ).toBe('allow');
        await work
          .manager(transaction)
          .query("INSERT INTO synthetic_content VALUES ('session-expiry')");
        await work.manager(transaction).query('SELECT pg_sleep(2.1)');
      }),
    ).rejects.toThrow();
    expect(await source.query('SELECT * FROM synthetic_content')).toEqual([]);
  });
});
