import { existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { Module } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import type {
  TransactionContext,
  TrustedExecutionContext,
  TrustedPrincipal,
} from '../src/common/application/security-context';
import { DATABASE_MIGRATIONS } from '../src/database/database-options';
import { AuditModule } from '../src/modules/audit/audit.module';
import { AUDIT_ENTITIES } from '../src/modules/audit/infrastructure/change-audit.entity';
import { PostgresImportantChangeEvidence } from '../src/modules/audit/infrastructure/postgres-important-change-evidence';
import {
  AuthenticationService,
  SessionIssuer,
} from '../src/modules/identity/application/authentication';
import { IMPORTANT_CHANGE_EVIDENCE } from '../src/modules/identity/application/important-change-evidence';
import { AuthorizationDeniedError } from '../src/modules/identity/domain/authorization';
import {
  AuthorityEntity,
  IDENTITY_ENTITIES,
} from '../src/modules/identity/infrastructure/entities';
import {
  IAM_EXCLUSIVE_LOCK,
  IdentityStore,
} from '../src/modules/identity/infrastructure/identity-store';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import {
  CreateVillageCommand,
  CreateVillageHandler,
} from '../src/modules/village/application';
import {
  GeographicKnowledgeState,
  IdentityContextKind,
  IdentityResolutionStatus,
  VillageNameRole,
} from '../src/modules/village/domain';
import { VILLAGE_ENTITIES } from '../src/modules/village/infrastructure/persistence';
import { VillageIntegrationModule } from '../src/modules/village/village-integration.module';

@Module({})
class IsolatedDatabaseModule {}

function barrier() {
  let release!: () => void;
  const reached = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { reached, release };
}

describe('AUD-01 real PostgreSQL VillageCreated evidence', () => {
  const schema = `audit_test_${randomUUID().replaceAll('-', '')}`;
  let bootstrap: DataSource;
  let source: DataSource;
  let compiled: TestingModule;
  let work: IdentityUnitOfWork;
  let store: IdentityStore;
  let provider: PostgresImportantChangeEvidence;
  let principal: TrustedPrincipal;
  let principalId: string;
  let grantId: string;
  let context: TrustedExecutionContext;
  let handler: CreateVillageHandler;

  const command: CreateVillageCommand = {
    names: [
      {
        text: 'Synthetic audit Village',
        roles: [VillageNameRole.CurrentCommon],
      },
    ],
    identityContext: {
      status: IdentityResolutionStatus.Resolved,
      facts: [
        {
          kind: IdentityContextKind.Place,
          description: 'Synthetic place context',
        },
      ],
    },
    geography: {
      administrativeAffiliation: { state: GeographicKnowledgeState.Unknown },
      proximity: { state: GeographicKnowledgeState.Unknown },
    },
    changeReason: 'Synthetic Village admission',
  };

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

  beforeAll(async () => {
    if (existsSync('.env')) process.loadEnvFile('.env');
    if (
      process.env.IDENTITY_TEST_ALLOW_SCHEMA !== 'true' ||
      !process.env.DB_NAME?.endsWith('_test')
    ) {
      throw new Error(
        'AUD-01 integration requires an isolated _test database and IDENTITY_TEST_ALLOW_SCHEMA=true.',
      );
    }
    bootstrap = await new DataSource(connection()).initialize();
    await bootstrap.query(`CREATE SCHEMA "${schema}"`);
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
    expect(await source.runMigrations()).toHaveLength(0);

    compiled = await Test.createTestingModule({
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
    work = compiled.get(IdentityUnitOfWork);
    store = compiled.get(IdentityStore);
    provider = compiled.get<PostgresImportantChangeEvidence>(
      IMPORTANT_CHANGE_EVIDENCE,
    );
    handler = compiled.get(CreateVillageHandler);
  }, 30000);

  beforeEach(async () => {
    principalId = randomUUID();
    grantId = randomUUID();
    await source.query(
      'INSERT INTO iam_principal(id, kind, disabled) VALUES ($1, $2, false)',
      [principalId, 'human'],
    );
    await source.query(
      `INSERT INTO iam_authority
        (id, "principalId", responsibility, operation, permission, "informationType",
          scope, "validFrom", "expiresAt", revoked)
       VALUES ($1, $2, 'Contributor', 'Create Village Information', 'W',
         'Village Information', $3::jsonb, $4, $5, false)`,
      [
        grantId,
        principalId,
        JSON.stringify({
          kind: 'creation',
          authorityScope: 'synthetic-audit-scope',
        }),
        new Date(Date.now() - 1000),
        new Date(Date.now() + 300000),
      ],
    );
    const issued = await new SessionIssuer(store, () => true).issue(
      principalId,
      300000,
    );
    const auth = compiled.get(AuthenticationService);
    const authenticated = await auth.authenticate(`Bearer ${issued.token}`);
    if (authenticated.status !== 'authenticated')
      throw new Error('Synthetic authentication failed.');
    context = authenticated.context;
    principal = authenticated.principal;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    if (compiled) await compiled.close();
    if (source?.isInitialized) await source.destroy();
    if (bootstrap?.isInitialized) {
      await bootstrap.query(`DROP SCHEMA "${schema}" CASCADE`);
      await bootstrap.destroy();
    }
  });

  async function insertValidVillage(
    transaction: TransactionContext,
    id: string,
  ) {
    const manager = work.manager(transaction);
    await manager.query(
      "INSERT INTO village (id, identity_status) VALUES ($1, 'resolved')",
      [id],
    );
    await manager.query(
      'INSERT INTO village_name (village_id, name_ordinal, name_text) VALUES ($1, 0, $2)',
      [id, 'Synthetic audit target'],
    );
    await manager.query(
      "INSERT INTO village_name_role (village_id, name_ordinal, role_code) VALUES ($1, 0, 'current-common')",
      [id],
    );
    await manager.query(
      "INSERT INTO village_identity_fact (village_id, fact_ordinal, kind, description) VALUES ($1, 0, 'place', 'Synthetic context')",
      [id],
    );
    await manager.query(
      "INSERT INTO village_administrative_affiliation (village_id, knowledge_state) VALUES ($1, 'unknown')",
      [id],
    );
    await manager.query(
      "INSERT INTO village_geographic_proximity (village_id, knowledge_state) VALUES ($1, 'unknown')",
      [id],
    );
  }

  function auditInput(id: string, transaction: TransactionContext) {
    return {
      action: 'VillageCreated' as const,
      target: { kind: 'Village' as const, id },
      actor: principal,
      reason: command.changeReason,
      transaction,
    };
  }

  async function persistedCounts() {
    return source.query(
      'SELECT (SELECT count(*) FROM village) AS villages, (SELECT count(*) FROM change_audit_event) AS events',
    );
  }

  async function waitForIamBlocker(blocker: number, mode: string) {
    const deadline = performance.now() + 3000;
    do {
      const [row]: { waiting: boolean }[] = await bootstrap.query(
        `SELECT EXISTS (
          SELECT 1 FROM pg_locks
          WHERE locktype = 'advisory' AND classid = 72619 AND objid = 26
            AND NOT granted AND mode = $2 AND $1 = ANY(pg_blocking_pids(pid))
        ) AS waiting`,
        [blocker, mode],
      );
      if (row.waiting) return;
      await new Promise<void>((resolve) => setTimeout(resolve, 10));
    } while (performance.now() < deadline);
    throw new Error(`No PostgreSQL ${mode} IAM waiter observed.`);
  }

  it('commits Village and audit in one transaction', async () => {
    expect(provider).toBeInstanceOf(PostgresImportantChangeEvidence);
    const start = Date.now();
    const receipt = await handler.execute(command, context);
    const rows: {
      actor_id: string;
      action: string;
      village_id: string;
      reason: string;
      occurred_at: Date;
    }[] = await source.query(
      'SELECT actor_id, action, village_id, reason, occurred_at FROM change_audit_event WHERE village_id = $1',
      [receipt.villageId.value],
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      actor_id: principalId,
      action: 'VillageCreated',
      village_id: receipt.villageId.value,
      reason: command.changeReason,
    });
    expect(new Date(rows[0].occurred_at).getTime()).toBeGreaterThanOrEqual(
      start - 2000,
    );
    expect(new Date(rows[0].occurred_at).getTime()).toBeLessThanOrEqual(
      Date.now() + 2000,
    );
    expect(
      await source.query('SELECT id FROM village WHERE id = $1', [
        receipt.villageId.value,
      ]),
    ).toHaveLength(1);
  });

  it('rolls back the Village when the typed target is missing', async () => {
    const id = `opaque::missing-target/${randomUUID()}`;
    await expect(
      work.run(async (transaction) => {
        await insertValidVillage(transaction, id);
        await provider.append({
          action: 'VillageCreated',
          target: { kind: 'Village', id: 'missing-target' },
          actor: principal,
          reason: 'Synthetic FK failure',
          transaction,
        });
      }),
    ).rejects.toThrow();
    expect(
      await source.query('SELECT id FROM village WHERE id = $1', [id]),
    ).toEqual([]);
    expect(
      await source.query(
        'SELECT id FROM change_audit_event WHERE village_id = $1',
        [id],
      ),
    ).toEqual([]);
  });

  it('poisons the transaction after a caught audit failure', async () => {
    const id = `opaque::caught/${randomUUID()}`;
    const before = await persistedCounts();
    await expect(
      work.run(async (transaction) => {
        await insertValidVillage(transaction, id);
        await provider.append(auditInput(id, transaction));
        // The failure has no SQL side effect. Only rollback-only can abort.
        await expect(
          provider.append({ ...auditInput(id, transaction), reason: '   ' }),
        ).rejects.toThrow('Required audit evidence append failed.');
      }),
    ).rejects.toBeInstanceOf(AuthorizationDeniedError);
    expect(await persistedCounts()).toEqual(before);
  });

  it('rejects forged actor attribution and rolls back', async () => {
    const id = `opaque::forged/${randomUUID()}`;
    await expect(
      work.run(async (transaction) => {
        await insertValidVillage(transaction, id);
        await provider.append({
          action: 'VillageCreated',
          target: { kind: 'Village', id },
          actor: Object.freeze({}) as TrustedPrincipal,
          reason: 'Synthetic forged identity',
          transaction,
        });
      }),
    ).rejects.toThrow();
    expect(
      await source.query('SELECT id FROM village WHERE id = $1', [id]),
    ).toEqual([]);
  });

  it('returns unavailable and rolls back when the real audit insert fails', async () => {
    const before = await persistedCounts();
    await source.query(
      "ALTER TABLE change_audit_event ADD CONSTRAINT test_rejected_reason CHECK (reason <> 'Rejected by test database')",
    );
    try {
      await expect(
        handler.execute(
          { ...command, changeReason: 'Rejected by test database' },
          context,
        ),
      ).rejects.toMatchObject({ outcome: 'unavailable' });
      expect(await persistedCounts()).toEqual(before);
    } finally {
      await source.query(
        'ALTER TABLE change_audit_event DROP CONSTRAINT test_rejected_reason',
      );
    }
  });

  it.each(['grant expiry', 'session expiry', 'new scope', 'replacement grant'])(
    'revalidates %s after the final business check and rolls back Village and audit',
    async (mode) => {
      const boundary = new Date(Date.now() + 60000);
      const grants = source.getRepository(AuthorityEntity);
      if (mode === 'grant expiry' || mode === 'replacement grant')
        await grants.update(grantId, { expiresAt: boundary });
      if (mode === 'session expiry')
        await source.query(
          'UPDATE iam_session SET "expiresAt" = $1 WHERE "principalId" = $2',
          [boundary, principalId],
        );
      if (mode === 'new scope' || mode === 'replacement grant') {
        const grant = await grants.findOneByOrFail({ id: grantId });
        await grants.insert({
          ...grant,
          id: randomUUID(),
          validFrom: boundary,
          expiresAt: new Date(Date.now() + 300000),
          scope:
            mode === 'new scope'
              ? { kind: 'creation', authorityScope: 'other-creation-scope' }
              : grant.scope,
        });
      }

      const before = await persistedCounts();
      let advanceClock = false;
      const usualNow = store.now.bind(store);
      jest.spyOn(store, 'now').mockImplementation(async (transaction) => {
        const now = await usualNow(transaction);
        return advanceClock ? now + 120000 : now;
      });
      const insertEvidence = provider.append.bind(provider);
      const append = jest
        .spyOn(provider, 'append')
        .mockImplementationOnce(async (input) => {
          await insertEvidence(input);
          work.register(input.transaction, async () => {
            advanceClock = true;
          });
        });
      await expect(handler.execute(command, context)).rejects.toMatchObject({
        outcome: 'unavailable',
      });
      expect(append).toHaveBeenCalledTimes(1);
      expect(advanceClock).toBe(true);
      expect(await persistedCounts()).toEqual(before);
    },
  );

  it('checks deferred Village integrity before the authorization boundary', async () => {
    const before = await persistedCounts();
    const now = jest.spyOn(store, 'now');
    const insertEvidence = provider.append.bind(provider);
    jest.spyOn(provider, 'append').mockImplementationOnce(async (input) => {
      await insertEvidence(input);
      await work
        .manager(input.transaction)
        .query('DELETE FROM village_name_role WHERE village_id = $1', [
          input.target.id,
        ]);
      now.mockClear();
    });

    await expect(handler.execute(command, context)).rejects.toMatchObject({
      outcome: 'unavailable',
    });
    expect(now).not.toHaveBeenCalled();
    expect(await persistedCounts()).toEqual(before);
  });

  it('holds revocation behind the actual Village and audit transaction', async () => {
    const before = await persistedCounts();
    const appended = barrier();
    const finish = barrier();
    let writerPid!: number;
    const insertEvidence = provider.append.bind(provider);
    jest.spyOn(provider, 'append').mockImplementationOnce(async (input) => {
      await insertEvidence(input);
      const [connection]: { pid: number }[] = await work
        .manager(input.transaction)
        .query('SELECT pg_backend_pid() AS pid');
      writerPid = connection.pid;
      appended.release();
      await finish.reached;
    });

    const write = handler.execute(command, context);
    let revocation: Promise<void> | undefined;
    try {
      await Promise.race([
        appended.reached,
        write.then(() => {
          throw new Error('Write finished before required evidence barrier.');
        }),
      ]);
      revocation = store.revokeAuthority(grantId);
      await waitForIamBlocker(writerPid, 'ExclusiveLock');
      expect(await persistedCounts()).toEqual(before);
    } finally {
      finish.release();
      await Promise.allSettled([write, revocation]);
    }

    const receipt = await write;
    await revocation;
    expect(
      await source.query(
        'SELECT village_id FROM change_audit_event WHERE actor_id = $1',
        [principalId],
      ),
    ).toEqual([{ village_id: receipt.villageId.value }]);
    await expect(handler.execute(command, context)).rejects.toMatchObject({
      outcome: 'not-authorized',
    });
  });

  it('denies the actual Village write after waiting for earlier revocation', async () => {
    const before = await persistedCounts();
    const append = jest.spyOn(provider, 'append');
    const revocation = source.createQueryRunner();
    await revocation.startTransaction('READ COMMITTED');
    let write: ReturnType<CreateVillageHandler['execute']> | undefined;
    try {
      const [connection]: { pid: number }[] = await revocation.query(
        'SELECT pg_backend_pid() AS pid',
      );
      await revocation.query(IAM_EXCLUSIVE_LOCK);
      await revocation.manager
        .getRepository(AuthorityEntity)
        .update(grantId, { revoked: true });
      write = handler.execute(command, context);
      void write.catch(() => undefined);
      await waitForIamBlocker(connection.pid, 'ShareLock');
      await revocation.commitTransaction();
    } finally {
      if (revocation.isTransactionActive)
        await revocation.rollbackTransaction();
      await revocation.release();
      await Promise.allSettled([write]);
    }

    await expect(write).rejects.toMatchObject({ outcome: 'not-authorized' });
    expect(append).not.toHaveBeenCalled();
    expect(await persistedCounts()).toEqual(before);
  });

  it('rejects false success when PostgreSQL is aborted by a caught SQL error', async () => {
    const id = `opaque::aborted/${randomUUID()}`;
    const before = await persistedCounts();
    await expect(
      work.run(async (transaction) => {
        await insertValidVillage(transaction, id);
        await provider.append(auditInput(id, transaction));
        await expect(
          work.manager(transaction).query('SELECT 1 / 0'),
        ).rejects.toMatchObject({ driverError: { code: '22012' } });
        return 'attempted success';
      }),
    ).rejects.toMatchObject({ driverError: { code: '25P02' } });
    expect(await persistedCounts()).toEqual(before);
  });

  it('propagates a lost commit acknowledgement without retrying a durable write', async () => {
    const id = `opaque::uncertain/${randomUUID()}`;
    const lostAcknowledgement = new Error('Synthetic lost acknowledgement');
    const commit = jest.fn();
    await expect(
      work.run(async (transaction) => {
        await insertValidVillage(transaction, id);
        await provider.append(auditInput(id, transaction));
        const runner = work.manager(transaction).queryRunner!;
        const commitTransaction = runner.commitTransaction.bind(runner);
        jest.spyOn(runner, 'commitTransaction').mockImplementation(async () => {
          commit();
          await commitTransaction();
          throw lostAcknowledgement;
        });
        return id;
      }),
    ).rejects.toBe(lostAcknowledgement);
    expect(commit).toHaveBeenCalledTimes(1);
    expect(
      await source.query(
        'SELECT v.id FROM village v JOIN change_audit_event e ON e.village_id = v.id WHERE v.id = $1',
        [id],
      ),
    ).toEqual([{ id }]);
  });

  it('rejects audit from another owner and after the issuing owner rolls back', async () => {
    const other = new IdentityUnitOfWork(source);
    const failure = new Error('Synthetic callback failure');
    let saved!: TransactionContext;
    await expect(
      other.run(async (transaction) => {
        saved = transaction;
        expect(other.manager(transaction)).toBeDefined();
        expect(() => work.manager(transaction)).toThrow(
          AuthorizationDeniedError,
        );
        await expect(
          provider.append(auditInput('foreign-target', transaction)),
        ).rejects.toThrow('Required audit evidence append failed.');
        throw failure;
      }),
    ).rejects.toBe(failure);
    expect(() => other.manager(saved)).toThrow(AuthorizationDeniedError);
    await expect(
      provider.append(auditInput('closed-target', saved)),
    ).rejects.toThrow('Required audit evidence append failed.');
  });

  it('blocks UPDATE, DELETE and TRUNCATE on audit evidence', async () => {
    await handler.execute(command, context);
    await expect(
      source.query("UPDATE change_audit_event SET reason = 'tampered'"),
    ).rejects.toMatchObject({ driverError: { code: '55000' } });
    await expect(
      source.query('DELETE FROM change_audit_event'),
    ).rejects.toMatchObject({ driverError: { code: '55000' } });
    await expect(
      source.query('TRUNCATE change_audit_event'),
    ).rejects.toMatchObject({ driverError: { code: '55000' } });
  });
});
