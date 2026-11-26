/** Storage/transaction composition ONLY, using merged production primitives.
 * Supplied revision numbers are not admitted/current meanings or an allocation
 * rule. Guards/principal/Citation Audit come from existing SYNTHETIC TEST doubles;
 * this is not KnowledgeAdmission, operational authority, D16 or production Audit.
 *
 * Coverage delta: citation-production already tests old-revision retention and
 * isolated CAS/Audit failures; claim-lock tests exclusion and revision rollback;
 * Knowledge storage tests supplied-number uniqueness. Pending PR #92 exercises
 * creation, not a supplied revision on an already attributed claim. Here both
 * real repositories commit/roll back together and preserve pre-existing history.
 */
import type { TransactionContext } from '../src/common/application/security-context';
import { AuthorizationDeniedError } from '../src/modules/identity/domain/authorization';
import {
  KnowledgeRevision,
  KnowledgeStatement,
} from '../src/modules/knowledge/domain';
import { TypeOrmKnowledgeRepository } from '../src/modules/knowledge/infrastructure/persistence/typeorm-knowledge.repository';
import { TypeOrmKnowledgeClaimLock } from '../src/modules/knowledge/infrastructure/persistence/typeorm-knowledge-claim-lock';
import { TypeOrmCitationEvidenceRepository } from '../src/modules/sources/infrastructure/persistence/typeorm-citation-evidence.repository';
import {
  CitationProductionDatabase,
  citationDatabaseEnabled,
  citationFixture,
  knowledgeTarget,
  appendInput,
} from './support/citation-production-database';
import {
  SYNTHETIC_AUTHOR,
  SYNTHETIC_EDITOR,
} from './support/knowledge-production-database';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
async function bounded<T>(
  promise: Promise<T>,
  milliseconds = 3000,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(
          () => reject(new Error('Synthetic coordination timeout.')),
          milliseconds,
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
const baselineEvent = 'synthetic:existing-evidence';
const enabled = citationDatabaseEnabled(process.env);
(enabled ? describe : describe.skip)(
  'Merged Knowledge/Citation cross-component storage on an existing claim; no admission contracts',
  () => {
    let db: CitationProductionDatabase;
    let f: ReturnType<typeof citationFixture>;
    let content: TypeOrmKnowledgeRepository;
    let lock: TypeOrmKnowledgeClaimLock;
    beforeEach(async () => {
      db = new CitationProductionDatabase(process.env);
      await db.start();
      await db.seed();
      f = citationFixture(db);
      content = new TypeOrmKnowledgeRepository(f.work);
      lock = new TypeOrmKnowledgeClaimLock(f.work);
      await f.work.run((tx) =>
        f.repository.appendKnowledge(
          knowledgeTarget(),
          appendInput(baselineEvent),
          f.principal,
          tx,
        ),
      );
      f.managers.clear();
    }, 20000);
    afterEach(async () => {
      if (db) await db.close();
    }, 10000);

    const supplied = (number: number) => ({
      revision: KnowledgeRevision.create({
        claimId: knowledgeTarget().claimId,
        meaningRevision: number,
        statement: KnowledgeStatement.from(
          `Synthetic supplied meaning ${number}`,
        ),
      }),
      editorPrincipalId: SYNTHETIC_EDITOR,
      reason: 'Synthetic storage composition, not material admission',
    });
    async function snapshot() {
      const claim = knowledgeTarget().claimId.value;
      return {
        claims: await db.source.query(
          'SELECT * FROM knowledge_claim WHERE id=$1',
          [claim],
        ),
        revisions: await db.source.query(
          'SELECT * FROM knowledge_revision WHERE claim_id=$1 ORDER BY meaning_revision',
          [claim],
        ),
        villages: await db.source.query(
          'SELECT * FROM knowledge_claim_village WHERE claim_id=$1 ORDER BY village_id',
          [claim],
        ),
        events: await db.source.query(
          'SELECT * FROM knowledge_citation_event WHERE claim_id=$1 ORDER BY evidence_version',
          [claim],
        ),
        heads: await db.source.query(
          'SELECT * FROM knowledge_citation_head WHERE claim_id=$1',
          [claim],
        ),
        audit: await db.source.query(
          'SELECT * FROM synthetic_knowledge_citation_audit ORDER BY event_id',
        ),
      };
    }
    async function assertStagedRevision(
      tx: TransactionContext,
      number: number,
    ) {
      expect(
        await f.work
          .manager(tx)
          .query(
            'SELECT meaning_revision,editor_principal_id FROM knowledge_revision WHERE claim_id=$1 AND meaning_revision=$2',
            [knowledgeTarget().claimId.value, number],
          ),
      ).toEqual([
        {
          meaning_revision: String(number),
          editor_principal_id: SYNTHETIC_EDITOR,
        },
      ]);
    }

    it('commits supplied revision and exact citation in one physical unit while an outside reader sees only old history', async () => {
      const before = await snapshot();
      await f.work.run(async (tx) => {
        const manager = f.work.manager(tx),
          runner = manager.queryRunner;
        expect(runner?.isTransactionActive).toBe(true);
        expect(runner?.manager).toBe(manager);
        expect(runner?.connection).toBe(db.source);
        const physical = await manager.query(
          'SELECT pg_backend_pid() AS pid,txid_current()::text AS txid',
        );
        expect(physical).toHaveLength(1);
        expect(physical[0].pid).toBeGreaterThan(0);
        expect(physical[0].txid).toMatch(/^\d+$/);
        const calls = jest.spyOn(f.work, 'manager');
        try {
          await lock.acquire([knowledgeTarget().claimId], tx);
          await content.insertRevision(supplied(13), tx);
          await assertStagedRevision(tx, 13);
          await f.repository.appendKnowledge(
            { ...knowledgeTarget(), meaningRevision: 13 },
            appendInput('synthetic:combined', 1, 'synthetic:source/b'),
            f.principal,
            tx,
          );
          expect(
            await manager.query(
              'SELECT event_id,claim_id,meaning_revision,evidence_version FROM knowledge_citation_event WHERE event_id=$1',
              ['synthetic:combined'],
            ),
          ).toEqual([
            {
              event_id: 'synthetic:combined',
              claim_id: knowledgeTarget().claimId.value,
              meaning_revision: '13',
              evidence_version: '2',
            },
          ]);
          expect(
            await manager.query(
              'SELECT claim_id,evidence_version FROM knowledge_citation_head WHERE claim_id=$1',
              [knowledgeTarget().claimId.value],
            ),
          ).toEqual([
            {
              claim_id: knowledgeTarget().claimId.value,
              evidence_version: '2',
            },
          ]);
          expect(
            await manager.query(
              'SELECT * FROM synthetic_knowledge_citation_audit WHERE event_id=$1',
              ['synthetic:combined'],
            ),
          ).toEqual([
            { event_id: 'synthetic:combined', actor_id: SYNTHETIC_AUTHOR },
          ]);
          expect(
            await manager.query(
              'SELECT pg_backend_pid() AS pid,txid_current()::text AS txid',
            ),
          ).toEqual(physical);
          expect(calls.mock.results.length).toBeGreaterThan(3);
          expect(
            calls.mock.results.every(
              (r) => r.type === 'return' && r.value === manager,
            ),
          ).toBe(true);
          expect(f.managers).toEqual(new Set([manager]));
          expect(f.work.manager(tx).queryRunner).toBe(runner);
          // Separate pooled connection cannot observe staged revision/event/head
          // or Audit rows even though all are visible to the owning manager.
          expect(await snapshot()).toEqual(before);
        } finally {
          calls.mockRestore();
        }
      });
      const after = await snapshot();
      expect(after.claims).toEqual(before.claims);
      expect(after.villages).toEqual(before.villages);
      expect(
        after.revisions.filter(
          (r: { meaning_revision: string }) => r.meaning_revision === '7',
        ),
      ).toEqual(before.revisions);
      expect(after.revisions).toHaveLength(2);
      expect(after.revisions[1]).toMatchObject({
        meaning_revision: '13',
        editor_principal_id: SYNTHETIC_EDITOR,
      });
      expect(after.events[0]).toEqual(before.events[0]);
      expect(after.events[1]).toMatchObject({
        meaning_revision: '13',
        evidence_version: '2',
        source_id: 'synthetic:source/b',
        actor_id: SYNTHETIC_AUTHOR,
      });
      expect(after.heads[0].evidence_version).toBe('2');
      expect(after.audit).toHaveLength(2);
      expect(
        after.audit.filter(
          (r: { event_id: string }) => r.event_id === baselineEvent,
        ),
      ).toEqual(before.audit);
    }, 15000);

    it.each([
      'stale Citation CAS',
      'mandatory synthetic Citation Audit',
    ] as const)(
      'rolls back a successfully staged revision after caught %s failure, preserving all committed history',
      async (failure) => {
        const before = await snapshot();
        let auditReached = false;
        let revisionStaged = false;
        let caughtError: unknown;
        let liveAfterFailure: unknown;
        const audit = {
          ...f.audit,
          appendKnowledge: async (
            ...args: Parameters<typeof f.audit.appendKnowledge>
          ) => {
            await f.audit.appendKnowledge(...args);
            const rows = await f.work
              .manager(args[2])
              .query(
                'SELECT event_id FROM synthetic_knowledge_citation_audit WHERE event_id=$1',
                [args[1].eventId],
              );
            expect(rows).toEqual([{ event_id: 'synthetic:rejected' }]);
            auditReached = true;
            throw new Error('Synthetic mandatory Audit participant failure.');
          },
        };
        const evidence =
          failure === 'stale Citation CAS'
            ? f.repository
            : new TypeOrmCitationEvidenceRepository(f.work, f.guards, audit);
        await expect(
          f.work.run(async (tx) => {
            await lock.acquire([knowledgeTarget().claimId], tx);
            await content.insertRevision(supplied(13), tx);
            await assertStagedRevision(tx, 13);
            revisionStaged = true;
            try {
              await evidence.appendKnowledge(
                { ...knowledgeTarget(), meaningRevision: 13 },
                appendInput(
                  'synthetic:rejected',
                  failure === 'stale Citation CAS' ? 0 : 1,
                  'synthetic:source/b',
                ),
                f.principal,
                tx,
              );
            } catch (error) {
              caughtError = error;
            }
            // Neither failure requires PostgreSQL to be aborted. The rollback-only
            // flag, not merely an uncaught SQL exception, MUST prevent commit.
            liveAfterFailure = await f.work
              .manager(tx)
              .query('SELECT 1 AS live');
          }),
        ).rejects.toBeInstanceOf(AuthorizationDeniedError);
        // Outside the callback: an early SQL/assertion failure must not satisfy
        // the rejection assertion or masquerade as reaching the intended path.
        expect(revisionStaged).toBe(true);
        expect(caughtError).toMatchObject({
          code: failure === 'stale Citation CAS' ? 'conflict' : 'unavailable',
        });
        expect(liveAfterFailure).toEqual([{ live: 1 }]);
        expect(auditReached).toBe(
          failure === 'mandatory synthetic Citation Audit',
        );
        expect(await snapshot()).toEqual(before);
      },
      15000,
    );

    it('rolls back a staged Citation/head/Audit when subsequent supplied revision uniqueness fails and is caught', async () => {
      const before = await snapshot();
      let evidenceStaged = false;
      let caughtError: unknown;
      await expect(
        f.work.run(async (tx) => {
          await lock.acquire([knowledgeTarget().claimId], tx);
          await f.repository.appendKnowledge(
            knowledgeTarget(),
            appendInput('synthetic:rollback-existing', 1),
            f.principal,
            tx,
          );
          expect(
            await f.work
              .manager(tx)
              .query(
                'SELECT event_id FROM synthetic_knowledge_citation_audit WHERE event_id=$1',
                ['synthetic:rollback-existing'],
              ),
          ).toHaveLength(1);
          evidenceStaged = true;
          try {
            await content.insertRevision(supplied(7), tx);
          } catch (error) {
            caughtError = error;
          }
        }),
      ).rejects.toBeInstanceOf(AuthorizationDeniedError);
      expect(evidenceStaged).toBe(true);
      expect(caughtError).toMatchObject({ code: 'conflict' });
      expect(await snapshot()).toEqual(before);
    }, 15000);

    it('rolls back the waiting writer supplied revision after a serialized evidence-head conflict', async () => {
      const before = await snapshot(),
        second = citationFixture(db);
      const secondContent = new TypeOrmKnowledgeRepository(second.work);
      const secondLock = new TypeOrmKnowledgeClaimLock(second.work);
      const held = deferred<number>(),
        release = deferred<void>(),
        started = deferred<number>();
      let conflictError: unknown;
      // Numbers 13/17 are supplied storage values, NOT allocated current versions.
      const winner = f.work.run(async (tx) => {
        const [connection] = await f.work
          .manager(tx)
          .query('SELECT pg_backend_pid() AS pid');
        await lock.acquire([knowledgeTarget().claimId], tx);
        await content.insertRevision(supplied(13), tx);
        await f.repository.appendKnowledge(
          { ...knowledgeTarget(), meaningRevision: 13 },
          appendInput('synthetic:winner', 1),
          f.principal,
          tx,
        );
        held.resolve(connection.pid);
        await bounded(release.promise, 8000);
      });
      const winnerOutcome = winner.then(
        () => ({ status: 'committed' as const }),
        (error) => {
          held.reject(error);
          return { status: 'failed' as const, error };
        },
      );
      let waiterOutcome: Promise<unknown> | undefined;
      try {
        const holderPid = await bounded(held.promise);
        const waiter = second.work.run(async (tx) => {
          const manager = second.work.manager(tx);
          const [connection] = await manager.query(
            'SELECT pg_backend_pid() AS pid',
          );
          await manager.query("SET LOCAL lock_timeout TO '4s'");
          const [observed] = await manager.query(
            'SELECT evidence_version FROM knowledge_citation_head WHERE claim_id=$1',
            [knowledgeTarget().claimId.value],
          );
          expect(observed.evidence_version).toBe('1');
          started.resolve(connection.pid);
          await secondLock.acquire([knowledgeTarget().claimId], tx);
          await secondContent.insertRevision(supplied(17), tx);
          expect(
            await manager.query(
              'SELECT meaning_revision FROM knowledge_revision WHERE claim_id=$1 AND meaning_revision=17',
              [knowledgeTarget().claimId.value],
            ),
          ).toEqual([{ meaning_revision: '17' }]);
          try {
            await second.repository.appendKnowledge(
              { ...knowledgeTarget(), meaningRevision: 17 },
              appendInput('synthetic:loser', Number(observed.evidence_version)),
              second.principal,
              tx,
            );
          } catch (error) {
            conflictError = error;
          }
        });
        waiterOutcome = waiter.then(
          () => ({ status: 'committed' as const }),
          (error) => {
            started.reject(error);
            return { status: 'failed' as const, error };
          },
        );
        const waiterPid = await bounded(started.promise);
        expect(waiterPid).not.toBe(holderPid);
        const deadline = Date.now() + 2500;
        let blocked = false;
        while (Date.now() < deadline) {
          const [row] = await db.source.query(
            'SELECT $1::int = ANY(pg_blocking_pids($2::int)) AS blocked',
            [holderPid, waiterPid],
          );
          if (row.blocked) {
            blocked = true;
            break;
          }
          await new Promise<void>((resolve) => setImmediate(resolve));
        }
        expect(blocked).toBe(true);
        release.resolve();
        expect(await winnerOutcome).toEqual({ status: 'committed' });
        expect(await waiterOutcome).toEqual({
          status: 'failed',
          error: expect.any(AuthorizationDeniedError),
        });
        expect(conflictError).toMatchObject({ code: 'conflict' });
      } finally {
        release.resolve();
        await Promise.allSettled([
          winnerOutcome,
          ...(waiterOutcome ? [waiterOutcome] : []),
        ]);
      }
      const after = await snapshot();
      expect(after.claims).toEqual(before.claims);
      expect(after.villages).toEqual(before.villages);
      expect(
        after.revisions.filter(
          (r: { meaning_revision: string }) => r.meaning_revision === '7',
        ),
      ).toEqual(before.revisions);
      expect(
        after.revisions.map(
          (r: { meaning_revision: string }) => r.meaning_revision,
        ),
      ).toEqual(['7', '13']);
      expect(after.revisions[1].editor_principal_id).toBe(SYNTHETIC_EDITOR);
      expect(after.events[0]).toEqual(before.events[0]);
      expect(after.events.map((r: { event_id: string }) => r.event_id)).toEqual(
        [baselineEvent, 'synthetic:winner'],
      );
      expect(after.events[1]).toMatchObject({
        event_id: 'synthetic:winner',
        meaning_revision: '13',
        evidence_version: '2',
      });
      expect(after.heads[0].evidence_version).toBe('2');
      expect(
        after.audit.map((r: { event_id: string }) => r.event_id).sort(),
      ).toEqual([baselineEvent, 'synthetic:winner'].sort());
      expect(
        after.audit.filter(
          (r: { event_id: string }) => r.event_id === baselineEvent,
        ),
      ).toEqual(before.audit);
      // Both locks must be released, including the failed waiter's lock.
      await f.work.run((tx) => lock.acquire([knowledgeTarget().claimId], tx));
    }, 20000);
  },
);
