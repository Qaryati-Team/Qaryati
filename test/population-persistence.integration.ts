import { createCourseworkPopulationHistory } from '../demo/population-history';
import { PublicEligibility } from '../src/modules/identity/application/public-eligibility';
import { ProtectedSources1795110000000 } from '../src/modules/sources/infrastructure/persistence/protected-source.migration';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { ConnectionIsNotSetError, DataSource } from 'typeorm';
import {
  AuthenticationService,
  SessionIssuer,
} from '../src/modules/identity/application/authentication';
import { PolicyDecision } from '../src/modules/identity/application/policy';
import {
  AuthorityEntity,
  IDENTITY_ENTITIES,
  PrincipalEntity,
} from '../src/modules/identity/infrastructure/entities';
import { IdentityStore } from '../src/modules/identity/infrastructure/identity-store';
import { IdentityAccess1794740000000 } from '../src/modules/identity/infrastructure/identity.migration';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import {
  AdmitPopulationObservationCommand,
  AdmitPopulationObservationHandler,
  PopulationObservationAudit,
  TransactionContext,
  TrustedExecutionContext,
  TrustedPrincipal,
} from '../src/modules/population/application';
import { GetPopulationObservationHandler } from '../src/modules/population/application/query/get-population-observation.handler';
import { ListPopulationHistoryHandler } from '../src/modules/population/application/query/list-population-history.handler';
import {
  PopulationContextEvidenceAssessment,
  PopulationObservationId,
  PopulationReferencePeriodPrecision,
  PopulationSubmissionIntent,
} from '../src/modules/population/domain';
import {
  POPULATION_ENTITIES,
  PopulationInitialRevision1800000000000,
  PopulationObservationPersistence1794780000000,
  TypeOrmPopulationObservationRepository,
} from '../src/modules/population/infrastructure/persistence';
import { PopulationObservationMapper } from '../src/modules/population/infrastructure/persistence/population-observation.mapper';
import { PopulationSuccessorRevision1800010000000 } from '../src/modules/population/infrastructure/persistence/population-successor-revision.migration';
import { TypeOrmPopulationSuccessorRepository } from '../src/modules/population/infrastructure/persistence/typeorm-population-successor.repository';
import {
  PopulationCorrectionHost,
  recognizePopulationCorrection,
} from '../src/modules/population/infrastructure/population-correction-host';
import { PolicyPopulationAuthorization } from '../src/modules/population/infrastructure/population-policy.adapter';
import { SourceId } from '../src/modules/sources/domain';
import { citationPolicyRequest } from '../src/modules/sources/infrastructure/citation-identity-policy';
import { TypeOrmPopulationQueryRepository } from '../src/modules/population/infrastructure/persistence/query/typeorm-population-query.repository';
import { TypeOrmPopulationHistoryCandidateRepository } from '../src/modules/population/infrastructure/persistence/query/typeorm-population-history-candidate.repository';
import {
  AdministrativeAffiliation,
  GeographicProximity,
  IdentityContextKind,
  Village,
  VillageGeography,
  VillageId,
  VillageIdentityContext,
  VillageName,
  VillageNameRole,
} from '../src/modules/village/domain';
import {
  TypeOrmVillageRepository,
  VILLAGE_ENTITIES,
  VillageNameRoleIntegrity1794760000000,
  VillagePersistence1794750000000,
} from '../src/modules/village/infrastructure/persistence';
import {
  assertSafeSchemaIdentity,
  OwnedSchema,
  OWNED_SCHEMA_MISSING_SQLSTATE,
  OWNERSHIP_MISMATCH_SQLSTATE,
  type SchemaAdministration,
} from './support/owned-schema';
import { settleAll, throwCollected } from './support/settle-all';
import { identityFixture } from './support/identity-fixture';
import {
  eligiblePopulationFixture,
  mountPopulationHistoryCollection,
  populationHistoryPath,
} from './support/population-history-collection-http';

const TEST_DATABASE_NAME = /^[A-Za-z0-9_]+_test$/;

/**
 * Fails the suite, rather than skipping it, unless an explicitly identified,
 * dedicated `_test` database is configured. Runs before any connection, so
 * driver defaults (localhost, PG* variables) can never pick the target.
 * Messages name the requirement only, never configured values.
 */
function requireDedicatedTestDatabase(): void {
  const missing = ['DB_HOST', 'DB_PORT', 'DB_USER', 'DB_NAME'].filter(
    (name) => !process.env[name]?.trim(),
  );
  if (missing.length > 0) {
    throw new Error(
      `Population PostgreSQL integration requires an explicit dedicated test database; missing ${missing.join(', ')}.`,
    );
  }
  if (!TEST_DATABASE_NAME.test(process.env.DB_NAME ?? '')) {
    throw new Error(
      'Population PostgreSQL integration refuses to run: DB_NAME must identify a dedicated, disposable database ending in _test.',
    );
  }
  if (!/^\d+$/.test(process.env.DB_PORT ?? '')) {
    throw new Error(
      'Population PostgreSQL integration requires a numeric DB_PORT.',
    );
  }
}

/**
 * Driver-level bounds (TypeORM 0.3.31, pg 8.23.1, pg-pool 3.14.0).
 *
 * - CONNECT_TIMEOUT_MS: TypeORM maps connectTimeoutMS to pg-pool
 *   connectionTimeoutMillis. It bounds opening a client (the socket is
 *   destroyed) and waiting to acquire one from the pool.
 * - statement_timeout: a PostgreSQL startup parameter that pg sends for every
 *   pooled client, so the server cancels any statement, including TypeORM's
 *   own initialization queries, that runs too long. Primary protection.
 * - query_timeout: pg's client-side read timeout, a backstop for a server that
 *   stops responding. It is always longer than statement_timeout, so a
 *   responsive server cancels first.
 */
const CONNECT_TIMEOUT_MS = 3000;
/** Administration: identity query, CREATE SCHEMA and DROP SCHEMA only. */
const ADMIN_STATEMENT_TIMEOUT_MS = 2000;
const ADMIN_QUERY_TIMEOUT_MS = 2500;
/** Per-test schema: TypeORM init, migrations and test SQL, statement by statement. */
const SCHEMA_STATEMENT_TIMEOUT_MS = 2500;
const SCHEMA_QUERY_TIMEOUT_MS = 3500;

/**
 * Allowance for closing one pool (pg-pool end(): terminate and wait for each
 * socket to close). Normally milliseconds, but NOT bounded by the driver
 * options above: it is an estimate, so no budget below is a guaranteed maximum.
 */
const POOL_CLOSE_ALLOWANCE_MS = 5000;
/** Jest timeouts are watchdogs set 25% above the budget, rounded up to 10 s. */
const watchdog = (budgetMs: number) =>
  Math.ceil((budgetMs * 1.25) / 10000) * 10000;

/**
 * Setup / cleanup hook budget (administration connection).
 *
 * Normal, stable connection: one connect, then the 3 TypeORM metadata queries
 * and the identity query on the same reused idle client; milliseconds.
 *
 * Degraded estimate through driver bounds:
 *   3000       first connect
 * + 3 x 2500   metadata queries (query_timeout backstop; the server's
 *              statement_timeout of 2000 normally ends them first)
 * + 3000       possible additional acquisition in TypeORM afterConnect()
 * + 3000       possible additional acquisition before the identity query
 * + 2500       identity query
 * = 19000 ms until initialize() or the identity check has settled, then
 * + 5000       pool-close allowance after a setup failure (estimate)
 * = 24000 ms, so HOOK_TIMEOUT = watchdog(24000) = 30000 ms.
 *
 * afterAll waits for a setup Jest abandoned (estimated settled by 24000 ms,
 * before the 30000 ms beforeAll watchdog), then closes the pool after every
 * schema lifecycle has settled (TEARDOWN_TIMEOUT). Pool closing remains the
 * one step not bounded by driver options.
 */
const HOOK_TIMEOUT = watchdog(
  CONNECT_TIMEOUT_MS +
    3 * ADMIN_QUERY_TIMEOUT_MS +
    2 * CONNECT_TIMEOUT_MS +
    ADMIN_QUERY_TIMEOUT_MS +
    POOL_CLOSE_ALLOWANCE_MS,
);

/**
 * Client round trips (sequential statements), counted from the code paths:
 *
 * - MIGRATION_STATEMENTS (39): 31 migration statements (Village 9 + 5 trigger
 *   loop = 14; role integrity 5 + 7 truncate triggers = 12; Population 5)
 *   plus 8 TypeORM 0.3.31 bookkeeping statements on a fresh schema:
 *   migrations-table check, its single CREATE TABLE (no enum, generated
 *   column, index or comment), executed-migration SELECT, START TRANSACTION,
 *   one INSERT per migration (3) and COMMIT ("all" transaction mode). The
 *   DataSource `schema` option names the migrations schema, so there is no
 *   current-schema lookup; beforeMigration and afterMigration are no-ops for
 *   PostgreSQL; no entity has generated columns, so no metadata table.
 * - Other migration calls: no pending migration = 2 (table check, SELECT);
 *   undo = 2 + START, down, DELETE, COMMIT; re-applying one migration = 2 +
 *   START, up, INSERT, COMMIT; a refused undo stops at the raising statement
 *   and ends with ROLLBACK.
 * - VILLAGE_INSERT_STATEMENTS (9): START TRANSACTION, SET TRANSACTION, 6
 *   INSERTs, COMMIT. Deferred constraint triggers run inside COMMIT and add no
 *   round trip.
 * - WRITE_STATEMENTS (5): one handler write: START TRANSACTION, SET
 *   TRANSACTION, observation INSERT, audit INSERT, COMMIT (a rejected write
 *   issues no more: ROLLBACK replaces COMMIT).
 * - READ_STATEMENTS (4): a scoped lookup transaction: START, SET, SELECT,
 *   COMMIT.
 * - COMPOSE_STATEMENTS (1): CREATE TABLE IF NOT EXISTS for the synthetic audit.
 */
const MIGRATION_STATEMENTS = 39;
const VILLAGE_INSERT_STATEMENTS = 9;
const WRITE_STATEMENTS = 5;
const READ_STATEMENTS = 4;
const COMPOSE_STATEMENTS = 1;

/** One administration statement, with a possible fresh acquisition: 5500. */
const ADMIN_ROUND_TRIP_MS = CONNECT_TIMEOUT_MS + ADMIN_QUERY_TIMEOUT_MS;
/**
 * Opening a migrated schema (`withSchema` up to its work):
 *   2 x 5500       admin absence check and the single marked-creation
 *                  statement (CREATE SCHEMA + COMMENT in one DO) (11000)
 * + 3000 + 3 x 3500 + 3000
 *                  connect, TypeORM metadata queries, possible afterConnect
 *                  acquisition (16500)
 * + (39 + 9) x 3500
 *                  migrations and the default synthetic Village (168000)
 * = 195500 ms. Every per-schema statement is bounded by query_timeout 3500
 * (the server's statement_timeout of 2500 normally ends it first).
 */
