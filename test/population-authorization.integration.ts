import { randomUUID } from 'node:crypto';
import { ConnectionIsNotSetError, DataSource } from 'typeorm';
import { DATABASE_MIGRATIONS } from '../src/database/database-options';
import { AUDIT_ENTITIES } from '../src/modules/audit/infrastructure/change-audit.entity';
import {
  AuthenticationService,
  SessionIssuer,
} from '../src/modules/identity/application/authentication';
import { PolicyDecision } from '../src/modules/identity/application/policy';
import { IDENTITY_ENTITIES } from '../src/modules/identity/infrastructure/entities';
import { IdentityStore } from '../src/modules/identity/infrastructure/identity-store';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import {
  AdmitPopulationObservationCommand,
  AdmitPopulationObservationError,
  AdmitPopulationObservationHandler,
  PopulationObservationAudit,
  TransactionContext,
  TrustedExecutionContext,
} from '../src/modules/population/application';
import {
  PopulationContextEvidenceAssessment,
  PopulationObservationId,
  PopulationReferencePeriodPrecision,
  PopulationSubmissionIntent,
} from '../src/modules/population/domain';
import {
  POPULATION_ENTITIES,
  TypeOrmPopulationObservationRepository,
} from '../src/modules/population/infrastructure/persistence';
import { PolicyPopulationAuthorization } from '../src/modules/population/infrastructure/population-policy.adapter';
import { VILLAGE_ENTITIES } from '../src/modules/village/infrastructure/persistence';
import { ownedSchemaDropStep, runCleanup, step } from './support/cleanup';
import {
  OwnedTestSchema,
  POPULATION_AUTHORIZATION_TEST_SCHEMA,
} from './support/owned-test-schema';
import { throwCollected } from './support/settle-all';

const CASE_TIMEOUT_MS = 20000;
const TEST_DATABASE_NAME = /^[A-Za-z0-9_]+_test$/;
const CONNECT_TIMEOUT_MS = 3000;
const SIGNAL_TIMEOUT_MS = 5000;

interface TestDatabaseConfiguration {
  readonly host: string;
  readonly port: number;
  readonly username: string;
  readonly password: string | undefined;
  readonly database: string;
}

interface DatabaseVerificationCandidate {
  initialize(): Promise<void>;
  currentDatabase(): Promise<unknown>;
  close(): Promise<void>;
}

function requireDedicatedTestDatabase(
  environment: NodeJS.ProcessEnv,
): TestDatabaseConfiguration {
  const required = ['DB_HOST', 'DB_PORT', 'DB_USER', 'DB_NAME'] as const;
  const missing = required.filter((name) => !environment[name]?.trim());
  if (missing.length > 0) {
    throw new Error(
      `Population authorization PostgreSQL integration requires an explicit dedicated test database; missing ${missing.join(', ')}.`,
    );
  }
  if (environment.IDENTITY_TEST_ALLOW_SCHEMA !== 'true') {
    throw new Error(
      'Population authorization PostgreSQL integration requires IDENTITY_TEST_ALLOW_SCHEMA=true.',
    );
  }

  const database = environment.DB_NAME as string;
  const portText = environment.DB_PORT as string;
  if (!TEST_DATABASE_NAME.test(database)) {
    throw new Error(
      'Population authorization PostgreSQL integration refuses to run: DB_NAME must identify a dedicated database ending in _test.',
    );
  }
  if (!/^\d+$/.test(portText)) {
    throw new Error(
      'Population authorization PostgreSQL integration requires an integral numeric DB_PORT.',
    );
  }
  const port = Number(portText);
  if (!Number.isSafeInteger(port) || port < 1 || port > 65535) {
    throw new Error(
      'Population authorization PostgreSQL integration requires DB_PORT in the valid TCP port range.',
    );
  }

  return Object.freeze({
    host: environment.DB_HOST as string,
    port,
    username: environment.DB_USER as string,
    password: environment.DB_PASSWORD,
    database,
  });
}

