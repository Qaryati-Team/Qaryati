import {
  KnowledgeProductionDatabase,
  knowledgeDatabaseEnabled,
  seedKnowledgeParents,
  SYNTHETIC_AUTHOR,
} from './support/knowledge-production-database';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import { TypeOrmKnowledgeRepository } from '../src/modules/knowledge/infrastructure/persistence/typeorm-knowledge.repository';
import { TypeOrmKnowledgeClaimLock } from '../src/modules/knowledge/infrastructure/persistence/typeorm-knowledge-claim-lock';
import {
  KnowledgeClaimId,
  KnowledgeRevision,
  KnowledgeStatement,
} from '../src/modules/knowledge/domain';
import { VillageId } from '../src/modules/village/domain';
import type { TransactionContext } from '../src/common/application/security-context';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
const a = KnowledgeClaimId.from('synthetic:a'),
  b = KnowledgeClaimId.from('synthetic:b');
const enabled = knowledgeDatabaseEnabled(process.env);
(enabled ? describe : describe.skip)(
  'Actual production Knowledge claim-row locking in disposable PostgreSQL',
  () => {
    let db: KnowledgeProductionDatabase,
      work: IdentityUnitOfWork,
      lock: TypeOrmKnowledgeClaimLock,
      repository: TypeOrmKnowledgeRepository;
    beforeEach(async () => {
      db = new KnowledgeProductionDatabase(process.env);
      await db.start();
      await seedKnowledgeParents(db.source);
      work = new IdentityUnitOfWork(db.source);
      lock = new TypeOrmKnowledgeClaimLock(work);
      repository = new TypeOrmKnowledgeRepository(work);
      await work.run(async (tx) => {
        for (const claimId of [a, b])
          await repository.insertClaim(
            {
              revision: KnowledgeRevision.create({
                claimId,
                meaningRevision: 7,
                statement: KnowledgeStatement.from(
                  'Synthetic structural meaning',
                ),
              }),
              editorPrincipalId: SYNTHETIC_AUTHOR,
              reason: 'Synthetic setup, not admission',
              villages: [VillageId.from('synthetic:v1')],
            },
            tx,
          );
      });
    }, 20000);
    afterEach(async () => {
      if (db) await db.close();
    });

    async function waitUntilBlocked(holder: number, waiter: number) {
      const deadline = Date.now() + 3000;
      while (Date.now() < deadline) {
        const rows: { blocked: boolean }[] = await db.source.query(
          'SELECT $1::int = ANY(pg_blocking_pids($2::int)) AS blocked',
          [holder, waiter],
        );
        if (rows[0].blocked) return;
      }
      throw new Error(
        'Expected own test backend lock contention was not observed.',
      );
    }
    async function contention(
      rollback: boolean,
      first: readonly KnowledgeClaimId[] = [a],
      second: readonly KnowledgeClaimId[] = [a],
    ) {
      const held = deferred<number>(),
        release = deferred<void>(),
        started = deferred<number>();
      let acquired = false;
      const holder = work.run(async (tx) => {
        const rows: { pid: number }[] = await work
          .manager(tx)
          .query('SELECT pg_backend_pid() AS pid');
        await lock.acquire(first, tx);
        held.resolve(rows[0].pid);
        await release.promise;
        if (rollback) throw new Error('Synthetic owner rollback.');
      });
      const holderOutcome = holder.then(
        () => 'committed',
        (error) => {
          held.reject(error);
          return 'rolled-back';
        },
      );
      let waiterOutcome: Promise<string> | undefined;
      try {
        const holderPid = await held.promise;
        const waiter = work.run(async (tx) => {
          const rows: { pid: number }[] = await work
            .manager(tx)
            .query('SELECT pg_backend_pid() AS pid');
          started.resolve(rows[0].pid);
          await new TypeOrmKnowledgeClaimLock(work).acquire(second, tx);
          acquired = true;
        });
        waiterOutcome = waiter.then(
          () => 'committed',
          (error) => {
            started.reject(error);
            return 'failed';
          },
        );
        const waiterPid = await started.promise;
        expect(waiterPid).not.toBe(holderPid);
        await waitUntilBlocked(holderPid, waiterPid);
        expect(acquired).toBe(false);
        release.resolve();
        expect(await holderOutcome).toBe(
          rollback ? 'rolled-back' : 'committed',
        );
        expect(await waiterOutcome).toBe('committed');
        expect(acquired).toBe(true);
      } finally {
        release.resolve();
        await Promise.allSettled([
          holderOutcome,
          ...(waiterOutcome ? [waiterOutcome] : []),
        ]);
      }
    }
    it('blocks a second independent connection and releases after commit', async () => {
      await contention(false);
    }, 15000);
    it('releases the actual row lock after rollback', async () => {
      await contention(true);
    }, 15000);
    it('sorts reverse multi-claim batches consistently without a claim-order cycle', async () => {
      await contention(false, [b, a], [a, b]);
    }, 15000);
    it('does not block an independent claim while another claim is held', async () => {
      const held = deferred<void>(),
        release = deferred<void>();
      const holder = work.run(async (tx) => {
        await lock.acquire([a], tx);
        held.resolve();
        await release.promise;
      });
      const observed = holder.catch((error) => {
        held.reject(error);
        throw error;
      });
      try {
        await held.promise;
        await work.run((tx) => lock.acquire([b], tx));
      } finally {
        release.resolve();
        await observed;
      }
    });
    it('uses the actual transaction manager/runner and returns no claim metadata', async () => {
      await work.run(async (tx) => {
        const manager = work.manager(tx),
          runner = manager.queryRunner;
        const before = await manager.query('SELECT pg_backend_pid() AS pid');
        const spy = jest.spyOn(manager, 'query');
        try {
          expect(await lock.acquire([a], tx)).toBeUndefined();
          expect(spy).toHaveBeenCalledWith(
            'SELECT id FROM knowledge_claim WHERE id=$1 FOR UPDATE',
            [a.value],
          );
          expect(work.manager(tx)).toBe(manager);
          expect(manager.queryRunner).toBe(runner);
          expect(await manager.query('SELECT pg_backend_pid() AS pid')).toEqual(
            before,
          );
        } finally {
          spy.mockRestore();
        }
      });
    });
    it('a caught missing-claim failure poisons and rolls back staged actual revision rows', async () => {
      await expect(
        work.run(async (tx) => {
          await lock.acquire([a], tx);
          await repository.insertRevision(
            {
              revision: KnowledgeRevision.create({
                claimId: a,
                meaningRevision: 8,
                statement: KnowledgeStatement.from('Synthetic staged revision'),
              }),
              editorPrincipalId: SYNTHETIC_AUTHOR,
              reason: 'Synthetic rollback exercise',
            },
            tx,
          );
          try {
            await lock.acquire(
              [KnowledgeClaimId.from('synthetic:z-missing')],
              tx,
            );
          } catch {
            /* ignored bounded error cannot permit commit */
          }
        }),
      ).rejects.toThrow();
      expect(
        await db.source.query(
          'SELECT count(*) FROM knowledge_revision WHERE meaning_revision=8',
        ),
      ).toEqual([{ count: '0' }]);
      await work.run((tx) => lock.acquire([a], tx));
    });
    it('rejects reverse incremental order even through another primitive instance', async () => {
      await expect(
        work.run(async (tx) => {
          await lock.acquire([b], tx);
          try {
            await new TypeOrmKnowledgeClaimLock(work).acquire([a], tx);
          } catch {
            /* still denied */
          }
        }),
      ).rejects.toThrow();
      await work.run((tx) => lock.acquire([a, b], tx));
    });
    it('rejects closed, fabricated and other UnitOfWork handles without exposing target existence', async () => {
      let closed!: TransactionContext;
      await work.run(async (tx) => {
        closed = tx;
      });
      for (const tx of [closed, {} as TransactionContext])
        await expect(lock.acquire([a], tx)).rejects.toThrow(
          'Knowledge claim lock unavailable.',
        );
      const other = new IdentityUnitOfWork(db.source);
      await other.run(async (tx) => {
        await expect(lock.acquire([a], tx)).rejects.toThrow(
          'Knowledge claim lock unavailable.',
        );
      });
    });
    it('rejects an inactive real runner and prevents an ignored error from committing', async () => {
      await expect(
        work.run(async (tx) => {
          await work.manager(tx).queryRunner!.rollbackTransaction();
          try {
            await lock.acquire([a], tx);
          } catch {
            /* owning context denied */
          }
        }),
      ).rejects.toThrow();
    });
    it('lock timeout is bounded, poisons a caught failure and releases after owner ends', async () => {
      const held = deferred<void>(),
        release = deferred<void>();
      const holder = work.run(async (tx) => {
        await lock.acquire([a], tx);
        held.resolve();
        await release.promise;
      });
      const holderOutcome = holder.catch((error) => {
        held.reject(error);
        throw error;
      });
      try {
        await held.promise;
        await expect(
          work.run(async (tx) => {
            await work.manager(tx).query("SET LOCAL lock_timeout TO '300ms'");
            try {
              await lock.acquire([a], tx);
            } catch {
              /* safe error swallowed */
            }
          }),
        ).rejects.toThrow();
      } finally {
        release.resolve();
        await holderOutcome;
      }
      await work.run((tx) => lock.acquire([a], tx));
    }, 15000);
    it('does not select a current meaning, change numbering or alter insertRevision behavior', async () => {
      await work.run(async (tx) => {
        await lock.acquire([a], tx);
        await repository.insertRevision(
          {
            revision: KnowledgeRevision.create({
              claimId: a,
              meaningRevision: 3,
              statement: KnowledgeStatement.from(
                'Synthetic supplied archival value',
              ),
            }),
            editorPrincipalId: SYNTHETIC_AUTHOR,
            reason: 'Supplied storage semantics unchanged',
          },
          tx,
        );
      });
      expect(
        await db.source.query(
          'SELECT meaning_revision FROM knowledge_revision WHERE claim_id=$1 ORDER BY meaning_revision',
          [a.value],
        ),
      ).toEqual([{ meaning_revision: '3' }, { meaning_revision: '7' }]);
    });
  },
);