const SCHEMA_OPEN_BUDGET_MS =
  2 * ADMIN_ROUND_TRIP_MS +
  2 * CONNECT_TIMEOUT_MS +
  3 * SCHEMA_QUERY_TIMEOUT_MS +
  (MIGRATION_STATEMENTS + VILLAGE_INSERT_STATEMENTS) * SCHEMA_QUERY_TIMEOUT_MS;
/**
 * Closing: pool-close allowance (estimate) + one admin marker-verified
 * DROP SCHEMA statement (a single DO) = 10500 ms.
 */
const SCHEMA_CLOSE_BUDGET_MS = POOL_CLOSE_ALLOWANCE_MS + ADMIN_ROUND_TRIP_MS;

/**
 * These cases share ONE migrated schema, opened in beforeAll and dropped
 * in afterAll, instead of migrating a schema per case. Isolation:
 * - Jest runs this file's tests one at a time, and afterEach awaits any work
 *   a timed-out test left running before the next test starts.
 * - Each case that writes and asserts rows uses its own Village, and every
 *   row or audit assertion is scoped to that Village (audit rows through
 *   their observation FK). Cases asserting that nothing was written compare
 *   whole-table counts before and after, which is as strict as the original
 *   "count is 0" on an empty table.
 * - Observations are append-only in the database itself, so no case can
 *   alter or remove another case's rows.
 * The shared schema also applies the opt-in Revision 1 migration.
 */
const REVISION_MIGRATION_STATEMENTS = 16;
const SHARED_SETUP_TIMEOUT = watchdog(
  SCHEMA_OPEN_BUDGET_MS +
    REVISION_MIGRATION_STATEMENTS * SCHEMA_QUERY_TIMEOUT_MS +
    SCHEMA_CLOSE_BUDGET_MS,
);
/**
 * A shared-schema case: one possible re-acquisition (pg-pool reaps clients
 * idle for 10 s), one more for parallel work, plus its sequential statements.
 * Parallel work on separate clients counts only its longest path; settleAll
 * keeps the case open until every sibling has settled.
 */
const sharedTestTimeout = (statements: number, parallel = false) =>
  watchdog(
    (parallel ? 2 : 1) * CONNECT_TIMEOUT_MS +
      statements * SCHEMA_QUERY_TIMEOUT_MS,
  );
/**
 * Reversal keeps its own isolated schema (it needs an empty table), in one
 * lifecycle: undo while empty (9: bookkeeping 5 incl. DELETE, down 4),
 * to_regclass (1), re-apply Population (10: bookkeeping 5 incl. INSERT, up
 * 5), compose (1), write (5), DROP TABLE (1), refused undo (6: table check,
 * SELECT, START, LOCK, the raising DO block, ROLLBACK) and a count (1) = 34.
 * Budget 195500 + 34 x 3500 + 10500 = 325000 ms; watchdog 410000 ms.
 */
const REVERSAL_STATEMENTS = 34;
const REVERSAL_TEST_TIMEOUT = watchdog(
  SCHEMA_OPEN_BUDGET_MS +
    REVERSAL_STATEMENTS * SCHEMA_QUERY_TIMEOUT_MS +
    SCHEMA_CLOSE_BUDGET_MS,
);
/**
 * afterEach awaits work a timed-out test left running. By the time a test
 * watchdog fires, that work's estimate has elapsed, so what remains is
 * normally only an isolated schema's close: 10500 -> 20000 ms.
 */
const AFTER_EACH_TIMEOUT = watchdog(SCHEMA_CLOSE_BUDGET_MS);
/**
 * afterAll: close the shared schema (10500), an isolated lifecycle afterEach
 * could not finish (10500), and the administration pool (5000) = 26000 ->
 * 40000 ms.
 */
const TEARDOWN_TIMEOUT = watchdog(
  2 * SCHEMA_CLOSE_BUDGET_MS + POOL_CLOSE_ALLOWANCE_MS,
);

/**
 * Real-server ownership refusal cases. Each administration query may need a
 * fresh pool acquisition, so the watchdog counts every round trip separately.
 * Both cases use at most nine administration statements, including cleanup.
 */
const OWNERSHIP_REFUSAL_TEST_TIMEOUT = watchdog(9 * ADMIN_ROUND_TRIP_MS);
/**
 * Unexpected-marker refusal plus verification and recovery uses at most
 * fourteen administration round trips, including defensive final cleanup.
 */
const MARKER_RESTORATION_TEST_TIMEOUT = watchdog(14 * ADMIN_ROUND_TRIP_MS);
/**
 * Ambiguous creation: two create attempts, marker checks, two verified drops,
 * and final defensive cleanup use at most twelve administration round trips.
 */
const AMBIGUOUS_OWNERSHIP_TEST_TIMEOUT = watchdog(12 * ADMIN_ROUND_TRIP_MS);

/** pg startup statement_timeout, strictly below the client-side backstop. */
function boundedQueries(statementTimeoutMs: number, queryTimeoutMs: number) {
  if (!(statementTimeoutMs > 0 && statementTimeoutMs < queryTimeoutMs)) {
    throw new Error(
      'statement_timeout must be positive and shorter than query_timeout.',
    );
  }
  return {
    statement_timeout: statementTimeoutMs,
    query_timeout: queryTimeoutMs,
  };
}

const MIGRATIONS = [
  VillagePersistence1794750000000,
  VillageNameRoleIntegrity1794760000000,
  PopulationObservationPersistence1794780000000,
];
const VILLAGE = 'village::population/alpha';
const principal = Object.freeze({}) as TrustedPrincipal;
const trustedContext = Object.freeze({}) as TrustedExecutionContext;
const immutable = { driverError: { code: '0A000' } };

function connectionOptions() {
  return {
    type: 'postgres' as const,
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    username: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    connectTimeoutMS: CONNECT_TIMEOUT_MS,
    synchronize: false,
    migrationsRun: false,
    logging: false,
  };
}

/**
 * Closes a DataSource whatever its initialization outcome (TypeORM 0.3.31).
 * Never call it while `initialize()` is still pending.
 *
 * - Initialized: the public `destroy()`.
 * - `initialize()` rejected after `PostgresDriver.connect()` had assigned its
 *   pool (a driver metadata query failed): `isInitialized` stays false and
 *   `destroy()` throws, so the pool is closed through the public
 *   `Driver.disconnect()`.
 * - No pool was ever assigned: `disconnect()` throws `ConnectionIsNotSetError`,
 *   which means there is nothing to close.
 */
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

const syntheticVillage = (id: string): Village =>
  Village.admit({
    id: VillageId.from(id),
    names: [
      VillageName.create({
        text: 'Synthetic Population Village',
        roles: [VillageNameRole.CurrentCommon],
      }),
    ],
    identityContext: VillageIdentityContext.resolved([
      { kind: IdentityContextKind.Place, description: 'Synthetic place' },
    ]),
    geography: VillageGeography.create({
      administrativeAffiliation: AdministrativeAffiliation.unknown(),
      proximity: GeographicProximity.unknown(),
    }),
  });

const command = (
  overrides: Partial<AdmitPopulationObservationCommand> = {},
): AdmitPopulationObservationCommand => ({
  intent: PopulationSubmissionIntent.NewObservation,
  villageId: VILLAGE,
  count: '1200',
  referencePeriod: {
    state: 'known',
    value: '2000-07',
    precision: PopulationReferencePeriodPrecision.Month,
  },
  source: {
    state: 'traceable',
    sourceReference: 'source::synthetic/census',
    citationContext: 'Synthetic table 3, row 12',
  },
  contextualEvidence: PopulationContextEvidenceAssessment.Sufficient,
  definition: ' usual-resident ',
  coverage: 'entire village boundary',
  changeReason: 'Synthetic PostgreSQL admission',
  ...overrides,
});