const connection = (configuration: TestDatabaseConfiguration) => ({
  type: 'postgres' as const,
  host: configuration.host,
  port: configuration.port,
  username: configuration.username,
  password: configuration.password,
  database: configuration.database,
  connectTimeoutMS: CONNECT_TIMEOUT_MS,
  synchronize: false,
  migrationsRun: false,
  logging: false as const,
});

/** Closes an initialized or partially initialized TypeORM DataSource. */
async function closeDataSource(source: DataSource): Promise<void> {
  if (source.isInitialized) {
    await source.destroy();
    return;
  }
  try {
    await source.driver.disconnect();
  } catch (error) {
    if (!(error instanceof ConnectionIsNotSetError)) throw error;
  }
}

async function verifyConnectedDatabase(
  candidate: DatabaseVerificationCandidate,
  expectedDatabase: string,
): Promise<void> {
  try {
    await candidate.initialize();
    const actualDatabase = await candidate.currentDatabase();
    if (
      typeof actualDatabase !== 'string' ||
      !TEST_DATABASE_NAME.test(actualDatabase) ||
      actualDatabase !== expectedDatabase
    ) {
      throw new Error(
        'Population authorization PostgreSQL integration refuses to run: the connected database is not exactly the configured dedicated _test database.',
      );
    }
  } catch (error) {
    const failures: unknown[] = [error];
    await candidate.close().catch((cleanupError: unknown) => {
      failures.push(cleanupError);
    });
    throwCollected(
      failures,
      'Population authorization database verification and connection cleanup failed.',
    );
  }
}

