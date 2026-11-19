import { existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { Module } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import type {
  TransactionContext,
  TrustedPrincipal,
} from '../src/common/application/security-context';
import { DATABASE_MIGRATIONS } from '../src/database/database-options';
import { AuditModule } from '../src/modules/audit/audit.module';
import {
  AUDIT_ENTITIES,
} from '../src/modules/audit/infrastructure/change-audit.entity';
import {
  PostgresImportantChangeEvidence,
} from '../src/modules/audit/infrastructure/postgres-important-change-evidence';
import {
  AuthenticationResult,
  AuthenticationService,
  SessionIssuer,
} from '../src/modules/identity/application/authentication';
import {
  IMPORTANT_CHANGE_EVIDENCE,
} from '../src/modules/identity/application/important-change-evidence';
import {
  IDENTITY_ENTITIES,
} from '../src/modules/identity/infrastructure/entities';
import {
  IdentityStore,
} from '../src/modules/identity/infrastructure/identity-store';
import {
  IdentityUnitOfWork,
} from '../src/modules/identity/infrastructure/unit-of-work';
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
import {
  VILLAGE_ENTITIES,
} from '../src/modules/village/infrastructure/persistence';
import {
  VillageIntegrationModule,
} from '../src/modules/village/village-integration.module';

@Module({})
class IsolatedDatabaseModule {}

describe('AUD-01 real PostgreSQL VillageCreated evidence', () => {
  const schema = `audit_test_${randomUUID().replaceAll('-', '')}`;
  let bootstrap: DataSource;
  let source: DataSource;
  let compiled: TestingModule;
  let work: IdentityUnitOfWork;
  let provider: PostgresImportantChangeEvidence;
  let principal: TrustedPrincipal;
  let principalId: string;
  let authenticatedContext: AuthenticationResult;
  let handler: CreateVillageHandler;

  const command: CreateVillageCommand = {
    names: [
      { text: 'Synthetic audit Village', roles: [VillageNameRole.CurrentCommon] },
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

    principalId = randomUUID();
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
        randomUUID(),
        principalId,
        JSON.stringify({
          kind: 'creation',
          authorityScope: 'synthetic-audit-scope',
        }),
        new Date(Date.now() - 1000),
        new Date(Date.now() + 300000),
      ],
    );
    const issuerWork = new IdentityUnitOfWork(source);
    const issued = await new SessionIssuer(
      new IdentityStore(source, issuerWork),
      () => true,
    ).issue(principalId, 300000);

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
    provider = compiled.get<PostgresImportantChangeEvidence>(
      IMPORTANT_CHANGE_EVIDENCE,
    );
    handler = compiled.get(CreateVillageHandler);
    const auth = compiled.get(AuthenticationService);
    authenticatedContext = await auth.authenticate(`Bearer ${issued.token}`);
    if (authenticatedContext.status !== 'authenticated')
      throw new Error('Synthetic authentication failed.');
    const resolved = await auth.resolve(authenticatedContext.context);
    if (resolved.status !== 'resolved')
      throw new Error('Synthetic principal resolution failed.');
    principal = resolved.principal;
  }, 30000);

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

  it('commits Village and audit in one transaction', async () => {
    expect(provider).toBeInstanceOf(PostgresImportantChangeEvidence);
    expect(authenticatedContext.status).toBe('authenticated');
    if (authenticatedContext.status !== 'authenticated') throw new Error();
    const start = Date.now();
    const receipt = await handler.execute(
      command,
      authenticatedContext.context,
    );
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
    await expect(
      work.run(async (transaction) => {
        await insertValidVillage(transaction, id);
        try {
          await provider.append({
            action: 'VillageCreated',
            target: { kind: 'Village', id },
            actor: principal,
            reason: '   ',
            transaction,
          });
        } catch {
          // Deliberately swallowed; UnitOfWork must still force rollback.
        }
      }),
    ).rejects.toThrow();
    expect(
      await source.query('SELECT id FROM village WHERE id = $1', [id]),
    ).toEqual([]);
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

  it('blocks UPDATE, DELETE and TRUNCATE on audit evidence', async () => {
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