describe('Population PostgreSQL persistence (POP-02)', () => {
  /** Assigned only after the connected database identity is verified. */
  let administration: DataSource | undefined;
  /** Retained before initialize(), so cleanup always owns the connection. */
  let candidate: DataSource | undefined;
  /** The whole setup lifecycle, awaited by afterAll even after a Jest timeout. */
  let setup: Promise<void> | undefined;
  let candidateClosure: Promise<void> | undefined;
  let tearingDown = false;
  /** The migrated schema shared by compatible cases; set only after setup. */
  let sharedSchema: DataSource | undefined;
  let releaseSharedSchema: () => void = () => undefined;
  const sharedSchemaReleased = new Promise<void>((resolve) => {
    releaseSharedSchema = resolve;
  });

  /**
   * Jest never cancels a timed-out test, so its database work keeps running.
   * Every schema lifecycle (until its schema is dropped) and every test's
   * database work (until it settles) stays registered here; afterEach and
   * afterAll await them instead of assuming they stopped.
   */
  const lifecycles = new Set<Promise<void>>();
  const testWork = new Set<Promise<void>>();
  /**
   * Every connection-close and DROP SCHEMA failure. afterEach and afterAll
   * report them again, so one that settles after Jest abandoned its test is
   * never lost; a cleanup failure the test itself observed appears twice.
   */
  const cleanupFailures: unknown[] = [];

  /** Registers an operation until it settles; the handler also prevents an unhandled rejection. */
  function register(
    registry: Set<Promise<void>>,
    operation: Promise<void>,
  ): Promise<void> {
    registry.add(operation);
    const settled = () => {
      registry.delete(operation);
    };
    operation.then(settled, settled);
    return operation;
  }

  /** Waits until every registered operation, including late ones, settled. Never rejects. */
  async function drain(registry: Set<Promise<void>>): Promise<void> {
    while (registry.size > 0) await Promise.allSettled([...registry]);
  }

  /** Idempotent: the candidate is closed at most once. */
  function closeCandidate(): Promise<void> {
    if (!candidate) return Promise.resolve();
    candidateClosure ??= closeDataSource(candidate);
    return candidateClosure;
  }

  /** Construct, initialize, verify identity, then promote. */
  async function establishAdministration(): Promise<void> {
    requireDedicatedTestDatabase();
    try {
      candidate = new DataSource({
        ...connectionOptions(),
        extra: boundedQueries(
          ADMIN_STATEMENT_TIMEOUT_MS,
          ADMIN_QUERY_TIMEOUT_MS,
        ),
      });
      await candidate.initialize();
      // Defence in depth: the server-side database must be exactly the
      // configured, already-validated DB_NAME before any DDL or migration.
      const [{ name }] = (await candidate.query(
        'SELECT current_database() AS name',
      )) as { name: string }[];
      if (!TEST_DATABASE_NAME.test(name) || name !== process.env.DB_NAME) {
        throw new Error(
          'Population PostgreSQL integration refuses to run: the connected database is not exactly the configured dedicated _test database.',
        );
      }
      // A setup that finishes after Jest abandoned it is never promoted;
      // afterAll closes it instead.
      if (!tearingDown) administration = candidate;
    } catch (error) {
      // An unverified or partially initialized connection is closed at once.
      await closeCandidate().catch((cleanupError: unknown) => {
        throw new AggregateError(
          [error, cleanupError],
          'Population integration database verification failed, and closing the unverified connection also failed.',
        );
      });
      throw error;
    }
  }

  beforeAll(async () => {
    setup = establishAdministration();
    await setup;
  }, HOOK_TIMEOUT);

  beforeAll(async () => {
    // The shared lifecycle stays open, holding its work, until afterAll
    // releases it; then it closes its connection and drops its schema.
    const source = await new Promise<DataSource>((resolve, reject) => {
      withSchema('shared', (migrated) => {
        resolve(migrated);
        return sharedSchemaReleased;
      }).catch(reject);
    });
    if (!tearingDown) sharedSchema = source;
  }, SHARED_SETUP_TIMEOUT);

  afterEach(async () => {
    // Never start the next test while a timed-out test's work is running.
    await drain(testWork);
    throwCollected(
      cleanupFailures.splice(0),
      'Population integration schema cleanup failed.',
    );
  }, AFTER_EACH_TIMEOUT);

  afterAll(async () => {
    tearingDown = true;
    administration = undefined;
    sharedSchema = undefined;
    releaseSharedSchema();
    // No lifecycle may still need the administration connection when it
    // closes: await abandoned test work, then every schema lifecycle through
    // its DROP SCHEMA.
    await drain(testWork);
    await drain(lifecycles);
    // Let setup settle first, even when Jest abandoned beforeAll on timeout,
    // so initialize() is never pending while the candidate is closed. A setup
    // failure is not swallowed: Jest already reported it through beforeAll.
    await setup?.catch(() => undefined);
    const failures = cleanupFailures.splice(0);
    await closeCandidate().catch((error: unknown) => failures.push(error));
    throwCollected(
      failures,
      'Population integration schema and/or administration cleanup failed.',
    );
  }, TEARDOWN_TIMEOUT);

  /** A test's work on the shared migrated schema, registered until it settles. */
  function inSharedSchema(
    work: (source: DataSource) => Promise<void>,
  ): Promise<void> {
    return register(
      testWork,
      Promise.resolve().then(async () => {
        const source = sharedSchema;
        if (!source?.isInitialized) {
          throw new Error(
            'Population integration has no migrated shared schema.',
          );
        }
        await work(source);
      }),
    );
  }

  /** A test's own isolated schema lifecycle, registered until its schema is dropped. */
  const inIsolatedSchema = (
    label: string,
    work: (source: DataSource) => Promise<void>,
  ): Promise<void> => register(testWork, withSchema(label, work));

  /** Direct ownership-safety work on the verified administration connection. */
  const inOwnershipCase = (
    work: (admin: DataSource) => Promise<void>,
  ): Promise<void> =>
    register(
      testWork,
      Promise.resolve().then(async () => {
        const admin = administration;
        if (!admin?.isInitialized) {
          throw new Error(
            'Population integration has no verified administration connection.',
          );
        }
        await work(admin);
      }),
    );

  const ownershipSchemaName = (label: string): string =>
    `population_persistence_${label}_${process.pid}_${Date.now()}`;

  /** Restores a marker only after independently validating both SQL values. */
  const commentOnOwnedSchema = async (
    admin: DataSource,
    owned: OwnedSchema,
    marker: string,
  ): Promise<void> => {
    assertSafeSchemaIdentity(owned.name, marker);
    await admin.query(`COMMENT ON SCHEMA ${owned.name} IS '${marker}'`);
  };

  /** Reads this validated schema's current marker without interpolating it. */
  const readOwnedSchemaMarker = async (
    admin: DataSource,
    owned: OwnedSchema,
  ): Promise<string | null | undefined> => {
    assertSafeSchemaIdentity(owned.name, owned.marker);
    const rows = (await admin.query(
      `SELECT obj_description(oid, 'pg_namespace') AS marker
         FROM pg_namespace WHERE nspname = $1`,
      [owned.name],
    )) as { marker: string | null }[];
    return rows[0]?.marker;
  };

  /**
   * Cleans an ownership-safety case according to its exact lifecycle state.
   * Every failure is recorded locally and for the suite-level late-work guard.
   */
  const cleanupOwnershipCase = async (
    admin: DataSource,
    owned: OwnedSchema,
    failures: unknown[],
    expectedReplacementMarker?: string,
  ): Promise<void> => {
    const cleanupFailed = (error: unknown) => {
      failures.push(error);
      cleanupFailures.push(error);
    };

    switch (owned.ownership) {
      case 'created': {
        if (expectedReplacementMarker !== undefined) {
          assertSafeSchemaIdentity(owned.name, expectedReplacementMarker);
        }
        let markerRead = false;
        let currentMarker: string | null | undefined;
        try {
          currentMarker = await readOwnedSchemaMarker(admin, owned);
          markerRead = true;
        } catch (error) {
          cleanupFailed(error);
        }
        if (
          markerRead &&
          currentMarker !== owned.marker &&
          currentMarker === expectedReplacementMarker
        ) {
          // Restore only the exact replacement introduced by this test. An
          // unexpected marker is never overwritten and the guarded drop below
          // must refuse it.
          await commentOnOwnedSchema(admin, owned, owned.marker).catch(
            cleanupFailed,
          );
        }
        await owned.drop().catch(cleanupFailed);
        break;
      }
      case 'ambiguous':
        // Never write a marker after an unconfirmed create. The guarded drop
        // removes only a schema already carrying this lifecycle's marker and
        // treats a missing schema as harmless.
        await owned.drop().catch(cleanupFailed);
        break;
      case 'absent':
        break;
    }
  };

  /** Simulates loss of a CREATE response, optionally after server completion. */
  const loseSchemaCreationConfirmation = (
    admin: DataSource,
    completeOnServer: boolean,
  ): SchemaAdministration => {
    let creationIntercepted = false;
    return {
      query: async (sql, parameters) => {
        if (!creationIntercepted && sql.includes('CREATE SCHEMA')) {
          creationIntercepted = true;
          if (completeOnServer) await admin.query(sql, parameters);
          throw new Error('Simulated lost schema creation confirmation.');
        }
        return admin.query(sql, parameters);
      },
    };
  };

  /**
   * Runs `work` in a uniquely named schema of the verified _test database,
   * registered in `lifecycles` before the schema is created (it starts one
   * microtask later) until its connection is closed and its schema dropped.
   */
  function withSchema(
    label: string,
    work: (source: DataSource) => Promise<void>,
    migrate = true,
  ): Promise<void> {
    return register(
      lifecycles,
      Promise.resolve().then(() => schemaLifecycle(label, work, migrate)),
    );
  }

  /**
   * Every cleanup step is attempted even when the test or an earlier cleanup
   * step fails; no error is swallowed.
   */
  async function schemaLifecycle(
    label: string,
    work: (source: DataSource) => Promise<void>,
    migrate: boolean,
  ): Promise<void> {
    const admin = administration;
    if (!admin?.isInitialized) {
      throw new Error(
        'Population integration has no verified administration connection.',
      );
    }
    // Validates the name and draws a fresh ownership marker before any query;
    // see OwnedSchema for the absent / ambiguous / created ownership rules.
    const owned = new OwnedSchema(
      admin,
      `population_persistence_${label}_${process.pid}_${Date.now()}`,
    );
    const schema = owned.name;
    let source: DataSource | undefined;
    const failures: unknown[] = [];
    try {
      // Refuses a pre-existing name; creates the schema and its marker in one
      // statement, so only a schema carrying this marker is ever dropped.
      await owned.create();
      const migrations =
        label === 'shared'
          ? [...MIGRATIONS, PopulationInitialRevision1800000000000]
          : label === 'successors'
            ? [
                IdentityAccess1794740000000,
                ...MIGRATIONS,
                PopulationInitialRevision1800000000000,
                PopulationSuccessorRevision1800010000000,
              ]
            : MIGRATIONS;
      source = new DataSource({
        ...connectionOptions(),
        schema,
        entities: [
          ...VILLAGE_ENTITIES,
          ...POPULATION_ENTITIES,
          ...IDENTITY_ENTITIES,
        ],
        migrations,
        extra: {
          options: `-c search_path=${schema}`,
          max: 8,
          ...boundedQueries(
            SCHEMA_STATEMENT_TIMEOUT_MS,
            SCHEMA_QUERY_TIMEOUT_MS,
          ),
        },
      });
      await source.initialize();
      if (migrate) {
        expect(await source.runMigrations()).toHaveLength(migrations.length);
        await insertVillage(source, VILLAGE);
      }
      await work(source);
    } catch (error) {
      failures.push(error);
    } finally {
      const cleanupFailed = (error: unknown) => {
        failures.push(error);
        cleanupFailures.push(error);
      };
      // Each step is attempted independently of the other's outcome.
      // initialize() has settled here; a partially created pool is closed too.
      if (source) await closeDataSource(source).catch(cleanupFailed);
      // Marker-verified: a schema not carrying this lifecycle's marker is never
      // dropped (the refusal is reported); a never-owned name is not touched.
      await owned.drop().catch(cleanupFailed);
    }
    throwCollected(
      failures,
      'Population integration test and/or its schema cleanup failed.',
    );
  }

  async function insertVillage(source: DataSource, id: string): Promise<void> {
    const work = new IdentityUnitOfWork(source);
    const villages = new TypeOrmVillageRepository(work);
    await work.run((transaction) =>
      villages.insert(syntheticVillage(id), transaction),
    );
  }

  /** Handler on the real UnitOfWork with a synthetic same-transaction audit. */
  async function compose(
    source: DataSource,
    options: { failAudit?: boolean } = {},
  ) {
    await source.query(
      `CREATE TABLE IF NOT EXISTS synthetic_population_audit (
         observation_id text NOT NULL REFERENCES population_observation(id),
         reason text NOT NULL)`,
    );
    const work = new IdentityUnitOfWork(source);
    const audit: PopulationObservationAudit = {
      appendObservationAdmitted: async ({ target, reason, transaction }) => {
        await work
          .manager(transaction as TransactionContext)
          .query(
            'INSERT INTO synthetic_population_audit (observation_id, reason) VALUES ($1, $2)',
            [target.id.value, reason],
          );
        if (options.failAudit) throw new Error('synthetic audit failure');
      },
    };
    const repository = new TypeOrmPopulationObservationRepository(work);
    const handler = new AdmitPopulationObservationHandler({
      principalResolver: {
        resolve: async () => ({ status: 'resolved', principal }),
      },
      authorization: { authorizeForCommit: async () => ({ effect: 'allow' }) },
      unitOfWork: work,
      idSupplier: {
        next: () => PopulationObservationId.from(`population::${randomUUID()}`),
      },
      repository,
      audit,
    });
    return { handler, repository, work };
  }

  const firstCount = (rows: unknown) => (rows as { n: number }[])[0].n;
  /** Whole-table count. */
  const count = async (source: DataSource, table: string) =>
    firstCount(await source.query(`SELECT count(*)::int AS n FROM ${table}`));
  /** Observations of one Village. */
  const observationsIn = async (source: DataSource, villageId: string) =>
    firstCount(
      await source.query(
        'SELECT count(*)::int AS n FROM population_observation WHERE village_id = $1',
        [villageId],
      ),
    );
  /** Audit rows of one Village, through their observation foreign key. */
  const auditsIn = async (source: DataSource, villageId: string) =>
    firstCount(
      await source.query(
        `SELECT count(*)::int AS n FROM synthetic_population_audit a
           JOIN population_observation o ON o.id = a.observation_id
          WHERE o.village_id = $1`,
        [villageId],
      ),
    );
  /** A case's own Village in the shared schema (VILLAGE_INSERT_STATEMENTS). */
  async function ownVillage(source: DataSource, label: string) {
    const id = `village::population/${label}`;
    await insertVillage(source, id);
    return id;
  }

  function applyRevisionMigration(source: DataSource) {
    return source.transaction(async ({ queryRunner }) => {
      if (!queryRunner) throw new Error('Expected a migration transaction.');
      await new PopulationInitialRevision1800000000000().up(queryRunner);
    });
  }

  it(
    'projects only approved coursework Population fields from the exact revision and persisted Source',
    async () => {
      await inIsolatedSchema('coursework_history', async (source) => {
        const village = 'final01-demo-orchard';
        await insertVillage(source, village);
        await applyRevisionMigration(source);
        await source.transaction(async ({ queryRunner }) => {
          if (!queryRunner)
            throw new Error('Expected a migration transaction.');
          await new ProtectedSources1795110000000().up(queryRunner);
        });
        const title = 'Fictional Coursework Population Register';
        const sourceId = 'final01-demo-population-source';
        await source.query(
          `INSERT INTO information_source (id, origin_type, origin_context, title)
           VALUES ($1, 'publication', 'private context', $2)`,
          [sourceId, title],
        );
        await source.query(
          `INSERT INTO population_observation (
             id, village_id, population_count, reference_period_state, reference_period_value,
             reference_period_precision, source_state, source_reference, citation_context, contextual_evidence
           ) VALUES
             ('final01-demo-population-2024', $1, 1350, 'known', '2024-05-16', 'day', 'traceable', $2, 'private locator', 'sufficient'),
             ('final01-demo-population-2020', $1, 1200, 'known', '2020', 'year', 'traceable', $2, 'private locator', 'sufficient'),
             ('outside-demo-allowlist', $1, 9999, 'known', '2024', 'year', 'traceable', $2, 'private locator', 'sufficient')`,
          [village, sourceId],
        );
        const fields = new PublicEligibility({
          classify: async () => 'Public',
        });
        const history = createCourseworkPopulationHistory(source, fields);
        const result = await history.execute(village);
        expect(result.status).toBe('found');
        if (result.status !== 'found')
          throw new Error('Expected eligible demo history.');
        expect(result.items).toEqual([
          {
            populationCount: '1200',
            referencePeriod: expect.objectContaining({
              value: '2020',
              precision: 'year',
            }),
            sourceAttribution: { title },
          },
          {
            populationCount: '1350',
            referencePeriod: expect.objectContaining({
              value: '2024-05-16',
              precision: 'day',
            }),
            sourceAttribution: { title },
          },
        ]);
        expect(JSON.stringify(result)).not.toMatch(
          /private context|private locator|final01-demo-population-source/,
        );
        const deniedFields = new PublicEligibility({
          classify: async (_type, field) =>
            field === 'sourceAttribution.title' ? 'Unknown' : 'Public',
        });
        await expect(
          createCourseworkPopulationHistory(source, deniedFields).execute(
            village,
          ),
        ).resolves.toEqual({ status: 'unavailable' });

        const rollback = new Error('Rollback the simulated broken evidence.');
        await expect(
          source.transaction(async (manager) => {
            await manager.query(
              'ALTER TABLE information_source DISABLE TRIGGER trg_source_immutable',
            );
            await manager.query(
              'UPDATE information_source SET title = $1 WHERE id = $2',
              ['Unapproved title', sourceId],
            );
            await expect(
              createCourseworkPopulationHistory(manager, fields).execute(
                village,
              ),
            ).resolves.toEqual({ status: 'unavailable' });
            await manager.query(
              'UPDATE information_source SET title = $1 WHERE id = $2',
              [title, sourceId],
            );
            await manager.query(
              'ALTER TABLE population_revision_head DISABLE TRIGGER trg_population_revision_immutable',
            );
            await manager.query(
              "DELETE FROM population_revision_head WHERE observation_id = 'final01-demo-population-2024'",
            );
            await expect(
              createCourseworkPopulationHistory(manager, fields).execute(
                village,
              ),
            ).resolves.toEqual({ status: 'unavailable' });
            throw rollback;
          }),
        ).rejects.toBe(rollback);
        await expect(history.execute(village)).resolves.toEqual(result);
      });
    },
    sharedTestTimeout(VILLAGE_INSERT_STATEMENTS + 32),
  );

  it(
    'backfills exact Revision 1 meaning and its head from the original observation',
    async () => {
      await inIsolatedSchema('revision_backfill', async (source) => {
        const id = 'original-revision';
        const large = '900719925474099312345678901';
        await source.query(
          `INSERT INTO population_observation (
             id, village_id, population_count, reference_period_state,
             reference_period_value, reference_period_precision, source_state,
             source_reference, citation_context, contextual_evidence,
             definition, coverage, recorded_at
           ) VALUES ($1, $2, $3, 'known', '2024-02-29', 'day', 'traceable',
             'original reference', 'original context', 'sufficient',
             ' original definition ', ' original coverage ', '2026-01-02T03:04:05.000006Z')`,
          [id, VILLAGE, large],
        );
        await applyRevisionMigration(source);

        expect(
          await source.query(
            `SELECT r.revision_number, h.revision_number AS head,
              (to_jsonb(r) - 'observation_id' - 'revision_number') =
              (to_jsonb(p) - 'id') AS exact_meaning
           FROM population_observation p
           JOIN population_revision r ON r.observation_id = p.id
           JOIN population_revision_head h ON h.observation_id = p.id
           WHERE p.id = $1`,
            [id],
          ),
        ).toEqual([{ revision_number: 1, head: 1, exact_meaning: true }]);
        const history = new ListPopulationHistoryHandler(
          new TypeOrmPopulationQueryRepository(source),
        );
        await expect(history.execute(VILLAGE)).resolves.toMatchObject({
          status: 'found',
          observations: [
            {
              observationId: id,
              populationCount: large,
              referencePeriod: { value: '2024-02-29', precision: 'day' },
              recordedAt: '2026-01-02T03:04:05.000006Z',
            },
          ],
        });

        // Simulate a damaged head in a transaction that will roll back.
        const rollback = new Error('Rollback the simulated missing head.');
        await expect(
          source.transaction(async (manager) => {
            await manager.query(
              'ALTER TABLE population_revision_head DISABLE TRIGGER trg_population_revision_immutable',
            );
            await manager.query(
              'DELETE FROM population_revision_head WHERE observation_id = $1',
              [id],
            );
            const query = new ListPopulationHistoryHandler(
              new TypeOrmPopulationQueryRepository(manager),
            );
            await expect(query.execute(VILLAGE)).resolves.toEqual({
              status: 'repository-failure',
            });
            throw rollback;
          }),
        ).rejects.toBe(rollback);
      });
    },
    SHARED_SETUP_TIMEOUT,
  );

  it(
    'rolls back the revision migration when a legacy timestamp is invalid',
    async () => {
      await inIsolatedSchema('revision_invalid', async (source) => {
        await source.query(
          `INSERT INTO population_observation (
             id, village_id, population_count, reference_period_state,
             reference_period_value, reference_period_precision, source_state,
             contextual_evidence, recorded_at
           ) VALUES ('invalid-legacy', $1, 0, 'known', '2024', 'year',
             'unknown', 'insufficient', 'infinity')`,
          [VILLAGE],
        );
        await expect(applyRevisionMigration(source)).rejects.toMatchObject({
          driverError: {
            code: '23514',
            constraint: 'ck_population_revision_recorded_at',
          },
        });
        expect(
          await source.query(
            `SELECT to_regclass('population_revision') IS NULL AS revisions_absent,
             to_regclass('population_revision_head') IS NULL AS heads_absent,
             (SELECT recorded_at = 'infinity' FROM population_observation
              WHERE id = 'invalid-legacy') AS original_preserved`,
          ),
        ).toEqual([
          {
            revisions_absent: true,
            heads_absent: true,
            original_preserved: true,
          },
        ]);
      });
    },
    SHARED_SETUP_TIMEOUT,
  );

  it(
    'rejects duplicate, invalid and mutated Revision 1 rows and heads',
    async () => {
      await inSharedSchema(async (source) => {
        const id = 'revision-constraints';
        await source.query(
          `INSERT INTO population_observation (
             id, village_id, population_count, reference_period_state,
             reference_period_value, reference_period_precision, source_state,
             contextual_evidence
           ) VALUES ($1, $2, 0, 'known', '2024', 'year', 'unknown', 'insufficient')`,
          [id, VILLAGE],
        );
        const cases = [
          [
            'INSERT INTO population_revision SELECT * FROM population_revision WHERE observation_id = $1',
            '23505',
          ],
          ['INSERT INTO population_revision_head VALUES ($1, 1)', '23505'],
          [
            'INSERT INTO population_revision_head VALUES ($1, 2)',
            '23503',
            'missing-observation',
          ],
          [
            'INSERT INTO population_revision_head VALUES ($1, 1)',
            '23503',
            'missing-observation',
          ],
          [
            `INSERT INTO population_revision
             SELECT (jsonb_populate_record(NULL::population_revision,
               to_jsonb(r) || jsonb_build_object('revision_number', 2))).*
             FROM population_revision r WHERE observation_id = $1`,
            '23514',
          ],
          [
            'UPDATE population_revision SET revision_number = 2 WHERE observation_id = $1',
            '0A000',
          ],
          [
            'DELETE FROM population_revision WHERE observation_id = $1',
            '0A000',
          ],
          [
            'DELETE FROM population_revision_head WHERE observation_id = $1',
            '0A000',
          ],
        ] as const;
        for (const [sql, code, observationId = id] of cases) {
          await expect(
            source.query(sql, [observationId]),
          ).rejects.toMatchObject({
            driverError: { code },
          });
        }
        await expect(
          source.query(
            'TRUNCATE population_revision_head, population_revision',
          ),
        ).rejects.toMatchObject({ driverError: { code: '0A000' } });
      });
    },
    sharedTestTimeout(11),
  );

  it(
    'stages immutable successors with the owning IAM transaction and rejects stale or failed writes',
    async () => {
      await inIsolatedSchema('successors', async (source) => {
        const id = 'successor-observation';
        const originalTime = '2026-01-02T03:04:05.000006Z';
        await source.query(
          `INSERT INTO population_observation (
             id, village_id, population_count, reference_period_state,
             reference_period_value, reference_period_precision, source_state,
             source_reference, citation_context, definition, coverage,
             contextual_evidence, recorded_at
           ) VALUES ($1,$2,7,'known','2024','year','traceable',
             'synthetic source','synthetic citation','residents','village limits',
             'insufficient',$3)`,
          [id, VILLAGE, originalTime],
        );
        const work = new IdentityUnitOfWork(source);
        const iam = new IdentityStore(source, work);
        const auth = new AuthenticationService(iam);
        const principalId = randomUUID();
        await source
          .getRepository(PrincipalEntity)
          .insert({ id: principalId, kind: 'human', disabled: false });
        const issued = await new SessionIssuer(iam, () => true).issue(
          principalId,
          60000,
        );
        const authenticated = await auth.authenticate(`Bearer ${issued.token}`);
        if (authenticated.status !== 'authenticated')
          throw new Error('Synthetic authentication failed.');
        const grants = source.getRepository(AuthorityEntity);
        const grant = {
          principalId,
          responsibility: 'Contributor' as const,
          validFrom: new Date(Date.now() - 1000),
          expiresAt: new Date(Date.now() + 60000),
        };
        await grants.insert({
          ...grant,
          id: randomUUID(),
          operation: 'Add / Correct Population',
          permission: 'W',
          informationType: 'Population Information',
          scope: { kind: 'village', villageId: VILLAGE },
        });
        const repo = new TypeOrmPopulationSuccessorRepository(work);
        const policy = new PolicyDecision(auth, iam, work);
        const correctionSource = SourceId.from('synthetic-correction-source');
        const runCorrection = (
          observation: ReturnType<typeof PopulationObservationMapper.toDomain>,
          expected: number,
          afterStage?: (tx: TransactionContext) => Promise<void>,
          caughtOutcome?: 'stale' | 'unchanged' | 'indeterminate',
        ) =>
          new PopulationCorrectionHost(
            work,
            auth,
            new PolicyPopulationAuthorization(policy),
            {
              async prepare(request, tx) {
                const { id, villageId } = request.candidate;
                const decision = await policy.evaluate(
                  citationPolicyRequest({
                    kind: 'population-observation',
                    villageId,
                    observationId: id,
                  }),
                  { principal: request.principal, transaction: tx },
                );
                if (decision.effect !== 'allow') return undefined;
                // Source-use and Citation/Audit are fixture-only in this persistence suite.
                return {
                  request,
                  expectedEvidenceVersion: 0,
                  recheck: async () => true,
                };
              },
            },
            {
              async stage(handle, binding, tx) {
                if (!caughtOutcome) return repo.stage(handle, binding, tx);
                const manager = work.manager(tx);
                const before = await readHead(manager);
                const history = await readHistory(manager);
                await expect(
                  repo.stage(handle, binding, tx),
                ).rejects.toMatchObject({ outcome: caughtOutcome });
                expect(await readHead(manager)).toEqual(before);
                expect(await readHistory(manager)).toEqual(history);
                return binding.plannedSuccessor;
              },
            },
            {
              append: async (handle, binding, tx) => {
                await expect(
                  recognizePopulationCorrection(handle, tx, binding, work),
                ).resolves.toBe(binding);
                await afterStage?.(tx);
              },
            },
          ).execute(
            observation,
            correctionSource,
            expected,
            'Synthetic correction',
            authenticated.context,
          );
        const candidate = (
          count: string,
          overrides: Partial<
            Parameters<typeof PopulationObservationMapper.toDomain>[0]
          > = {},
        ) =>
          PopulationObservationMapper.toDomain({
            id,
            villageId: VILLAGE,
            populationCount: count,
            referencePeriodState: 'known',
            referencePeriodValue: '2024-02-29',
            referencePeriodPrecision: 'day',
            sourceState: 'unknown',
            sourceReference: null,
            citationContext: null,
            contextualEvidence: 'insufficient',
            definition: null,
            coverage: null,
            ...overrides,
          });
        const large = '900719925474099312345678901';
        await expect(runCorrection(candidate(large), 1)).rejects.toThrow(
          'Correction preparation unavailable.',
        );
        const { villageId } = candidate(large);
        await grants.insert({
          ...grant,
          id: randomUUID(),
          ...citationPolicyRequest({
            kind: 'population-observation',
            villageId,
            observationId: PopulationObservationId.from(id),
          }),
        });
        const readHead = (manager = source.manager) =>
          manager.query(
            'SELECT revision_number FROM population_revision_head WHERE observation_id = $1',
            [id],
          );
        const readHistory = (manager = source.manager) =>
          manager.query(
            `SELECT revision_number, predecessor_number, population_count::text,
             reference_period_value, reference_period_precision,
             to_char(recorded_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS recorded_at
           FROM population_revision WHERE observation_id = $1 ORDER BY revision_number`,
            [id],
          );
        const original = await readHistory();
        expect(original).toEqual([
          {
            revision_number: 1,
            predecessor_number: null,
            population_count: '7',
            reference_period_value: '2024',
            reference_period_precision: 'year',
            recorded_at: originalTime,
          },
        ]);
        const sameMeaning = {
          referencePeriodValue: '2024',
          referencePeriodPrecision: 'year',
          definition: 'residents',
          coverage: 'village limits',
        };
        const refusals = [
          [
            'unchanged',
            candidate('7', {
              ...sameMeaning,
              sourceState: 'traceable',
              sourceReference: 'synthetic source',
              citationContext: 'synthetic citation',
            }),
          ],
          ['indeterminate', candidate('7', sameMeaning)],
        ] as const;
        for (const [outcome, observation] of refusals) {
          await expect(
            runCorrection(observation, 1, undefined, outcome),
          ).rejects.toThrow('Correction successor is missing.');
          expect(await readHead()).toEqual([{ revision_number: 1 }]);
          expect(await readHistory()).toEqual(original);
        }
        expect(
          await runCorrection(candidate(large), 1, async (tx) => {
            expect(await readHead(work.manager(tx))).toEqual([
              { revision_number: 2 },
            ]);
            expect(await readHead()).toEqual([{ revision_number: 1 }]);
            expect(await readHistory()).toEqual(original);
          }),
        ).toBe(2);
        expect(await readHead()).toEqual([{ revision_number: 2 }]);
        const history = await readHistory();
        expect(history).toEqual([
          ...original,
          {
            revision_number: 2,
            predecessor_number: 1,
            population_count: large,
            reference_period_value: '2024-02-29',
            reference_period_precision: 'day',
            recorded_at: expect.stringMatching(/\.\d{6}Z$/),
          },
        ]);
        const query = new ListPopulationHistoryHandler(
          new TypeOrmPopulationQueryRepository(source),
        );
        await expect(query.execute(VILLAGE)).resolves.toMatchObject({
          status: 'found',
          observations: [
            {
              observationId: id,
              populationCount: large,
              referencePeriod: {
                value: '2024-02-29',
                precision: 'day',
              },
            },
          ],
        });
        await expect(
          runCorrection(candidate(large), 1, undefined, 'stale'),
        ).rejects.toThrow(
          'Correction successor was not written in this transaction.',
        );
        await expect(
          runCorrection(candidate('33'), 2, async (tx) => {
            work.registerAuthorization(tx, async () => {
              await expect(
                work.manager(tx).query('SELECT 1 / 0'),
              ).rejects.toMatchObject({ code: '22012' });
            });
          }),
        ).rejects.toMatchObject({ code: '25P02' });
        await expect(
          runCorrection(candidate('34'), 2, async () => {
            throw new Error('Required correction effects failed.');
          }),
        ).rejects.toThrow('Required correction effects failed.');
        expect(await readHistory()).toEqual(history);
        expect(await readHead()).toEqual([{ revision_number: 2 }]);

        const attempts = await Promise.allSettled([
          runCorrection(candidate('40'), 2),
          runCorrection(candidate('41'), 2),
        ]);
        expect(attempts).toEqual(
          expect.arrayContaining([
            { status: 'fulfilled', value: 3 },
            {
              status: 'rejected',
              reason: expect.objectContaining({ outcome: 'stale' }),
            },
          ]),
        );
        expect(await readHead()).toEqual([{ revision_number: 3 }]);
        expect(await readHistory()).toHaveLength(3);
        const insertRevision = `
          INSERT INTO population_revision (
            observation_id, revision_number, village_id, population_count,
            reference_period_state, reference_period_value, reference_period_precision,
            source_state, contextual_evidence, recorded_at
          )
          SELECT observation_id, $2, village_id, 99,
            reference_period_state, reference_period_value, reference_period_precision,
            source_state, contextual_evidence, clock_timestamp()
          FROM population_revision WHERE observation_id = $1 AND revision_number = 3
        `;
        await expect(
          source.query(insertRevision, [id, 5]),
        ).rejects.toMatchObject({
          code: '23514',
          message: 'Population successor does not follow the current head.',
        });
        await expect(
          source.query(insertRevision, [id, 4]),
        ).rejects.toMatchObject({
          code: '23514',
          message:
            'Population successor was staged without advancing its head.',
        });
        expect(await readHead()).toEqual([{ revision_number: 3 }]);
        expect(await readHistory()).toHaveLength(3);
        await expect(
          source.query(
            'UPDATE population_revision_head SET revision_number = 2 WHERE observation_id = $1',
            [id],
          ),
        ).rejects.toMatchObject({ code: '23514' });
        await expect(
          source.query(
            'DELETE FROM population_revision WHERE observation_id = $1 AND revision_number = 1',
            [id],
          ),
        ).rejects.toMatchObject({ code: '0A000' });
        expect((await readHistory())[0]).toEqual(original[0]);
      });
    },
    SHARED_SETUP_TIMEOUT + 40000,
  );

  it(
    'serves only eligible observations for the exact Village with precise counts and reference periods',
    async () => {
      await inSharedSchema(async (source) => {
        const village = await ownVillage(source, "collection-'quoted'");
        const otherVillage = await ownVillage(source, 'collection-other');
        const emptyVillage = await ownVillage(source, 'collection-empty');
        const large = '900719925474099312345678901234567890';
        await source.query(
          `INSERT INTO population_observation (
             id, village_id, population_count, reference_period_state,
             reference_period_value, reference_period_precision, source_state,
             source_reference, citation_context, contextual_evidence
           ) VALUES
             ('collection-year', $1, $3, 'known', '2024', 'year', 'traceable',
              'private source', 'private citation', 'sufficient'),
             ('collection-same-year', $1, 7, 'known', '2024', 'year', 'unknown',
              NULL, NULL, 'insufficient'),
             ('collection-month', $1, 8, 'known', '2024-05', 'month', 'unknown',
              NULL, NULL, 'insufficient'),
             ('collection-day', $1, 9, 'known', '2024-05-16', 'day', 'unknown',
              NULL, NULL, 'insufficient'),
             ('collection-unknown', $1, 0, 'unknown', NULL, NULL, 'traceable',
              'private source', 'private citation', 'sufficient'),
             ('collection-rights-denied', $1, 555, 'known', '2024', 'year', 'traceable',
              'private source', 'private citation', 'sufficient'),
             ('collection-other', $2, 333, 'known', '2024', 'year', 'unknown',
              NULL, NULL, 'insufficient')`,
          [village, otherVillage, large],
        );
        const repository = new TypeOrmPopulationHistoryCandidateRepository(
          source,
        );
        const seen = jest.fn(
          async (_village: VillageId, observation: PopulationObservationId) =>
            observation.value === 'collection-rights-denied'
              ? {
                  ...eligiblePopulationFixture,
                  disclosureRights: 'ineligible' as const,
                }
              : eligiblePopulationFixture,
        );
        const { auth, issued } = await identityFixture();
        const app = await mountPopulationHistoryCollection(repository, auth, {
          village: async () => 'eligible',
          observation: seen,
        });
        try {
          const http = request(app.getHttpServer());
          const response = await http
            .get(populationHistoryPath(village))
            .set('Authorization', `Bearer ${issued.token}`)
            .expect(200);
          const expected = [
            {
              populationCount: large,
              referencePeriod: {
                state: 'known',
                value: '2024',
                precision: 'year',
              },
            },
            {
              populationCount: '7',
              referencePeriod: {
                state: 'known',
                value: '2024',
                precision: 'year',
              },
            },
            {
              populationCount: '8',
              referencePeriod: {
                state: 'known',
                value: '2024-05',
                precision: 'month',
              },
            },
            {
              populationCount: '9',
              referencePeriod: {
                state: 'known',
                value: '2024-05-16',
                precision: 'day',
              },
            },
            { populationCount: '0', referencePeriod: { state: 'unknown' } },
          ];
          expect(response.body).toEqual({
            items: expect.arrayContaining(expected),
          });
          expect(response.body.items).toHaveLength(expected.length);
          expect(
            seen.mock.calls.map(([, observation]) => observation.value),
          ).not.toContain('collection-other');
          await http
            .get(populationHistoryPath(emptyVillage))
            .set('Authorization', `Bearer ${issued.token}`)
            .expect(200, { items: [] });
        } finally {
          await app.close();
        }
      });
    },
    sharedTestTimeout(VILLAGE_INSERT_STATEMENTS * 3 + 5),
  );

  it(
    'fails closed on unavailable observation eligibility with the real history repository',
    async () => {
      await inSharedSchema(async (source) => {
        const village = await ownVillage(source, 'collection-unavailable');
        const { handler } = await compose(source);
        await handler.execute(command({ villageId: village }), trustedContext);
        const repository = new TypeOrmPopulationHistoryCandidateRepository(
          source,
        );
        const readEligible = jest.spyOn(repository, 'readEligible');
        const { auth, issued } = await identityFixture();
        const app = await mountPopulationHistoryCollection(repository, auth, {
          village: async () => 'eligible',
          observation: async () => ({
            ...eligiblePopulationFixture,
            disclosureRights: 'unavailable',
          }),
        });
        try {
          const response = await request(app.getHttpServer())
            .get(populationHistoryPath(village))
            .set('Authorization', `Bearer ${issued.token}`)
            .expect(503);
          expect(response.body).not.toHaveProperty('items');
          expect(readEligible).not.toHaveBeenCalled();
        } finally {
          await app.close();
        }
      });
    },
    sharedTestTimeout(
      VILLAGE_INSERT_STATEMENTS + COMPOSE_STATEMENTS + WRITE_STATEMENTS + 2,
    ),
  );

  it(
    'distinguishes empty Population history from a missing Village',
    async () => {
      await inSharedSchema(async (source) => {
        const village = await ownVillage(source, 'history-empty');
        const list = new ListPopulationHistoryHandler(
          new TypeOrmPopulationQueryRepository(source),
        );

        await expect(list.execute(village)).resolves.toEqual({
          status: 'found',
          observations: [],
        });
        await expect(
          list.execute('village::population/absent'),
        ).resolves.toEqual({
          status: 'village-not-found',
        });
      });
    },
    sharedTestTimeout(VILLAGE_INSERT_STATEMENTS + 2),
  );

  it(
    'reads every independent observation in timestamp and ID order in a read-only transaction',
    async () => {
      await inSharedSchema(async (source) => {
        const village = await ownVillage(source, 'history-order');
        const exact = '900719925474099312345678901234567890';
        const time = '2026-01-02T03:04:05.000001Z';
        const later = '2026-01-02T03:04:05.000002Z';
        const definition = ' usual-resident ';
        const coverage = ' entire village boundary ';
        // Synthetic timestamps make both the tie and the sub-millisecond
        // difference deterministic without updating any immutable rows.
        await source.query(
          `INSERT INTO population_observation (
             id, village_id, population_count, reference_period_state,
             reference_period_value, reference_period_precision, source_state,
             source_reference, citation_context, contextual_evidence,
             definition, coverage, recorded_at
           ) VALUES
             ('history-c', $1, $2, 'known', '1945', 'year', 'traceable',
              'source::three', 'Synthetic page 2', 'sufficient', NULL, NULL, $3),
             ('history-a', $1, 0, 'unknown', NULL, NULL, 'traceable',
              'source::four', 'Synthetic page 5', 'sufficient', NULL, NULL, $4),
             ('history-b', $1, $2, 'known', '1945', 'year', 'traceable',
              'source::two', 'Synthetic page 3', 'sufficient', $5, $6, $3),
             ('history-d', $1, 42, 'known', '1945', 'year', 'unknown',
              NULL, NULL, 'insufficient', NULL, NULL, $3)`,
          [village, exact, time, later, definition, coverage],
        );

        const result = await source.transaction(async (manager) => {
          await manager.query('SET TRANSACTION READ ONLY');
          const list = new ListPopulationHistoryHandler(
            new TypeOrmPopulationQueryRepository(manager),
          );
          return list.execute(village);
        });

        const common = {
          villageId: village,
          populationCount: exact,
          referencePeriod: { state: 'known', value: '1945', precision: 'year' },
          incompletenessReasons: [],
          recordedAt: time,
        };
        expect(result).toEqual({
          status: 'found',
          observations: [
            { ...common, observationId: 'history-b', definition, coverage },
            { ...common, observationId: 'history-c' },
            {
              ...common,
              observationId: 'history-d',
              populationCount: '42',
              incompletenessReasons: ['unknown-source'],
            },
            {
              ...common,
              observationId: 'history-a',
              populationCount: '0',
              referencePeriod: { state: 'unknown' },
              incompletenessReasons: ['unknown-reference-period'],
              recordedAt: later,
            },
          ],
        });
        expect(await observationsIn(source, village)).toBe(4);
      });
    },
    // Village, fixture insert, BEGIN/SET/SELECT/COMMIT, row count.
    sharedTestTimeout(VILLAGE_INSERT_STATEMENTS + 6),
  );

  it(
    'finds a real admitted observation only under its own Village ID',
    async () => {
      await inSharedSchema(async (source) => {
        const village = await ownVillage(source, "history-detail-'quoted'");
        const { handler } = await compose(source);
        const admitted = await handler.execute(
          command({ villageId: village }),
          trustedContext,
        );
        const id = admitted.observationId.value;

        const result = await source.transaction(async (manager) => {
          await manager.query('SET TRANSACTION READ ONLY');
          const get = new GetPopulationObservationHandler(
            new TypeOrmPopulationQueryRepository(manager),
          );
          await expect(get.execute(village, `${id}\0suffix`)).resolves.toEqual({
            status: 'invalid-observation-id',
          });
          await expect(get.execute(VILLAGE, id)).resolves.toEqual({
            status: 'observation-not-found',
          });
          await expect(
            get.execute(village, 'observation::absent'),
          ).resolves.toEqual({
            status: 'observation-not-found',
          });
          return get.execute(village, id);
        });

        expect(result).toEqual({
          status: 'found',
          observation: {
            observationId: id,
            villageId: village,
            populationCount: '1200',
            referencePeriod: {
              state: 'known',
              value: '2000-07',
              precision: 'month',
            },
            definition: ' usual-resident ',
            coverage: 'entire village boundary',
            incompletenessReasons: [],
            recordedAt: expect.stringMatching(
              /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/,
            ),
          },
        });
        expect(await observationsIn(source, village)).toBe(1);
        expect(await auditsIn(source, village)).toBe(1);
      });
    },
    // Village, compose, admission, BEGIN/SET/3 SELECTs/COMMIT, 2 counts.
    sharedTestTimeout(
      VILLAGE_INSERT_STATEMENTS + COMPOSE_STATEMENTS + WRITE_STATEMENTS + 8,
    ),
  );

  it(
    'applies the migrations once and replays nothing',
    async () => {
      // The shared setup asserted that all MIGRATIONS ran exactly once.
      await inSharedSchema(async (source) => {
        expect(await source.runMigrations()).toHaveLength(0);
        expect(
          await source.query(
            "SELECT to_regclass('population_observation') IS NOT NULL AS present",
          ),
        ).toEqual([{ present: true }]);
      });
    },
    // No pending migration (table check, SELECT) + to_regclass.
    sharedTestTimeout(3),
  );

  it(
    'refuses to drop a schema whose ownership marker changed on the server',
    async () => {
      await inOwnershipCase(async (admin) => {
        const owned = new OwnedSchema(
          admin,
          ownershipSchemaName('marker_mismatch'),
        );
        const replacement = owned.marker.endsWith('0') ? '1' : '0';
        const foreignMarker = `${owned.marker.slice(0, -1)}${replacement}`;
        const failures: unknown[] = [];

        try {
          await owned.create();
          await commentOnOwnedSchema(admin, owned, foreignMarker);

          await expect(owned.drop()).rejects.toMatchObject({
            driverError: { code: OWNERSHIP_MISMATCH_SQLSTATE },
          });
          expect(owned.ownership).toBe('created');
          expect(
            await admin.query(
              `SELECT obj_description(oid, 'pg_namespace') AS marker
                 FROM pg_namespace WHERE nspname = $1`,
              [owned.name],
            ),
          ).toEqual([{ marker: foreignMarker }]);
        } catch (error) {
          failures.push(error);
        } finally {
          await cleanupOwnershipCase(admin, owned, failures, foreignMarker);
          try {
            expect(owned.ownership).toBe('absent');
            expect(
              await admin.query(
                'SELECT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = $1) AS present',
                [owned.name],
              ),
            ).toEqual([{ present: false }]);
          } catch (error) {
            failures.push(error);
          }
        }

        throwCollected(
          failures,
          'Ownership-marker refusal and/or cleanup failed.',
        );
      });
    },
    OWNERSHIP_REFUSAL_TEST_TIMEOUT,
  );

  it(
    'preserves a schema whose marker is not the expected cleanup replacement',
    async () => {
      await inOwnershipCase(async (admin) => {
        const owned = new OwnedSchema(
          admin,
          ownershipSchemaName('unexpected_marker'),
        );
        const unrelated = new OwnedSchema(
          admin,
          ownershipSchemaName('unexpected_unrelated'),
        );
        const expectedReplacement = `${owned.marker.slice(0, -1)}${
          owned.marker.endsWith('0') ? '1' : '0'
        }`;
        const penultimate = owned.marker.at(-2);
        const unexpectedMarker = `${owned.marker.slice(0, -2)}${
          penultimate === '0' ? '1' : '0'
        }${owned.marker.slice(-1)}`;
        const failures: unknown[] = [];

        try {
          await owned.create();
          await unrelated.create();
          await commentOnOwnedSchema(admin, owned, unexpectedMarker);

          const expectedCleanupFailures: unknown[] = [];
          const globalFailureStart = cleanupFailures.length;
          await cleanupOwnershipCase(
            admin,
            owned,
            expectedCleanupFailures,
            expectedReplacement,
          );
          const globallyObserved = cleanupFailures.splice(globalFailureStart);

          expect(expectedCleanupFailures).toHaveLength(1);
          expect(expectedCleanupFailures[0]).toMatchObject({
            driverError: { code: OWNERSHIP_MISMATCH_SQLSTATE },
          });
          expect(globallyObserved).toEqual(expectedCleanupFailures);
          expect(owned.ownership).toBe('created');
          expect(await readOwnedSchemaMarker(admin, owned)).toBe(
            unexpectedMarker,
          );
          expect(await readOwnedSchemaMarker(admin, unrelated)).toBe(
            unrelated.marker,
          );

          // Once the exact replacement is supplied, restoration and guarded
          // deletion are safe. The unrelated schema must remain untouched.
          await cleanupOwnershipCase(admin, owned, failures, unexpectedMarker);
          expect(failures).toHaveLength(0);
          expect(owned.ownership).toBe('absent');
          expect(await readOwnedSchemaMarker(admin, unrelated)).toBe(
            unrelated.marker,
          );
        } catch (error) {
          failures.push(error);
        } finally {
          await cleanupOwnershipCase(admin, owned, failures, unexpectedMarker);
          await cleanupOwnershipCase(admin, unrelated, failures);
        }

        throwCollected(
          failures,
          'Unexpected-marker refusal and/or cleanup failed.',
        );
      });
    },
    MARKER_RESTORATION_TEST_TIMEOUT,
  );

  it(
    'cleans an ambiguously created schema without touching another schema',
    async () => {
      await inOwnershipCase(async (admin) => {
        const owned = new OwnedSchema(
          loseSchemaCreationConfirmation(admin, true),
          ownershipSchemaName('ambiguous_created'),
        );
        const missing = new OwnedSchema(
          loseSchemaCreationConfirmation(admin, false),
          ownershipSchemaName('ambiguous_missing'),
        );
        const unrelated = new OwnedSchema(
          admin,
          ownershipSchemaName('ambiguous_unrelated'),
        );
        const failures: unknown[] = [];

        try {
          await unrelated.create();

          await expect(owned.create()).rejects.toThrow(
            'Simulated lost schema creation confirmation.',
          );
          expect(owned.ownership).toBe('ambiguous');
          expect(
            await admin.query(
              `SELECT obj_description(oid, 'pg_namespace') AS marker
                 FROM pg_namespace WHERE nspname = $1`,
              [owned.name],
            ),
          ).toEqual([{ marker: owned.marker }]);

          await cleanupOwnershipCase(admin, owned, failures);
          expect(failures).toHaveLength(0);
          expect(owned.ownership).toBe('absent');
          expect(
            await admin.query(
              'SELECT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = $1) AS present',
              [owned.name],
            ),
          ).toEqual([{ present: false }]);
          expect(
            await admin.query(
              `SELECT obj_description(oid, 'pg_namespace') AS marker
                 FROM pg_namespace WHERE nspname = $1`,
              [unrelated.name],
            ),
          ).toEqual([{ marker: unrelated.marker }]);

          await expect(missing.create()).rejects.toThrow(
            'Simulated lost schema creation confirmation.',
          );
          expect(missing.ownership).toBe('ambiguous');
          await cleanupOwnershipCase(admin, missing, failures);
          expect(failures).toHaveLength(0);
          expect(missing.ownership).toBe('absent');
          expect(
            await admin.query(
              'SELECT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = $1) AS present',
              [missing.name],
            ),
          ).toEqual([{ present: false }]);
        } catch (error) {
          failures.push(error);
        } finally {
          // All paths use the same state-aware, marker-verified cleanup. A
          // failure is retained and reported by throwCollected below.
          await cleanupOwnershipCase(admin, owned, failures);
          await cleanupOwnershipCase(admin, missing, failures);
          await cleanupOwnershipCase(admin, unrelated, failures);
        }

        throwCollected(
          failures,
          'Ambiguous ownership recovery and/or cleanup failed.',
        );
      });
    },
    AMBIGUOUS_OWNERSHIP_TEST_TIMEOUT,
  );

  it(
    'reports a confirmed-owned schema that disappeared before cleanup',
    async () => {
      await inOwnershipCase(async (admin) => {
        const owned = new OwnedSchema(
          admin,
          ownershipSchemaName('owned_missing'),
        );
        const failures: unknown[] = [];

        try {
          await owned.create();
          // This exact lifecycle owns the empty schema. Removing it simulates
          // an external race without touching shared or unrelated schemas.
          await admin.query(`DROP SCHEMA ${owned.name}`);
          expect(
            await admin.query(
              'SELECT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = $1) AS present',
              [owned.name],
            ),
          ).toEqual([{ present: false }]);

          await expect(owned.drop()).rejects.toMatchObject({
            driverError: { code: OWNED_SCHEMA_MISSING_SQLSTATE },
          });
          expect(owned.ownership).toBe('created');
        } catch (error) {
          failures.push(error);
        } finally {
          const [{ present }] = (await admin
            .query(
              'SELECT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = $1) AS present',
              [owned.name],
            )
            .catch((error: unknown) => {
              failures.push(error);
              return [{ present: false }];
            })) as { present: boolean }[];
          if (present) {
            await owned.drop().catch((error: unknown) => failures.push(error));
          }
        }

        throwCollected(
          failures,
          'Owned-schema missing refusal and/or cleanup failed.',
        );
      });
    },
    OWNERSHIP_REFUSAL_TEST_TIMEOUT,
  );

  it(
    'persists an exact observation and its audit evidence in one transaction',
    async () => {
      await inSharedSchema(async (source) => {
        const village = await ownVillage(source, 'exact');
        const { handler, repository, work } = await compose(source);
        const exact = '900719925474099312345678901234567890';

        const result = await handler.execute(
          command({ villageId: village, count: exact }),
          trustedContext,
        );

        const [row] = await source.query(
          `SELECT population_count::text AS count, reference_period_value,
                reference_period_precision, source_reference, citation_context,
                contextual_evidence, definition, coverage
           FROM population_observation WHERE id = $1`,
          [result.observationId.value],
        );
        expect(row).toEqual({
          count: exact,
          reference_period_value: '2000-07',
          reference_period_precision: 'month',
          source_reference: 'source::synthetic/census',
          citation_context: 'Synthetic table 3, row 12',
          contextual_evidence: 'sufficient',
          definition: ' usual-resident ',
          coverage: 'entire village boundary',
        });
        expect(await auditsIn(source, village)).toBe(1);
        const restored = await work.run((transaction) =>
          repository.findInVillage(
            result.observationId,
            VillageId.from(village),
            transaction,
          ),
        );
        expect(restored?.count.toString()).toBe(exact);
      });
    },
    // Village, compose, write, SELECT, audit count, scoped lookup.
    sharedTestTimeout(
      VILLAGE_INSERT_STATEMENTS +
        COMPOSE_STATEMENTS +
        WRITE_STATEMENTS +
        2 +
        READ_STATEMENTS,
    ),
  );

  it(
    'round-trips zero, an unknown source and absent definition/coverage',
    async () => {
      await inSharedSchema(async (source) => {
        const village = await ownVillage(source, 'zero');
        const { handler } = await compose(source);

        const result = await handler.execute(
          command({
            villageId: village,
            count: 0,
            source: { state: 'unknown' },
            definition: undefined,
            coverage: undefined,
          }),
          trustedContext,
        );

        expect(result.outcome).toBe('accepted-incomplete');
        expect(
          await source.query(
            `SELECT population_count::text AS count, source_state, source_reference,
                  definition, coverage
             FROM population_observation WHERE village_id = $1`,
            [village],
          ),
        ).toEqual([
          {
            count: '0',
            source_state: 'unknown',
            source_reference: null,
            definition: null,
            coverage: null,
          },
        ]);
      });
    },
    // Village, compose, write, SELECT.
    sharedTestTimeout(
      VILLAGE_INSERT_STATEMENTS + COMPOSE_STATEMENTS + WRITE_STATEMENTS + 1,
    ),
  );

  it(
    'enforces the real Village foreign key',
    async () => {
      await inSharedSchema(async (source) => {
        const { handler } = await compose(source);
        const before = await count(source, 'population_observation');

        await expect(
          handler.execute(
            command({ villageId: 'village::population/missing' }),
            trustedContext,
          ),
        ).rejects.toMatchObject({ outcome: 'village-not-found' });
        // Nothing was written anywhere in the table.
        expect(await count(source, 'population_observation')).toBe(before);
      });
    },
    // Compose, count, rejected write, count.
    sharedTestTimeout(COMPOSE_STATEMENTS + 1 + WRITE_STATEMENTS + 1),
  );

  it(
    'rolls back the observation when the required audit append fails',
    async () => {
      await inSharedSchema(async (source) => {
        const { handler } = await compose(source, { failAudit: true });
        const observations = await count(source, 'population_observation');
        const audits = await count(source, 'synthetic_population_audit');

        await expect(
          handler.execute(command(), trustedContext),
        ).rejects.toMatchObject({ outcome: 'unavailable' });
        // Neither the observation nor its audit row survived anywhere.
        expect(await count(source, 'population_observation')).toBe(
          observations,
        );
        expect(await count(source, 'synthetic_population_audit')).toBe(audits);
      });
    },
    // Compose, 2 counts, rolled-back write, 2 counts.
    sharedTestTimeout(COMPOSE_STATEMENTS + 2 + WRITE_STATEMENTS + 2),
  );

  it(
    'keeps independent and competing same-period observations',
    async () => {
      await inSharedSchema(async (source) => {
        const village = await ownVillage(source, 'independent');
        const { handler } = await compose(source);

        await handler.execute(command({ villageId: village }), trustedContext);
        await handler.execute(command({ villageId: village }), trustedContext);
        await handler.execute(
          command({ villageId: village, count: '1450' }),
          trustedContext,
        );

        expect(
          (
            (await source.query(
              'SELECT population_count::text AS count FROM population_observation WHERE village_id = $1 ORDER BY population_count',
              [village],
            )) as { count: string }[]
          ).map((row) => row.count),
        ).toEqual(['1200', '1200', '1450']);
      });
    },
    // Village, compose, 3 writes, SELECT.
    sharedTestTimeout(
      VILLAGE_INSERT_STATEMENTS + COMPOSE_STATEMENTS + 3 * WRITE_STATEMENTS + 1,
    ),
  );

  it(
    'never creates rows for concurrent unchanged resubmissions',
    async () => {
      await inSharedSchema(async (source) => {
        const village = await ownVillage(source, 'resubmission');
        const { handler } = await compose(source);
        const created = await handler.execute(
          command({ villageId: village }),
          trustedContext,
        );

        // settleAll: no resubmission may outlive this case after a sibling fails.
        const results = await settleAll(
          Array.from({ length: 5 }, () =>
            handler.execute(
              command({
                villageId: village,
                intent: PopulationSubmissionIntent.UnchangedResubmission,
                existingObservationId: created.observationId.value,
              }),
              trustedContext,
            ),
          ),
          'Concurrent unchanged resubmissions failed.',
        );

        expect(
          results.map((result) => [result.outcome, result.observationId.value]),
        ).toEqual(
          Array(5).fill([
            'unchanged-resubmission',
            created.observationId.value,
          ]),
        );
        expect(await observationsIn(source, village)).toBe(1);
        expect(await auditsIn(source, village)).toBe(1);
      });
    },
    // Village, compose, write, 5 parallel lookups (longest path 4), 2 counts.
    sharedTestTimeout(
      VILLAGE_INSERT_STATEMENTS +
        COMPOSE_STATEMENTS +
        WRITE_STATEMENTS +
        READ_STATEMENTS +
        2,
      true,
    ),
  );

  it(
    'keeps concurrent new observations as separate rows',
    async () => {
      await inSharedSchema(async (source) => {
        const village = await ownVillage(source, 'concurrent_new');
        const { handler } = await compose(source);

        // settleAll: neither write may outlive this case after the other fails.
        await settleAll(
          [
            handler.execute(command({ villageId: village }), trustedContext),
            handler.execute(command({ villageId: village }), trustedContext),
          ],
          'Concurrent new observations failed.',
        );

        expect(await observationsIn(source, village)).toBe(2);
      });
    },
    // Village, compose, 2 parallel writes (longest path 5), count.
    sharedTestTimeout(
      VILLAGE_INSERT_STATEMENTS + COMPOSE_STATEMENTS + WRITE_STATEMENTS + 1,
      true,
    ),
  );

  it(
    'rejects UPDATE, DELETE and TRUNCATE of persisted observations',
    async () => {
      await inSharedSchema(async (source) => {
        const village = await ownVillage(source, 'immutable');
        const { handler } = await compose(source);
        const created = await handler.execute(
          command({ villageId: village }),
          trustedContext,
        );
        const id = created.observationId.value;

        await expect(
          source.query(
            'UPDATE population_observation SET population_count = 1 WHERE id = $1',
            [id],
          ),
        ).rejects.toMatchObject(immutable);
        await expect(
          source.query('DELETE FROM population_observation WHERE id = $1', [
            id,
          ]),
        ).rejects.toMatchObject(immutable);
        await expect(
          source.query('TRUNCATE population_observation CASCADE'),
        ).rejects.toMatchObject(immutable);
        expect(await observationsIn(source, village)).toBe(1);
      });
    },
    // Village, compose, write, 3 rejected statements, count.
    sharedTestTimeout(
      VILLAGE_INSERT_STATEMENTS + COMPOSE_STATEMENTS + WRITE_STATEMENTS + 4,
    ),
  );

  it.each([
    [
      'negative count',
      { population_count: '-1' },
      'ck_population_observation_count',
    ],
    [
      'fractional count',
      { population_count: '1.5' },
      'ck_population_observation_count',
    ],
    [
      'NaN count',
      { population_count: 'NaN' },
      'ck_population_observation_count',
    ],
    [
      'unknown period without sufficient traceable context',
      {
        reference_period_state: 'unknown',
        reference_period_value: null,
        reference_period_precision: null,
        contextual_evidence: 'insufficient',
      },
      'ck_population_observation_d08',
    ],
    [
      'mismatched precision',
      { reference_period_precision: 'year' },
      'ck_population_observation_period',
    ],
    [
      'blank coverage',
      { coverage: '   ' },
      'ck_population_observation_coverage',
    ],
  ])(
    'rejects a raw row with %s at the database level',
    async (_label, overrides, constraint) => {
      await inSharedSchema(async (source) => {
        const row: Record<string, string | null> = {
          id: `population::raw/${randomUUID()}`,
          village_id: VILLAGE,
          population_count: '1200',
          reference_period_state: 'known',
          reference_period_value: '2000-07',
          reference_period_precision: 'month',
          source_state: 'traceable',
          source_reference: 'source::raw',
          citation_context: 'Raw citation',
          contextual_evidence: 'sufficient',
          definition: null,
          coverage: null,
          ...overrides,
        };
        const columns = Object.keys(row);

        await expect(
          source.query(
            `INSERT INTO population_observation (${columns.join(', ')})
             VALUES (${columns.map((_, index) => `$${index + 1}`).join(', ')})`,
            Object.values(row),
          ),
        ).rejects.toMatchObject({ driverError: { code: '23514', constraint } });
      });
    },
    // One rejected INSERT.
    sharedTestTimeout(1),
  );

  it(
    'enforces calendar-valid reference periods at the database level',
    async () => {
      const PERIOD = 'ck_population_observation_period';
      const cases: [string, string, 'accepted' | typeof PERIOD][] = [
        ['2024-02-29', 'day', 'accepted'],
        ['2000-02-29', 'day', 'accepted'],
        ['2024-04-30', 'day', 'accepted'],
        ['2023-12-31', 'day', 'accepted'],
        ['2024', 'year', 'accepted'],
        ['2024-02', 'month', 'accepted'],
        ['2023-02-29', 'day', PERIOD],
        ['1900-02-29', 'day', PERIOD],
        ['2023-02-31', 'day', PERIOD],
        ['2024-02-30', 'day', PERIOD],
        ['2024-04-31', 'day', PERIOD],
        ['2024-00-10', 'day', PERIOD],
        ['2024-13', 'month', PERIOD],
        ['2024-02', 'year', PERIOD],
      ];

      await inSharedSchema(async (source) => {
        const outcomes: [string, string, string][] = [];
        for (const [value, precision] of cases) {
          const outcome = await source
            .query(
              `INSERT INTO population_observation (
               id, village_id, population_count, reference_period_state,
               reference_period_value, reference_period_precision,
               source_state, source_reference, citation_context,
               contextual_evidence)
             VALUES ($1, $2, '1200', 'known', $3, $4, 'traceable',
                     'source::raw', 'Raw citation', 'sufficient')`,
              [
                `population::calendar/${randomUUID()}`,
                VILLAGE,
                value,
                precision,
              ],
            )
            .then(
              () => 'accepted',
              (error: {
                driverError?: { code?: string; constraint?: string };
              }) =>
                error.driverError?.code === '23514'
                  ? String(error.driverError.constraint)
                  : `unexpected ${error.driverError?.code}`,
            );
          outcomes.push([value, precision, outcome]);
        }

        expect(outcomes).toEqual(cases);
      });
    },
    // One INSERT per case.
    sharedTestTimeout(14),
  );

  it(
    'never lets NULL components satisfy the period or source checks',
    async () => {
      const PERIOD = 'ck_population_observation_period';
      const SOURCE = 'ck_population_observation_source';
      // Every row is valid except the fields under test, so only the named
      // constraint can reject it. Known periods keep the D08 check TRUE.
      const valid: Record<string, string | null> = {
        population_count: '1200',
        reference_period_state: 'known',
        reference_period_value: '2000-07',
        reference_period_precision: 'month',
        source_state: 'traceable',
        source_reference: 'source::raw',
        citation_context: 'Raw citation',
        contextual_evidence: 'sufficient',
      };
      const cases: [
        string,
        Record<string, string | null>,
        'accepted' | typeof PERIOD | typeof SOURCE,
      ][] = [
        // POP02-R01B: known periods need explicit precision and value.
        [
          'known period with NULL precision',
          { reference_period_precision: null },
          PERIOD,
        ],
        [
          'known year with NULL value',
          { reference_period_precision: 'year', reference_period_value: null },
          PERIOD,
        ],
        [
          'known month with NULL value',
          { reference_period_precision: 'month', reference_period_value: null },
          PERIOD,
        ],
        [
          'known day with NULL value',
          { reference_period_precision: 'day', reference_period_value: null },
          PERIOD,
        ],
        [
          'known with NULL precision and value',
          { reference_period_precision: null, reference_period_value: null },
          PERIOD,
        ],
        [
          'valid year',
          {
            reference_period_precision: 'year',
            reference_period_value: '2000',
          },
          'accepted',
        ],
        ['valid month', {}, 'accepted'],
        [
          'valid day',
          {
            reference_period_precision: 'day',
            reference_period_value: '2024-02-29',
          },
          'accepted',
        ],
        [
          'unknown period with NULL components',
          {
            reference_period_state: 'unknown',
            reference_period_value: null,
            reference_period_precision: null,
          },
          'accepted',
        ],
        [
          'unknown period carrying a value',
          {
            reference_period_state: 'unknown',
            reference_period_value: '2000',
            reference_period_precision: null,
          },
          PERIOD,
        ],
        // POP02-R04: traceable sources need explicit reference and citation.
        [
          'traceable with NULL source_reference',
          { source_reference: null },
          SOURCE,
        ],
        [
          'traceable with NULL citation_context',
          { citation_context: null },
          SOURCE,
        ],
        [
          'traceable with both NULL',
          { source_reference: null, citation_context: null },
          SOURCE,
        ],
        ['valid traceable source', {}, 'accepted'],
        [
          'unknown source with NULL fields',
          {
            source_state: 'unknown',
            source_reference: null,
            citation_context: null,
          },
          'accepted',
        ],
        [
          'unknown source carrying a reference',
          { source_state: 'unknown', citation_context: null },
          SOURCE,
        ],
      ];

      await inSharedSchema(async (source) => {
        const outcomes: [string, Record<string, string | null>, string][] = [];
        for (const [label, overrides] of cases) {
          const row: Record<string, string | null> = {
            id: `population::null-check/${randomUUID()}`,
            village_id: VILLAGE,
            ...valid,
            ...overrides,
          };
          const columns = Object.keys(row);
          const outcome = await source
            .query(
              `INSERT INTO population_observation (${columns.join(', ')})
             VALUES (${columns.map((_, index) => `$${index + 1}`).join(', ')})`,
              Object.values(row),
            )
            .then(
              () => 'accepted',
              (error: {
                driverError?: { code?: string; constraint?: string };
              }) =>
                error.driverError?.code === '23514'
                  ? String(error.driverError.constraint)
                  : `unexpected ${error.driverError?.code}`,
            );
          outcomes.push([label, overrides, outcome]);
        }

        expect(outcomes).toEqual(cases);
      });
    },
    // One INSERT per case.
    sharedTestTimeout(16),
  );

  it(
    'reverses safely only while no observation exists',
    async () => {
      await inIsolatedSchema('reversal', async (source) => {
        // Empty: the reversal succeeds.
        await source.undoLastMigration();
        expect(
          await source.query(
            "SELECT to_regclass('population_observation') IS NULL AS absent",
          ),
        ).toEqual([{ absent: true }]);

        // With an observation: re-apply, write, and the reversal is refused.
        expect(await source.runMigrations()).toHaveLength(1);
        const { handler } = await compose(source);
        await handler.execute(command(), trustedContext);
        await source.query('DROP TABLE synthetic_population_audit');

        await expect(source.undoLastMigration()).rejects.toMatchObject({
          driverError: { code: '55000' },
        });
        expect(await count(source, 'population_observation')).toBe(1);
      });
    },
    REVERSAL_TEST_TIMEOUT,
  );
});
