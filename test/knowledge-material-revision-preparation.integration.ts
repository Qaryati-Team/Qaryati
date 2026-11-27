/** Real merged migrations, IAM, claim/current/head locks and physical UoW.
 * Current Meaning authority is SYNTHETIC. No material write/admission/Audit proof.
 */
import { randomUUID } from 'node:crypto';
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
  KnowledgeRevision,
  KnowledgeStatement,
} from '../src/modules/knowledge/domain';
import {
  KnowledgeMaterialRevisionPreparation,
  type MaterialRevisionPreparationResult,
} from '../src/modules/knowledge/infrastructure/knowledge-material-revision-preparation';
import { PostgresVerificationTargetStore } from '../src/modules/verification/infrastructure/persistence/postgres-verification-target';
import { CurrentMeaningPersistenceError } from '../src/modules/knowledge/application/current-meaning.ports';
import { KNOWLEDGE_ENTITIES } from '../src/modules/knowledge/infrastructure/persistence/knowledge.entities';
import { KnowledgeCurrentMeaningEntity } from '../src/modules/knowledge/infrastructure/persistence/current-meaning.entity';
import { KnowledgeCurrentMeaning1795700000000 } from '../src/modules/knowledge/infrastructure/persistence/current-meaning.migration';
import { TypeOrmKnowledgeCurrentMeaning } from '../src/modules/knowledge/infrastructure/persistence/typeorm-current-meaning';
import { TypeOrmKnowledgeRepository } from '../src/modules/knowledge/infrastructure/persistence/typeorm-knowledge.repository';
import { CITATION_ENTITIES } from '../src/modules/sources/infrastructure/persistence/citation-evidence.entities';
import { VillageId } from '../src/modules/village/domain';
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
import { authority } from './support/identity-fixture';

