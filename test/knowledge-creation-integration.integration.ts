import { KnowledgeCurrentMeaning1795700000000 } from '../src/modules/knowledge/infrastructure/persistence/current-meaning.migration';
/** Real PostgreSQL migrations/repositories, AuthenticationService/PolicyDecision,
 * source identity checks and claim locks. D16, rights, eligibility and typed Audit
 * participants below are SYNTHETIC TEST DOUBLES, NOT production providers. */
import { randomUUID } from 'node:crypto';
import { EntityManager } from 'typeorm';
import type { TransactionContext } from '../src/common/application/security-context';
import {
  AuthenticationService,
  SessionIssuer,
} from '../src/modules/identity/application/authentication';
import { PolicyDecision } from '../src/modules/identity/application/policy';
import { AuthorizationDeniedError } from '../src/modules/identity/domain/authorization';
import {
  AuthorityEntity,
  IDENTITY_ENTITIES,
} from '../src/modules/identity/infrastructure/entities';
import { IdentityStore } from '../src/modules/identity/infrastructure/identity-store';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import {
  KnowledgeClaimId,
  KnowledgeStatement,
} from '../src/modules/knowledge/domain';
import { KNOWLEDGE_ENTITIES } from '../src/modules/knowledge/infrastructure/persistence/knowledge.entities';
import { TypeOrmKnowledgeClaimLock } from '../src/modules/knowledge/infrastructure/persistence/typeorm-knowledge-claim-lock';
import {
  createKnowledgeCreationIntegration,
  KnowledgeCreationIntegrationOptions,
} from '../src/modules/knowledge/infrastructure/knowledge-creation-integration';
import { KnowledgeCreationParticipation } from '../src/modules/sources/infrastructure/citation-persistence-guards';
import { CITATION_ENTITIES } from '../src/modules/sources/infrastructure/persistence/citation-evidence.entities';
import { VillageId } from '../src/modules/village/domain';
import { SourceId } from '../src/modules/sources/domain';
import {
  CitationProductionDatabase,
  citationDatabaseEnabled,
} from './support/citation-production-database';
import { SYNTHETIC_AUTHOR } from './support/knowledge-production-database';
import { decisionFixture } from './support/citation-security-database';
import { authority } from './support/identity-fixture';

