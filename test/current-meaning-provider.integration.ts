/** Real PostgreSQL migration/repository/claim lock/UnitOfWork; ALL positive
 * authority decisions are synthetic test doubles, never operational authority.
 */
import {
  KnowledgeProductionDatabase,
  knowledgeDatabaseEnabled,
  seedKnowledgeParents,
  SYNTHETIC_AUTHOR,
  SYNTHETIC_EDITOR,
} from './support/knowledge-production-database';
import { IdentityAccess1794740000000 } from '../src/modules/identity/infrastructure/identity.migration';
import {
  VillagePersistence1794750000000,
  VillageNameRoleIntegrity1794760000000,
} from '../src/modules/village/infrastructure/persistence';
import { KnowledgeStorage1795160000000 } from '../src/modules/knowledge/infrastructure/persistence/knowledge.migration';
import { KNOWLEDGE_ENTITIES } from '../src/modules/knowledge/infrastructure/persistence/knowledge.entities';
import { KnowledgeCurrentMeaningEntity } from '../src/modules/knowledge/infrastructure/persistence/current-meaning.entity';
import { KnowledgeCurrentMeaning1795700000000 } from '../src/modules/knowledge/infrastructure/persistence/current-meaning.migration';
import { TypeOrmKnowledgeCurrentMeaning } from '../src/modules/knowledge/infrastructure/persistence/typeorm-current-meaning';
import { TypeOrmKnowledgeRepository } from '../src/modules/knowledge/infrastructure/persistence/typeorm-knowledge.repository';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import { AuthorizationDeniedError } from '../src/modules/identity/domain/authorization';
import {
  KnowledgeClaimId,
  KnowledgeRevision,
  KnowledgeStatement,
} from '../src/modules/knowledge/domain';
import { VillageId } from '../src/modules/village/domain';
import type { CurrentMeaningAuthority } from '../src/modules/knowledge/application/current-meaning.ports';
import { CurrentMeaningPersistenceError } from '../src/modules/knowledge/application/current-meaning.ports';
import type { TransactionContext } from '../src/common/application/security-context';
import type { CurrentMeaningDecisionProvider } from '../src/modules/verification/infrastructure/persistence/postgres-verification-target';
import { PostgresVerificationTargetStore } from '../src/modules/verification/infrastructure/persistence/postgres-verification-target';
import { IAM_SHARED_LOCK } from '../src/modules/identity/infrastructure/identity-store';
import { PopulationObservationPersistence1794780000000 } from '../src/modules/population/infrastructure/persistence';
import { ProtectedSources1795110000000 } from '../src/modules/sources/infrastructure/persistence/protected-source.migration';
import { CitationEvidence1795340000000 } from '../src/modules/sources/infrastructure/persistence/citation-evidence.migration';
import { CITATION_ENTITIES } from '../src/modules/sources/infrastructure/persistence/citation-evidence.entities';
import { TypeOrmCitationEvidenceRepository } from '../src/modules/sources/infrastructure/persistence/typeorm-citation-evidence.repository';
import { TypeOrmKnowledgeClaimLock } from '../src/modules/knowledge/infrastructure/persistence/typeorm-knowledge-claim-lock';
import { SourceId } from '../src/modules/sources/domain';
import type { TrustedPrincipal } from '../src/common/application/security-context';
import type { VerificationTargetLoad } from '../src/modules/verification/application/assess-knowledge.ports';

const claim = KnowledgeClaimId.from('synthetic:claim'),
  village = VillageId.from('synthetic:v1');
const revision = (n: number) => ({
  revision: KnowledgeRevision.create({
    claimId: claim,
    meaningRevision: n,
    statement: KnowledgeStatement.from(`Synthetic retained meaning ${n}`),
  }),
  editorPrincipalId: SYNTHETIC_EDITOR,
  reason: 'Synthetic storage only',
});
function barrier<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((yes) => {
    resolve = yes;
  });
  return { promise, resolve };
}
async function bounded<T>(promise: Promise<T>, ms = 3500): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error('Synthetic barrier timeout')),
          ms,
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