const target = knowledgeTarget();
const input = () => ({
  villageId: target.villageId,
  claimId: target.claimId,
  expectedRevision: 7,
});
function barrier<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((yes) => {
    resolve = yes;
  });
  return { promise, resolve };
}
async function bounded<T>(promise: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, no) => {
        timer = setTimeout(
          () => no(new Error('Synthetic coordination timeout')),
          4500,
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

(citationDatabaseEnabled(process.env) ? describe : describe.skip)(
  'Isolated PostgreSQL Knowledge Material Revision preparation (writes remain blocked)',
  () => {
    let db: CitationProductionDatabase;
    beforeEach(async () => {
      db = new CitationProductionDatabase(process.env);
      const migrations = db.source.options.migrations;
      if (!Array.isArray(migrations))
        throw new Error('Expected explicit test migrations');
      db.source.setOptions({
        entities: [
          ...IDENTITY_ENTITIES,
          ...KNOWLEDGE_ENTITIES,
          ...CITATION_ENTITIES,
          KnowledgeCurrentMeaningEntity,
        ],
        migrations: [...migrations, KnowledgeCurrentMeaning1795700000000],
      });
      await db.start();
      await db.seed();
      const work = new IdentityUnitOfWork(db.source);
      await work.run(async (tx) => {
        await new TypeOrmKnowledgeRepository(work).insertRevision(
          {
            revision: KnowledgeRevision.create({
              claimId: target.claimId,
              meaningRevision: 13,
              statement: KnowledgeStatement.from(
                'Synthetic higher retained revision, not current',
              ),
            }),
            editorPrincipalId: SYNTHETIC_EDITOR,
            reason: 'Synthetic retained provenance',
          },
          tx,
        );
        // Repeated author, stored out of numeric order. The snapshot carries
        // unique retained identities, not revision ancestry or a chronological log.
        await new TypeOrmKnowledgeRepository(work).insertRevision(
          {
            revision: KnowledgeRevision.create({
              claimId: target.claimId,
              meaningRevision: 3,
              statement: KnowledgeStatement.from(
                'Synthetic other retained meaning',
              ),
            }),
            editorPrincipalId: SYNTHETIC_AUTHOR,
            reason: 'Synthetic repeated editor',
          },
          tx,
        );
        await new TypeOrmKnowledgeCurrentMeaning(work, {
          authorize: async () => true,
          recheck: async () => true,
        }).initialize(target.villageId, target.claimId, 7, tx);
      });
      const citation = citationFixture(db);
      await citation.work.run(async (tx) => {
        await citation.repository.appendKnowledge(
          target,
          appendInput('synthetic:old/a'),
          citation.principal,
          tx,
        );
        await citation.repository.appendKnowledge(
          target,
          appendInput('synthetic:old/b', 1, 'synthetic:source/b'),
          citation.principal,
          tx,
        );
      });
      await db.source.query(
        'CREATE TABLE synthetic_preparation_marker(id text PRIMARY KEY)',
      );
    }, 30000);
    afterEach(async () => {
      if (db) await db.close();
    }, 15000);
    async function fixture(scope: 'object' | 'village' = 'object') {
      const work = new IdentityUnitOfWork(db.source),
        store = new IdentityStore(db.source, work),
        auth = new AuthenticationService(store),
        policy = new PolicyDecision(auth, store, work);
      const issued = await new SessionIssuer(store, () => true).issue(
        SYNTHETIC_AUTHOR,
        60000,
      );
      const login = await auth.authenticate(`Bearer ${issued.token}`);
      if (login.status !== 'authenticated')
        throw new Error('Synthetic authentication unavailable');
      const grantId = randomUUID();
      const grant = authority({
        operation: 'Maintain Historical Knowledge',
        permission: 'W',
        informationType: 'Historical Knowledge',
        scope:
          scope === 'object'
            ? {
                kind: 'object',
                villageId: target.villageId.value,
                objectType: 'knowledge-claim',
                objectId: target.claimId.value,
              }
            : { kind: 'village', villageId: target.villageId.value },
      });
      await db.source.getRepository(AuthorityEntity).insert({
        ...grant,
        id: grantId,
        principalId: SYNTHETIC_AUTHOR,
        validFrom: new Date(Date.now() - 60000),
        expiresAt: new Date(grant.expiresAt),
      });
      const state = { valid: true };
      const current = {
        authorize: async (_request: unknown, tx: TransactionContext) => {
          work.manager(tx);
          return state.valid;
        },
        recheck: async () => state.valid,
      };
      return {
        work,
        store,
        auth,
        policy,
        login,
        grantId,
        state,
        current,
        prepare: new KnowledgeMaterialRevisionPreparation(
          work,
          auth,
          policy,
          current,
        ),
      };
    }
    async function snapshot() {
      return {
        revisions: await db.source.query(
          'SELECT * FROM knowledge_revision ORDER BY claim_id,meaning_revision',
        ),
        claims: await db.source.query(
          'SELECT * FROM knowledge_claim ORDER BY id',
        ),
        associations: await db.source.query(
          'SELECT * FROM knowledge_claim_village ORDER BY claim_id,village_id',
        ),
        pointers: await db.source.query(
          'SELECT * FROM knowledge_current_meaning ORDER BY claim_id',
        ),
        events: await db.source.query(
          'SELECT * FROM knowledge_citation_event ORDER BY event_id',
        ),
        heads: await db.source.query(
          'SELECT * FROM knowledge_citation_head ORDER BY claim_id',
        ),
        audit: await db.source.query(
          'SELECT * FROM synthetic_knowledge_citation_audit ORDER BY event_id',
        ),
        markers: await db.source.query(
          'SELECT * FROM synthetic_preparation_marker',
        ),
      };
    }
    it('prepares explicitly selected retained meaning and claim-wide evidence under one physical owner without mutation', async () => {
      const f = await fixture(),
        before = await snapshot();
      let prepared:
        | Extract<MaterialRevisionPreparationResult, { status: 'prepared' }>
        | undefined;
      await f.work.run(async (tx) => {
        const manager = f.work.manager(tx),
          runner = manager.queryRunner;
        const [physical] = await manager.query(
          'SELECT pg_backend_pid() AS backend,txid_current()::text AS txid',
        );
        const result = await f.prepare.prepare(input(), f.login.context, tx);
        expect(result.status).toBe('prepared');
        if (result.status !== 'prepared') throw new Error('Preparation failed');
        prepared = result;
        expect(result.snapshot.revision.meaningRevision).toBe(7); // Highest retained is 13.
        expect(result.snapshot.revision.statement.text).toBe(
          'Synthetic old meaning',
        );
        expect(result.snapshot.evidenceVersion).toBe(2);
        expect(result.snapshot.authorId).toBe(SYNTHETIC_AUTHOR);
        expect(result.snapshot.materialEditorIds).toEqual([
          SYNTHETIC_AUTHOR,
          SYNTHETIC_EDITOR,
        ]);
        const peer = await new PostgresVerificationTargetStore(
          f.work,
          new TypeOrmKnowledgeCurrentMeaning(f.work, f.current),
        ).loadLocked(target.villageId, target.claimId, tx);
        expect(peer.status).toBe('current');
        if (peer.status !== 'current')
          throw new Error('Actual Verification composition failed');
        expect(peer.target.materialEditorPrincipalIds).toEqual(
          result.snapshot.materialEditorIds,
        );
        expect(peer.target.authorPrincipalId).toBe(result.snapshot.authorId);
        expect(peer.target.meaningRevision).toBe(
          result.snapshot.revision.meaningRevision,
        );
        expect(peer.target.evidenceVersion).toBe(
          result.snapshot.evidenceVersion,
        );
        expect(f.work.manager(tx)).toBe(manager);
        expect(manager.queryRunner).toBe(runner);
        expect(
          await manager.query(
            'SELECT pg_backend_pid() AS backend,txid_current()::text AS txid',
          ),
        ).toEqual([physical]);
        expect(
          await manager.query(
            'SELECT event_id,meaning_revision,evidence_version FROM knowledge_citation_event ORDER BY event_id',
          ),
        ).toEqual([
          {
            event_id: 'synthetic:old/a',
            meaning_revision: '7',
            evidence_version: '1',
          },
          {
            event_id: 'synthetic:old/b',
            meaning_revision: '7',
            evidence_version: '2',
          },
        ]);
      });
      expect(prepared).toBeDefined();
      expect(() => prepared!.snapshot).toThrow();
      await f.work.run(async () => {
        expect(() => prepared!.snapshot).toThrow();
      });
      expect(await snapshot()).toEqual(before);
    });
    it('rejects stale expected-current and rolls back even when the caller accepts the failure result', async () => {
      const f = await fixture(),
        before = await snapshot();
      let result: unknown;
      await expect(
        f.work.run(async (tx) => {
          await f.work
            .manager(tx)
            .query("INSERT INTO synthetic_preparation_marker VALUES('stale')");
          result = await f.prepare.prepare(
            { ...input(), expectedRevision: 13 },
            f.login.context,
            tx,
          );
        }),
      ).rejects.toBeInstanceOf(AuthorizationDeniedError);
      expect(result).toEqual({ status: 'conflict' });
      expect(await snapshot()).toEqual(before);
    });
    it('denies Village-only W before protected Knowledge queries', async () => {
      const f = await fixture('village');
      let protectedReads = 0;
      let result: unknown;
      await expect(
        f.work.run(async (tx) => {
          const manager = f.work.manager(tx),
            query = manager.query.bind(manager);
          const spy = jest
            .spyOn(manager, 'query')
            .mockImplementation(
              async (...args: Parameters<typeof manager.query>) => {
                if (/FROM knowledge_/.test(args[0])) protectedReads++;
                return query(...args);
              },
            );
          try {
            result = await f.prepare.prepare(input(), f.login.context, tx);
          } finally {
            spy.mockRestore();
          }
        }),
      ).rejects.toBeInstanceOf(AuthorizationDeniedError);
      expect(result).toEqual({ status: 'denied' });
      expect(protectedReads).toBe(0);
    });
    it.each(['pointer', 'head', 'wrong-village', 'shared'] as const)(
      'rejects unavailable/unsupported %s without changing retained history',
      async (mode) => {
        const f = await fixture();
        if (mode === 'pointer' || mode === 'head') {
          // Separate retained claim missing one dependency; never delete immutable history.
          const work = new IdentityUnitOfWork(db.source);
          const claimId = KnowledgeClaimId.from(`synthetic:no-${mode}`);
          await work.run(async (tx) => {
            await new TypeOrmKnowledgeRepository(work).insertClaim(
              {
                revision: KnowledgeRevision.create({
                  claimId,
                  meaningRevision: 7,
                  statement: KnowledgeStatement.from(
                    'Synthetic no evidence stream',
                  ),
                }),
                villages: [target.villageId],
                editorPrincipalId: SYNTHETIC_AUTHOR,
                reason: 'Synthetic setup',
              },
              tx,
            );
            if (mode === 'head')
              await new TypeOrmKnowledgeCurrentMeaning(work, {
                authorize: async () => true,
                recheck: async () => true,
              }).initialize(target.villageId, claimId, 7, tx);
          });
          // The exact object grant is bound to the test target, not inherited.
          await db.source.getRepository(AuthorityEntity).update(f.grantId, {
            scope: {
              kind: 'object',
              villageId: target.villageId.value,
              objectType: 'knowledge-claim',
              objectId: claimId.value,
            },
          });
          const before = await snapshot();
          let result: unknown;
          await expect(
            f.work.run(async (tx) => {
              result = await f.prepare.prepare(
                { ...input(), claimId },
                f.login.context,
                tx,
              );
            }),
          ).rejects.toBeInstanceOf(AuthorizationDeniedError);
          expect(result).toEqual({ status: 'unavailable' });
          expect(await snapshot()).toEqual(before);
          return;
        }
        if (mode === 'shared')
          await db.source.query(
            'INSERT INTO knowledge_claim_village VALUES($1,$2)',
            [target.claimId.value, 'synthetic:v2'],
          );
        if (mode === 'wrong-village')
          await db.source.getRepository(AuthorityEntity).update(f.grantId, {
            scope: {
              kind: 'object',
              villageId: 'synthetic:v2',
              objectType: 'knowledge-claim',
              objectId: target.claimId.value,
            },
          });
        const before = await snapshot();
        let result: unknown;
        await expect(
          f.work.run(async (tx) => {
            result = await f.prepare.prepare(
              {
                ...input(),
                villageId:
                  mode === 'wrong-village'
                    ? VillageId.from('synthetic:v2')
                    : target.villageId,
              },
              f.login.context,
              tx,
            );
          }),
        ).rejects.toBeInstanceOf(AuthorizationDeniedError);
        expect(result).toEqual({
          status: mode === 'shared' ? 'unsupported' : 'unavailable',
        });
        expect(await snapshot()).toEqual(before);
      },
    );
    it.each(['grant-expiry', 'current-revocation'] as const)(
      'SEC-02 %s rejects after preparation and rolls back staged test effects',
      async (mode) => {
        const f = await fixture(),
          before = await snapshot();
        const original = await db.source
          .getRepository(AuthorityEntity)
          .findOneByOrFail({ id: f.grantId });
        let prepared = false;
        let changed = false;
        let expiredByDatabaseClock = false;
        await expect(
          f.work.run(async (tx) => {
            const result = await f.prepare.prepare(
              input(),
              f.login.context,
              tx,
            );
            prepared = result.status === 'prepared';
            if (!prepared) throw new Error('Preparation never succeeded');
            await f.work
              .manager(tx)
              .query(
                "INSERT INTO synthetic_preparation_marker VALUES('final')",
              );
            if (mode === 'grant-expiry') {
              await f.work
                .manager(tx)
                .query(
                  'UPDATE iam_authority SET "expiresAt"=clock_timestamp()-interval \'1 second\' WHERE id=$1',
                  [f.grantId],
                );
              const [row] = await f.work
                .manager(tx)
                .query(
                  'SELECT "expiresAt" < clock_timestamp() AS expired FROM iam_authority WHERE id=$1',
                  [f.grantId],
                );
              expiredByDatabaseClock = row.expired === true;
            } else f.state.valid = false;
            changed = true;
          }),
        ).rejects.toBeInstanceOf(
          mode === 'grant-expiry'
            ? AuthorizationDeniedError
            : CurrentMeaningPersistenceError,
        );
        expect(prepared).toBe(true);
        expect(changed).toBe(true);
        if (mode === 'grant-expiry') expect(expiredByDatabaseClock).toBe(true);
        expect(await snapshot()).toEqual(before);
        expect(
          await db.source
            .getRepository(AuthorityEntity)
            .findOneByOrFail({ id: f.grantId }),
        ).toEqual(original);
      },
    );
    it('serializes two preparation owners through the actual claim row with observed PostgreSQL blockers', async () => {
      const a = await fixture(),
        b = await fixture();
      // Both grants would ambiguously match the same principal. Retain exactly one.
      await db.source.getRepository(AuthorityEntity).delete(b.grantId);
      const before = await snapshot();
      const held = barrier<number>(),
        waiter = barrier<number>(),
        release = barrier<void>();
      const first = a.work.run(async (tx) => {
        const result = await a.prepare.prepare(input(), a.login.context, tx);
        if (result.status !== 'prepared')
          throw new Error('First preparation failed');
        const [row] = await a.work
          .manager(tx)
          .query('SELECT pg_backend_pid() AS pid');
        held.resolve(row.pid);
        await bounded(release.promise);
        return result.status;
      });
      // Always observe eventual rejection, even if a barrier fails early.
      void first.catch(() => undefined);
      let second: Promise<string> | undefined;
      try {
        const holder = await bounded(held.promise);
        second = b.work.run(async (tx) => {
          const [row] = await b.work
            .manager(tx)
            .query('SELECT pg_backend_pid() AS pid');
          waiter.resolve(row.pid);
          return (await b.prepare.prepare(input(), b.login.context, tx)).status;
        });
        void second.catch(() => undefined);
        const waiting = await bounded(waiter.promise),
          deadline = Date.now() + 3000;
        let blocked = false;
        while (Date.now() < deadline) {
          const [row] = await db.source.query(
            'SELECT $1::int = ANY(pg_blocking_pids($2::int)) AS blocked',
            [holder, waiting],
          );
          if (row.blocked) {
            blocked = true;
            break;
          }
          await new Promise((yes) => setTimeout(yes, 20));
        }
        expect(blocked).toBe(true);
        release.resolve();
        expect(await bounded(first)).toBe('prepared');
        expect(await bounded(second)).toBe('prepared');
      } finally {
        release.resolve();
        await Promise.allSettled([first, ...(second ? [second] : [])]);
      }
      expect(await snapshot()).toEqual(before);
    }, 15000);
  },
);