function barrier() {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}
const newId = KnowledgeClaimId.from('synthetic:integrated');
const input = () => ({
  villageId: VillageId.from('synthetic:v1'),
  statement: KnowledgeStatement.from('SYNTHETIC PRIVATE MEANING'),
  origins: ['a', 'b'].map((x) => ({
    sourceId: SourceId.from(`synthetic:source/${x}`),
    locator: 'PRIVATE LOCATOR',
  })),
  reason: 'Synthetic integrated creation',
});
const enabled = citationDatabaseEnabled(process.env);
(enabled ? describe : describe.skip)(
  'Actual PostgreSQL creation integration; external admission/rights/Audit are synthetic',
  () => {
    let db: CitationProductionDatabase;
    beforeEach(async () => {
      db = new CitationProductionDatabase(process.env);
      db.source.setOptions({
        entities: [
          ...IDENTITY_ENTITIES,
          ...KNOWLEDGE_ENTITIES,
          ...CITATION_ENTITIES,
        ],
      });
      await db.start();
      await db.seed();
      await db.source.transaction(async (manager) => {
        await new KnowledgeCurrentMeaning1795700000000().up(
          manager.queryRunner!,
        );
      });
      await db.source.query(
        'CREATE TABLE synthetic_integrated_knowledge_audit(claim_id text NOT NULL,meaning_revision bigint NOT NULL,actor_id uuid NOT NULL REFERENCES iam_principal(id),FOREIGN KEY(claim_id,meaning_revision) REFERENCES knowledge_revision(claim_id,meaning_revision))',
      );
    }, 25000);
    afterEach(async () => {
      if (db) await db.close();
    });
    async function fixture() {
      const work = new IdentityUnitOfWork(db.source),
        store = new IdentityStore(db.source, work),
        auth = new AuthenticationService(store),
        policy = new PolicyDecision(auth, store, work);
      const issued = await new SessionIssuer(store, () => true).issue(
        SYNTHETIC_AUTHOR,
        60000,
      );
      const login = await auth.authenticate(`Bearer ${issued.token}`);
      if (login.status !== 'authenticated') throw new Error('Fixture');
      const grantIds: string[] = [];
      for (const request of [
        {
          operation: 'Maintain Historical Knowledge',
          permission: 'W' as const,
          informationType: 'Historical Knowledge',
          scope: { kind: 'village' as const, villageId: 'synthetic:v1' },
        },
        {
          operation: 'Maintain Source Attribution',
          permission: 'W' as const,
          informationType: 'Source Attribution',
          scope: {
            kind: 'object' as const,
            villageId: 'synthetic:v1',
            objectType: 'knowledge-claim',
            objectId: newId.value,
          },
        },
      ] as const) {
        const grant = authority(request),
          id = randomUUID();
        grantIds.push(id);
        await db.source.getRepository(AuthorityEntity).insert({
          ...grant,
          id,
          principalId: SYNTHETIC_AUTHOR,
          validFrom: new Date(grant.validFrom),
          expiresAt: new Date(grant.expiresAt),
        });
      }
      const decisions = decisionFixture(),
        observations: {
          manager: EntityManager;
          backend: number;
          transaction: string;
        }[] = [];
      const observe = async (tx: TransactionContext) => {
        const manager = work.manager(tx);
        const rows = await manager.query(
          'SELECT pg_backend_pid() AS backend,txid_current()::text AS transaction',
        );
        observations.push({ manager, ...rows[0] });
        return manager;
      };
      const participant = {
        manager: (tx: TransactionContext) => work.manager(tx),
      };
      const state = {
        adequate: true,
        auditFails: false,
        lateFailure: false,
        wrongManager: false,
      };
      const options: KnowledgeCreationIntegrationOptions = {
        work,
        authentication: auth,
        policy,
        claimIds: { next: () => newId },
        eventIds: { next: () => randomUUID() },
        admission: {
          ...participant,
          evaluate: async (_target, _next, _previous, _citations, tx) => {
            await observe(tx);
            return state.adequate
              ? { status: 'sufficient', review: {} }
              : { status: 'inadequate' };
          },
          recheck: async () => state.adequate,
        },
        sourceUse: { ...participant, ...decisions.provider },
        villageEligibility: {
          manager: (tx) =>
            state.wrongManager ? db.source.manager : work.manager(tx),
          permits: async (_target, _actor, tx) => {
            await observe(tx);
            return true;
          },
        },
        citationAudit: {
          ...participant,
          appendPopulation: async () => {
            throw new Error('Unsupported');
          },
          appendKnowledge: async (_target, event, tx) => {
            const manager = await observe(tx);
            if (state.auditFails) throw new Error('PRIVATE AUDIT');
            await manager.query(
              'INSERT INTO synthetic_knowledge_citation_audit VALUES($1,$2)',
              [event.eventId, event.actorId],
            );
          },
        },
        knowledgeAudit: {
          ...participant,
          append: async (target, revision, actor, txReason, tx) => {
            const manager = await observe(tx);
            await manager.query(
              'INSERT INTO synthetic_integrated_knowledge_audit VALUES($1,$2,$3)',
              [target.claimId.value, revision.meaningRevision, actor.actorId],
            );
            if (state.lateFailure) {
              try {
                await manager.query('SELECT * FROM synthetic_missing_relation');
              } catch {
                /* Deliberately caught PostgreSQL error: verifier MUST reject. */
              }
            }
            void txReason;
          },
        },
      };
      return { work, options, login, decisions, observations, state, grantIds };
    }
    async function counts() {
      const [row] = await db.source.query(
        `SELECT
      (SELECT count(*)::int FROM knowledge_claim WHERE id=$1) AS claims,
      (SELECT count(*)::int FROM knowledge_current_meaning WHERE claim_id=$1) pointers,
       (SELECT count(*)::int FROM knowledge_revision WHERE claim_id=$1) AS revisions,
      (SELECT count(*)::int FROM knowledge_claim_village WHERE claim_id=$1) AS villages,
      (SELECT count(*)::int FROM knowledge_citation_event WHERE claim_id=$1) AS events,
      (SELECT count(*)::int FROM knowledge_citation_head WHERE claim_id=$1) AS heads,
      (SELECT count(*)::int FROM synthetic_integrated_knowledge_audit WHERE claim_id=$1) AS audit`,
        [newId.value],
      );
      return row;
    }
    const empty = {
      claims: 0,
      pointers: 0,
      revisions: 0,
      villages: 0,
      events: 0,
      heads: 0,
      audit: 0,
    };
    it('commits real claim/revision/association/two events and synthetic typed Audit on one backend/transaction', async () => {
      const f = await fixture();
      const result = await createKnowledgeCreationIntegration(f.options).create(
        input(),
        f.login.context,
      );
      expect(result.status).toBe('admitted');
      expect(JSON.stringify(result)).not.toMatch(/PRIVATE|source|locator/);
      expect(await counts()).toEqual({
        claims: 1,
        pointers: 1,
        revisions: 1,
        villages: 1,
        events: 2,
        heads: 1,
        audit: 1,
      });
      const events = await db.source.query(
        'SELECT meaning_revision,evidence_version,actor_id,village_id FROM knowledge_citation_event WHERE claim_id=$1 ORDER BY evidence_version',
        [newId.value],
      );
      expect(events).toEqual(
        [1, 2].map((v) => ({
          meaning_revision: '1',
          evidence_version: String(v),
          actor_id: SYNTHETIC_AUTHOR,
          village_id: 'synthetic:v1',
        })),
      );
      expect(new Set(f.observations.map((o) => o.manager)).size).toBe(1);
      expect(
        new Set(f.observations.map((o) => `${o.backend}/${o.transaction}`))
          .size,
      ).toBe(1);
      expect(f.observations.length).toBeGreaterThan(4);
    });
    it.each(['Knowledge W', 'Source Attribution W'] as const)(
      'SEC-02 rolls back all integrated writes when %s expires before final authorization',
      async (permission) => {
        const f = await fixture(),
          audit = f.options.knowledgeAudit!;
        const expiringGrant = f.grantIds[permission === 'Knowledge W' ? 0 : 1];
        const trace: string[] = [];
        const authorizationErrors: unknown[] = [];
        let registrationCounts:
          { business: number; authorization: number } | undefined;
        let queries: jest.SpyInstance | undefined;
        const register = jest.spyOn(f.work, 'register');
        const originalAuthorization = f.work.registerAuthorization.bind(f.work);
        // Observe the REAL registered PolicyDecision checks without replacing
        // their decisions, IAM state, clock or transaction finalization.
        const registerAuthorization = jest
          .spyOn(f.work, 'registerAuthorization')
          .mockImplementation((tx, check) =>
            originalAuthorization(tx, async () => {
              trace.push('final-authorization');
              expect(trace).toContain('database-confirmed-expiration');
              expect(
                queries!.mock.calls.some(
                  ([sql]) => sql === 'SET CONSTRAINTS ALL IMMEDIATE',
                ),
              ).toBe(true);
              try {
                await check();
              } catch (error) {
                authorizationErrors.push(error);
                throw error;
              }
            }),
          );
        try {
          const service = createKnowledgeCreationIntegration({
            ...f.options,
            knowledgeAudit: {
              ...audit,
              append: async (...args) => {
                await audit.append(...args);
                const tx = args[4],
                  manager = f.work.manager(tx);
                // This is the same physical transaction, so unlike a separate
                // DataSource read it can observe every uncommitted write.
                const [written] = await manager.query(
                  `SELECT
                  (SELECT count(*)::int FROM knowledge_claim WHERE id=$1) AS claims,
                  (SELECT count(*)::int FROM knowledge_current_meaning WHERE claim_id=$1) AS pointers,
                  (SELECT count(*)::int FROM knowledge_revision WHERE claim_id=$1) AS revisions,
                  (SELECT count(*)::int FROM knowledge_claim_village WHERE claim_id=$1) AS villages,
                  (SELECT count(*)::int FROM knowledge_citation_event WHERE claim_id=$1) AS events,
                  (SELECT evidence_version::text FROM knowledge_citation_head WHERE claim_id=$1) AS head,
                  (SELECT count(*)::int FROM synthetic_integrated_knowledge_audit WHERE claim_id=$1) AS knowledge_audit,
                  (SELECT count(*)::int FROM synthetic_knowledge_citation_audit a
                    JOIN knowledge_citation_event e ON e.event_id=a.event_id WHERE e.claim_id=$1) AS citation_audit,
                  (SELECT count(*)::int FROM iam_authority WHERE id IN ($2,$3)
                    AND NOT revoked AND "validFrom" <= clock_timestamp()
                    AND "expiresAt" > clock_timestamp()) AS live_grants`,
                  [newId.value, ...f.grantIds],
                );
                expect(written).toEqual({
                  claims: 1,
                  pointers: 1,
                  revisions: 1,
                  villages: 1,
                  events: 2,
                  head: '2',
                  knowledge_audit: 1,
                  citation_audit: 2,
                  live_grants: 2,
                });
                trace.push('all-writes-with-valid-permissions');
                queries = jest.spyOn(manager, 'query');
                // Registered during the business callback, BEFORE SEC-02 closes
                // registration. Existing participation/source-use callbacks are
                // allowed to run, but must not register more checks afterward.
                f.work.register(tx, async () => {
                  registrationCounts = {
                    business: register.mock.calls.length,
                    authorization: registerAuthorization.mock.calls.length,
                  };
                  expect(trace).not.toContain('final-authorization');
                  // Change only the synthetic fixture grant's deadline, not its
                  // validity decision. At this point all writes are complete.
                  // Natural passage of the database clock then expires it.
                  const changed: [unknown[], number] = await manager.query(
                    `UPDATE iam_authority SET "expiresAt" = clock_timestamp() + interval '1 second'
                     WHERE id=$1 RETURNING id`,
                    [expiringGrant],
                  );
                  expect(changed[1]).toBe(1);
                  trace.push('expiry-scheduled-after-writes');
                  // Compute the wait from the persisted deadline IN PostgreSQL.
                  // No JS clock, mock time or early forced authorization denial.
                  // One bounded ~1s wait stays below the helper's 5s SQL timeout.
                  await manager.query(
                    `SELECT pg_sleep(GREATEST(0,
                    EXTRACT(EPOCH FROM ("expiresAt" - clock_timestamp()))) + 0.05)
                    FROM iam_authority WHERE id=$1`,
                    [expiringGrant],
                  );
                  const [expired] = await manager.query(
                    `SELECT
                    "expiresAt" <= clock_timestamp() AS expired, revoked
                    FROM iam_authority WHERE id=$1`,
                    [expiringGrant],
                  );
                  expect(expired).toEqual({ expired: true, revoked: false });
                  trace.push('database-confirmed-expiration');
                });
              },
            },
          });
          const result = await service.create(input(), f.login.context);
          expect(result.status).not.toBe('admitted');
          expect(result).not.toHaveProperty('claimId');
          expect(trace.slice(0, 3)).toEqual([
            'all-writes-with-valid-permissions',
            'expiry-scheduled-after-writes',
            'database-confirmed-expiration',
          ]);
          expect(trace[3]).toBe('final-authorization');
          expect(authorizationErrors).toHaveLength(1);
          expect(authorizationErrors[0]).toBeInstanceOf(
            AuthorizationDeniedError,
          );
          expect(registrationCounts).toEqual({
            business: register.mock.calls.length,
            authorization: registerAuthorization.mock.calls.length,
          });
          expect(registerAuthorization).toHaveBeenCalled();
          expect(await counts()).toEqual(empty);
          expect(
            await db.source.query(
              'SELECT * FROM synthetic_knowledge_citation_audit',
            ),
          ).toEqual([]);
          // Unrelated pre-existing synthetic claim remains: no destructive cleanup
          // or partial-success receipt can substitute for transaction rollback.
          expect(
            await db.source.query(
              "SELECT id FROM knowledge_claim WHERE id='synthetic:claim'",
            ),
          ).toEqual([{ id: 'synthetic:claim' }]);
        } finally {
          queries?.mockRestore();
          registerAuthorization.mockRestore();
          register.mockRestore();
        }
      },
      20000,
    );
    it.each([
      'adequate',
      'source-use',
      'audit',
      'caught-sql',
      'wrong-manager',
      'duplicate-event',
      'missing-audit',
      'authorization',
    ] as const)('fully rolls back %s failure', async (mode) => {
      const f = await fixture();
      let options = f.options;
      if (mode === 'adequate') f.state.adequate = false;
      if (mode === 'source-use') f.decisions.state.allowed = false;
      if (mode === 'audit') f.state.auditFails = true;
      if (mode === 'caught-sql') f.state.lateFailure = true;
      if (mode === 'wrong-manager') f.state.wrongManager = true;
      if (mode === 'duplicate-event')
        options = {
          ...options,
          eventIds: { next: () => 'synthetic:duplicate' },
        };
      if (mode === 'missing-audit')
        options = { ...options, citationAudit: undefined };
      if (mode === 'authorization')
        await db.source
          .getRepository(AuthorityEntity)
          .update({ id: f.grantIds[0] }, { revoked: true });
      const result = await createKnowledgeCreationIntegration(options).create(
        input(),
        f.login.context,
      );
      expect(result.status).not.toBe('admitted');
      expect(JSON.stringify(result)).not.toMatch(/PRIVATE|relation|source\/a/);
      expect(await counts()).toEqual(empty);
      expect(
        await db.source.query(
          'SELECT * FROM synthetic_knowledge_citation_audit',
        ),
      ).toEqual([]);
    });
    it('rejects source-use revocation at precommit and rolls back all participants', async () => {
      const f = await fixture(),
        audit = f.options.knowledgeAudit!;
      const service = createKnowledgeCreationIntegration({
        ...f.options,
        knowledgeAudit: {
          ...audit,
          append: async (...args) => {
            await audit.append(...args);
            f.decisions.state.valid = false;
          },
        },
      });
      expect((await service.create(input(), f.login.context)).status).not.toBe(
        'admitted',
      );
      expect(await counts()).toEqual(empty);
    });
    it('rolls back all writes when Source-use expires in a later business recheck', async () => {
      const f = await fixture();
      const audit = f.options.knowledgeAudit!;
      const [clock] = await db.source.query(
        'SELECT floor(extract(epoch FROM clock_timestamp()) * 1000)::text AS now',
      );
      const expiresAt = Number(clock.now) + 4000;
      f.decisions.state.expiresAt = expiresAt;
      let deadlineReached = false;
      const service = createKnowledgeCreationIntegration({
        ...f.options,
        knowledgeAudit: {
          ...audit,
          append: async (...args) => {
            await audit.append(...args);
            const tx = args[4];
            f.work.register(tx, async () => {
              const manager = f.work.manager(tx);
              const [staged] = await manager.query(
                `SELECT
                  (SELECT count(*)::int FROM knowledge_citation_event WHERE claim_id=$1) AS events,
                  (SELECT count(*)::int FROM synthetic_integrated_knowledge_audit WHERE claim_id=$1) AS audit,
                  clock_timestamp() < to_timestamp($2::double precision / 1000) AS still_valid`,
                [newId.value, expiresAt],
              );
              expect(staged).toEqual({
                events: 2,
                audit: 1,
                still_valid: true,
              });
              await manager.query(
                "SELECT pg_sleep_until(to_timestamp($1::double precision / 1000) + interval '5 milliseconds')",
                [expiresAt],
              );
              deadlineReached = true;
            });
          },
        },
      });
      const result = await service.create(input(), f.login.context);
      expect(deadlineReached).toBe(true);
      expect(result).toEqual({ status: 'unavailable' });
      expect(await counts()).toEqual(empty);
      expect(
        await db.source.query(
          'SELECT * FROM synthetic_knowledge_citation_audit',
        ),
      ).toEqual([]);
    }, 15000);
    it('rolls back a real SQL error swallowed by an Audit-registered precommit check', async () => {
      const f = await fixture(),
        audit = f.options.knowledgeAudit!;
      const service = createKnowledgeCreationIntegration({
        ...f.options,
        knowledgeAudit: {
          ...audit,
          append: async (...args) => {
            await audit.append(...args);
            f.work.register(args[4], async () => {
              try {
                await f.work
                  .manager(args[4])
                  .query('SELECT * FROM synthetic_missing_at_commit');
              } catch {
                /* deliberately swallowed; final integration probe must reject */
              }
            });
          },
        },
      });
      expect((await service.create(input(), f.login.context)).status).not.toBe(
        'admitted',
      );
      expect(await counts()).toEqual(empty);
    });
    it('enforces actual composite revision and association FKs on integrated evidence rows', async () => {
      const f = await fixture();
      expect(
        (
          await createKnowledgeCreationIntegration(f.options).create(
            input(),
            f.login.context,
          )
        ).status,
      ).toBe('admitted');
      for (const [revision, village, source] of [
        [99, 'synthetic:v1', 'synthetic:source/a'],
        [1, 'synthetic:v2', 'synthetic:source/a'],
        [1, 'synthetic:v1', 'synthetic:missing'],
      ]) {
        await expect(
          f.work.run(async (tx) => {
            await f.work
              .manager(tx)
              .query(
                'INSERT INTO knowledge_citation_event(event_id,claim_id,meaning_revision,village_id,source_id,evidence_version,actor_id,reason) VALUES($1,$2,$3,$4,$5,3,$6,$7)',
                [
                  randomUUID(),
                  newId.value,
                  revision,
                  village,
                  source,
                  SYNTHETIC_AUTHOR,
                  'Synthetic FK rejection',
                ],
              );
          }),
        ).rejects.toMatchObject({ driverError: { code: '23503' } });
      }
      expect((await counts()).events).toBe(2);
    });
    it('rejects stale evidence-head CAS and caught SQL failures on the real physical unit', async () => {
      const f = await fixture();
      await createKnowledgeCreationIntegration(f.options).create(
        input(),
        f.login.context,
      );
      await f.work.run(async (tx) => {
        expect(
          await f.work
            .manager(tx)
            .query(
              'UPDATE knowledge_citation_head SET evidence_version=3 WHERE claim_id=$1 AND evidence_version=0 RETURNING claim_id',
              [newId.value],
            ),
        ).toEqual([[], 0]);
      });
      const p = new KnowledgeCreationParticipation(f.work, [
        { manager: (tx) => f.work.manager(tx) },
      ]);
      expect(await p.verify({} as TransactionContext)).toBe(false);
      let closed!: TransactionContext;
      await expect(
        f.work.run(async (tx) => {
          closed = tx;
          expect(await p.verify(tx)).toBe(true);
          try {
            await f.work
              .manager(tx)
              .query('SELECT * FROM nonexistent_private_table');
          } catch {
            /* caught */
          }
          expect(await p.verify(tx)).toBe(false);
        }),
      ).rejects.toThrow();
      expect(await p.verify(closed)).toBe(false);
    });
    it('serializes two real independent connections and releases claim lock after rollback', async () => {
      const f = await fixture();
      await createKnowledgeCreationIntegration(f.options).create(
        input(),
        f.login.context,
      );
      const other = new IdentityUnitOfWork(db.source),
        acquired = barrier(),
        release = barrier(),
        waiting = barrier();
      let otherPid = 0;
      const first = f.work.run(async (tx) => {
        await new TypeOrmKnowledgeClaimLock(f.work).acquire([newId], tx);
        acquired.resolve();
        await release.promise;
        throw new Error('Synthetic rollback');
      });
      // Install rejection handler immediately while the first unit is held.
      const firstOutcome = first.catch(() => undefined);
      await acquired.promise;
      const second = other.run(async (tx) => {
        const [r] = await other
          .manager(tx)
          .query('SELECT pg_backend_pid() AS pid');
        otherPid = r.pid;
        waiting.resolve();
        await new TypeOrmKnowledgeClaimLock(other).acquire([newId], tx);
      });
      await waiting.promise;
      try {
        const deadline = Date.now() + 3000;
        let blocked = false;
        while (Date.now() < deadline) {
          const [r] = await db.source.query(
            'SELECT cardinality(pg_blocking_pids($1)) AS n',
            [otherPid],
          );
          if (r.n > 0) {
            blocked = true;
            break;
          }
          await new Promise<void>((r) => setImmediate(r));
        }
        expect(blocked).toBe(true);
      } finally {
        release.resolve();
        await firstOutcome;
        await second;
      }
      expect((await counts()).claims).toBe(1);
    }, 15000);
  },
);