(knowledgeDatabaseEnabled(process.env) ? describe : describe.skip)(
  'PROPOSED current meaning pointer on actual isolated PostgreSQL',
  () => {
    let db: KnowledgeProductionDatabase;
    beforeEach(async () => {
      db = new KnowledgeProductionDatabase(process.env);
      db.source.setOptions({
        entities: [
          ...KNOWLEDGE_ENTITIES,
          ...CITATION_ENTITIES,
          KnowledgeCurrentMeaningEntity,
        ],
        migrations: [
          IdentityAccess1794740000000,
          VillagePersistence1794750000000,
          VillageNameRoleIntegrity1794760000000,
          PopulationObservationPersistence1794780000000,
          ProtectedSources1795110000000,
          KnowledgeStorage1795160000000,
          CitationEvidence1795340000000,
          KnowledgeCurrentMeaning1795700000000,
        ],
      });
      await db.start();
      await seedKnowledgeParents(db.source);
      const work = new IdentityUnitOfWork(db.source),
        repo = new TypeOrmKnowledgeRepository(work);
      await work.run(async (tx) => {
        await repo.insertClaim(
          {
            ...revision(7),
            editorPrincipalId: SYNTHETIC_AUTHOR,
            villages: [village],
          },
          tx,
        );
        await repo.insertRevision(revision(13), tx);
        await repo.insertRevision(revision(2), tx);
      });
    }, 25000);
    afterEach(async () => {
      if (db) await db.close();
    }, 15000);
    async function snapshot() {
      return {
        claims: await db.source.query(
          'SELECT * FROM knowledge_claim ORDER BY id',
        ),
        villages: await db.source.query(
          'SELECT * FROM knowledge_claim_village ORDER BY claim_id,village_id',
        ),
        revisions: await db.source.query(
          'SELECT * FROM knowledge_revision ORDER BY claim_id,meaning_revision',
        ),
        pointers: await db.source.query(
          'SELECT * FROM knowledge_current_meaning ORDER BY claim_id',
        ),
      };
    }
    function fixture() {
      const work = new IdentityUnitOfWork(db.source),
        state = { allowed: true, valid: true };
      const authority: CurrentMeaningAuthority = {
        authorize: jest.fn(async (_r, tx) => {
          work.manager(tx);
          return state.allowed;
        }),
        recheck: jest.fn(async (_r, tx) => {
          work.manager(tx);
          return state.valid;
        }),
      };
      return {
        work,
        state,
        authority,
        provider: new TypeOrmKnowledgeCurrentMeaning(work, authority),
      };
    }
    it('reenters the actual Verification target during closed-registration precommit on the owning transaction', async () => {
      const f = fixture();
      await f.work.run((tx) => f.provider.initialize(village, claim, 7, tx));
      await db.source.query(
        'INSERT INTO knowledge_citation_head VALUES($1,0)',
        [claim.value],
      );
      const before = await snapshot();
      const target = new PostgresVerificationTargetStore(f.work, f.provider);
      f.authority.authorize = jest.fn(f.authority.authorize);
      const normal = jest.spyOn(f.work, 'register');
      const final = jest.spyOn(f.work, 'registerAuthorization');
      let observed: VerificationTargetLoad | undefined;
      let established: VerificationTargetLoad | undefined;
      let counts: readonly number[] | undefined;
      try {
        await f.work.run(async (tx) => {
          const manager = f.work.manager(tx),
            runner = manager.queryRunner;
          // Real IAM-before-claim lock mechanics; authorization remains SYNTHETIC.
          await manager.query(IAM_SHARED_LOCK);
          const physical = await manager.query(
            'SELECT pg_backend_pid() AS pid,txid_current()::text AS txid',
          );
          established = await target.loadLocked(village, claim, tx);
          expect(established).toMatchObject({
            status: 'current',
            target: { meaningRevision: 7, evidenceVersion: 0 },
          });
          expect(await target.loadLocked(village, claim, tx)).toEqual(
            established,
          );
          f.work.register(tx, async () => {
            observed = await target.loadLocked(village, claim, tx);
            expect(f.work.manager(tx)).toBe(manager);
            expect(manager.queryRunner).toBe(runner);
            expect(
              await manager.query(
                'SELECT pg_backend_pid() AS pid,txid_current()::text AS txid',
              ),
            ).toEqual(physical);
          });
          counts = [normal.mock.calls.length, final.mock.calls.length];
        });
        expect(observed).toEqual(established);
        expect(counts).toEqual([2, 1]);
        expect([normal.mock.calls.length, final.mock.calls.length]).toEqual(
          counts,
        );
        expect(f.authority.authorize).toHaveBeenCalledTimes(1);
        expect(await snapshot()).toEqual(before);
      } finally {
        normal.mockRestore();
        final.mockRestore();
      }
    }, 15000);
    it('reentrant reads observe an explicitly advanced pointer rather than a cached meaning', async () => {
      const f = fixture();
      await f.work.run((tx) => f.provider.initialize(village, claim, 7, tx));
      const before = await snapshot();
      let finalRead: unknown;
      await f.work.run(async (tx) => {
        expect(await f.provider.resolveLocked(village, claim, tx)).toEqual({
          status: 'current',
          meaningRevision: 7,
        });
        await f.provider.advance(village, claim, 7, 13, tx);
        expect(await f.provider.resolveLocked(village, claim, tx)).toEqual({
          status: 'current',
          meaningRevision: 13,
        });
        f.work.register(tx, async () => {
          finalRead = await f.provider.resolveLocked(village, claim, tx);
        });
      });
      expect(finalRead).toEqual({ status: 'current', meaningRevision: 13 });
      const after = await snapshot();
      expect(after.pointers).toEqual([
        { claim_id: claim.value, meaning_revision: '13' },
      ]);
      expect({ ...after, pointers: before.pointers }).toEqual(before);
    }, 15000);
    it.each([
      'first-read',
      'new-claim',
      'new-village',
      'new-operation',
      'revoked',
      'swallowed-sql',
    ] as const)(
      'failed closed-registration reentry rolls back staged revision and preserves the committed snapshot: %s',
      async (mode) => {
        const f = fixture();
        await f.work.run((tx) => f.provider.initialize(village, claim, 7, tx));
        const before = await snapshot();
        let callbackReached = false,
          staged = false;
        let result: unknown, failure: unknown, sqlFailure: unknown;
        await expect(
          f.work.run(async (tx) => {
            if (mode !== 'first-read')
              await f.provider.resolveLocked(village, claim, tx);
            await new TypeOrmKnowledgeRepository(f.work).insertRevision(
              revision(17),
              tx,
            );
            expect(
              await f.work
                .manager(tx)
                .query(
                  'SELECT meaning_revision FROM knowledge_revision WHERE claim_id=$1 AND meaning_revision=17',
                  [claim.value],
                ),
            ).toEqual([{ meaning_revision: '17' }]);
            staged = true;
            if (mode === 'revoked') f.state.valid = false;
            if (mode === 'swallowed-sql')
              f.authority.recheck = async (_request, context) => {
                try {
                  await f.work.manager(context).query('SELECT 1 / 0');
                } catch (error) {
                  sqlFailure = error;
                }
                return true;
              };
            f.work.register(tx, async () => {
              callbackReached = true;
              try {
                if (mode === 'new-operation')
                  await f.provider.advance(village, claim, 7, 13, tx);
                else
                  result = await f.provider.resolveLocked(
                    mode === 'new-village'
                      ? VillageId.from('synthetic:v2')
                      : village,
                    mode === 'new-claim'
                      ? KnowledgeClaimId.from('synthetic:other')
                      : claim,
                    tx,
                  );
              } catch (error) {
                failure = error;
              }
            });
          }),
        ).rejects.toBeInstanceOf(AuthorizationDeniedError);
        expect(staged).toBe(true);
        expect(callbackReached).toBe(true);
        if (mode === 'new-operation')
          expect(failure).toEqual(
            new CurrentMeaningPersistenceError('unavailable'),
          );
        else expect(result).toEqual({ status: 'unavailable' });
        if (mode === 'swallowed-sql')
          expect(sqlFailure).toMatchObject({ driverError: { code: '22012' } });
        expect(await snapshot()).toEqual(before);
      },
      15000,
    );
    it('does not reuse an earlier transaction read decision after commit', async () => {
      const f = fixture();
      await f.work.run((tx) => f.provider.initialize(village, claim, 7, tx));
      await f.work.run(async (tx) => {
        expect(await f.provider.resolveLocked(village, claim, tx)).toEqual({
          status: 'current',
          meaningRevision: 7,
        });
      });
      const before = await snapshot();
      f.state.allowed = false;
      let result: unknown;
      await expect(
        f.work.run(async (tx) => {
          await new TypeOrmKnowledgeRepository(f.work).insertRevision(
            revision(17),
            tx,
          );
          result = await f.provider.resolveLocked(village, claim, tx);
        }),
      ).rejects.toBeInstanceOf(AuthorizationDeniedError);
      expect(result).toEqual({ status: 'unavailable' });
      expect(await snapshot()).toEqual(before);
    }, 15000);
    it.each(['explicit-pointer', 'missing-pointer'] as const)(
      'composes merged Verification target with the real provider and evidence head: %s',
      async (mode) => {
        const f = fixture();
        await db.source.query(
          "INSERT INTO information_source(id,origin_type,origin_context,title) VALUES('synthetic:composition-source','archive','Synthetic permitted test origin','Synthetic title')",
        );
        await db.source.query(
          'CREATE TABLE synthetic_current_composition_audit(event_id text PRIMARY KEY REFERENCES knowledge_citation_event(event_id),actor_id uuid NOT NULL REFERENCES iam_principal(id))',
        );
        const principal = Object.freeze({}) as TrustedPrincipal;
        // SYNTHETIC citation rights/Audit participants seed real production evidence,
        // not a substitute head table or operational permission/Audit provider.
        const evidence = new TypeOrmCitationEvidenceRepository(
          f.work,
          {
            authorize: async (target, source, p, tx) => {
              f.work.manager(tx);
              return p === principal &&
                target.kind === 'knowledge' &&
                target.claimId.value === claim.value &&
                target.meaningRevision === 7 &&
                target.villageId.value === village.value &&
                source.value === 'synthetic:composition-source'
                ? { actorId: SYNTHETIC_AUTHOR }
                : undefined;
            },
            recheck: async () => true,
            participates: async (tx) =>
              f.work.manager(tx).queryRunner?.isTransactionActive === true,
          },
          {
            appendKnowledge: async (_target, event, tx) => {
              await f.work
                .manager(tx)
                .query(
                  'INSERT INTO synthetic_current_composition_audit VALUES($1,$2)',
                  [event.eventId, event.actorId],
                );
            },
            appendPopulation: async () => {
              throw new Error('Unsupported synthetic target');
            },
          },
        );
        await f.work.run((tx) =>
          evidence.appendKnowledge(
            {
              kind: 'knowledge',
              claimId: claim,
              meaningRevision: 7,
              villageId: village,
            },
            {
              eventId: 'synthetic:composition-event',
              sourceId: SourceId.from('synthetic:composition-source'),
              expectedEvidenceVersion: 0,
              reason: 'Synthetic evidence fixture',
            },
            principal,
            tx,
          ),
        );
        if (mode === 'explicit-pointer')
          await f.work.run((tx) =>
            f.provider.initialize(village, claim, 7, tx),
          );
        const before = await snapshot();
        const evidenceSnapshot = async () => ({
          events: await db.source.query(
            'SELECT * FROM knowledge_citation_event ORDER BY evidence_version',
          ),
          heads: await db.source.query(
            'SELECT * FROM knowledge_citation_head ORDER BY claim_id',
          ),
          audit: await db.source.query(
            'SELECT * FROM synthetic_current_composition_audit ORDER BY event_id',
          ),
        });
        const beforeEvidence = await evidenceSnapshot();
        const tickets = new WeakSet<TransactionContext>(),
          trace: string[] = [];
        // A synthetic transaction-bound authorization receipt validates ONLY
        // pre-established participation. It cannot acquire IAM locks/evaluate policy.
        const authority: CurrentMeaningAuthority = {
          authorize: async (request, tx) => {
            trace.push('AUTHORITY_REUSE');
            return (
              tickets.has(tx) &&
              request.operation === 'resolve' &&
              request.claimId === claim &&
              request.villageId === village
            );
          },
          recheck: async (request, tx) =>
            tickets.has(tx) &&
            request.operation === 'resolve' &&
            request.claimId === claim &&
            request.villageId === village,
        };
        const provider = new TypeOrmKnowledgeCurrentMeaning(f.work, authority);
        const target = new PostgresVerificationTargetStore(f.work, provider);
        const normal = jest.spyOn(f.work, 'register'),
          final = jest.spyOn(f.work, 'registerAuthorization');
        let result: VerificationTargetLoad | undefined,
          staged = false;
        let counts: readonly number[] | undefined;
        try {
          const operation = f.work.run(async (tx) => {
            const manager = f.work.manager(tx),
              runner = manager.queryRunner;
            const original = manager.query.bind(manager);
            const queries = jest
              .spyOn(manager, 'query')
              .mockImplementation(async (sql, params) => {
                trace.push(sql);
                return original(sql, params);
              });
            try {
              // Actual shared IAM lock BEFORE ANY claim lock. This is lock
              // mechanics plus a SYNTHETIC receipt, NOT real scoped V authorization.
              await manager.query(IAM_SHARED_LOCK);
              tickets.add(tx);
              const physical = await manager.query(
                'SELECT pg_backend_pid() AS pid,txid_current()::text AS txid',
              );
              if (mode === 'missing-pointer') {
                await new TypeOrmKnowledgeClaimLock(f.work).acquire(
                  [claim],
                  tx,
                );
                await new TypeOrmKnowledgeRepository(f.work).insertRevision(
                  revision(17),
                  tx,
                );
                expect(
                  await manager.query(
                    'SELECT meaning_revision FROM knowledge_revision WHERE claim_id=$1 AND meaning_revision=17',
                    [claim.value],
                  ),
                ).toEqual([{ meaning_revision: '17' }]);
                staged = true;
              }
              result = await target.loadLocked(village, claim, tx);
              expect(
                await manager.query(
                  'SELECT claim_id,evidence_version FROM knowledge_citation_head',
                ),
              ).toEqual([{ claim_id: claim.value, evidence_version: '1' }]);
              expect(f.work.manager(tx)).toBe(manager);
              expect(manager.queryRunner).toBe(runner);
              expect(runner?.connection).toBe(db.source);
              expect(
                await manager.query(
                  'SELECT pg_backend_pid() AS pid,txid_current()::text AS txid',
                ),
              ).toEqual(physical);
              counts = [normal.mock.calls.length, final.mock.calls.length];
            } finally {
              queries.mockRestore();
            }
          });
          if (mode === 'missing-pointer')
            await expect(operation).rejects.toBeInstanceOf(
              AuthorizationDeniedError,
            );
          else await operation;
          expect([normal.mock.calls.length, final.mock.calls.length]).toEqual(
            counts,
          );
        } finally {
          normal.mockRestore();
          final.mockRestore();
        }
        const iam = trace.indexOf(IAM_SHARED_LOCK),
          outerClaim = trace.findIndex((sql) =>
            sql.includes('FOR UPDATE OF c'),
          ),
          reuse = trace.indexOf('AUTHORITY_REUSE');
        expect(iam).toBeGreaterThanOrEqual(0);
        expect(outerClaim).toBeGreaterThan(iam);
        expect(reuse).toBeGreaterThan(outerClaim);
        expect(
          trace.filter((sql) => sql.includes('pg_advisory_xact_lock')),
        ).toEqual([IAM_SHARED_LOCK]);
        if (mode === 'explicit-pointer') {
          const reentrantClaim = trace.indexOf(
            'SELECT id FROM knowledge_claim WHERE id=$1 FOR UPDATE',
          );
          expect(reentrantClaim).toBeGreaterThan(reuse);
          expect(
            trace.indexOf(
              'SELECT evidence_version FROM knowledge_citation_head WHERE claim_id=$1 FOR UPDATE',
            ),
          ).toBeGreaterThan(reentrantClaim);
          expect(result).toEqual({
            status: 'current',
            villageId: village,
            target: {
              claimId: claim,
              meaningRevision: 7,
              evidenceVersion: 1,
              authorPrincipalId: SYNTHETIC_AUTHOR,
              materialEditorPrincipalIds: [SYNTHETIC_EDITOR, SYNTHETIC_AUTHOR],
            },
          });
        } else {
          expect(staged).toBe(true);
          expect(result).toEqual({ status: 'unavailable' });
        }
        expect(await snapshot()).toEqual(before);
        expect(await evidenceSnapshot()).toEqual(beforeEvidence);
      },
      20000,
    );
    it('explicitly initializes and resolves a retained revision that is neither highest nor latest inserted, through the owning manager/physical transaction', async () => {
      const f = fixture(),
        before = await snapshot();
      const compatible: CurrentMeaningDecisionProvider = f.provider;
      await f.work.run(async (tx) => {
        const manager = f.work.manager(tx),
          runner = manager.queryRunner;
        const physical = await manager.query(
          'SELECT pg_backend_pid() AS pid,txid_current()::text AS txid',
        );
        expect(physical[0].pid).toBeGreaterThan(0);
        expect(physical[0].txid).toMatch(/^\d+$/);
        expect(runner?.manager).toBe(manager);
        expect(runner?.connection).toBe(db.source);
        await f.provider.initialize(village, claim, 7, tx);
        expect(
          await manager.findBy(KnowledgeCurrentMeaningEntity, {
            claimId: claim.value,
          }),
        ).toEqual([{ claimId: claim.value, meaningRevision: '7' }]);
        expect(await compatible.resolveLocked(village, claim, tx)).toEqual({
          status: 'current',
          meaningRevision: 7,
        });
        expect(f.work.manager(tx)).toBe(manager);
        expect(f.work.manager(tx).queryRunner).toBe(runner);
        expect(
          await manager.query(
            'SELECT pg_backend_pid() AS pid,txid_current()::text AS txid',
          ),
        ).toEqual(physical);
        expect(await snapshot()).toEqual(before);
      });
      const after = await snapshot();
      expect(after.pointers).toEqual([
        { claim_id: claim.value, meaning_revision: '7' },
      ]);
      expect({ ...after, pointers: [] }).toEqual(before);
    }, 15000);
    it('missing pointer fails closed despite retained revisions; resolver never creates a backfill', async () => {
      const f = fixture(),
        before = await snapshot();
      let result;
      await expect(
        f.work.run(async (tx) => {
          result = await f.provider.resolveLocked(village, claim, tx);
        }),
      ).rejects.toBeInstanceOf(AuthorizationDeniedError);
      expect(result).toEqual({ status: 'unavailable' });
      expect(await snapshot()).toEqual(before);
      expect(await db.source.runMigrations()).toEqual([]);
      expect(await snapshot()).toEqual(before);
    }, 15000);
    it('advances only using an explicit expected-current CAS, preserving all immutable history', async () => {
      const f = fixture();
      await f.work.run((tx) => f.provider.initialize(village, claim, 7, tx));
      const before = await snapshot();
      await f.work.run((tx) => f.provider.advance(village, claim, 7, 2, tx));
      const after = await snapshot();
      expect(after.pointers).toEqual([
        { claim_id: claim.value, meaning_revision: '2' },
      ]);
      expect({ ...after, pointers: before.pointers }).toEqual(before);
      await expect(
        f.work.run((tx) => f.provider.advance(village, claim, 7, 13, tx)),
      ).rejects.toEqual(new CurrentMeaningPersistenceError('conflict'));
      expect(await snapshot()).toEqual(after);
    }, 15000);
    it('retains the exact safe positive MAX_SAFE_INTEGER revision without allocation or unsafe arithmetic', async () => {
      const f = fixture(),
        repo = new TypeOrmKnowledgeRepository(f.work);
      await f.work.run(async (tx) => {
        await repo.insertRevision(revision(Number.MAX_SAFE_INTEGER), tx);
        await f.provider.initialize(
          village,
          claim,
          Number.MAX_SAFE_INTEGER,
          tx,
        );
        expect(await f.provider.resolveLocked(village, claim, tx)).toEqual({
          status: 'current',
          meaningRevision: Number.MAX_SAFE_INTEGER,
        });
      });
      expect((await snapshot()).pointers).toEqual([
        {
          claim_id: claim.value,
          meaning_revision: String(Number.MAX_SAFE_INTEGER),
        },
      ]);
    }, 15000);
    it('keeps shared-Village pointer writes blocked rather than approving a cross-Village admission contract', async () => {
      const f = fixture(),
        repo = new TypeOrmKnowledgeRepository(f.work),
        shared = KnowledgeClaimId.from('synthetic:shared');
      await f.work.run((tx) =>
        repo.insertClaim(
          {
            ...revision(7),
            revision: KnowledgeRevision.create({
              claimId: shared,
              meaningRevision: 7,
              statement: KnowledgeStatement.from('Synthetic shared meaning'),
            }),
            villages: [village, VillageId.from('synthetic:v2')],
          },
          tx,
        ),
      );
      const before = await snapshot();
      await expect(
        f.work.run((tx) => f.provider.initialize(village, shared, 7, tx)),
      ).rejects.toEqual(new CurrentMeaningPersistenceError('unavailable'));
      expect(await snapshot()).toEqual(before);
    }, 15000);
    it('empty pointer migration reversal and reapplication preserve existing retained history and do not backfill', async () => {
      const before = await snapshot();
      await db.source.undoLastMigration({ transaction: 'all' });
      expect(
        await db.source.query(
          "SELECT to_regclass('knowledge_current_meaning') AS name",
        ),
      ).toEqual([{ name: null }]);
      const applied = await db.source.runMigrations({ transaction: 'all' });
      expect(applied.map((x) => x.name)).toEqual([
        'KnowledgeCurrentMeaning1795700000000',
      ]);
      expect(await snapshot()).toEqual(before);
      expect(await db.source.runMigrations()).toEqual([]);
    }, 15000);
    it('documents synthetic ABA: expected 7 can match again after explicit 7 -> 2 -> 7 transitions', async () => {
      const f = fixture();
      await f.work.run((tx) => f.provider.initialize(village, claim, 7, tx));
      const before = await snapshot();
      await f.work.run((tx) => f.provider.advance(village, claim, 7, 2, tx));
      expect((await snapshot()).pointers).toEqual([
        { claim_id: claim.value, meaning_revision: '2' },
      ]);
      await f.work.run((tx) => f.provider.advance(village, claim, 2, 7, tx));
      expect(await snapshot()).toEqual(before);
      // An expected revision value alone cannot detect the intervening roundtrip.
      // This records PROPOSED fixture behavior, not an accepted restoration rule.
      await f.work.run((tx) => f.provider.advance(village, claim, 7, 13, tx));
      const after = await snapshot();
      expect(after.pointers).toEqual([
        { claim_id: claim.value, meaning_revision: '13' },
      ]);
      expect({ ...after, pointers: before.pointers }).toEqual(before);
    }, 15000);
    it('rejects a direct PostgreSQL no-op pointer UPDATE independently of application validation', async () => {
      const f = fixture();
      await f.work.run((tx) => f.provider.initialize(village, claim, 7, tx));
      const before = await snapshot();
      await expect(
        db.source.transaction((m) =>
          m.query(
            'UPDATE knowledge_current_meaning SET meaning_revision=meaning_revision WHERE claim_id=$1',
            [claim.value],
          ),
        ),
      ).rejects.toThrow('Invalid current meaning transition');
      expect(await snapshot()).toEqual(before);
    }, 15000);
    it('database enforces exact composite revision FK and one pointer per claim', async () => {
      const before = await snapshot();
      await expect(
        db.source.transaction((m) =>
          m.query('INSERT INTO knowledge_current_meaning VALUES($1,$2)', [
            claim.value,
            77,
          ]),
        ),
      ).rejects.toMatchObject({
        driverError: {
          code: '23503',
          constraint: 'fk_current_meaning_revision',
        },
      });
      const f = fixture();
      await f.work.run((tx) => f.provider.initialize(village, claim, 7, tx));
      const initialized = await snapshot();
      await expect(
        f.work.run((tx) => f.provider.initialize(village, claim, 13, tx)),
      ).rejects.toEqual(new CurrentMeaningPersistenceError('conflict'));
      expect(await snapshot()).toEqual(initialized);
      expect(initialized.revisions).toEqual(before.revisions);
    }, 15000);
    it.each([0, -1, Number.MAX_SAFE_INTEGER + 1])(
      'database rejects unsafe revision %p independently of adapter validation',
      async (number) => {
        await expect(
          db.source.transaction((m) =>
            m.query('INSERT INTO knowledge_current_meaning VALUES($1,$2)', [
              claim.value,
              number,
            ]),
          ),
        ).rejects.toMatchObject({ driverError: { code: '23514' } });
        expect((await snapshot()).pointers).toEqual([]);
      },
      15000,
    );
    it.each([
      'wrong-village',
      'missing-claim',
      'absent-authority',
      'denied-authority',
    ] as const)(
      'fails closed before pointer writes: %s',
      async (mode) => {
        const f = fixture(),
          before = await snapshot();
        if (mode === 'denied-authority') f.state.allowed = false;
        const provider =
          mode === 'absent-authority'
            ? new TypeOrmKnowledgeCurrentMeaning(f.work)
            : f.provider;
        await expect(
          f.work.run((tx) =>
            provider.initialize(
              mode === 'wrong-village'
                ? VillageId.from('synthetic:v2')
                : village,
              mode === 'missing-claim'
                ? KnowledgeClaimId.from('synthetic:absent')
                : claim,
              7,
              tx,
            ),
          ),
        ).rejects.toEqual(new CurrentMeaningPersistenceError('unavailable'));
        expect(await snapshot()).toEqual(before);
      },
      15000,
    );
    it('rolls back a staged actual revision and caught pointer FK failure in the same physical unit', async () => {
      const f = fixture(),
        repo = new TypeOrmKnowledgeRepository(f.work),
        before = await snapshot();
      let staged = false,
        failure: unknown;
      await expect(
        f.work.run(async (tx) => {
          await repo.insertRevision(revision(17), tx);
          expect(
            await f.work
              .manager(tx)
              .query(
                'SELECT meaning_revision FROM knowledge_revision WHERE claim_id=$1 AND meaning_revision=17',
                [claim.value],
              ),
          ).toEqual([{ meaning_revision: '17' }]);
          staged = true;
          try {
            await f.provider.initialize(village, claim, 77, tx);
          } catch (error) {
            failure = error;
          }
        }),
      ).rejects.toBeInstanceOf(AuthorizationDeniedError);
      expect(staged).toBe(true);
      expect(failure).toEqual(
        new CurrentMeaningPersistenceError('unavailable'),
      );
      expect(await snapshot()).toEqual(before);
    }, 15000);
    it('a caught logical CAS conflict poisons an otherwise live PostgreSQL transaction and rolls back a staged revision', async () => {
      const f = fixture(),
        repo = new TypeOrmKnowledgeRepository(f.work);
      await f.work.run((tx) => f.provider.initialize(village, claim, 7, tx));
      const before = await snapshot();
      let failure: unknown;
      await expect(
        f.work.run(async (tx) => {
          await repo.insertRevision(revision(17), tx);
          try {
            await f.provider.advance(village, claim, 2, 13, tx);
          } catch (error) {
            failure = error;
          }
          expect(await f.work.manager(tx).query('SELECT 1 AS live')).toEqual([
            { live: 1 },
          ]);
        }),
      ).rejects.toBeInstanceOf(AuthorizationDeniedError);
      expect(failure).toEqual(new CurrentMeaningPersistenceError('conflict'));
      expect(await snapshot()).toEqual(before);
    }, 15000);
    it('final synthetic authority revocation rolls back an already staged pointer', async () => {
      const f = fixture(),
        before = await snapshot();
      let staged = false;
      await expect(
        f.work.run(async (tx) => {
          await f.provider.initialize(village, claim, 7, tx);
          expect(
            await f.work
              .manager(tx)
              .query('SELECT * FROM knowledge_current_meaning'),
          ).toHaveLength(1);
          staged = true;
          f.work.register(tx, async () => {
            f.state.valid = false;
          });
        }),
      ).rejects.toEqual(new CurrentMeaningPersistenceError('unavailable'));
      expect(staged).toBe(true);
      expect(f.authority.recheck).toHaveBeenCalled();
      expect(await snapshot()).toEqual(before);
    }, 15000);
    it('rolls back staged revision and pointer when final authority swallows an owning-manager SQL error and returns true', async () => {
      const f = fixture();
      await f.work.run((tx) => f.provider.initialize(village, claim, 7, tx));
      const before = await snapshot();
      const phases: string[] = [];
      let sqlFailure: unknown;
      let staged = false;
      let owningManager: ReturnType<IdentityUnitOfWork['manager']>;
      let physical: unknown;
      f.authority.recheck = async (_request, tx) => {
        phases.push('final-authorization');
        const manager = f.work.manager(tx);
        expect(manager).toBe(owningManager);
        expect(
          await manager.query(
            'SELECT pg_backend_pid() AS pid,txid_current()::text AS txid',
          ),
        ).toEqual(physical);
        try {
          await manager.query('SELECT 1 / 0');
        } catch (error) {
          sqlFailure = error;
        }
        phases.push('swallowed-sql-return-true');
        return true;
      };
      // Capture rejection separately: assertion failures must not satisfy the
      // expected sanitized persistence error or the explicit phase evidence.
      let failure: unknown;
      try {
        await f.work.run(async (tx) => {
          owningManager = f.work.manager(tx);
          physical = await owningManager.query(
            'SELECT pg_backend_pid() AS pid,txid_current()::text AS txid',
          );
          await new TypeOrmKnowledgeRepository(f.work).insertRevision(
            revision(17),
            tx,
          );
          await f.provider.advance(village, claim, 7, 17, tx);
          expect(
            await owningManager.query(
              'SELECT meaning_revision FROM knowledge_revision WHERE claim_id=$1 AND meaning_revision=17',
              [claim.value],
            ),
          ).toEqual([{ meaning_revision: '17' }]);
          expect(
            await owningManager.query(
              'SELECT * FROM knowledge_current_meaning',
            ),
          ).toEqual([{ claim_id: claim.value, meaning_revision: '17' }]);
          staged = true;
          phases.push('writes-staged');
          f.work.register(tx, async () => {
            phases.push('participation');
          });
        });
      } catch (error) {
        failure = error;
      }
      expect(staged).toBe(true);
      expect(phases).toEqual([
        'writes-staged',
        'participation',
        'final-authorization',
        'swallowed-sql-return-true',
      ]);
      expect(sqlFailure).toMatchObject({ driverError: { code: '22012' } });
      expect(failure).toEqual(
        new CurrentMeaningPersistenceError('unavailable'),
      );
      expect(await snapshot()).toEqual(before);
    }, 15000);
    it('rejects foreign/inactive handles with no pointer or history mutation', async () => {
      const f = fixture(),
        other = new IdentityUnitOfWork(db.source),
        before = await snapshot();
      let stale!: TransactionContext;
      await f.work.run(async (tx) => {
        stale = tx;
      });
      expect(await f.provider.resolveLocked(village, claim, stale)).toEqual({
        status: 'unavailable',
      });
      await other.run(async (tx) => {
        expect(await f.provider.resolveLocked(village, claim, tx)).toEqual({
          status: 'unavailable',
        });
      });
      expect(await snapshot()).toEqual(before);
    }, 15000);
    it('concurrent independent connections serialize the claim and only one same-expected CAS succeeds', async () => {
      const a = fixture(),
        b = fixture();
      await a.work.run((tx) => a.provider.initialize(village, claim, 7, tx));
      const before = await snapshot();
      const held = barrier<number>(),
        release = barrier<void>(),
        started = barrier<number>();
      let loserResult: unknown;
      const winner = a.work.run(async (tx) => {
        const [r] = await a.work
          .manager(tx)
          .query('SELECT pg_backend_pid() AS pid');
        await a.provider.advance(village, claim, 7, 13, tx);
        held.resolve(r.pid);
        await bounded(release.promise, 8000);
      });
      const winnerOutcome = winner.then(
        () => ({ committed: true }),
        (error) => ({ committed: false, error }),
      );
      let waiterOutcome: Promise<unknown> | undefined;
      try {
        const holder = await bounded(held.promise);
        const waiter = b.work.run(async (tx) => {
          const m = b.work.manager(tx);
          await m.query("SET LOCAL lock_timeout TO '5s'");
          const [r] = await m.query('SELECT pg_backend_pid() AS pid');
          started.resolve(r.pid);
          try {
            await b.provider.advance(village, claim, 7, 2, tx);
          } catch (error) {
            loserResult = error;
          }
        });
        waiterOutcome = waiter.then(
          () => ({ committed: true }),
          (error) => ({ committed: false, error }),
        );
        const pid = await bounded(started.promise);
        expect(pid).not.toBe(holder);
        const deadline = Date.now() + 2500;
        let blocked = false;
        while (Date.now() < deadline) {
          const [r] = await db.source.query(
            'SELECT $1::int=ANY(pg_blocking_pids($2::int)) AS blocked',
            [holder, pid],
          );
          if (r.blocked) {
            blocked = true;
            break;
          }
          await new Promise<void>((yes) => setImmediate(yes));
        }
        expect(blocked).toBe(true);
        release.resolve();
        expect(await winnerOutcome).toEqual({ committed: true });
        expect(await waiterOutcome).toEqual({
          committed: false,
          error: expect.any(AuthorizationDeniedError),
        });
        expect(loserResult).toEqual(
          new CurrentMeaningPersistenceError('conflict'),
        );
      } finally {
        release.resolve();
        await Promise.allSettled([
          winnerOutcome,
          ...(waiterOutcome ? [waiterOutcome] : []),
        ]);
      }
      const after = await snapshot();
      expect(after.pointers).toEqual([
        { claim_id: claim.value, meaning_revision: '13' },
      ]);
      expect({ ...after, pointers: before.pointers }).toEqual(before);
      await a.work.run(async (tx) => {
        expect(await a.provider.resolveLocked(village, claim, tx)).toEqual({
          status: 'current',
          meaningRevision: 13,
        });
      });
    }, 20000);
    it('protects pointer identity/removal and retained history; populated migration down refuses deletion', async () => {
      const f = fixture();
      await f.work.run((tx) => f.provider.initialize(village, claim, 7, tx));
      const before = await snapshot();
      for (const sql of [
        'DELETE FROM knowledge_current_meaning',
        'TRUNCATE knowledge_current_meaning',
        "UPDATE knowledge_current_meaning SET claim_id='synthetic:other'",
        'UPDATE knowledge_revision SET meaning_revision=99',
      ])
        await expect(
          db.source.transaction((m) => m.query(sql)),
        ).rejects.toThrow();
      await expect(
        db.source.transaction((m) =>
          new KnowledgeCurrentMeaning1795700000000().down(m.queryRunner!),
        ),
      ).rejects.toThrow('Refusing populated');
      expect(await snapshot()).toEqual(before);
      expect(await db.source.runMigrations()).toEqual([]);
    }, 15000);
  },
);