async function waitForSignalOrOperationFailure(
  signal: Promise<void>,
  operation: Promise<unknown>,
  label: string,
): Promise<void> {
  let timeout: NodeJS.Timeout | undefined;
  const deadline = new Promise<never>((_resolve, reject) => {
    timeout = setTimeout(
      () => reject(new Error(`Timed out waiting for ${label}.`)),
      SIGNAL_TIMEOUT_MS,
    );
  });
  const completedEarly = operation.then(
    () => {
      throw new Error(`Operation completed before ${label}.`);
    },
    (error: unknown) => Promise.reject(error),
  );
  try {
    await Promise.race([signal, completedEarly, deadline]);
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

async function runWithFailureSafeRelease<T>(
  release: () => void,
  operations: () => readonly Promise<unknown>[],
  work: () => Promise<T>,
): Promise<T> {
  const failures: unknown[] = [];
  const addFailure = (error: unknown) => {
    if (!failures.includes(error)) failures.push(error);
  };
  let result: T | undefined;
  try {
    result = await work();
  } catch (error) {
    addFailure(error);
  } finally {
    try {
      release();
    } catch (error) {
      addFailure(error);
    }
    const outcomes = await Promise.allSettled(operations());
    for (const outcome of outcomes) {
      if (outcome.status === 'rejected') addFailure(outcome.reason);
    }
  }
  throwCollected(
    failures,
    'Population authorization concurrency case and/or failure cleanup failed.',
  );
  return result as T;
}

function deferred() {
  let release!: () => void;
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { promise, release };
}

describe('Population authorization integration safeguards', () => {
  const validEnvironment = (): NodeJS.ProcessEnv => ({
    DB_HOST: '127.0.0.1',
    DB_PORT: '5432',
    DB_USER: 'qaryati_dev',
    DB_PASSWORD: 'synthetic-secret',
    DB_NAME: 'qaryati_ci_test',
    IDENTITY_TEST_ALLOW_SCHEMA: 'true',
  });

  it.each(['DB_HOST', 'DB_PORT', 'DB_USER', 'DB_NAME'] as const)(
    'rejects a missing or blank %s before connecting',
    (name) => {
      for (const value of [undefined, '   ']) {
        const environment = validEnvironment();
        environment[name] = value;
        expect(() => requireDedicatedTestDatabase(environment)).toThrow(
          'requires an explicit dedicated test database',
        );
      }
    },
  );

  it.each(['abc', '1.5', '-1', '0', '65536', '9007199254740992'])(
    'rejects invalid DB_PORT %s before connecting',
    (port) => {
      const environment = validEnvironment();
      environment.DB_PORT = port;
      expect(() => requireDedicatedTestDatabase(environment)).toThrow(
        /DB_PORT/,
      );
    },
  );

  it.each(['qaryati', 'qaryati-test', 'qaryati;_test', ' qaryati_test '])(
    'rejects invalid DB_NAME %s before connecting',
    (database) => {
      const environment = validEnvironment();
      environment.DB_NAME = database;
      expect(() => requireDedicatedTestDatabase(environment)).toThrow(
        /DB_NAME/,
      );
    },
  );

  it.each([undefined, 'false', 'TRUE'])(
    'rejects missing or invalid schema opt-in %s before connecting',
    (allow) => {
      const environment = validEnvironment();
      environment.IDENTITY_TEST_ALLOW_SCHEMA = allow;
      expect(() => requireDedicatedTestDatabase(environment)).toThrow(
        'IDENTITY_TEST_ALLOW_SCHEMA=true',
      );
    },
  );

  it('accepts an explicit dedicated test database configuration', () => {
    expect(requireDedicatedTestDatabase(validEnvironment())).toEqual({
      host: '127.0.0.1',
      port: 5432,
      username: 'qaryati_dev',
      password: 'synthetic-secret',
      database: 'qaryati_ci_test',
    });
  });

  it('closes a connected candidate after an identity mismatch', async () => {
    const close = jest.fn(async () => undefined);
    const candidate: DatabaseVerificationCandidate = {
      initialize: async () => undefined,
      currentDatabase: async () => 'unexpected_test',
      close,
    };

    await expect(
      verifyConnectedDatabase(candidate, 'qaryati_ci_test'),
    ).rejects.toThrow('not exactly the configured dedicated _test database');
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('preserves verification and candidate-close failures together', async () => {
    const verificationFailure = new Error('synthetic initialization failure');
    const cleanupFailure = new Error('synthetic candidate close failure');
    const candidate: DatabaseVerificationCandidate = {
      initialize: async () => Promise.reject(verificationFailure),
      currentDatabase: async () => 'qaryati_ci_test',
      close: async () => Promise.reject(cleanupFailure),
    };

    try {
      await verifyConnectedDatabase(candidate, 'qaryati_ci_test');
      throw new Error('Expected database verification to fail.');
    } catch (error) {
      expect(error).toBeInstanceOf(AggregateError);
      expect((error as AggregateError).errors).toEqual([
        verificationFailure,
        cleanupFailure,
      ]);
    }
  });

  it('reports an early operation failure instead of waiting for the outer Jest timeout', async () => {
    const operationFailure = new Error('synthetic early operation failure');
    await expect(
      waitForSignalOrOperationFailure(
        new Promise<void>(() => undefined),
        Promise.reject(operationFailure),
        'synthetic signal',
      ),
    ).rejects.toBe(operationFailure);
  });

  it('always releases and reports the original and pending-operation failures', async () => {
    const gate = deferred();
    const originalFailure = new Error('synthetic assertion failure');
    const pendingFailure = new Error('synthetic pending operation failure');
    const release = jest.fn(gate.release);
    const pending = gate.promise.then(() => Promise.reject(pendingFailure));

    try {
      await runWithFailureSafeRelease(
        release,
        () => [pending],
        async () => Promise.reject(originalFailure),
      );
      throw new Error('Expected failure-safe execution to fail.');
    } catch (error) {
      expect(release).toHaveBeenCalledTimes(1);
      expect(error).toBeInstanceOf(AggregateError);
      expect((error as AggregateError).errors).toEqual([
        originalFailure,
        pendingFailure,
      ]);
    }
  });
});

/**
 * POP-02 admission composed with the REAL Member 1 authorization path on real
 * PostgreSQL: AuthenticationService, IdentityStore, PolicyDecision (SEC-02
 * final authorization), PolicyPopulationAuthorization and the shared
 * IdentityUnitOfWork. Synthetic principals, sessions and grants only, in a
 * disposable ownership-marked schema.
 *
 * Audit is a synthetic same-transaction double. The conditionally accepted
 * production contract in #71 still requires a real provider.
 */
describe('POP-02 scoped authorization on real PostgreSQL (synthetic identities)', () => {
  const schema = `population_authz_test_${randomUUID().replaceAll('-', '')}`;
  let bootstrap: DataSource | undefined;
  let candidate: DataSource | undefined;
  let candidateClosure: Promise<void> | undefined;
  let setup: Promise<void> | undefined;
  let tearingDown = false;
  let owned: OwnedTestSchema | undefined;
  let sourceCandidate: DataSource | undefined;
  let source: DataSource;
  let store: IdentityStore;
  let auth: AuthenticationService;
  let issuer: SessionIssuer;
  let authorization: PolicyPopulationAuthorization;
  /** Runs inside the admission transaction, after the insert and audit append. */
  let duringAudit:
    | ((
        manager: ReturnType<IdentityUnitOfWork['manager']>,
        tx: TransactionContext,
      ) => Promise<void>)
    | undefined;
  let handler: AdmitPopulationObservationHandler;

  const command = (
    villageId: string,
    overrides: Partial<AdmitPopulationObservationCommand> = {},
  ): AdmitPopulationObservationCommand => ({
    intent: PopulationSubmissionIntent.NewObservation,
    villageId,
    count: '1200',
    referencePeriod: {
      state: 'known',
      value: '2020',
      precision: PopulationReferencePeriodPrecision.Year,
    },
    source: {
      state: 'traceable',
      sourceReference: 'Synthetic census register',
      citationContext: 'Synthetic table 4',
    },
    contextualEvidence: PopulationContextEvidenceAssessment.Insufficient,
    changeReason: 'Synthetic authorization evidence',
    ...overrides,
  });

  const firstCount = (rows: { n: number }[]) => rows[0].n;
  const observationsIn = async (villageId: string) =>
    firstCount(
      await source.query(
        'SELECT count(*)::int AS n FROM population_observation WHERE village_id = $1',
        [villageId],
      ),
    );
  const auditsIn = async (villageId: string) =>
    firstCount(
      await source.query(
        `SELECT count(*)::int AS n FROM synthetic_population_audit a
           JOIN population_observation o ON o.id = a.observation_id
          WHERE o.village_id = $1`,
        [villageId],
      ),
    );

  /** A disposable synthetic Village satisfying the deferred integrity rules. */
  async function newVillage(): Promise<string> {
    const id = `village::population-authz/${randomUUID()}`;
    await source.transaction(async (manager) => {
      await manager.query(
        "INSERT INTO village (id, identity_status) VALUES ($1, 'resolved')",
        [id],
      );
      await manager.query(
        'INSERT INTO village_name (village_id, name_ordinal, name_text) VALUES ($1, 0, $2)',
        [id, 'Synthetic authorization Village'],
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
    });
    return id;
  }

  async function newPrincipal(): Promise<string> {
    const id = randomUUID();
    await source.query(
      'INSERT INTO iam_principal(id, kind, disabled) VALUES ($1, $2, false)',
      [id, 'human'],
    );
    return id;
  }

  async function grant(
    principalId: string,
    overrides: {
      operation?: string;
      informationType?: string;
      scope?: object;
      validFromMs?: number;
      expiresInMs?: number;
      revoked?: boolean;
    } = {},
  ): Promise<string> {
    const id = randomUUID();
    await source.query(
      `INSERT INTO iam_authority
         (id, "principalId", responsibility, operation, permission, "informationType",
          scope, "validFrom", "expiresAt", revoked)
       VALUES ($1, $2, 'Contributor', $3, 'W', $4, $5::jsonb, $6, $7, $8)`,
      [
        id,
        principalId,
        overrides.operation ?? 'Add / Correct Population',
        overrides.informationType ?? 'Population Information',
        JSON.stringify(overrides.scope),
        new Date(Date.now() + (overrides.validFromMs ?? -1000)),
        new Date(Date.now() + (overrides.expiresInMs ?? 300000)),
        overrides.revoked ?? false,
      ],
    );
    return id;
  }

  const villageScope = (villageId: string) => ({ kind: 'village', villageId });

  /** A trusted context minted by the real authentication path. */
  async function trustedContextFor(principalId: string): Promise<{
    context: TrustedExecutionContext;
    sessionId: string;
  }> {
    const issued = await issuer.issue(principalId, 300000);
    const result = await auth.authenticate(`Bearer ${issued.token}`);
    if (result.status !== 'authenticated') {
      throw new Error('Synthetic authentication failed.');
    }
    return { context: result.context, sessionId: issued.sessionId };
  }

  async function failureOf(promise: Promise<unknown>): Promise<string> {
    try {
      await promise;
    } catch (error) {
      expect(error).toBeInstanceOf(AdmitPopulationObservationError);
      return (error as AdmitPopulationObservationError).outcome;
    }
    throw new Error('Expected the admission to fail.');
  }

  async function waitUntil(
    predicate: () => Promise<boolean>,
    label: string,
  ): Promise<void> {
    const deadline = Date.now() + 10000;
    while (Date.now() < deadline) {
      if (await predicate()) return;
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    throw new Error(`Timed out waiting for ${label}.`);
  }

  function closeCandidate(): Promise<void> {
    if (!candidate) return Promise.resolve();
    candidateClosure ??= closeDataSource(candidate);
    return candidateClosure;
  }

  async function setUpIntegration(): Promise<void> {
    const configuration = requireDedicatedTestDatabase(process.env);
    const nextCandidate = new DataSource(connection(configuration));
    candidate = nextCandidate;
    await verifyConnectedDatabase(
      {
        initialize: async () => {
          await nextCandidate.initialize();
        },
        currentDatabase: async () => {
          const rows = (await nextCandidate.query(
            'SELECT current_database() AS name',
          )) as { name?: unknown }[];
          return rows.length === 1 ? rows[0].name : undefined;
        },
        close: closeCandidate,
      },
      configuration.database,
    );
    if (tearingDown) return;
    bootstrap = nextCandidate;
    // Created together with a per-run ownership marker; never reuses a name.
    owned = new OwnedTestSchema(
      nextCandidate,
      schema,
      POPULATION_AUTHORIZATION_TEST_SCHEMA,
    );
    await owned.create();
    if (tearingDown) return;
    sourceCandidate = new DataSource({
      ...connection(configuration),
      schema,
      entities: [
        ...IDENTITY_ENTITIES,
        ...VILLAGE_ENTITIES,
        ...AUDIT_ENTITIES,
        ...POPULATION_ENTITIES,
      ],
      migrations: [...DATABASE_MIGRATIONS],
      extra: {
        options: `-c search_path=${schema}`,
        max: 6,
        statement_timeout: 5000,
      },
    });
    await sourceCandidate.initialize();
    source = sourceCandidate;
    // The full central migration chain applies once and replays nothing.
    expect(await source.runMigrations()).toHaveLength(
      DATABASE_MIGRATIONS.length,
    );
    expect(await source.runMigrations()).toHaveLength(0);
    await source.query(
      `CREATE TABLE synthetic_population_audit (
         observation_id text NOT NULL REFERENCES population_observation(id),
         reason text NOT NULL)`,
    );

    const work = new IdentityUnitOfWork(source);
    store = new IdentityStore(source, work);
    auth = new AuthenticationService(store);
    issuer = new SessionIssuer(store, () => true);
    authorization = new PolicyPopulationAuthorization(
      new PolicyDecision(auth, store, work),
    );
    // Test-only same-transaction audit double (not a production provider).
    const audit: PopulationObservationAudit = {
      appendObservationAdmitted: async ({ target, reason, transaction }) => {
        const manager = work.manager(transaction as TransactionContext);
        await manager.query(
          'INSERT INTO synthetic_population_audit (observation_id, reason) VALUES ($1, $2)',
          [target.id.value, reason],
        );
        await duringAudit?.(manager, transaction);
      },
    };
    handler = new AdmitPopulationObservationHandler({
      principalResolver: auth,
      authorization,
      unitOfWork: work,
      idSupplier: {
        next: () =>
          PopulationObservationId.from(`population::authz/${randomUUID()}`),
      },
      repository: new TypeOrmPopulationObservationRepository(work),
      audit,
    });
  }

  beforeAll(async () => {
    setup = setUpIntegration();
    await setup;
  }, 30000);

  afterEach(() => {
    duringAudit = undefined;
  });

  // Every step runs even if an earlier one fails; failures are reported
  // together. The drop is marker-verified and never skipped while an owner exists.
  afterAll(async () => {
    tearingDown = true;
    await setup?.catch(() => undefined);
    await runCleanup([
      step(
        'source.close',
        () => closeDataSource(sourceCandidate as DataSource),
        Boolean(sourceCandidate),
      ),
      ownedSchemaDropStep('owned.drop', owned, bootstrap),
      step('bootstrap.close', closeCandidate, Boolean(candidate)),
    ]);
  }, 30000);

  it(
    'admits with an exact Village-scoped W grant, writing observation and audit in one transaction',
    async () => {
      const villageId = await newVillage();
      const principalId = await newPrincipal();
      await grant(principalId, { scope: villageScope(villageId) });
      const { context } = await trustedContextFor(principalId);
      let visibleInside: number | undefined;
      let visibleOutside: number | undefined;
      duringAudit = async (manager) => {
        const sql =
          'SELECT count(*)::int AS n FROM population_observation WHERE village_id = $1';
        visibleInside = firstCount(await manager.query(sql, [villageId]));
        visibleOutside = firstCount(await source.query(sql, [villageId]));
      };

      const result = await handler.execute(command(villageId), context);

      expect(result.outcome).toBe('accepted');
      // Staged in the admission transaction, invisible to others until commit.
      expect(visibleInside).toBe(1);
      expect(visibleOutside).toBe(0);
      expect(await observationsIn(villageId)).toBe(1);
      expect(await auditsIn(villageId)).toBe(1);
    },
    CASE_TIMEOUT_MS,
  );

  it(
    'rolls back observation and synthetic audit when a malformed policy denial is caught',
    async () => {
      const villageId = await newVillage();
      const principalId = await newPrincipal();
      await grant(principalId, { scope: villageScope(villageId) });
      const { context } = await trustedContextFor(principalId);
      const actor = await auth.resolve(context);
      if (actor.status !== 'resolved')
        throw new Error('Synthetic actor missing.');
      let denied = false;
      duringAudit = async (manager, transaction) => {
        const staged = await manager.query(
          `SELECT count(*)::int AS n FROM synthetic_population_audit a
           JOIN population_observation o ON o.id=a.observation_id
           WHERE o.village_id=$1`,
          [villageId],
        );
        expect(firstCount(staged)).toBe(1);
        denied =
          (
            await authorization.authorizeForCommit(
              {
                operation: 'Add / Correct Population',
                permission: 'W',
                informationType: 'Village Information',
                scope: villageScope(villageId),
              } as never,
              actor.principal,
              transaction,
            )
          ).effect === 'deny';
        // Deliberately continue after the rejected required participant.
      };
      expect(
        await failureOf(handler.execute(command(villageId), context)),
      ).toBe('unavailable');
      expect(denied).toBe(true);
      expect(await observationsIn(villageId)).toBe(0);
      expect(await auditsIn(villageId)).toBe(0);
    },
    CASE_TIMEOUT_MS,
  );

  it(
    'denies a grant for another Village by default, writing nothing',
    async () => {
      const villageId = await newVillage();
      const otherVillageId = await newVillage();
      const principalId = await newPrincipal();
      await grant(principalId, { scope: villageScope(otherVillageId) });
      const { context } = await trustedContextFor(principalId);

      expect(
        await failureOf(handler.execute(command(villageId), context)),
      ).toBe('not-authorized');
      expect(await observationsIn(villageId)).toBe(0);
      expect(await auditsIn(villageId)).toBe(0);
    },
    CASE_TIMEOUT_MS,
  );

  it(
    'denies a principal holding only a Create Village grant, or no grant at all',
    async () => {
      const villageId = await newVillage();
      const creator = await newPrincipal();
      await grant(creator, {
        operation: 'Create Village Information',
        informationType: 'Village Information',
        scope: { kind: 'creation', authorityScope: 'synthetic-authz-scope' },
      });
      const nobody = await newPrincipal();

      for (const principalId of [creator, nobody]) {
        const { context } = await trustedContextFor(principalId);
        expect(
          await failureOf(handler.execute(command(villageId), context)),
        ).toBe('not-authorized');
      }
      expect(await observationsIn(villageId)).toBe(0);
    },
    CASE_TIMEOUT_MS,
  );

  it.each([
    ['revoked', { revoked: true }],
    ['expired', { expiresInMs: -1000, validFromMs: -60000 }],
    ['not yet valid', { validFromMs: 60000 }],
  ])(
    'denies a %s grant, writing nothing',
    async (_label, overrides) => {
      const villageId = await newVillage();
      const principalId = await newPrincipal();
      await grant(principalId, {
        scope: villageScope(villageId),
        ...overrides,
      });
      const { context } = await trustedContextFor(principalId);

      expect(
        await failureOf(handler.execute(command(villageId), context)),
      ).toBe('not-authorized');
      expect(await observationsIn(villageId)).toBe(0);
    },
    CASE_TIMEOUT_MS,
  );

  it.each(['disabled principal', 'revoked session'])(
    'denies a %s even with a valid grant, writing nothing',
    async (label) => {
      const villageId = await newVillage();
      const principalId = await newPrincipal();
      await grant(principalId, { scope: villageScope(villageId) });
      const { context, sessionId } = await trustedContextFor(principalId);
      if (label === 'disabled principal') {
        await store.disablePrincipal(principalId);
      } else {
        await store.revokeSession(sessionId);
      }

      expect(
        await failureOf(handler.execute(command(villageId), context)),
      ).toBe('not-authorized');
      expect(await observationsIn(villageId)).toBe(0);
    },
    CASE_TIMEOUT_MS,
  );

  it(
    'SEC-02: rolls back observation and audit when the grant expires before final authorization',
    async () => {
      const villageId = await newVillage();
      const principalId = await newPrincipal();
      const grantId = await grant(principalId, {
        scope: villageScope(villageId),
      });
      const { context } = await trustedContextFor(principalId);
      let stagedInside: number | undefined;
      duringAudit = async (manager) => {
        stagedInside = firstCount(
          await manager.query(
            'SELECT count(*)::int AS n FROM synthetic_population_audit a JOIN population_observation o ON o.id = a.observation_id WHERE o.village_id = $1',
            [villageId],
          ),
        );
        // Shorten the grant inside this transaction, then let the database
        // clock pass it before UnitOfWork's final authorization check runs.
        await manager.query(
          `UPDATE iam_authority SET "expiresAt" = clock_timestamp() + interval '1 second'
            WHERE id = $1`,
          [grantId],
        );
        await manager.query(
          `SELECT pg_sleep(GREATEST(0, EXTRACT(EPOCH FROM ("expiresAt" - clock_timestamp()))) + 0.05)
             FROM iam_authority WHERE id = $1`,
          [grantId],
        );
        const [expired] = await manager.query(
          'SELECT "expiresAt" <= clock_timestamp() AS expired FROM iam_authority WHERE id = $1',
          [grantId],
        );
        expect(expired).toEqual({ expired: true });
      };

      // The final check denies at commit; the handler fails closed with its
      // generic mapping for a commit-time failure.
      expect(
        await failureOf(handler.execute(command(villageId), context)),
      ).toBe('unavailable');
      expect(stagedInside).toBe(1);
      expect(await observationsIn(villageId)).toBe(0);
      expect(await auditsIn(villageId)).toBe(0);

      // The in-transaction expiry was rolled back too: the original grant
      // still authorizes a fresh admission.
      duringAudit = undefined;
      const retry = await handler.execute(command(villageId), context);
      expect(retry.outcome).toBe('accepted');
      expect(await observationsIn(villageId)).toBe(1);
    },
    CASE_TIMEOUT_MS,
  );

  it(
    'serializes a concurrent revocation behind an in-flight admission, which then denies the next one',
    async () => {
      const villageId = await newVillage();
      const principalId = await newPrincipal();
      const grantId = await grant(principalId, {
        scope: villageScope(villageId),
      });
      const { context } = await trustedContextFor(principalId);
      const paused = deferred();
      const reachedAudit = deferred();
      duringAudit = async () => {
        reachedAudit.release();
        await paused.promise;
      };

      const admission = handler.execute(command(villageId), context);
      const operations: Promise<unknown>[] = [admission];
      let released = false;
      const release = () => {
        if (released) return;
        released = true;
        paused.release();
      };
      let revoked = false;
      await runWithFailureSafeRelease(
        release,
        () => operations,
        async () => {
          await waitForSignalOrOperationFailure(
            reachedAudit.promise,
            admission,
            'the admission to reach its audit append',
          );

          // The admission holds the IAM shared advisory lock; revocation needs
          // the exclusive lock for the exact (72619, 26) IAM key, so it waits.
          const revocation = store.revokeAuthority(grantId).then(() => {
            revoked = true;
          });
          operations.push(revocation);
          await waitUntil(async () => {
            const rows: { waiting: number }[] = await source.query(
              `SELECT count(*)::int AS waiting FROM pg_locks
                WHERE locktype = 'advisory'
                  AND database = (SELECT oid FROM pg_database WHERE datname = current_database())
                  AND classid = 72619::oid AND objid = 26::oid AND objsubid = 2
                  AND mode = 'ExclusiveLock' AND NOT granted`,
            );
            return rows[0].waiting > 0;
          }, 'the revocation to wait on the exact IAM advisory lock');
          expect(revoked).toBe(false);

          release();
          const result = await admission;
          await revocation;
          expect(result.outcome).toBe('accepted');
          expect(revoked).toBe(true);
          expect(await observationsIn(villageId)).toBe(1);
        },
      );

      duringAudit = undefined;
      expect(
        await failureOf(handler.execute(command(villageId), context)),
      ).toBe('not-authorized');
      expect(await observationsIn(villageId)).toBe(1);
    },
    CASE_TIMEOUT_MS,
  );

  it(
    'keeps D08 fail-closed for an unknown period even with a valid grant',
    async () => {
      const villageId = await newVillage();
      const principalId = await newPrincipal();
      await grant(principalId, { scope: villageScope(villageId) });
      const { context } = await trustedContextFor(principalId);
      let auditCalled = false;
      duringAudit = async () => {
        auditCalled = true;
      };

      expect(
        await failureOf(
          handler.execute(
            command(villageId, {
              referencePeriod: { state: 'unknown' },
              contextualEvidence:
                PopulationContextEvidenceAssessment.Sufficient,
            }),
            context,
          ),
        ),
      ).toBe('unavailable');
      expect(auditCalled).toBe(false);
      expect(await observationsIn(villageId)).toBe(0);
    },
    CASE_TIMEOUT_MS,
  );
});
