import { existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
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

const CASE_TIMEOUT_MS = 20000;

/**
 * POP-02 admission composed with the REAL Member 1 authorization path on real
 * PostgreSQL: AuthenticationService, IdentityStore, PolicyDecision (SEC-02
 * final authorization), PolicyPopulationAuthorization and the shared
 * IdentityUnitOfWork. Synthetic principals, sessions and grants only, in a
 * disposable ownership-marked schema.
 *
 * The audit used here is a test-only same-transaction double: no accepted
 * Population audit contract or production provider exists, and production
 * composition keeps new writes fail-closed.
 */
describe('POP-02 scoped authorization on real PostgreSQL (synthetic identities)', () => {
  const schema = `population_authz_test_${randomUUID().replaceAll('-', '')}`;
  let bootstrap: DataSource;
  let owned: OwnedTestSchema | undefined;
  let source: DataSource;
  let store: IdentityStore;
  let auth: AuthenticationService;
  let issuer: SessionIssuer;
  /** Runs inside the admission transaction, after the insert and audit append. */
  let duringAudit:
    | ((manager: ReturnType<IdentityUnitOfWork['manager']>) => Promise<void>)
    | undefined;
  let handler: AdmitPopulationObservationHandler;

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

  function deferred() {
    let release!: () => void;
    const promise = new Promise<void>((resolve) => {
      release = resolve;
    });
    return { promise, release };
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

  beforeAll(async () => {
    if (existsSync('.env')) process.loadEnvFile('.env');
    if (
      process.env.IDENTITY_TEST_ALLOW_SCHEMA !== 'true' ||
      !process.env.DB_NAME?.endsWith('_test')
    ) {
      throw new Error(
        'Population authorization integration requires an isolated _test database and IDENTITY_TEST_ALLOW_SCHEMA=true.',
      );
    }
    bootstrap = await new DataSource(connection()).initialize();
    // Created together with a per-run ownership marker; never reuses a name.
    owned = new OwnedTestSchema(
      bootstrap,
      schema,
      POPULATION_AUTHORIZATION_TEST_SCHEMA,
    );
    await owned.create();
    source = await new DataSource({
      ...connection(),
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
    }).initialize();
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
    // Test-only same-transaction audit double (not a production provider).
    const audit: PopulationObservationAudit = {
      appendObservationAdmitted: async ({ target, reason, transaction }) => {
        const manager = work.manager(transaction as TransactionContext);
        await manager.query(
          'INSERT INTO synthetic_population_audit (observation_id, reason) VALUES ($1, $2)',
          [target.id.value, reason],
        );
        await duringAudit?.(manager);
      },
    };
    handler = new AdmitPopulationObservationHandler({
      principalResolver: auth,
      authorization: new PolicyPopulationAuthorization(
        new PolicyDecision(auth, store, work),
      ),
      unitOfWork: work,
      idSupplier: {
        next: () =>
          PopulationObservationId.from(`population::authz/${randomUUID()}`),
      },
      repository: new TypeOrmPopulationObservationRepository(work),
      audit,
    });
  }, 30000);

  afterEach(() => {
    duringAudit = undefined;
  });

  // Every step runs even if an earlier one fails; failures are reported
  // together. The drop is marker-verified and never skipped while an owner exists.
  afterAll(() =>
    runCleanup([
      step(
        'source.destroy',
        () => source?.destroy(),
        Boolean(source?.isInitialized),
      ),
      ownedSchemaDropStep('owned.drop', owned, bootstrap),
      step(
        'bootstrap.destroy',
        () => bootstrap?.destroy(),
        Boolean(bootstrap?.isInitialized),
      ),
    ]),
  );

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
      await reachedAudit.promise;

      // The admission holds the IAM shared advisory lock; revocation needs the
      // exclusive one, so it must wait for the admission to finish.
      let revoked = false;
      const revocation = store.revokeAuthority(grantId).then(() => {
        revoked = true;
      });
      await waitUntil(async () => {
        const rows: { waiting: number }[] = await source.query(
          `SELECT count(*)::int AS waiting FROM pg_stat_activity
            WHERE datname = current_database()
              AND wait_event_type = 'Lock' AND wait_event = 'advisory'`,
        );
        return rows[0].waiting > 0;
      }, 'the revocation to wait on the IAM advisory lock');
      expect(revoked).toBe(false);

      paused.release();
      const result = await admission;
      await revocation;
      expect(result.outcome).toBe('accepted');
      expect(revoked).toBe(true);
      expect(await observationsIn(villageId)).toBe(1);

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
