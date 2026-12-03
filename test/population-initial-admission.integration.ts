import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { DataSource } from 'typeorm';
import { DATABASE_MIGRATIONS } from '../src/database/database-options';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import {
  AdmitPopulationObservationHandler,
  type AdmitPopulationObservationCommand,
  type ReservedPopulationTarget,
  type TrustedExecutionContext,
  type TrustedPrincipal,
} from '../src/modules/population/application';
import type { PopulationAssessmentRequest } from '../src/modules/population/application/population-contextual-evidence-assessment.ports';
import {
  PopulationContextEvidenceAssessment,
  PopulationObservationId,
  PopulationReferencePeriodPrecision,
  PopulationSubmissionIntent,
} from '../src/modules/population/domain';
import { InitialPopulationUnitOfWork } from '../src/modules/population/infrastructure/initial-population-unit-of-work';
import {
  POPULATION_ENTITIES,
  PopulationInitialRevision1800000000000,
  TypeOrmPopulationObservationRepository,
} from '../src/modules/population/infrastructure/persistence';
import { SourceId } from '../src/modules/sources/domain/source-id';
import { villageHttpCleanupSteps, runCleanup } from './support/cleanup';
import { OwnedTestSchema } from './support/owned-test-schema';

const profile = {
  schemaPrefix: 'pop_initial_test_',
  markerPrefix: 'qaryati-pop-initial-owner:',
};
const describePostgres =
  process.env.POPULATION_INITIAL_TEST_ALLOW_SCHEMA === 'true'
    ? describe
    : describe.skip;
const principal = Object.freeze({}) as TrustedPrincipal;
const context = Object.freeze({}) as TrustedExecutionContext;
const village = 'synthetic-village';
const command: AdmitPopulationObservationCommand = {
  intent: PopulationSubmissionIntent.NewObservation,
  villageId: village,
  count: '123',
  referencePeriod: {
    state: 'known',
    value: '2000',
    precision: PopulationReferencePeriodPrecision.Year,
  },
  source: {
    state: 'traceable',
    sourceReference: 'asserted reference',
    citationContext: 'asserted context',
  },
  contextualEvidence: PopulationContextEvidenceAssessment.Sufficient,
  changeReason: 'Synthetic admission',
};

type Failure =
  | 'admission-audit'
  | 'citation-audit'
  | 'consumption'
  | 'final-consumption'
  | 'final-source-use'
  | 'caught-statement'
  | 'caught-final-statement'
  | 'caught-participant';

