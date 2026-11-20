import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import type {
  TrustedExecutionContext,
  TrustedPrincipal,
  TransactionContext,
} from '../src/common/application/security-context';
import { KnowledgeClaimId } from '../src/modules/knowledge/domain';
import { PopulationObservationId } from '../src/modules/population/domain';
import { VillageId } from '../src/modules/village/domain';
import { SourceId } from '../src/modules/sources/domain';
import { AppendCitationEvidence } from '../src/modules/sources/application/append-citation-evidence';
import type {
  CitationEvidenceDependencies,
  EvidenceUnitOfWork,
} from '../src/modules/sources/application/citation-evidence.ports';
import { CitationEvidencePostgresFixture } from './support/citation-evidence-postgres';

// Explicit opt-in via these two variables only. No .env loading/password output.
const hasCredentials = Boolean(
  process.env.CITATION_TEST_DB_USER && process.env.CITATION_TEST_DB_PASSWORD,
);
const postgresDescribe = hasCredentials ? describe : describe.skip;
postgresDescribe(
  'Citation Evidence Foundation — typed disposable PostgreSQL fixtures ONLY',
  () => {
    const schema = `citation_test_${randomUUID().replaceAll('-', '')}`;
    let administration: DataSource;
    let source: DataSource;
    let created = false;
    let f: ReturnType<typeof harness>;

    beforeAll(async () => {
      if (process.env.CITATION_TEST_DB_USER !== 'qaryati_test_user')
        throw new Error(
          'Only the explicitly authorized citation test role is accepted.',
        );
      const connection = {
        type: 'postgres' as const,
        host: '127.0.0.1',
        port: 5432,
        database: 'qaryati_src02_test',
        username: process.env.CITATION_TEST_DB_USER,
        password: process.env.CITATION_TEST_DB_PASSWORD,
        synchronize: false,
        migrationsRun: false,
        logging: false as const,
        connectTimeoutMS: 3000,
      };
      administration = await new DataSource(connection).initialize();
      const [database] = await administration.query(
        'SELECT current_database() AS name',
      );
      if (database.name !== 'qaryati_src02_test')
        throw new Error('Unexpected database; no schemas may be created.');
      await administration.query(`CREATE SCHEMA "${schema}"`);
      created = true;
      source = await new DataSource({
        ...connection,
        schema,
        extra: {
          options: `-c search_path=${schema}`,
          max: 6,
          statement_timeout: 5000,
          lock_timeout: 5000,
        },
      }).initialize();
      await new CitationEvidencePostgresFixture(
        source,
        {} as TrustedPrincipal,
      ).install();
    }, 20000);

    afterAll(async () => {
      if (source?.isInitialized) await source.destroy();
      if (administration?.isInitialized) {
        if (created) {
          if (!/^citation_test_[a-f0-9]{32}$/.test(schema))
            throw new Error('Unsafe disposable schema identifier.');
          await administration.query(`DROP SCHEMA "${schema}" CASCADE`);
        }
        await administration.destroy();
      }
    });

    function harness() {
      const id = `synthetic::subject/${randomUUID()}`;
      const villageId = VillageId.from('synthetic::village');
      const claimId = KnowledgeClaimId.from(id);
      const observationId = PopulationObservationId.from(id); // Same text, different typed tables.
      const actor = Object.freeze({}) as TrustedPrincipal;
      const context = Object.freeze({}) as TrustedExecutionContext;
      const fixture = new CitationEvidencePostgresFixture(source, actor);
      let revoked = false;
      let denySource = false;
      const deps: CitationEvidenceDependencies = {
        work: fixture.work,
        knowledge: fixture.knowledge,
        population: fixture.population,
        audit: fixture.audit,
        identity: {
          resolve: async (supplied) =>
            supplied === context
              ? {
                  status: 'resolved',
                  principal: actor,
                  actorRef: 'synthetic::actor',
                }
              : { status: 'denied' },
        },
        policy: {
          authorizeForCommit: async (target, principal, tx) => {
            const check = async () => {
              if (revoked || principal !== actor)
                throw new Error('Synthetic authority revoked.');
            };
            await check();
            fixture.work.register(tx, check);
            const kind =
              target.kind === 'knowledge-claim' ? 'knowledge' : 'population';
            const subject =
              target.kind === 'knowledge-claim'
                ? target.claimId.value
                : target.observationId.value;
            fixture.permit(kind, subject, target.villageId.value, tx);
            return true;
          },
          mayCite: async (sourceId, _target, _principal, tx) => {
            if (denySource) return false;
            const rows = await fixture.work
              .manager(tx)
              .query('SELECT id FROM ce_source_fixture WHERE id=$1', [
                sourceId.value,
              ]);
            return rows.length === 1;
          },
        },
        eventIds: { next: () => `synthetic::event/${randomUUID()}` },
        clock: { now: () => new Date().toISOString() },
      };
      const common = {
        villageId,
        sourceId: SourceId.from('synthetic::source/a'),
        expectedRevision: 2,
        expectedEvidenceVersion: 0,
        reason: 'Synthetic supplementation',
        locator: 'Synthetic protected locator',
      };
      return {
        id,
        villageId,
        claimId,
        observationId,
        context,
        actor,
        fixture,
        deps,
        common,
        knowledge: () => ({ ...common, claimId }),
        population: () => ({ ...common, observationId }),
        revoke: () => {
          revoked = true;
        },
        denySource: () => {
          denySource = true;
        },
        service: new AppendCitationEvidence(deps),
      };
    }
    beforeEach(async () => {
      f = harness();
      await f.fixture.seed('knowledge', f.id, f.villageId.value);
      await f.fixture.seed('population', f.id, f.villageId.value);
    });

    it.each(['knowledge', 'population'] as const)(
      'binds %s evidence and typed mandatory audit to exact revision, preserving independent sources',
      async (kind) => {
        const first =
          kind === 'knowledge'
            ? await f.service.appendKnowledge(f.knowledge(), f.context)
            : await f.service.appendPopulation(f.population(), f.context);
        expect(first).toMatchObject({
          status: 'appended',
          meaningRevision: 2,
          evidenceVersion: 1,
        });
        const second =
          kind === 'knowledge'
            ? await f.service.appendKnowledge(
                {
                  ...f.knowledge(),
                  sourceId: SourceId.from('synthetic::source/b'),
                  expectedEvidenceVersion: 1,
                },
                f.context,
              )
            : await f.service.appendPopulation(
                {
                  ...f.population(),
                  sourceId: SourceId.from('synthetic::source/b'),
                  expectedEvidenceVersion: 1,
                },
                f.context,
              );
        expect(second).toMatchObject({
          status: 'appended',
          meaningRevision: 2,
          evidenceVersion: 2,
        });
        expect(await f.fixture.counts(kind, f.id)).toEqual({
          meaning_revision: 2,
          evidence_version: 2,
          events: 2,
          audits: 2,
        });
        const other = kind === 'knowledge' ? 'population' : 'knowledge';
        expect((await f.fixture.counts(other, f.id)).events).toBe(0);
        const rows = await source.query(
          `SELECT source_id, meaning_revision FROM ce_${kind}_evidence WHERE subject_id=$1 ORDER BY evidence_version`,
          [f.id],
        );
        expect(rows).toEqual([
          { source_id: 'synthetic::source/a', meaning_revision: '2' },
          { source_id: 'synthetic::source/b', meaning_revision: '2' },
        ]);
        expect(Object.keys(first)).not.toContain('locator');
      },
    );

    it('preserves old exact-revision events when meaning changes and keeps a monotonic subject stream', async () => {
      expect(
        await f.service.appendKnowledge(f.knowledge(), f.context),
      ).toMatchObject({ status: 'appended' });
      await f.fixture.advanceMeaning('knowledge', f.id, 3);
      expect(
        await f.service.appendKnowledge(
          { ...f.knowledge(), expectedEvidenceVersion: 1 },
          f.context,
        ),
      ).toEqual({ status: 'conflict' });
      expect(
        await f.service.appendKnowledge(
          { ...f.knowledge(), expectedRevision: 3, expectedEvidenceVersion: 1 },
          f.context,
        ),
      ).toMatchObject({
        status: 'appended',
        meaningRevision: 3,
        evidenceVersion: 2,
      });
      const events = await source.query(
        'SELECT meaning_revision, evidence_version FROM ce_knowledge_evidence WHERE subject_id=$1 ORDER BY evidence_version',
        [f.id],
      );
      expect(events).toEqual([
        { meaning_revision: '2', evidence_version: '1' },
        { meaning_revision: '3', evidence_version: '2' },
      ]);
    });

    it('rejects two same-head concurrent appends with one complete commit and one conflict', async () => {
      let entered = 0;
      let release!: () => void;
      const barrier = new Promise<void>((resolve) => {
        release = resolve;
      });
      // Failure safety only: do not strand a transaction if its peer fails
      // before the barrier. The assertion below still requires BOTH arrivals.
      const cleanupTimer = setTimeout(release, 3000);
      f.fixture.beforeCompare = async () => {
        if (++entered === 2) release();
        await barrier;
      };
      const results = await Promise.all([
        f.service.appendKnowledge(f.knowledge(), f.context),
        f.service.appendKnowledge(
          { ...f.knowledge(), sourceId: SourceId.from('synthetic::source/b') },
          f.context,
        ),
      ]).finally(() => {
        clearTimeout(cleanupTimer);
        release();
      });
      expect(entered).toBe(2);
      expect(results.map((result) => result.status).sort()).toEqual([
        'appended',
        'conflict',
      ]);
      expect(await f.fixture.counts('knowledge', f.id)).toEqual({
        meaning_revision: 2,
        evidence_version: 1,
        events: 1,
        audits: 1,
      });
    });

    it('rejects a meaning race between reading the snapshot and atomically appending', async () => {
      f.fixture.beforeCompare = async () => {
        await f.fixture.advanceMeaning('knowledge', f.id, 3);
      };
      expect(await f.service.appendKnowledge(f.knowledge(), f.context)).toEqual(
        { status: 'conflict' },
      );
      expect(await f.fixture.counts('knowledge', f.id)).toEqual({
        meaning_revision: 3,
        evidence_version: 0,
        events: 0,
        audits: 0,
      });
    });

    it.each(['audit', 'insert', 'revocation'] as const)(
      'rolls back event, head and audit on %s failure',
      async (failure) => {
        f.fixture.failAudit = failure === 'audit';
        f.fixture.failAfterInsert = failure === 'insert';
        if (failure === 'revocation') f.fixture.afterAudit = f.revoke;
        expect(
          await f.service.appendKnowledge(f.knowledge(), f.context),
        ).toEqual({ status: 'unavailable' });
        expect(await f.fixture.counts('knowledge', f.id)).toEqual({
          meaning_revision: 2,
          evidence_version: 0,
          events: 0,
          audits: 0,
        });
      },
    );

    it('keeps the unit rollback-only when an intermediate caller catches a required audit failure', async () => {
      f.fixture.failAudit = true;
      const catchingWork: EvidenceUnitOfWork = {
        async run<T>(
          callback: (tx: TransactionContext) => Promise<T>,
        ): Promise<T> {
          return f.fixture.work.run(async (tx) => {
            try {
              return await callback(tx);
            } catch {
              return undefined as T;
            }
          });
        },
        deny: (tx) => f.fixture.work.deny(tx),
      };
      expect(
        await new AppendCitationEvidence({
          ...f.deps,
          work: catchingWork,
        }).appendKnowledge(f.knowledge(), f.context),
      ).toEqual({ status: 'unavailable' });
      expect(await f.fixture.counts('knowledge', f.id)).toEqual({
        meaning_revision: 2,
        evidence_version: 0,
        events: 0,
        audits: 0,
      });
    });

    it('does not persist when mandatory audit is absent or source/context authority is denied', async () => {
      expect(
        await new AppendCitationEvidence({
          ...f.deps,
          audit: undefined,
        }).appendKnowledge(f.knowledge(), f.context),
      ).toEqual({ status: 'unavailable' });
      expect(
        await f.service.appendKnowledge(
          f.knowledge(),
          {} as TrustedExecutionContext,
        ),
      ).toEqual({ status: 'denied' });
      f.denySource();
      expect(await f.service.appendKnowledge(f.knowledge(), f.context)).toEqual(
        { status: 'denied' },
      );
      expect(await f.fixture.counts('knowledge', f.id)).toEqual({
        meaning_revision: 2,
        evidence_version: 0,
        events: 0,
        audits: 0,
      });
    });

    it('protects head reads and checks actual Village association, without revealing other contexts', async () => {
      const target = {
        kind: 'knowledge-claim' as const,
        claimId: f.claimId,
        villageId: f.villageId,
      };
      await f.fixture.work.run(async (tx) =>
        expect(await f.fixture.knowledge.current(target, tx)).toEqual({
          status: 'denied',
        }),
      );
      expect(
        await f.service.appendKnowledge(
          {
            ...f.knowledge(),
            villageId: VillageId.from('synthetic::other-village'),
          },
          f.context,
        ),
      ).toEqual({ status: 'missing' });
      expect(await f.fixture.counts('knowledge', f.id)).toEqual({
        meaning_revision: 2,
        evidence_version: 0,
        events: 0,
        audits: 0,
      });
    });

    it('enforces real separate typed revision/source/event-audit FKs in the fixture schema', async () => {
      const populationOnly = `synthetic::population-only/${randomUUID()}`;
      await f.fixture.seed('population', populationOnly, f.villageId.value);
      await expect(
        source.query(
          'INSERT INTO ce_knowledge_evidence(event_id,subject_id,meaning_revision,evidence_version,source_id,actor_ref,recorded_at,reason) VALUES ($1,$2,2,1,$3,$4,now(),$5)',
          [
            'synthetic::bad-kind',
            populationOnly,
            'synthetic::source/a',
            'synthetic::actor',
            'synthetic',
          ],
        ),
      ).rejects.toMatchObject({ driverError: { code: '23503' } });
      await expect(
        source.query(
          'INSERT INTO ce_knowledge_evidence(event_id,subject_id,meaning_revision,evidence_version,source_id,actor_ref,recorded_at,reason) VALUES ($1,$2,99,1,$3,$4,now(),$5)',
          [
            'synthetic::bad-revision',
            f.id,
            'synthetic::source/a',
            'synthetic::actor',
            'synthetic',
          ],
        ),
      ).rejects.toMatchObject({ driverError: { code: '23503' } });
      await expect(
        source.query(
          'INSERT INTO ce_knowledge_evidence(event_id,subject_id,meaning_revision,evidence_version,source_id,actor_ref,recorded_at,reason) VALUES ($1,$2,2,1,$3,$4,now(),$5)',
          [
            'synthetic::bad-source',
            f.id,
            'synthetic::missing-source',
            'synthetic::actor',
            'synthetic',
          ],
        ),
      ).rejects.toMatchObject({ driverError: { code: '23503' } });
      await expect(
        source.query(
          'INSERT INTO ce_knowledge_audit VALUES ($1,$2,2,$3,$4,now())',
          ['synthetic::missing-event', f.id, 'synthetic::actor', 'synthetic'],
        ),
      ).rejects.toMatchObject({ driverError: { code: '23503' } });
    });

    it('rejects inconsistent heads, nonpositive evidence and out-of-range versions at commit', async () => {
      await expect(
        source.query(
          'INSERT INTO ce_knowledge_evidence(event_id,subject_id,meaning_revision,evidence_version,source_id,actor_ref,recorded_at,reason) VALUES ($1,$2,2,1,$3,$4,now(),$5)',
          [
            'synthetic::head-not-advanced',
            f.id,
            'synthetic::source/a',
            'synthetic::actor',
            'synthetic',
          ],
        ),
      ).rejects.toMatchObject({ driverError: { code: '23514' } });
      await expect(
        source.transaction((manager) =>
          manager.query(
            'UPDATE ce_knowledge_subject SET evidence_version=1 WHERE id=$1',
            [f.id],
          ),
        ),
      ).rejects.toMatchObject({ driverError: { code: '23514' } });
      await expect(
        source.query(
          'UPDATE ce_knowledge_subject SET evidence_version=9007199254740992 WHERE id=$1',
          [f.id],
        ),
      ).rejects.toMatchObject({ driverError: { code: '23514' } });
      await expect(
        source.query(
          'INSERT INTO ce_knowledge_evidence(event_id,subject_id,meaning_revision,evidence_version,source_id,actor_ref,recorded_at,reason) VALUES ($1,$2,2,0,$3,$4,now(),$5)',
          [
            'synthetic::zero-event',
            f.id,
            'synthetic::source/a',
            'synthetic::actor',
            'synthetic',
          ],
        ),
      ).rejects.toMatchObject({ driverError: { code: '23514' } });
      expect((await f.fixture.counts('knowledge', f.id)).evidence_version).toBe(
        0,
      );
    });

    it('rejects UPDATE/DELETE/TRUNCATE of event and audit history', async () => {
      expect(
        await f.service.appendKnowledge(f.knowledge(), f.context),
      ).toMatchObject({ status: 'appended' });
      for (const table of ['ce_knowledge_evidence', 'ce_knowledge_audit']) {
        for (const sql of [
          `UPDATE ${table} SET reason='changed' WHERE subject_id=$1`,
          `DELETE FROM ${table} WHERE subject_id=$1`,
        ])
          await expect(source.query(sql, [f.id])).rejects.toMatchObject({
            driverError: { code: '0A000' },
          });
        await expect(
          source.query(`TRUNCATE ${table} CASCADE`),
        ).rejects.toMatchObject({ driverError: { code: '0A000' } });
      }
      expect(await f.fixture.counts('knowledge', f.id)).toEqual({
        meaning_revision: 2,
        evidence_version: 1,
        events: 1,
        audits: 1,
      });
    });

    it('does not promise replay: stale retry conflicts and colliding event identity rolls back', async () => {
      const deps = {
        ...f.deps,
        eventIds: { next: () => `synthetic::fixed/${f.id}` },
      };
      const service = new AppendCitationEvidence(deps);
      expect(
        await service.appendKnowledge(f.knowledge(), f.context),
      ).toMatchObject({ status: 'appended' });
      expect(await service.appendKnowledge(f.knowledge(), f.context)).toEqual({
        status: 'conflict',
      });
      expect(
        await service.appendKnowledge(
          { ...f.knowledge(), expectedEvidenceVersion: 1 },
          f.context,
        ),
      ).toEqual({ status: 'unavailable' });
      expect(await f.fixture.counts('knowledge', f.id)).toEqual({
        meaning_revision: 2,
        evidence_version: 1,
        events: 1,
        audits: 1,
      });
      expect(
        await source.query(
          'SELECT count(*)::int AS total FROM ce_source_fixture',
        ),
      ).toEqual([{ total: 2 }]);
    });
  },
);
