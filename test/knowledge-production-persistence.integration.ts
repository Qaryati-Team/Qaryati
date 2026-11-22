import {
  KnowledgeClaimId,
  KnowledgeRevision,
  KnowledgeStatement,
} from '../src/modules/knowledge/domain';
import { VillageId } from '../src/modules/village/domain';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import { TypeOrmKnowledgeRepository } from '../src/modules/knowledge/infrastructure/persistence/typeorm-knowledge.repository';
import { KnowledgeStorage1795160000000 } from '../src/modules/knowledge/infrastructure/persistence/knowledge.migration';
import { KnowledgeRevisionEntity } from '../src/modules/knowledge/infrastructure/persistence/knowledge.entities';
import { StoreKnowledgeClaim } from '../src/modules/knowledge/application/knowledge-persistence.ports';
import {
  KnowledgeProductionDatabase,
  knowledgeDatabaseEnabled,
  seedKnowledgeParents,
  SYNTHETIC_AUTHOR,
  SYNTHETIC_EDITOR,
} from './support/knowledge-production-database';

const enabled = knowledgeDatabaseEnabled(process.env);
(enabled ? describe : describe.skip)(
  'Real production Knowledge persistence in disposable PostgreSQL schema',
  () => {
    let db: KnowledgeProductionDatabase;
    let work: IdentityUnitOfWork;
    let repository: TypeOrmKnowledgeRepository;
    const input = (number = 7): StoreKnowledgeClaim => ({
      revision: KnowledgeRevision.create({
        claimId: KnowledgeClaimId.from('synthetic:claim'),
        meaningRevision: number,
        statement: KnowledgeStatement.from(`Synthetic meaning ${number}`),
      }),
      editorPrincipalId: SYNTHETIC_AUTHOR,
      reason: 'Synthetic storage test',
      villages: [VillageId.from('synthetic:v1')],
    });
    const create = () => work.run((tx) => repository.insertClaim(input(), tx));
    const append = (number = 8) => {
      const value = input(number);
      return work.run((tx) =>
        repository.insertRevision(
          {
            revision: value.revision,
            editorPrincipalId: SYNTHETIC_EDITOR,
            reason: value.reason,
          },
          tx,
        ),
      );
    };
    beforeEach(async () => {
      db = new KnowledgeProductionDatabase(process.env);
      await db.start();
      await seedKnowledgeParents(db.source);
      work = new IdentityUnitOfWork(db.source);
      repository = new TypeOrmKnowledgeRepository(work);
    }, 20000);
    afterEach(async () => {
      if (db) await db.close();
    });

    it('upgrades actual parent schema, registers real metadata only explicitly, and replays without rerunning migrations', async () => {
      expect(db.source.entityMetadatas).toHaveLength(3);
      expect(db.source.options.synchronize).toBe(false);
      expect(db.source.options.migrationsRun).toBe(false);
      expect(await db.source.runMigrations()).toEqual([]);
      expect(
        await db.source.query('SELECT name FROM migrations ORDER BY timestamp'),
      ).toEqual([
        { name: 'IdentityAccess1794740000000' },
        { name: 'VillagePersistence1794750000000' },
        { name: 'VillageNameRoleIntegrity1794760000000' },
        { name: 'KnowledgeStorage1795160000000' },
      ]);
    });
    it('inserts production rows and retains original author and all revision editors', async () => {
      await create();
      await append();
      expect(
        await db.source.query(
          'SELECT author_principal_id FROM knowledge_claim',
        ),
      ).toEqual([{ author_principal_id: SYNTHETIC_AUTHOR }]);
      expect(
        await db.source.query(
          'SELECT meaning_revision,editor_principal_id FROM knowledge_revision ORDER BY meaning_revision',
        ),
      ).toEqual([
        { meaning_revision: '7', editor_principal_id: SYNTHETIC_AUTHOR },
        { meaning_revision: '8', editor_principal_id: SYNTHETIC_EDITOR },
      ]);
      const rows = await db.source
        .getRepository(KnowledgeRevisionEntity)
        .find();
      expect(rows).toHaveLength(2);
      expect(rows[0].statement).toBeUndefined();
      expect(rows[0].reason).toBeUndefined();
      expect(rows[0].editorPrincipalId).toBeUndefined();
    });
    it('exposes an actual composite revision key for future typed FKs, without creating citation storage', async () => {
      await create();
      await db.source.query(
        'CREATE TABLE synthetic_revision_reference (claim_id text, meaning_revision bigint, FOREIGN KEY(claim_id,meaning_revision) REFERENCES knowledge_revision(claim_id,meaning_revision) ON DELETE RESTRICT)',
      );
      await db.source.query(
        "INSERT INTO synthetic_revision_reference VALUES('synthetic:claim',7)",
      );
      await expect(
        db.source.query(
          "INSERT INTO synthetic_revision_reference VALUES('synthetic:claim',8)",
        ),
      ).rejects.toMatchObject({ driverError: { code: '23503' } });
      await expect(
        db.source.query(
          "INSERT INTO synthetic_revision_reference VALUES('other',7)",
        ),
      ).rejects.toMatchObject({ driverError: { code: '23503' } });
      await append();
      expect(
        await db.source.query(
          'SELECT meaning_revision FROM synthetic_revision_reference',
        ),
      ).toEqual([{ meaning_revision: '7' }]);
    });
    it('rejects an orphan revision via actual claim FK', async () => {
      await expect(append()).rejects.toMatchObject({ code: 'unavailable' });
      expect(
        await db.source.query('SELECT count(*) FROM knowledge_revision'),
      ).toEqual([{ count: '0' }]);
    });
    it('rejects missing real Village and principal FK targets with complete rollback', async () => {
      await expect(
        work.run((tx) =>
          repository.insertClaim(
            { ...input(), villages: [VillageId.from('absent')] },
            tx,
          ),
        ),
      ).rejects.toMatchObject({ code: 'unavailable' });
      await expect(
        work.run((tx) =>
          repository.insertClaim(
            {
              ...input(),
              editorPrincipalId: '00000000-0000-4000-8000-000000000099',
            },
            tx,
          ),
        ),
      ).rejects.toMatchObject({ code: 'unavailable' });
      expect(
        await db.source.query('SELECT count(*) FROM knowledge_claim'),
      ).toEqual([{ count: '0' }]);
      expect(
        await db.source.query('SELECT count(*) FROM knowledge_claim_village'),
      ).toEqual([{ count: '0' }]);
    });
    it('stores explicit multi-Village links without inferring shared-edit authority', async () => {
      await work.run((tx) =>
        repository.insertClaim(
          {
            ...input(),
            villages: [
              VillageId.from('synthetic:v1'),
              VillageId.from('synthetic:v2'),
            ],
          },
          tx,
        ),
      );
      expect(
        await db.source.query(
          'SELECT village_id FROM knowledge_claim_village ORDER BY village_id',
        ),
      ).toEqual([
        { village_id: 'synthetic:v1' },
        { village_id: 'synthetic:v2' },
      ]);
      await expect(
        db.source.query(
          "INSERT INTO knowledge_claim_village VALUES('synthetic:claim','synthetic:v1')",
        ),
      ).rejects.toMatchObject({ driverError: { code: '23505' } });
    });
    it.each([
      'knowledge_claim',
      'knowledge_revision',
      'knowledge_claim_village',
    ])('blocks UPDATE/DELETE/TRUNCATE of %s', async (table) => {
      await create();
      const column = table === 'knowledge_claim' ? 'id' : 'claim_id';
      for (const sql of [
        `UPDATE ${table} SET ${column}=${column}`,
        `DELETE FROM ${table}`,
        `TRUNCATE ${table} CASCADE`,
      ])
        await expect(db.source.query(sql)).rejects.toThrow();
      expect(
        await db.source.query('SELECT count(*) FROM knowledge_revision'),
      ).toEqual([{ count: '1' }]);
    });
    it('rejects duplicate identity and exact revision number without overwrite or retry', async () => {
      await create();
      await expect(create()).rejects.toMatchObject({ code: 'conflict' });
      await expect(append(7)).rejects.toMatchObject({ code: 'conflict' });
      expect(
        await db.source.query('SELECT statement FROM knowledge_revision'),
      ).toEqual([{ statement: 'Synthetic meaning 7' }]);
    });
    it('enforces safe revision bounds and nonblank meaning/reason in PostgreSQL', async () => {
      await create();
      for (const [version, statement, reason] of [
        [0, 'text', 'reason'],
        [9007199254740992, 'text', 'reason'],
        [8, ' ', 'reason'],
        [8, 'text', ' '],
      ])
        await expect(
          db.source.query(
            'INSERT INTO knowledge_revision(claim_id,meaning_revision,statement,editor_principal_id,reason) VALUES($1,$2,$3,$4,$5)',
            ['synthetic:claim', version, statement, SYNTHETIC_EDITOR, reason],
          ),
        ).rejects.toMatchObject({ driverError: { code: '23514' } });
      await append(Number.MAX_SAFE_INTEGER);
      expect(
        await db.source.query(
          'SELECT max(meaning_revision) AS maximum FROM knowledge_revision',
        ),
      ).toEqual([{ maximum: String(Number.MAX_SAFE_INTEGER) }]);
    });
    it('rolls back all primitive writes when the future host fails', async () => {
      await expect(
        work.run(async (tx) => {
          await repository.insertClaim(input(), tx);
          throw new Error('synthetic required host failure');
        }),
      ).rejects.toThrow();
      for (const table of [
        'knowledge_claim',
        'knowledge_revision',
        'knowledge_claim_village',
      ])
        expect(await db.source.query(`SELECT count(*) FROM ${table}`)).toEqual([
          { count: '0' },
        ]);
    });
    it('cannot commit after a caught repository validation failure', async () => {
      await expect(
        work.run(async (tx) => {
          await repository.insertClaim(input(), tx);
          try {
            await repository.insertRevision({ ...input(8), reason: '' }, tx);
          } catch {
            /* owning unit must remain poisoned */
          }
        }),
      ).rejects.toThrow();
      expect(
        await db.source.query('SELECT count(*) FROM knowledge_claim'),
      ).toEqual([{ count: '0' }]);
    });
    it('rolls back after a commit-critical check fails, without claiming Knowledge authorization integration', async () => {
      await expect(
        work.run(async (tx) => {
          await repository.insertClaim(input(), tx);
          work.register(tx, async () => {
            throw new Error('synthetic revocation');
          });
        }),
      ).rejects.toThrow();
      expect(
        await db.source.query('SELECT count(*) FROM knowledge_revision'),
      ).toEqual([{ count: '0' }]);
    });
    it('rejects actual closed transaction handles', async () => {
      let closed!: Parameters<typeof repository.insertClaim>[1];
      await work.run(async (tx) => {
        closed = tx;
      });
      await expect(
        repository.insertClaim(input(), closed),
      ).rejects.toMatchObject({ code: 'unavailable' });
    });
    it('concurrent duplicate supplied revisions conflict on real uniqueness using independent connections', async () => {
      await create();
      const pids = new Set<number>();
      let count = 0;
      let release!: () => void;
      const barrier = new Promise<void>((resolve) => {
        release = resolve;
      });
      const contender = () =>
        work
          .run(async (tx) => {
            const result: { pid: number }[] = await work
              .manager(tx)
              .query('SELECT pg_backend_pid() AS pid');
            pids.add(result[0].pid);
            if (++count === 2) release();
            await barrier;
            const value = input(8);
            await repository.insertRevision(
              {
                revision: value.revision,
                editorPrincipalId: SYNTHETIC_EDITOR,
                reason: value.reason,
              },
              tx,
            );
          })
          .catch((error) => {
            release();
            throw error;
          });
      const results = await Promise.allSettled([contender(), contender()]);
      expect(pids.size).toBe(2);
      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      const rejected = results.find(
        (r) => r.status === 'rejected',
      ) as PromiseRejectedResult;
      expect(rejected.reason).toMatchObject({ code: 'conflict' });
      expect(
        await db.source.query('SELECT count(*) FROM knowledge_revision'),
      ).toEqual([{ count: '2' }]);
    }, 15000);
    it('removes empty storage safely, upgrades again, and refuses rollback of populated storage', async () => {
      await db.source.undoLastMigration({ transaction: 'all' });
      expect(
        await db.source.query("SELECT to_regclass('knowledge_claim') AS name"),
      ).toEqual([{ name: null }]);
      expect(await db.source.runMigrations()).toHaveLength(1);
      await create();
      await expect(
        db.source.undoLastMigration({ transaction: 'all' }),
      ).rejects.toThrow('Refusing to remove populated Knowledge storage.');
      expect(
        await db.source.query('SELECT count(*) FROM knowledge_revision'),
      ).toEqual([{ count: '1' }]);
      expect(await db.source.runMigrations()).toEqual([]);
    });
    it('refuses migration without the actual parent schema and rolls back all new tables', async () => {
      await db.source.undoLastMigration({ transaction: 'all' });
      // Rename only the disposable schema's real parent inside a rolled-back unit.
      const runner = db.source.createQueryRunner();
      await runner.connect();
      await runner.startTransaction();
      try {
        await runner.query(
          'ALTER TABLE village RENAME TO synthetic_missing_village',
        );
        await expect(
          new KnowledgeStorage1795160000000().up(runner),
        ).rejects.toMatchObject({ driverError: { code: '42P01' } });
      } finally {
        await runner.rollbackTransaction();
        await runner.release();
      }
      expect(
        await db.source.query("SELECT to_regclass('knowledge_claim') AS name"),
      ).toEqual([{ name: null }]);
    });
  },
);
