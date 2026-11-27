import {
  CitationProductionDatabase,
  citationDatabaseEnabled,
  citationFixture,
  knowledgeTarget,
  populationTarget,
  appendInput,
} from './support/citation-production-database';
import { IdentityAccess1794740000000 } from '../src/modules/identity/infrastructure/identity.migration';
import { KnowledgeStorage1795160000000 } from '../src/modules/knowledge/infrastructure/persistence/knowledge.migration';
import { PopulationObservationPersistence1794780000000 } from '../src/modules/population/infrastructure/persistence';
import { CitationEvidence1795340000000 } from '../src/modules/sources/infrastructure/persistence/citation-evidence.migration';
import { ProtectedSources1795110000000 } from '../src/modules/sources/infrastructure/persistence/protected-source.migration';
import { TypeOrmCitationEvidenceRepository } from '../src/modules/sources/infrastructure/persistence/typeorm-citation-evidence.repository';
import {
  KnowledgeCitationEntity,
  PopulationCitationEntity,
} from '../src/modules/sources/infrastructure/persistence/citation-evidence.entities';
import {
  KnowledgeClaimId,
  KnowledgeRevision,
  KnowledgeStatement,
} from '../src/modules/knowledge/domain';
import { TypeOrmKnowledgeRepository } from '../src/modules/knowledge/infrastructure/persistence/typeorm-knowledge.repository';
import { SYNTHETIC_AUTHOR } from './support/knowledge-production-database';
import { VillageId } from '../src/modules/village/domain';
import {
  VillageNameRoleIntegrity1794760000000,
  VillagePersistence1794750000000,
} from '../src/modules/village/infrastructure/persistence';