function signal<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describePostgres('Initial Population orchestration on PostgreSQL', () => {
  const schema = profile.schemaPrefix + randomUUID().replaceAll('-', '');
  let bootstrap: DataSource | undefined;
  let owned: OwnedTestSchema | undefined;
  let source: DataSource;
  let work: IdentityUnitOfWork;

  beforeAll(async () => {
    const { DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD } = process.env;
    const port = Number(DB_PORT);
    if (
      DB_HOST !== '127.0.0.1' ||
      !Number.isInteger(port) ||
      port < 1 ||
      port > 65535 ||
      DB_NAME !== 'qaryati_pop_initial_test' ||
      DB_USER !== 'qaryati_test_user' ||
      !DB_PASSWORD
    ) {
      throw new Error(
        'Initial Population tests require the dedicated loopback qaryati_pop_initial_test database and restricted test role.',
      );
    }
    const options = {
      type: 'postgres' as const,
      host: DB_HOST,
      port,
      database: DB_NAME,
      username: DB_USER,
      password: DB_PASSWORD,
      synchronize: false,
      migrationsRun: false,
      logging: false as const,
      connectTimeoutMS: 3000,
    };
    bootstrap = await new DataSource(options).initialize();
    expect(
      await bootstrap.query(`
      SELECT current_database() AS db, current_user AS role,
        (rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls
          OR has_schema_privilege('public','CREATE')) AS elevated
      FROM pg_roles WHERE rolname = current_user
    `),
    ).toEqual([{ db: DB_NAME, role: DB_USER, elevated: false }]);
    owned = new OwnedTestSchema(bootstrap, schema, profile);
    await owned.create();
    source = await new DataSource({
      ...options,
      schema,
      entities: [...POPULATION_ENTITIES],
      migrations: [
        ...DATABASE_MIGRATIONS,
        PopulationInitialRevision1800000000000,
      ],
      extra: {
        options: `-c search_path=${schema}`,
        max: 6,
        statement_timeout: 7000,
      },
    }).initialize();
    await source.runMigrations();
    work = new IdentityUnitOfWork(source);
    await source.transaction(async (manager) => {
      await manager.query("INSERT INTO village VALUES ($1, 'resolved')", [
        village,
      ]);
      await manager.query(
        "INSERT INTO village_name (village_id, name_ordinal, name_text) VALUES ($1, 0, 'Synthetic Village')",
        [village],
      );
      await manager.query(
        "INSERT INTO village_name_role VALUES ($1, 0, 'current-common')",
        [village],
      );
      await manager.query(
        "INSERT INTO village_identity_fact VALUES ($1, 0, 'place', 'Synthetic context')",
        [village],
      );
      await manager.query(
        "INSERT INTO village_administrative_affiliation (village_id, knowledge_state) VALUES ($1, 'unknown')",
        [village],
      );
      await manager.query(
        "INSERT INTO village_geographic_proximity VALUES ($1, 'unknown')",
        [village],
      );
    });
    // These tables model provider effects only inside the owned test schema.
    await source.query(`
      CREATE TABLE fixture_reservation (
        id text PRIMARY KEY, observation_id text NOT NULL UNIQUE,
        village_id text NOT NULL, source_id text NOT NULL,
        expires_at timestamptz NOT NULL, revoked boolean NOT NULL,
        consumed boolean NOT NULL DEFAULT false
      );
      CREATE TABLE fixture_citation_event (
        id text PRIMARY KEY, observation_id text NOT NULL REFERENCES population_observation(id),
        source_id text NOT NULL
      );
      CREATE TABLE fixture_evidence_head (
        observation_id text PRIMARY KEY REFERENCES population_observation(id),
        version integer NOT NULL CHECK (version = 1)
      );
      CREATE TABLE fixture_citation_audit (
        event_id text PRIMARY KEY REFERENCES fixture_citation_event(id)
      );
      CREATE TABLE fixture_admission_audit (
        observation_id text PRIMARY KEY REFERENCES population_observation(id)
      );
    `);
  }, 30000);

  afterAll(() =>
    runCleanup(villageHttpCleanupSteps({ source, owned, bootstrap })),
  );

  async function fixture(
    options: {
      assessUnknownPeriod?: boolean;
      substituteCitationEvent?: boolean;
      finalAssessment?: 'caught-statement';
      readAssessmentState?: () => {
        readonly grantId: string;
        readonly contentVersion: string;
      };
      state?: 'expired' | 'revoked';
      failure?: Failure;
      onLockAttempt?: (backend: number) => void;
      onFinalCheck?: () => Promise<void>;
    } = {},
  ) {
    function issueAssessmentProof(request: PopulationAssessmentRequest) {
      return Object.freeze({
        snapshot: request.evidence.snapshot,
        state: options.readAssessmentState?.(),
      });
    }
    let assessedProof: ReturnType<typeof issueAssessmentProof> | undefined;
    let stagedAtAssessment: unknown;
    const handler = new AdmitPopulationObservationHandler({
      principalResolver: {
        resolve: async () => ({ status: 'resolved', principal }),
      },
      // Canonical Population W is covered by the existing authorization suite.
      authorization: { authorizeForCommit: async () => ({ effect: 'allow' }) },
      unitOfWork: new InitialPopulationUnitOfWork(work),
      idSupplier: { next: () => PopulationObservationId.from(randomUUID()) },
      repository: new TypeOrmPopulationObservationRepository(work),
      contextualEvidenceAssessor: options.assessUnknownPeriod
        ? {
            async assess(request) {
              const { binding, candidate, evidence, transaction } = request;
              expect(
                work.manager(transaction).queryRunner?.isTransactionActive,
              ).toBe(true);
              expect(evidence.binding).toBe(binding);
              expect(candidate.id).toBe(binding.observationId);
              expect(candidate.villageId).toBe(binding.villageId);
              expect(candidate.count.toString()).toBe(command.count);
              expect(candidate.referencePeriod.isKnown).toBe(false);
              assessedProof = issueAssessmentProof(request);
              return {
                status: 'sufficient',
                request,
                proof: assessedProof,
              };
            },
            async recheck(request, proof, receipt) {
              expect(proof).toBe(assessedProof);
              expect(assessedProof?.snapshot).toBe(request.evidence.snapshot);
              const { binding, transaction } = request;
              const manager = work.manager(transaction);
              const [staged] = await manager.query<unknown[]>(
                `
                SELECT o.village_id, o.reference_period_state, o.contextual_evidence,
                  c.source_id, h.version, r.consumed,
                  ca.event_id IS NOT NULL AS citation_audited,
                  a.observation_id IS NOT NULL AS admission_audited
                FROM population_observation o
                JOIN fixture_citation_event c ON c.observation_id = o.id AND c.id = $2
                JOIN fixture_evidence_head h ON h.observation_id = o.id
                JOIN fixture_admission_audit a ON a.observation_id = o.id
                JOIN fixture_citation_audit ca ON ca.event_id = c.id
                JOIN fixture_reservation r ON r.id = $3 AND r.observation_id = o.id
                WHERE o.id = $1
                `,
                [
                  binding.observationId.value,
                  receipt.eventId,
                  binding.reservationId,
                ],
              );
              stagedAtAssessment = staged;
              if (!staged) return false;
              expect(staged).toEqual({
                village_id: binding.villageId.value,
                reference_period_state: 'unknown',
                contextual_evidence: 'sufficient',
                source_id: binding.sourceId.value,
                version: receipt.evidenceVersion,
                consumed: true,
                citation_audited: true,
                admission_audited: true,
              });
              const originalState = assessedProof?.state;
              if (originalState) {
                const currentState = options.readAssessmentState?.();
                if (
                  currentState?.grantId !== originalState.grantId ||
                  currentState.contentVersion !== originalState.contentVersion
                ) {
                  return false;
                }
              }
              if (options.finalAssessment === 'caught-statement') {
                try {
                  await manager.query('SELECT 1 / 0');
                } catch {
                  // The existing final-check adapter must detect the aborted transaction.
                  return true;
                }
              }
              return true;
            },
          }
        : undefined,
      initialAdmission: {
        reservation: {
          async lockAndAuthorize(binding, tx) {
            const manager = work.manager(tx);
            if (options.onLockAttempt) {
              const [{ pid }] = await manager.query<{ pid: number }[]>(
                'SELECT pg_backend_pid() AS pid',
              );
              options.onLockAttempt(pid);
            }
            await manager.query(
              'SELECT id FROM fixture_reservation WHERE id = $1 FOR UPDATE',
              [binding.reservationId],
            );
            const [available] = await manager.query<unknown[]>(
              `
              SELECT id FROM fixture_reservation
              WHERE id = $1 AND observation_id = $2 AND village_id = $3 AND source_id = $4
                AND expires_at > clock_timestamp() AND NOT revoked AND NOT consumed
            `,
              [
                binding.reservationId,
                binding.observationId.value,
                binding.villageId.value,
                binding.sourceId.value,
              ],
            );
            return available
              ? { status: 'locked', binding }
              : { status: 'denied' };
          },
          async stageConsumption(binding, tx) {
            const manager = work.manager(tx);
            const [changed] = await manager.query<[{ id: string }[], number]>(
              `
              UPDATE fixture_reservation SET consumed = true WHERE id = $1 AND NOT consumed RETURNING id
            `,
              [binding.reservationId],
            );
            if (
              changed[0]?.id !== binding.reservationId ||
              options.failure === 'consumption'
            ) {
              throw new Error('Synthetic consumption failed.');
            }
            return async () => {
              await options.onFinalCheck?.();
              if (options.failure === 'caught-final-statement') {
                try {
                  await manager.query('SELECT 1 / 0');
                } catch {
                  return true;
                }
              }
              if (options.failure === 'final-consumption') return false;
              const [valid] = await manager.query<unknown[]>(
                `
                SELECT id FROM fixture_reservation
                WHERE id = $1 AND observation_id = $2 AND village_id = $3 AND source_id = $4
                  AND expires_at > clock_timestamp() AND NOT revoked AND consumed
              `,
                [
                  binding.reservationId,
                  binding.observationId.value,
                  binding.villageId.value,
                  binding.sourceId.value,
                ],
              );
              return Boolean(valid);
            };
          },
        },
        citation: {
          async prepare(binding, tx) {
            return {
              status: 'prepared',
              binding,
              evidence: options.assessUnknownPeriod
                ? Object.freeze({
                    binding,
                    transaction: tx,
                    snapshot: Object.freeze({ sourceId: binding.sourceId }),
                  })
                : undefined,
              recheck: async () => options.failure !== 'final-source-use',
            };
          },
          async appendInitial(prepared, observation, expected, txReason, tx) {
            expect(expected).toBe(0);
            expect(prepared.binding.observationId.value).toBe(
              observation.id.value,
            );
            expect(prepared.binding.villageId.value).toBe(
              observation.villageId.value,
            );
            expect(txReason).toBe(command.changeReason);
            const manager = work.manager(tx);
            const eventId = randomUUID();
            expect(
              await manager.query(
                `SELECT r.revision_number, h.revision_number AS head,
                 r.recorded_at = o.recorded_at AS same_recorded_at
               FROM population_observation o
               JOIN population_revision r ON r.observation_id = o.id
               JOIN population_revision_head h ON h.observation_id = o.id
               WHERE o.id = $1`,
                [observation.id.value],
              ),
            ).toEqual([
              { revision_number: 1, head: 1, same_recorded_at: true },
            ]);
            await manager.query(
              'INSERT INTO fixture_citation_event VALUES ($1, $2, $3)',
              [eventId, observation.id.value, prepared.binding.sourceId.value],
            );
            await manager.query(
              'INSERT INTO fixture_evidence_head VALUES ($1, 1)',
              [observation.id.value],
            );
            await manager.query(
              'INSERT INTO fixture_citation_audit VALUES ($1)',
              [eventId],
            );
            if (options.failure === 'citation-audit')
              throw new Error('Synthetic Citation Audit failure.');
            return {
              kind: 'population-citation-event',
              eventId: options.substituteCitationEvent ? randomUUID() : eventId,
              evidenceVersion: 1,
            };
          },
        },
      },
      audit: {
        async appendObservationAdmitted({ target, transaction }) {
          const manager = work.manager(transaction);
          await manager.query(
            'INSERT INTO fixture_admission_audit VALUES ($1)',
            [target.id.value],
          );
          if (options.failure === 'admission-audit')
            throw new Error('Synthetic Admission Audit failure.');
          if (options.failure === 'caught-statement') {
            try {
              await manager.query('SELECT 1 / 0');
            } catch {
              // The owning work detects the aborted SQL transaction.
            }
          }
          if (options.failure === 'caught-participant') {
            try {
              throw new Error('Synthetic required participant failed.');
            } catch {
              work.deny(transaction);
            }
          }
        },
      },
    });
    const target: ReservedPopulationTarget = {
      reservationId: randomUUID(),
      observationId: handler.allocateInitialObservationId(),
      sourceId: SourceId.from('typed-source'),
    };
    await source.query(
      `
      INSERT INTO fixture_reservation (id, observation_id, village_id, source_id, expires_at, revoked)
      VALUES ($1, $2, $3, $4, clock_timestamp() + ($5::integer * interval '1 minute'), $6)
    `,
      [
        target.reservationId,
        target.observationId.value,
        village,
        target.sourceId.value,
        options.state === 'expired' ? -1 : 5,
        options.state === 'revoked',
      ],
    );
    return {
      target,
      run: () =>
        handler.executeReserved(
          options.assessUnknownPeriod
            ? {
                ...command,
                referencePeriod: { state: 'unknown' },
                contextualEvidence:
                  PopulationContextEvidenceAssessment.Insufficient,
              }
            : command,
          context,
          target,
        ),
      stagedAtAssessment: () => stagedAtAssessment,
    };
  }

  async function effects(target: ReservedPopulationTarget) {
    const [result] = await source.query<unknown[]>(
      `
      SELECT consumed,
        (SELECT count(*)::int FROM population_observation WHERE id = $1) AS observations,
        (SELECT count(*)::int FROM population_revision WHERE observation_id = $1) AS revisions,
        (SELECT count(*)::int FROM population_revision_head WHERE observation_id = $1) AS revision_heads,
        (SELECT count(*)::int FROM fixture_citation_event WHERE observation_id = $1) AS citations,
        (SELECT count(*)::int FROM fixture_evidence_head WHERE observation_id = $1) AS heads,
        (SELECT count(*)::int FROM fixture_admission_audit WHERE observation_id = $1) AS admission_audits,
        (SELECT count(*)::int FROM fixture_citation_audit a
         JOIN fixture_citation_event e ON e.id = a.event_id WHERE e.observation_id = $1) AS citation_audits
      FROM fixture_reservation WHERE id = $2
    `,
      [target.observationId.value, target.reservationId],
    );
    return result;
  }
  function expectedEffects(n: number) {
    return {
      consumed: Boolean(n),
      observations: n,
      revisions: n,
      revision_heads: n,
      citations: n,
      heads: n,
      admission_audits: n,
      citation_audits: n,
    };
  }

  it('commits the actual citation identity and admits exactly once on replay', async () => {
    const f = await fixture();
    const result = await f.run();
    expect(await effects(f.target)).toEqual(expectedEffects(1));
    expect(
      await source.query(
        'SELECT source_id FROM fixture_citation_event WHERE id = $1 AND observation_id = $2',
        [result.citation.eventId, f.target.observationId.value],
      ),
    ).toEqual([{ source_id: f.target.sourceId.value }]);
    await expect(f.run()).rejects.toMatchObject({ outcome: 'not-authorized' });
    expect(await effects(f.target)).toEqual(expectedEffects(1));
  });

  it.each(['expired', 'revoked'] as const)(
    'denies a %s reservation without effects',
    async (state) => {
      const f = await fixture({ state });
      await expect(f.run()).rejects.toMatchObject({
        outcome: 'not-authorized',
      });
      expect(await effects(f.target)).toEqual(expectedEffects(0));
    },
  );

  it.each<Failure>([
    'admission-audit',
    'citation-audit',
    'consumption',
    'final-consumption',
    'final-source-use',
    'caught-statement',
    'caught-final-statement',
    'caught-participant',
  ])('rolls back every effect on %s failure', async (failure) => {
    const f = await fixture({ failure });
    await expect(f.run()).rejects.toMatchObject({ outcome: 'unavailable' });
    expect(await effects(f.target)).toEqual(expectedEffects(0));
  });

  it('admits PA-08 with the assessed Village and actual initial Citation after commit', async () => {
    const f = await fixture({ assessUnknownPeriod: true });
    const result = await f.run();
    expect(result).toMatchObject({
      observationId: f.target.observationId,
      outcome: 'accepted-incomplete',
      incompletenessReasons: ['unknown-reference-period'],
      citation: { evidenceVersion: 1 },
    });
    expect(await effects(f.target)).toEqual(expectedEffects(1));
    expect(
      await source.query(
        `
        SELECT o.village_id, o.reference_period_value, o.reference_period_precision, c.source_id, h.version
        FROM population_observation o
        JOIN fixture_citation_event c ON c.observation_id = o.id AND c.id = $2
        JOIN fixture_evidence_head h ON h.observation_id = o.id
        WHERE o.id = $1
        `,
        [f.target.observationId.value, result.citation.eventId],
      ),
    ).toEqual([
      {
        village_id: village,
        reference_period_value: null,
        reference_period_precision: null,
        source_id: f.target.sourceId.value,
        version: 1,
      },
    ]);
  });

  it('rolls back all staged PA-08 effects on final assessment failure and permits a fresh attempt', async () => {
    const original = Object.freeze({
      grantId: 'original-reservation-scoped-verifier-grant',
      contentVersion: 'original-content-version',
    });
    const readAssessmentState = jest.fn<
      { grantId: string; contentVersion: string },
      []
    >(() => original);
    const f = await fixture({
      assessUnknownPeriod: true,
      readAssessmentState,
    });
    for (const changed of [
      { ...original, grantId: 'replacement-verifier-grant' },
      { ...original, contentVersion: 'changed-content-version' },
    ]) {
      readAssessmentState.mockClear();
      readAssessmentState
        .mockReturnValueOnce(original)
        .mockReturnValueOnce(changed);
      await expect(f.run()).rejects.toMatchObject({ outcome: 'unavailable' });
      expect(
        readAssessmentState.mock.results.map(({ value }) => value),
      ).toEqual([original, changed]);
      expect(f.stagedAtAssessment()).toMatchObject({
        consumed: true,
        admission_audited: true,
        citation_audited: true,
        version: 1,
      });
      expect(await effects(f.target)).toEqual(expectedEffects(0));
    }
    await expect(f.run()).resolves.toMatchObject({
      outcome: 'accepted-incomplete',
    });
    expect(await effects(f.target)).toEqual(expectedEffects(1));
  });

  it('rolls back PA-08 when the staged Citation differs from the assessed receipt', async () => {
    const f = await fixture({
      assessUnknownPeriod: true,
      substituteCitationEvent: true,
    });
    await expect(f.run()).rejects.toMatchObject({ outcome: 'unavailable' });
    expect(await effects(f.target)).toEqual(expectedEffects(0));
  });

  it('rolls back PA-08 when the final assessment participant catches a SQL failure', async () => {
    const f = await fixture({
      assessUnknownPeriod: true,
      finalAssessment: 'caught-statement',
    });
    await expect(f.run()).rejects.toMatchObject({ outcome: 'unavailable' });
    expect(f.stagedAtAssessment()).toMatchObject({ consumed: true });
    expect(await effects(f.target)).toEqual(expectedEffects(0));
  });

  it('serializes two attempts on one reservation and returns success only after commit', async () => {
    const secondBackend = signal<number>();
    const finalCheck = signal<void>();
    const release = signal<void>();
    let attempts = 0;
    const f = await fixture({
      onLockAttempt: (backend) => {
        attempts += 1;
        if (attempts === 2) secondBackend.resolve(backend);
      },
      onFinalCheck: async () => {
        finalCheck.resolve();
        await release.promise;
      },
    });
    const first = f.run();
    // Attach rejection handlers before waiting on either concurrent operation.
    const settledFirst = Promise.allSettled([first]);
    let settledSecond:
      | Promise<PromiseSettledResult<Awaited<ReturnType<typeof f.run>>>[]>
      | undefined;
    try {
      await finalCheck.promise;
      settledSecond = Promise.allSettled([f.run()]);
      const backend = await secondBackend.promise;
      const until = Date.now() + 3000;
      let blocked = false;
      do {
        const [row] = await source.query<{ blocked: boolean }[]>(
          'SELECT cardinality(pg_blocking_pids($1)) > 0 AS blocked',
          [backend],
        );
        blocked = row.blocked;
        if (!blocked) await delay(20);
      } while (!blocked && Date.now() < until);
      expect(blocked).toBe(true);
      expect(await effects(f.target)).toEqual(expectedEffects(0));
    } finally {
      release.resolve();
      await settledFirst;
      await settledSecond;
    }
    expect(await settledFirst).toEqual([
      expect.objectContaining({ status: 'fulfilled' }),
    ]);
    expect(await settledSecond).toEqual([
      {
        status: 'rejected',
        reason: expect.objectContaining({ outcome: 'not-authorized' }),
      },
    ]);
    expect(await effects(f.target)).toEqual(expectedEffects(1));
  }, 12000);
});
