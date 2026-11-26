/** Real repositories/IAM/SEC-02. Rights decisions and typed Audit are SYNTHETIC
 * test-only participants, NOT accepted operational authority or production Audit.
 */
import { randomUUID } from 'node:crypto';
import type { EntityManager } from 'typeorm';
import type {
  TransactionContext,
  TrustedExecutionContext,
} from '../src/common/application/security-context';
import {
  AuthenticationService,
  SessionIssuer,
} from '../src/modules/identity/application/authentication';
import { PolicyDecision } from '../src/modules/identity/application/policy';
import {
  AuthorityEntity,
  IDENTITY_ENTITIES,
} from '../src/modules/identity/infrastructure/entities';
import { IdentityStore } from '../src/modules/identity/infrastructure/identity-store';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import { AuthorizationDeniedError } from '../src/modules/identity/domain/authorization';
import { PopulationObservationId } from '../src/modules/population/domain';
import { VillageId } from '../src/modules/village/domain';
import { SourceId } from '../src/modules/sources/domain';
import { KNOWLEDGE_ENTITIES } from '../src/modules/knowledge/infrastructure/persistence/knowledge.entities';
import { CITATION_ENTITIES } from '../src/modules/sources/infrastructure/persistence/citation-evidence.entities';
import {
  AttachPopulationCitation,
  PopulationCitationResult,
} from '../src/modules/sources/application/attach-population-citation';
import type { CitationPersistenceAudit } from '../src/modules/sources/application/citation-persistence.ports';
import { citationPolicyRequest } from '../src/modules/sources/infrastructure/citation-identity-policy';
import {
  createPopulationCitationIntegration,
  PopulationCitationParticipant,
} from '../src/modules/sources/infrastructure/population-citation-integration';
import {
  CitationProductionDatabase,
  citationDatabaseEnabled,
} from './support/citation-production-database';
import { decisionFixture } from './support/citation-security-database';
import { authority } from './support/identity-fixture';
import { SYNTHETIC_AUTHOR } from './support/knowledge-production-database';