const enabled = citationDatabaseEnabled(process.env);
(enabled ? describe : describe.skip)(
  'Production citation PostgreSQL persistence, not operational Audit integration',
  () => {
    let db: CitationProductionDatabase;
    beforeEach(async () => {
      db = new CitationProductionDatabase(process.env);
      // Keep Citation last in this isolated ledger so the rollback test can
      // exercise TypeORM's actual undo and replay against its own migration.
      db.source.setOptions({
        migrations: [
          IdentityAccess1794740000000,
          VillagePersistence1794750000000,
          VillageNameRoleIntegrity1794760000000,
          PopulationObservationPersistence1794780000000,
          ProtectedSources1795110000000,
          KnowledgeStorage1795160000000,
          CitationEvidence1795340000000,
        ],
      });
      await db.start();
      await db.seed();
    }, 20000);
    afterEach(async () => {
      if (db) await db.close();
    });
    it.each(['knowledge', 'population'] as const)(
      'stores actual %s target, multiple conflicting sources, CAS and typed test Audit',
      async (kind) => {
        const f = citationFixture(db);
        const append = (event: string, expected: number, source: string) =>
          f.work.run((tx) =>
            kind === 'knowledge'
              ? f.repository.appendKnowledge(
                  knowledgeTarget(),
                  appendInput(event, expected, source),
                  f.principal,
                  tx,
                )
              : f.repository.appendPopulation(
                  populationTarget(),
                  appendInput(event, expected, source),
                  f.principal,
                  tx,
                ),
          );
        expect(await append('synthetic:a', 0, 'synthetic:source/a')).toEqual({
          eventId: 'synthetic:a',
          evidenceVersion: 1,
        });
        await append('synthetic:b', 1, 'synthetic:source/b');
        expect(
          await db.source.query(
            `SELECT source_id,evidence_version FROM ${kind}_citation_event ORDER BY evidence_version`,
          ),
        ).toEqual([
          { source_id: 'synthetic:source/a', evidence_version: '1' },
          { source_id: 'synthetic:source/b', evidence_version: '2' },
        ]);
        expect(
          await db.source.query(
            `SELECT count(*) FROM synthetic_${kind}_citation_audit`,
          ),
        ).toEqual([{ count: '2' }]);
        if (kind === 'population')
          expect(
            await db.source.query(
              "SELECT column_name FROM information_schema.columns WHERE table_schema=$1 AND table_name='population_citation_event' AND column_name='meaning_revision'",
              [db.schema],
            ),
          ).toEqual([]);
      },
    );
    it('enforces actual composite Knowledge revision and Village association foreign keys', async () => {
      const f = citationFixture(db);
      await f.work.run((tx) =>
        f.repository.appendKnowledge(
          knowledgeTarget(),
          appendInput(),
          f.principal,
          tx,
        ),
      );
      const sql =
        "INSERT INTO knowledge_citation_event(event_id,claim_id,meaning_revision,village_id,source_id,actor_id,evidence_version,reason) VALUES('bad','synthetic:claim',$1,$2,'synthetic:source/a',$3,2,'Synthetic')";
      for (const [revision, village] of [
        [8, 'synthetic:v1'],
        [7, 'synthetic:v2'],
      ])
        await expect(
          db.source.query(sql, [revision, village, SYNTHETIC_AUTHOR]),
        ).rejects.toMatchObject({ driverError: { code: '23503' } });
    });
    it('real source, actor and Population FKs reject missing targets', async () => {
      const f = citationFixture(db);
      await f.work.run((tx) =>
        f.repository.appendPopulation(
          populationTarget(),
          appendInput(),
          f.principal,
          tx,
        ),
      );
      const sql =
        "INSERT INTO population_citation_event(event_id,observation_id,source_id,actor_id,evidence_version,reason) VALUES('bad',$1,$2,$3,2,'Synthetic')";
      for (const args of [
        ['absent', 'synthetic:source/a', SYNTHETIC_AUTHOR],
        ['synthetic:observation', 'absent', SYNTHETIC_AUTHOR],
        [
          'synthetic:observation',
          'synthetic:source/a',
          '00000000-0000-4000-8000-000000000099',
        ],
      ])
        await expect(db.source.query(sql, args)).rejects.toMatchObject({
          driverError: { code: '23503' },
        });
    });
    it.each(['knowledge', 'population'] as const)(
      'does not overwrite duplicate %s events or retry stale heads',
      async (kind) => {
        const f = citationFixture(db);
        const append = (expected: number, event = 'synthetic:duplicate') =>
          f.work.run((tx) =>
            kind === 'knowledge'
              ? f.repository.appendKnowledge(
                  knowledgeTarget(),
                  appendInput(event, expected),
                  f.principal,
                  tx,
                )
              : f.repository.appendPopulation(
                  populationTarget(),
                  appendInput(event, expected),
                  f.principal,
                  tx,
                ),
          );
        await append(0);
        await expect(append(0, 'synthetic:new')).rejects.toMatchObject({
          code: 'conflict',
        });
        await expect(append(1)).rejects.toMatchObject({ code: 'conflict' });
        expect(
          await db.source.query(
            `SELECT evidence_version FROM ${kind}_citation_head`,
          ),
        ).toEqual([{ evidence_version: '1' }]);
      },
    );
    it.each(['knowledge', 'population'] as const)(
      'enforces immutable %s event history and head sequence integrity',
      async (kind) => {
        const f = citationFixture(db);
        await f.work.run((tx) =>
          kind === 'knowledge'
            ? f.repository.appendKnowledge(
                knowledgeTarget(),
                appendInput(),
                f.principal,
                tx,
              )
            : f.repository.appendPopulation(
                populationTarget(),
                appendInput(),
                f.principal,
                tx,
              ),
        );
        for (const sql of [
          `UPDATE ${kind}_citation_event SET reason='replacement'`,
          `DELETE FROM ${kind}_citation_event`,
          `TRUNCATE ${kind}_citation_event CASCADE`,
          `DELETE FROM ${kind}_citation_head`,
          `UPDATE ${kind}_citation_head SET evidence_version=0`,
          `UPDATE ${kind}_citation_head SET evidence_version=2`,
        ])
          await expect(db.source.query(sql)).rejects.toThrow();
        expect(
          await db.source.query(
            `SELECT evidence_version FROM ${kind}_citation_head`,
          ),
        ).toEqual([{ evidence_version: '1' }]);
      },
    );
    it.each(['knowledge', 'population'] as const)(
      'serializes two independent concurrent %s same-head writers with one conflict',
      async (kind) => {
        const f = citationFixture(db);
        const pids = new Set<number>();
        let ready = 0;
        let release!: () => void;
        const barrier = new Promise<void>((resolve) => {
          release = resolve;
        });
        const contender = (id: string) =>
          f.work
            .run(async (tx) => {
              const result: { pid: number }[] = await f.work
                .manager(tx)
                .query('SELECT pg_backend_pid() AS pid');
              pids.add(result[0].pid);
              if (++ready === 2) release();
              await barrier;
              return kind === 'knowledge'
                ? f.repository.appendKnowledge(
                    knowledgeTarget(),
                    appendInput(id),
                    f.principal,
                    tx,
                  )
                : f.repository.appendPopulation(
                    populationTarget(),
                    appendInput(id),
                    f.principal,
                    tx,
                  );
            })
            .catch((error) => {
              release();
              throw error;
            });
        const results = await Promise.allSettled([
          contender('synthetic:race/a'),
          contender('synthetic:race/b'),
        ]);
        expect(pids.size).toBe(2);
        expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
        expect(
          (
            results.find(
              (r) => r.status === 'rejected',
            ) as PromiseRejectedResult
          ).reason,
        ).toMatchObject({ code: 'conflict' });
        expect(
          await db.source.query(`SELECT count(*) FROM ${kind}_citation_event`),
        ).toEqual([{ count: '1' }]);
      },
      15000,
    );
    it.each(['knowledge', 'population'] as const)(
      'rolls back %s head, event and typed test Audit after required Audit failure, even if caught',
      async (kind) => {
        const f = citationFixture(db);
        f.state.auditFailure = true;
        await expect(
          f.work.run(async (tx) => {
            try {
              if (kind === 'knowledge')
                await f.repository.appendKnowledge(
                  knowledgeTarget(),
                  appendInput(),
                  f.principal,
                  tx,
                );
              else
                await f.repository.appendPopulation(
                  populationTarget(),
                  appendInput(),
                  f.principal,
                  tx,
                );
            } catch {
              /* unit remains poisoned */
            }
          }),
        ).rejects.toThrow();
        for (const table of [
          `${kind}_citation_head`,
          `${kind}_citation_event`,
          `synthetic_${kind}_citation_audit`,
        ])
          expect(
            await db.source.query(`SELECT count(*) FROM ${table}`),
          ).toEqual([{ count: '0' }]);
      },
    );
    it('required policy, Audit and physical participation absence deny before persistence', async () => {
      const f = citationFixture(db);
      for (const repository of [
        new TypeOrmCitationEvidenceRepository(f.work),
        new TypeOrmCitationEvidenceRepository(f.work, f.guards),
      ])
        await expect(
          f.work.run((tx) =>
            repository.appendKnowledge(
              knowledgeTarget(),
              appendInput(),
              f.principal,
              tx,
            ),
          ),
        ).rejects.toMatchObject({ code: 'unavailable' });
      f.state.allowed = false;
      await expect(
        f.work.run((tx) =>
          f.repository.appendKnowledge(
            knowledgeTarget(),
            appendInput(),
            f.principal,
            tx,
          ),
        ),
      ).rejects.toMatchObject({ code: 'denied' });
      f.state.allowed = true;
      f.state.participates = false;
      await expect(
        f.work.run((tx) =>
          f.repository.appendKnowledge(
            knowledgeTarget(),
            appendInput(),
            f.principal,
            tx,
          ),
        ),
      ).rejects.toMatchObject({ code: 'unavailable' });
      expect(
        await db.source.query('SELECT count(*) FROM knowledge_citation_head'),
      ).toEqual([{ count: '0' }]);
    });
    it('commit-critical source/authorization revocation rolls back the actual stream', async () => {
      const f = citationFixture(db);
      await expect(
        f.work.run(async (tx) => {
          await f.repository.appendKnowledge(
            knowledgeTarget(),
            appendInput(),
            f.principal,
            tx,
          );
          f.state.eligible = false;
        }),
      ).rejects.toThrow();
      expect(
        await db.source.query('SELECT count(*) FROM knowledge_citation_event'),
      ).toEqual([{ count: '0' }]);
    });
    it('detects a swallowed SQL error in Audit before a rollback command tag could masquerade as success', async () => {
      const f = citationFixture(db);
      const audit = {
        ...f.audit,
        appendKnowledge: async (
          ...args: Parameters<typeof f.audit.appendKnowledge>
        ) => {
          await f.audit.appendKnowledge(...args);
          try {
            await f.work.manager(args[2]).query('SELECT 1/0');
          } catch {
            /* deliberately broken test participant */
          }
        },
      };
      const repository = new TypeOrmCitationEvidenceRepository(
        f.work,
        f.guards,
        audit,
      );
      await expect(
        f.work.run((tx) =>
          repository.appendKnowledge(
            knowledgeTarget(),
            appendInput(),
            f.principal,
            tx,
          ),
        ),
      ).rejects.toMatchObject({ code: 'unavailable' });
      expect(
        await db.source.query('SELECT count(*) FROM knowledge_citation_event'),
      ).toEqual([{ count: '0' }]);
      expect(
        await db.source.query(
          'SELECT count(*) FROM synthetic_knowledge_citation_audit',
        ),
      ).toEqual([{ count: '0' }]);
    });
    it('protected field defaults and bounded receipts do not disclose Source metadata', async () => {
      const f = citationFixture(db);
      const receipt = await f.work.run((tx) =>
        f.repository.appendKnowledge(
          knowledgeTarget(),
          appendInput(),
          f.principal,
          tx,
        ),
      );
      expect(Object.keys(receipt).sort()).toEqual([
        'eventId',
        'evidenceVersion',
      ]);
      const row = await db.source
        .getRepository(KnowledgeCitationEntity)
        .findOneByOrFail({ eventId: receipt.eventId });
      expect(row.locator).toBeUndefined();
      expect(row.sourceId).toBeUndefined();
      expect(row.actorId).toBeUndefined();
      expect(row.reason).toBeUndefined();
      expect(
        db.source
          .getMetadata(PopulationCitationEntity)
          .columns.map((c) => c.databaseName),
      ).not.toContain('meaning_revision');
    });
    it('preserves exact old Knowledge revision history without pretending to enforce current meaning', async () => {
      const f = citationFixture(db);
      const content = new TypeOrmKnowledgeRepository(f.work);
      await f.work.run((tx) =>
        content.insertRevision(
          {
            revision: KnowledgeRevision.create({
              claimId: KnowledgeClaimId.from('synthetic:claim'),
              meaningRevision: 8,
              statement: KnowledgeStatement.from('Synthetic material change'),
            }),
            editorPrincipalId: SYNTHETIC_AUTHOR,
            reason: 'Synthetic change',
          },
          tx,
        ),
      );
      await f.work.run((tx) =>
        f.repository.appendKnowledge(
          knowledgeTarget(),
          appendInput(),
          f.principal,
          tx,
        ),
      );
      expect(
        await db.source.query(
          'SELECT meaning_revision FROM knowledge_citation_event',
        ),
      ).toEqual([{ meaning_revision: '7' }]);
      // This permitted low-level exact-history append is why the application host
      // remains unconnected pending an accepted current-meaning protocol.
    });
    it('keeps one subject-wide evidence head while preserving each exact Knowledge meaning binding', async () => {
      const f = citationFixture(db);
      await f.work.run((tx) =>
        f.repository.appendKnowledge(
          knowledgeTarget(),
          appendInput('synthetic:old'),
          f.principal,
          tx,
        ),
      );
      await f.work.run((tx) =>
        new TypeOrmKnowledgeRepository(f.work).insertRevision(
          {
            revision: KnowledgeRevision.create({
              claimId: knowledgeTarget().claimId,
              meaningRevision: 8,
              statement: KnowledgeStatement.from('Synthetic new meaning'),
            }),
            editorPrincipalId: SYNTHETIC_AUTHOR,
            reason: 'Synthetic revision',
          },
          tx,
        ),
      );
      await f.work.run((tx) =>
        f.repository.appendKnowledge(
          { ...knowledgeTarget(), meaningRevision: 8 },
          appendInput('synthetic:new', 1, 'synthetic:source/b'),
          f.principal,
          tx,
        ),
      );
      expect(
        await db.source.query(
          'SELECT meaning_revision,evidence_version FROM knowledge_citation_event ORDER BY evidence_version',
        ),
      ).toEqual([
        { meaning_revision: '7', evidence_version: '1' },
        { meaning_revision: '8', evidence_version: '2' },
      ]);
    });
    it('investigates actual parent FK lock interaction without installing a Knowledge trigger', async () => {
      const f = citationFixture(db);
      const holding = db.source.createQueryRunner();
      await holding.connect();
      await holding.startTransaction();
      try {
        await holding.query(
          "SELECT id FROM knowledge_claim WHERE id='synthetic:claim' FOR UPDATE",
        );
        await expect(
          f.work.run(async (tx) => {
            await f.work.manager(tx).query("SET LOCAL lock_timeout TO '700ms'");
            await new TypeOrmKnowledgeRepository(f.work).insertRevision(
              {
                revision: KnowledgeRevision.create({
                  claimId: knowledgeTarget().claimId,
                  meaningRevision: 8,
                  statement: KnowledgeStatement.from(
                    'Synthetic concurrent change',
                  ),
                }),
                editorPrincipalId: SYNTHETIC_AUTHOR,
                reason: 'Synthetic lock experiment',
              },
              tx,
            );
          }),
        ).rejects.toThrow();
      } finally {
        await holding.rollbackTransaction();
        await holding.release();
      }
      expect(
        await db.source.query(
          'SELECT count(*) FROM knowledge_revision WHERE meaning_revision=8',
        ),
      ).toEqual([{ count: '0' }]);
      expect(
        await db.source.query(
          "SELECT tgname FROM pg_trigger WHERE tgrelid='knowledge_revision'::regclass AND NOT tgisinternal ORDER BY tgname",
        ),
      ).toEqual([
        { tgname: 'knowledge_immutable_rows' },
        { tgname: 'knowledge_immutable_truncate' },
      ]);
    });
    it('rejects wrong exact revision or Village in the eligible target view', async () => {
      const f = citationFixture(db);
      const broadTestGuards = {
        ...f.guards,
        authorize: async () => ({ actorId: SYNTHETIC_AUTHOR }),
      };
      const repository = new TypeOrmCitationEvidenceRepository(
        f.work,
        broadTestGuards,
        f.audit,
      );
      for (const target of [
        { ...knowledgeTarget(), meaningRevision: 99 },
        { ...knowledgeTarget(), villageId: VillageId.from('synthetic:v2') },
      ])
        await expect(
          f.work.run((tx) =>
            repository.appendKnowledge(target, appendInput(), f.principal, tx),
          ),
        ).rejects.toMatchObject({ code: 'missing' });
      expect(
        await db.source.query('SELECT count(*) FROM knowledge_citation_head'),
      ).toEqual([{ count: '0' }]);
    });
    it('replays actual migration ledger and refuses populated rollback without destructive cleanup', async () => {
      expect(await db.source.runMigrations()).toEqual([]);
      // Remove empty test Audit tables first: their external FKs must block DROP.
      await db.source.query(
        'DROP TABLE synthetic_knowledge_citation_audit; DROP TABLE synthetic_population_citation_audit',
      );
      await db.source.undoLastMigration({ transaction: 'all' });
      expect((await db.source.runMigrations()).map(({ name }) => name)).toEqual(
        ['CitationEvidence1795340000000'],
      );
      for (const kind of ['knowledge', 'population'])
        await db.source.query(
          `CREATE TABLE synthetic_${kind}_citation_audit(event_id text PRIMARY KEY REFERENCES ${kind}_citation_event(event_id) ON DELETE RESTRICT,actor_id uuid NOT NULL REFERENCES iam_principal(id))`,
        );
      const f = citationFixture(db);
      await f.work.run((tx) =>
        f.repository.appendPopulation(
          populationTarget(),
          appendInput(),
          f.principal,
          tx,
        ),
      );
      await expect(
        db.source.undoLastMigration({ transaction: 'all' }),
      ).rejects.toThrow('Refusing populated citation rollback.');
      expect(await db.source.runMigrations()).toEqual([]);
    });
  },
);