const command = (): AttachPopulationCitation => ({
  observationId: PopulationObservationId.from('synthetic:observation'),
  villageId: VillageId.from('synthetic:v1'),
  sourceId: SourceId.from('synthetic:source/a'),
  expectedEvidenceVersion: 0,
  reason: 'Synthetic later attribution',
  locator: 'PRIVATE SYNTHETIC LOCATOR',
});
function barrier<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((yes) => {
    resolve = yes;
  });
  return { promise, resolve };
}
async function bounded<T>(promise: Promise<T>, ms = 4000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error('Synthetic coordination timeout')),
          ms,
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
(citationDatabaseEnabled(process.env) ? describe : describe.skip)(
  'Identity-native Population Citation composition (isolated PostgreSQL)',
  () => {
    let db: CitationProductionDatabase;
    beforeEach(async () => {
      db = new CitationProductionDatabase(process.env);
      db.source.setOptions({
        entities: [
          ...KNOWLEDGE_ENTITIES,
          ...CITATION_ENTITIES,
          ...IDENTITY_ENTITIES,
        ],
      });
      await db.start();
      await db.seed();
    }, 25000);
    afterEach(async () => {
      if (db) await db.close();
    }, 15000);
    async function snapshot() {
      return {
        observations: await db.source.query(
          'SELECT * FROM population_observation ORDER BY id',
        ),
        events: await db.source.query(
          'SELECT * FROM population_citation_event ORDER BY evidence_version',
        ),
        heads: await db.source.query(
          'SELECT * FROM population_citation_head ORDER BY observation_id',
        ),
        audit: await db.source.query(
          'SELECT * FROM synthetic_population_citation_audit ORDER BY event_id',
        ),
      };
    }
    async function fixture() {
      const work = new IdentityUnitOfWork(db.source),
        store = new IdentityStore(db.source, work),
        authentication = new AuthenticationService(store),
        policy = new PolicyDecision(authentication, store, work);
      const session = await new SessionIssuer(store, () => true).issue(
        SYNTHETIC_AUTHOR,
        60000,
      );
      const authenticated = await authentication.authenticate(
        `Bearer ${session.token}`,
      );
      if (authenticated.status !== 'authenticated')
        throw new Error('Synthetic authentication unavailable');
      const grantId = randomUUID();
      const request = citationPolicyRequest({
        kind: 'population-observation',
        observationId: command().observationId,
        villageId: command().villageId,
      });
      await db.source.getRepository(AuthorityEntity).insert({
        ...authority(request),
        id: grantId,
        principalId: SYNTHETIC_AUTHOR,
        validFrom: new Date(Date.now() - 1000),
        expiresAt: new Date(Date.now() + 60000),
      });
      const decision = decisionFixture();
      const sourceUse = {
        ...decision.provider,
        manager: (tx: TransactionContext) => work.manager(tx),
      };
      const state: {
        auditFails: boolean;
        afterAudit?: (tx: TransactionContext) => Promise<void>;
      } = { auditFails: false };
      const physical: { manager: EntityManager; pid: number; txid: string }[] =
        [];
      const audit: CitationPersistenceAudit & PopulationCitationParticipant = {
        manager: (tx) => work.manager(tx),
        appendKnowledge: async () => {
          throw new Error('Unsupported synthetic target');
        },
        appendPopulation: async (target, event, tx) => {
          const manager = work.manager(tx),
            runner = manager.queryRunner;
          expect(runner?.manager).toBe(manager);
          expect(runner?.connection).toBe(db.source);
          expect(runner?.isTransactionActive).toBe(true);
          const [identity] = await manager.query(
            'SELECT pg_backend_pid() AS pid,txid_current()::text AS txid',
          );
          physical.push({ manager, ...identity });
          expect(target.observationId.value).toBe('synthetic:observation');
          expect(event.actorId).toBe(SYNTHETIC_AUTHOR);
          await manager.query(
            'INSERT INTO synthetic_population_citation_audit(event_id,actor_id) VALUES($1,$2)',
            [event.eventId, event.actorId],
          );
          expect(
            await manager.query(
              'SELECT event_id,evidence_version FROM population_citation_event WHERE event_id=$1',
              [event.eventId],
            ),
          ).toEqual([
            {
              event_id: event.eventId,
              evidence_version: String(event.evidenceVersion),
            },
          ]);
          if (state.afterAudit) await state.afterAudit(tx);
          if (state.auditFails)
            throw new Error('PRIVATE synthetic audit detail');
        },
      };
      let n = 0;
      const options = {
        work,
        authentication,
        policy,
        eventIds: { next: () => `synthetic:attachment/${++n}` },
        sourceUse,
        audit,
      };
      return {
        work,
        store,
        authentication,
        policy,
        grantId,
        request,
        context: authenticated.context,
        decision,
        sourceUse,
        audit,
        state,
        physical,
        options,
        handler: createPopulationCitationIntegration(options),
      };
    }
    it('commits native evidence/head/typed synthetic Audit on the actual owning connection without changing observation or exposing metadata', async () => {
      const f = await fixture(),
        before = await snapshot();
      let provisional: PopulationCitationResult | undefined;
      await f.work.run(async (tx) => {
        const manager = f.work.manager(tx),
          runner = manager.queryRunner;
        const [physical] = await manager.query(
          'SELECT pg_backend_pid() AS pid,txid_current()::text AS txid',
        );
        const spy = jest.spyOn(manager, 'query');
        try {
          provisional = await f.handler.appendInTransaction(
            command(),
            f.context,
            tx,
          );
          expect(provisional).toEqual({
            status: 'appended',
            eventId: 'synthetic:attachment/1',
            evidenceVersion: 1,
          });
          expect(
            await manager.query(
              'SELECT observation_id,evidence_version FROM population_citation_event',
            ),
          ).toEqual([
            { observation_id: 'synthetic:observation', evidence_version: '1' },
          ]);
          expect(
            await manager.query(
              'SELECT event_id,observation_id,source_id,evidence_version,actor_id FROM population_citation_event WHERE event_id=$1',
              ['synthetic:attachment/1'],
            ),
          ).toEqual([
            {
              event_id: 'synthetic:attachment/1',
              observation_id: 'synthetic:observation',
              source_id: 'synthetic:source/a',
              evidence_version: '1',
              actor_id: SYNTHETIC_AUTHOR,
            },
          ]);
          expect(
            await manager.query(
              'SELECT observation_id,evidence_version FROM population_citation_head WHERE observation_id=$1',
              ['synthetic:observation'],
            ),
          ).toEqual([
            { observation_id: 'synthetic:observation', evidence_version: '1' },
          ]);
          expect(
            await manager.query(
              'SELECT * FROM synthetic_population_citation_audit',
            ),
          ).toEqual([
            { event_id: 'synthetic:attachment/1', actor_id: SYNTHETIC_AUTHOR },
          ]);
          expect(f.physical).toEqual([{ manager, ...physical }]);
          expect(f.work.manager(tx).queryRunner).toBe(runner);
          expect(
            await manager.query(
              'SELECT pg_backend_pid() AS pid,txid_current()::text AS txid',
            ),
          ).toEqual([physical]);
          expect(await snapshot()).toEqual(before);
          const sourceQueries = spy.mock.calls.filter(
            ([sql]) =>
              typeof sql === 'string' && sql.includes('information_source'),
          );
          expect(sourceQueries.length).toBeGreaterThan(0);
          expect(
            sourceQueries.every(
              ([sql]) =>
                sql === 'SELECT id FROM information_source WHERE id=$1',
            ),
          ).toBe(true);
        } finally {
          spy.mockRestore();
        }
      });
      const after = await snapshot();
      expect(after.observations).toEqual(before.observations);
      expect(after.events).toHaveLength(1);
      expect(after.audit).toHaveLength(1);
      expect(after.heads[0].evidence_version).toBe('1');
      expect(JSON.stringify(provisional)).not.toMatch(
        /PRIVATE|locator|sourceId|actor|meaningRevision/,
      );
    }, 15000);
    it('retains independent competing sources and rejects stale CAS without overwriting original source-state metadata', async () => {
      const f = await fixture(),
        before = await snapshot();
      expect((await f.handler.execute(command(), f.context)).status).toBe(
        'appended',
      );
      expect(
        await f.handler.execute(
          {
            ...command(),
            sourceId: SourceId.from('synthetic:source/b'),
            expectedEvidenceVersion: 1,
            usageContext: 'Synthetic competing account',
          },
          f.context,
        ),
      ).toMatchObject({ status: 'appended', evidenceVersion: 2 });
      const baseline = await snapshot();
      expect(
        baseline.events.map((e: { source_id: string }) => e.source_id),
      ).toEqual(['synthetic:source/a', 'synthetic:source/b']);
      expect(await f.handler.execute(command(), f.context)).toEqual({
        status: 'conflict',
      });
      expect(await snapshot()).toEqual(baseline);
      expect(baseline.observations).toEqual(before.observations);
    }, 15000);
    it('duplicate event identity conflicts and rolls back the attempted head advance', async () => {
      const f = await fixture();
      const handler = createPopulationCitationIntegration({
        ...f.options,
        eventIds: { next: () => 'synthetic:fixed-event' },
      });
      expect(await handler.execute(command(), f.context)).toEqual({
        status: 'appended',
        eventId: 'synthetic:fixed-event',
        evidenceVersion: 1,
      });
      const before = await snapshot();
      expect(
        await handler.execute(
          { ...command(), expectedEvidenceVersion: 1 },
          f.context,
        ),
      ).toEqual({ status: 'conflict' });
      expect(await snapshot()).toEqual(before);
    }, 15000);
    it('rejects exhausted evidence versions without increment, protected lookup or durable writes', async () => {
      const f = await fixture(),
        before = await snapshot();
      const reads: string[] = [];
      let result: PopulationCitationResult | undefined;
      await expect(
        f.work.run(async (tx) => {
          const spy = jest.spyOn(f.work.manager(tx), 'query');
          try {
            result = await f.handler.appendInTransaction(
              {
                ...command(),
                expectedEvidenceVersion: Number.MAX_SAFE_INTEGER,
              },
              f.context,
              tx,
            );
            reads.push(...spy.mock.calls.map(([sql]) => String(sql)));
          } finally {
            spy.mockRestore();
          }
        }),
      ).rejects.toBeInstanceOf(AuthorizationDeniedError);
      expect(result).toEqual({ status: 'conflict' });
      expect(reads).toEqual([]);
      expect(f.decision.evaluate).not.toHaveBeenCalled();
      expect(f.physical).toHaveLength(0);
      expect(
        await f.handler.execute(
          {
            ...command(),
            expectedEvidenceVersion: Number.MAX_SAFE_INTEGER + 1,
          },
          f.context,
        ),
      ).toEqual({ status: 'invalid-intent' });
      expect(await snapshot()).toEqual(before);
    }, 15000);
    it.each([
      'wrong-village',
      'missing-observation',
      'missing-source',
      'denied-use',
      'unavailable-use',
      'expired-use',
      'source-revoked',
      'audit-failure',
    ] as const)(
      'fails closed and rolls back all state: %s',
      async (mode) => {
        const f = await fixture(),
          input = { ...command() };
        if (mode === 'wrong-village')
          input.villageId = VillageId.from('synthetic:v2');
        if (mode === 'missing-observation')
          input.observationId =
            PopulationObservationId.from('synthetic:absent');
        // Give these synthetic targets explicit exact scope, so the actual association lookup is exercised.
        if (mode === 'wrong-village' || mode === 'missing-observation')
          await db.source.getRepository(AuthorityEntity).update(f.grantId, {
            scope: {
              ...f.request.scope,
              kind: 'object',
              villageId: input.villageId.value,
              objectType: 'population-observation',
              objectId: input.observationId.value,
            },
          });
        if (mode === 'missing-source')
          input.sourceId = SourceId.from('synthetic:absent');
        if (mode === 'denied-use') f.decision.state.allowed = false;
        if (mode === 'unavailable-use')
          f.decision.evaluate.mockResolvedValue({ status: 'unavailable' });
        if (mode === 'expired-use') f.decision.state.expiresAt = 1;
        if (mode === 'source-revoked')
          f.state.afterAudit = async () => {
            f.decision.state.valid = false;
          };
        if (mode === 'audit-failure') f.state.auditFails = true;
        const before = await snapshot();
        const result = await f.handler.execute(input, f.context);
        expect(result).toEqual({
          status:
            mode === 'audit-failure' || mode === 'source-revoked'
              ? 'unavailable'
              : 'denied',
        });
        expect(f.decision.evaluate).toHaveBeenCalled();
        if (mode === 'audit-failure' || mode === 'source-revoked')
          expect(f.physical).toHaveLength(1);
        expect(JSON.stringify(result)).not.toMatch(
          /PRIVATE|source|locator|synthetic:/,
        );
        expect(await snapshot()).toEqual(before);
      },
      15000,
    );
    it('denies Source Attribution despite Population W before protected lookups', async () => {
      const f = await fixture();
      await db.source.getRepository(AuthorityEntity).update(f.grantId, {
        operation: 'Add / Correct Population',
        informationType: 'Population Information',
        scope: { kind: 'village', villageId: 'synthetic:v1' },
      });
      const before = await snapshot();
      const reads: string[] = [];
      await expect(
        f.work.run(async (tx) => {
          const manager = f.work.manager(tx),
            spy = jest.spyOn(manager, 'query');
          try {
            expect(
              await f.handler.appendInTransaction(command(), f.context, tx),
            ).toEqual({ status: 'denied' });
            reads.push(...spy.mock.calls.map(([sql]) => String(sql)));
          } finally {
            spy.mockRestore();
          }
        }),
      ).rejects.toBeInstanceOf(AuthorizationDeniedError);
      expect(
        reads.some(
          (sql) =>
            sql.includes('information_source') ||
            sql.includes('population_observation'),
        ),
      ).toBe(false);
      expect(f.decision.evaluate).not.toHaveBeenCalled();
      expect(await snapshot()).toEqual(before);
    }, 15000);
    it('denies Village-only Source Attribution W without promoting it to observation scope or reading protected data', async () => {
      const f = await fixture();
      // Retain Source Attribution operation/type/W; change ONLY the scope.
      await db.source.getRepository(AuthorityEntity).update(f.grantId, {
        scope: { kind: 'village', villageId: 'synthetic:v1' },
      });
      const before = await snapshot(),
        reads: string[] = [];
      let result: PopulationCitationResult | undefined;
      await expect(
        f.work.run(async (tx) => {
          const spy = jest.spyOn(f.work.manager(tx), 'query');
          try {
            result = await f.handler.appendInTransaction(
              command(),
              f.context,
              tx,
            );
            reads.push(...spy.mock.calls.map(([sql]) => String(sql)));
          } finally {
            spy.mockRestore();
          }
        }),
      ).rejects.toBeInstanceOf(AuthorizationDeniedError);
      expect(result).toEqual({ status: 'denied' });
      expect(
        reads.some(
          (sql) =>
            sql.includes('information_source') ||
            sql.includes('population_observation'),
        ),
      ).toBe(false);
      expect(f.decision.evaluate).not.toHaveBeenCalled();
      expect(await snapshot()).toEqual(before);
    }, 15000);
    it.each(['missing-audit', 'missing-use', 'foreign-participant'] as const)(
      'refuses unavailable physical participants: %s',
      async (mode) => {
        const f = await fixture(),
          before = await snapshot();
        const handler = createPopulationCitationIntegration({
          ...f.options,
          ...(mode === 'missing-audit'
            ? { audit: undefined }
            : mode === 'missing-use'
              ? { sourceUse: undefined }
              : { audit: { ...f.audit, manager: () => db.source.manager } }),
        });
        expect(await handler.execute(command(), f.context)).toEqual({
          status: mode === 'foreign-participant' ? 'denied' : 'unavailable',
        });
        expect(await snapshot()).toEqual(before);
      },
      15000,
    );
    it('poisons the real unit when the caller ignores an Audit failure and verifies durable rollback', async () => {
      const f = await fixture(),
        before = await snapshot();
      f.state.auditFails = true;
      let result: PopulationCitationResult | undefined;
      await expect(
        f.work.run(async (tx) => {
          result = await f.handler.appendInTransaction(
            command(),
            f.context,
            tx,
          );
          expect(await f.work.manager(tx).query('SELECT 1 AS live')).toEqual([
            { live: 1 },
          ]);
        }),
      ).rejects.toBeInstanceOf(AuthorizationDeniedError);
      expect(result).toEqual({ status: 'unavailable' });
      expect(f.physical).toHaveLength(1);
      expect(await snapshot()).toEqual(before);
    }, 15000);
    it('rejects foreign, inactive transactions and forged authentication contexts', async () => {
      const f = await fixture(),
        other = new IdentityUnitOfWork(db.source),
        before = await snapshot();
      let stale!: TransactionContext;
      await f.work.run(async (tx) => {
        stale = tx;
      });
      expect(
        await f.handler.appendInTransaction(command(), f.context, stale),
      ).toEqual({ status: 'unavailable' });
      await other.run(async (tx) => {
        expect(
          await f.handler.appendInTransaction(command(), f.context, tx),
        ).toEqual({ status: 'unavailable' });
      });
      expect(
        await f.handler.execute(command(), {} as TrustedExecutionContext),
      ).toEqual({ status: 'denied' });
      expect(await snapshot()).toEqual(before);
    }, 15000);
    it.each(['expiry', 'revocation'] as const)(
      'SEC-02 final authorization %s rejects after event/head/Audit were staged',
      async (mode) => {
        const f = await fixture(),
          before = await snapshot();
        const authorityBefore = await db.source
          .getRepository(AuthorityEntity)
          .findOneByOrFail({ id: f.grantId });
        let staged = false,
          changed = false,
          finalDenied = false;
        const registerAuthorization = f.work.registerAuthorization.bind(f.work);
        const registration = jest
          .spyOn(f.work, 'registerAuthorization')
          .mockImplementation((tx, check) => {
            registerAuthorization(tx, async () => {
              try {
                await check();
              } catch (error) {
                finalDenied = true;
                throw error;
              }
            });
          });
        f.state.afterAudit = async (tx) => {
          const manager = f.work.manager(tx);
          expect(
            await manager.query(
              'SELECT evidence_version FROM population_citation_head',
            ),
          ).toEqual([{ evidence_version: '1' }]);
          expect(
            await manager.query(
              'SELECT event_id FROM synthetic_population_citation_audit',
            ),
          ).toHaveLength(1);
          staged = true;
          f.work.register(tx, async () => {
            // Synthetic IAM mutation on the actual owning manager, after all writes.
            // Final PolicyDecision must read the changed state using database time.
            await manager.getRepository(AuthorityEntity).update(
              f.grantId,
              mode === 'expiry'
                ? {
                    expiresAt: () => "clock_timestamp() - interval '1 second'",
                  }
                : { revoked: true },
            );
            const [row] = await manager
              .getRepository(AuthorityEntity)
              .createQueryBuilder('g')
              .select('g.revoked', 'revoked')
              .addSelect('g.expiresAt <= clock_timestamp()', 'expired')
              .where('g.id=:id', { id: f.grantId })
              .getRawMany();
            expect(mode === 'expiry' ? row.expired : row.revoked).toBe(true);
            changed = true;
          });
        };
        try {
          expect(await f.handler.execute(command(), f.context)).toEqual({
            status: 'unavailable',
          });
        } finally {
          registration.mockRestore();
        }
        expect(staged).toBe(true);
        expect(changed).toBe(true);
        expect(finalDenied).toBe(true);
        expect(await snapshot()).toEqual(before);
        expect(
          await db.source
            .getRepository(AuthorityEntity)
            .findOneByOrFail({ id: f.grantId }),
        ).toEqual(authorityBefore);
      },
      15000,
    );
    it('two connections serialize native observation writes and stale loser rolls back; locks release', async () => {
      const f = await fixture(),
        before = await snapshot(),
        held = barrier<number>(),
        release = barrier<void>(),
        started = barrier<number>();
      f.state.afterAudit = async (tx) => {
        const [r] = await f.work
          .manager(tx)
          .query('SELECT pg_backend_pid() AS pid');
        held.resolve(r.pid);
        await bounded(release.promise, 8000);
      };
      const winner = f.handler.execute(command(), f.context);
      let loser: Promise<{ committed: boolean; error?: unknown }> | undefined;
      let loserResult: PopulationCitationResult | undefined;
      const pids = new Set<number>();
      try {
        const holder = await bounded(held.promise);
        pids.add(holder);
        loser = f.work
          .run(async (tx) => {
            const manager = f.work.manager(tx);
            await manager.query("SET LOCAL lock_timeout TO '5s'");
            const [r] = await manager.query('SELECT pg_backend_pid() AS pid');
            started.resolve(r.pid);
            loserResult = await f.handler.appendInTransaction(
              command(),
              f.context,
              tx,
            );
          })
          .then(
            () => ({ committed: true }),
            (error) => ({ committed: false, error }),
          );
        const waiter = await bounded(started.promise);
        pids.add(waiter);
        expect(pids.size).toBe(2);
        const deadline = Date.now() + 2500;
        let blocked = false;
        while (Date.now() < deadline) {
          const [r] = await db.source.query(
            'SELECT $1::int=ANY(pg_blocking_pids($2::int)) AS blocked',
            [holder, waiter],
          );
          if (r.blocked) {
            blocked = true;
            break;
          }
          await new Promise<void>((yes) => setImmediate(yes));
        }
        expect(blocked).toBe(true);
        release.resolve();
        expect(await winner).toMatchObject({
          status: 'appended',
          eventId: 'synthetic:attachment/1',
          evidenceVersion: 1,
        });
        expect(await loser).toEqual({
          committed: false,
          error: expect.any(AuthorizationDeniedError),
        });
        expect(loserResult).toEqual({ status: 'conflict' });
      } finally {
        release.resolve();
        await Promise.allSettled([winner, ...(loser ? [loser] : [])]);
      }
      const after = await snapshot();
      expect(after.observations).toEqual(before.observations);
      expect(after.events).toHaveLength(1);
      expect(after.heads[0].evidence_version).toBe('1');
      expect(after.audit).toHaveLength(1);
      expect(after.events[0]).toMatchObject({
        event_id: 'synthetic:attachment/1',
        observation_id: 'synthetic:observation',
        source_id: 'synthetic:source/a',
        evidence_version: '1',
        actor_id: SYNTHETIC_AUTHOR,
      });
      expect(after.audit).toEqual([
        { event_id: 'synthetic:attachment/1', actor_id: SYNTHETIC_AUTHOR },
      ]);
      await f.work.run(async (tx) => {
        await f.work
          .manager(tx)
          .query(
            'SELECT id FROM population_observation WHERE id=$1 FOR UPDATE',
            ['synthetic:observation'],
          );
      });
    }, 20000);
  },
);
