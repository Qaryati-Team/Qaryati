import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import type { TransactionContext } from '../src/common/application/security-context';
import { DATABASE_MIGRATIONS } from '../src/database/database-options';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import { KnowledgeClaimId } from '../src/modules/knowledge/domain';
import { KnowledgeStorage1795160000000 } from '../src/modules/knowledge/infrastructure/persistence/knowledge.migration';
import { ProtectedSources1795110000000 } from '../src/modules/sources/infrastructure/persistence/protected-source.migration';
import { CitationEvidence1795340000000 } from '../src/modules/sources/infrastructure/persistence/citation-evidence.migration';
import {
  evaluateIndependentAssessment,
  VerificationDenialReason,
  VerificationEvidenceAdequacy,
} from '../src/modules/verification/domain';
import { PostgresVerificationTargetStore } from '../src/modules/verification/infrastructure/persistence';
import { VillageId } from '../src/modules/village/domain';

const integration =
  process.env.IDENTITY_TEST_ALLOW_SCHEMA === 'true' ? describe : describe.skip;

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((fulfill) => {
    resolve = fulfill;
  });
  return { promise, resolve };
}

integration(
  'VER-01 exact locked Knowledge/Citation snapshot on real PostgreSQL',
  () => {
    const schema = `ver_target_test_${randomUUID().replaceAll('-', '')}`;
    const village = VillageId.from(
      `synthetic:verification:village:${randomUUID()}`,
    );
    const author = randomUUID();
    const editor = randomUUID();
    const verifier = randomUUID();
    let bootstrap: DataSource;
    let source: DataSource;
    let work: IdentityUnitOfWork;
    let targets: PostgresVerificationTargetStore;
    const selectedMeanings = new Map<string, number>();
    let claim: KnowledgeClaimId;
    let citationSource: string;

    const connection = () => ({
      type: 'postgres' as const,
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT ?? 5432),
      database: process.env.DB_NAME,
      username: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      synchronize: false,
      migrationsRun: false,
      logging: false as const,
      connectTimeoutMS: 3000,
    });

    beforeAll(async () => {
      if (
        !/^[a-z0-9_]+_test$/.test(process.env.DB_NAME ?? '') ||
        !['127.0.0.1', 'localhost'].includes(process.env.DB_HOST ?? '') ||
        !process.env.DB_USER ||
        !process.env.DB_PASSWORD
      ) {
        throw new Error(
          'Only isolated loopback _test PostgreSQL is permitted.',
        );
      }
      bootstrap = await new DataSource(connection()).initialize();
      await bootstrap.query(`CREATE SCHEMA "${schema}"`);
      source = await new DataSource({
        ...connection(),
        schema,
        migrations: [
          ...DATABASE_MIGRATIONS,
          KnowledgeStorage1795160000000,
          ProtectedSources1795110000000,
          CitationEvidence1795340000000,
        ],
        extra: {
          options: `-c search_path=${schema}`,
          statement_timeout: 5000,
          max: 6,
        },
      }).initialize();
      expect(await source.runMigrations()).toHaveLength(
        DATABASE_MIGRATIONS.length + 3,
      );
      expect(await source.runMigrations()).toHaveLength(0);
      work = new IdentityUnitOfWork(source);
      // Synthetic selector ONLY: it is not an approved current-head authority.
      targets = new PostgresVerificationTargetStore(work, {
        resolveLocked: async (_village, targetClaim) => {
          const meaningRevision = selectedMeanings.get(targetClaim.value);
          return meaningRevision === undefined
            ? { status: 'unavailable' as const }
            : { status: 'current' as const, meaningRevision };
        },
      });
      await work.run(async (tx) => {
        const m = work.manager(tx);
        await m.query(
          "INSERT INTO iam_principal(id,kind) VALUES($1,'human'),($2,'human'),($3,'human')",
          [author, editor, verifier],
        );
        await m.query(
          "INSERT INTO village(id,identity_status) VALUES($1,'resolved')",
          [village.value],
        );
        await m.query(
          "INSERT INTO village_name(village_id,name_ordinal,name_text) VALUES($1,0,'Synthetic verification village')",
          [village.value],
        );
        await m.query(
          "INSERT INTO village_name_role(village_id,name_ordinal,role_code) VALUES($1,0,'current-common')",
          [village.value],
        );
        await m.query(
          "INSERT INTO village_identity_fact(village_id,fact_ordinal,kind,description) VALUES($1,0,'place','Synthetic location')",
          [village.value],
        );
        await m.query(
          "INSERT INTO village_administrative_affiliation(village_id,knowledge_state) VALUES($1,'unknown')",
          [village.value],
        );
        await m.query(
          "INSERT INTO village_geographic_proximity(village_id,knowledge_state) VALUES($1,'unknown')",
          [village.value],
        );
      });
    }, 30000);

    beforeEach(async () => {
      claim = KnowledgeClaimId.from(
        `synthetic:verification:claim:${randomUUID()}`,
      );
      citationSource = `synthetic:source:${randomUUID()}`;
      await work.run(async (tx) => {
        const m = work.manager(tx);
        await m.query(
          'INSERT INTO knowledge_claim(id,author_principal_id) VALUES($1,$2)',
          [claim.value, author],
        );
        await m.query(
          'INSERT INTO knowledge_claim_village(claim_id,village_id) VALUES($1,$2)',
          [claim.value, village.value],
        );
        await m.query(
          'INSERT INTO knowledge_revision(claim_id,meaning_revision,statement,editor_principal_id,reason) VALUES($1,1,$2,$3,$4)',
          [claim.value, 'Synthetic meaning 1', author, 'Synthetic creation'],
        );
        await m.query(
          'INSERT INTO knowledge_revision(claim_id,meaning_revision,statement,editor_principal_id,reason) VALUES($1,2,$2,$3,$4)',
          [
            claim.value,
            'Synthetic changed meaning 2',
            editor,
            'Synthetic material edit',
          ],
        );
        await m.query(
          "INSERT INTO information_source(id,origin_type,origin_context) VALUES($1,'other','Synthetic test source')",
          [citationSource],
        );
        await m.query(
          'INSERT INTO knowledge_citation_head(claim_id,evidence_version) VALUES($1,0)',
          [claim.value],
        );
        for (const v of [1, 2]) {
          await m.query(
            `INSERT INTO knowledge_citation_event
             (event_id,claim_id,meaning_revision,village_id,source_id,actor_id,evidence_version,reason)
           VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,
            [
              `synthetic:citation:${randomUUID()}`,
              claim.value,
              2,
              village.value,
              citationSource,
              editor,
              v,
              'Synthetic cited evidence',
            ],
          );
          await m.query(
            'UPDATE knowledge_citation_head SET evidence_version=$1 WHERE claim_id=$2',
            [v, claim.value],
          );
        }
      });
      selectedMeanings.set(claim.value, 2);
    });

    afterAll(async () => {
      if (source?.isInitialized) await source.destroy();
      if (bootstrap?.isInitialized) {
        if (!/^ver_target_test_[a-f0-9]{32}$/.test(schema))
          throw new Error('Unsafe disposable test schema.');
        await bootstrap.query(`DROP SCHEMA "${schema}" CASCADE`);
        await bootstrap.destroy();
      }
    });

    const load = () => work.run((tx) => targets.loadLocked(village, claim, tx));

    it('reads and freezes actual author, all meaning editors and exact citation head', async () => {
      const data = await load();
      expect(data.status).toBe('current');
      if (data.status !== 'current') throw new Error('Missing seeded target.');
      expect(data.villageId).toBe(village);
      expect(data.target).toMatchObject({
        claimId: claim,
        meaningRevision: 2,
        evidenceVersion: 2,
        authorPrincipalId: author,
        materialEditorPrincipalIds: [author, editor],
      });
      expect(Object.isFrozen(data)).toBe(true);
      expect(Object.isFrozen(data.target)).toBe(true);
      expect(Object.isFrozen(data.target.materialEditorPrincipalIds)).toBe(
        true,
      );
    });

    it('supplies trusted authorship and editors to the independent decision', async () => {
      const loaded = await load();
      if (loaded.status !== 'current')
        throw new Error('Missing seeded target.');
      const make = (id: string) =>
        evaluateIndependentAssessment({
          target: loaded.target,
          trustedVerifierPrincipalId: id,
          scopedAuthority: 'allow',
          expectedMeaningRevision: 2,
          expectedEvidenceVersion: 2,
          evidenceAdequacy: VerificationEvidenceAdequacy.Sufficient,
        });
      expect(make(author)).toEqual({
        outcome: 'denied',
        reason: VerificationDenialReason.SelfVerification,
      });
      expect(make(editor)).toEqual({
        outcome: 'denied',
        reason: VerificationDenialReason.SelfVerification,
      });
      expect(make(verifier).outcome).toBe('eligible');
      // The 'allow' and evidence sufficiency above are synthetic domain inputs,
      // NOT actual V grants, U04 permission or an operational assessment.
    });

    it('rejects missing or wrong Village associations', async () => {
      await work.run(async (tx) => {
        expect(
          await targets.loadLocked(
            VillageId.from('synthetic:unrelated-village'),
            claim,
            tx,
          ),
        ).toEqual({ status: 'missing' });
        expect(
          await targets.loadLocked(
            village,
            KnowledgeClaimId.from('synthetic:absent-claim'),
            tx,
          ),
        ).toEqual({ status: 'missing' });
      });
    });

    it('recognizes a later meaning revision as a changed snapshot', async () => {
      const before = await load();
      if (before.status !== 'current') throw new Error('Missing.');
      await work.run((tx) =>
        work
          .manager(tx)
          .query(
            "INSERT INTO knowledge_revision(claim_id,meaning_revision,statement,editor_principal_id,reason) VALUES($1,3,'Synthetic meaning 3',$2,'Third meaning revision')",
            [claim.value, editor],
          ),
      );
      selectedMeanings.set(claim.value, 3);
      const after = await load();
      if (after.status !== 'current') throw new Error('Missing.');
      expect(after.target.meaningRevision).toBe(3);
      expect(after.target.materialEditorPrincipalIds).toEqual([author, editor]);
      expect(
        evaluateIndependentAssessment({
          target: after.target,
          trustedVerifierPrincipalId: verifier,
          scopedAuthority: 'allow',
          expectedMeaningRevision: before.target.meaningRevision,
          expectedEvidenceVersion: before.target.evidenceVersion,
          evidenceAdequacy: VerificationEvidenceAdequacy.Sufficient,
        }),
      ).toEqual({
        outcome: 'denied',
        reason: VerificationDenialReason.StaleMeaning,
      });
    });

    it('recognizes a later citation head and does not silently reuse an old assessment', async () => {
      const before = await load();
      if (before.status !== 'current') throw new Error('Missing.');
      await work.run(async (tx) => {
        const m = work.manager(tx);
        await m.query(
          `INSERT INTO knowledge_citation_event
           (event_id,claim_id,meaning_revision,village_id,source_id,actor_id,evidence_version,reason)
         VALUES($1,$2,2,$3,$4,$5,3,'Synthetic citation head 3')`,
          [
            `synthetic:citation:${randomUUID()}`,
            claim.value,
            village.value,
            citationSource,
            editor,
          ],
        );
        await m.query(
          'UPDATE knowledge_citation_head SET evidence_version=3 WHERE claim_id=$1',
          [claim.value],
        );
      });
      const after = await load();
      if (after.status !== 'current') throw new Error('Missing.');
      expect(after.target.evidenceVersion).toBe(3);
      expect(
        evaluateIndependentAssessment({
          target: after.target,
          trustedVerifierPrincipalId: verifier,
          scopedAuthority: 'allow',
          expectedMeaningRevision: before.target.meaningRevision,
          expectedEvidenceVersion: before.target.evidenceVersion,
          evidenceAdequacy: VerificationEvidenceAdequacy.Sufficient,
        }),
      ).toEqual({
        outcome: 'denied',
        reason: VerificationDenialReason.StaleEvidence,
      });
    });

    it('rejects a missing citation head without hiding assertion failures', async () => {
      const bare = `synthetic:bare:${randomUUID()}`;
      // Commit the incomplete fixture first. A failed read below poisons only
      // its own second unit, not the setup transaction.
      await work.run(async (tx) => {
        const m = work.manager(tx);
        await m.query(
          'INSERT INTO knowledge_claim(id,author_principal_id) VALUES($1,$2)',
          [bare, author],
        );
        await m.query(
          'INSERT INTO knowledge_claim_village(claim_id,village_id) VALUES($1,$2)',
          [bare, village.value],
        );
        await m.query(
          "INSERT INTO knowledge_revision(claim_id,meaning_revision,statement,editor_principal_id,reason) VALUES($1,1,'Bare statement',$2,'Bare revision')",
          [bare, author],
        );
      });
      selectedMeanings.set(bare, 1);
      let actual: unknown;
      await expect(
        work.run(async (tx) => {
          actual = await targets.loadLocked(
            village,
            KnowledgeClaimId.from(bare),
            tx,
          );
        }),
      ).rejects.toThrow();
      // Outside the catching/rollback path: this cannot be swallowed.
      expect(actual).toEqual({ status: 'unavailable' });
    });

    it('does not derive current meaning from the maximum stored number', async () => {
      await work.run((tx) =>
        work
          .manager(tx)
          .query(
            "INSERT INTO knowledge_revision(claim_id,meaning_revision,statement,editor_principal_id,reason) VALUES($1,9,'Synthetic historical row',$2,'Out-of-order supplied revision')",
            [claim.value, editor],
          ),
      );
      // The explicitly provided SYNTHETIC selection remains revision 2.
      const chosen = await load();
      if (chosen.status !== 'current')
        throw new Error('Missing synthetic selection.');
      expect(chosen.target.meaningRevision).toBe(2);
      expect(chosen.target.materialEditorPrincipalIds).toEqual([
        author,
        editor,
      ]);

      // Removing the selector MUST NOT permit a fallback to revision 9.
      selectedMeanings.delete(claim.value);
      let missingSelection: unknown;
      await expect(
        work.run(async (tx) => {
          missingSelection = await targets.loadLocked(village, claim, tx);
        }),
      ).rejects.toThrow();
      expect(missingSelection).toEqual({ status: 'unavailable' });
    });

    it('denies missing or inconsistent current-meaning decisions', async () => {
      const withoutProvider = new PostgresVerificationTargetStore(work);
      let missing: unknown;
      await expect(
        work.run(async (tx) => {
          missing = await withoutProvider.loadLocked(village, claim, tx);
        }),
      ).rejects.toThrow();
      expect(missing).toEqual({ status: 'unavailable' });

      selectedMeanings.set(claim.value, 77);
      let invalid: unknown;
      await expect(
        work.run(async (tx) => {
          invalid = await targets.loadLocked(village, claim, tx);
        }),
      ).rejects.toThrow();
      expect(invalid).toEqual({ status: 'unavailable' });
    });

    it('rejects forged/closed transaction contexts and never leaks a target', async () => {
      await expect(
        targets.loadLocked(village, claim, {} as TransactionContext),
      ).resolves.toEqual({ status: 'unavailable' });
      let old!: TransactionContext;
      await work.run(async (tx) => {
        old = tx;
      });
      await expect(targets.loadLocked(village, claim, old)).resolves.toEqual({
        status: 'unavailable',
      });
    });

    it('holds a real claim/head lock against a competing citation writer', async () => {
      const locked = deferred<number>();
      const release = deferred<void>();
      const waiting = deferred<number>();
      const holder = work.run(async (tx) => {
        const [{ pid }] = (await work
          .manager(tx)
          .query('SELECT pg_backend_pid() AS pid')) as { pid: number }[];
        const snapshot = await targets.loadLocked(village, claim, tx);
        if (snapshot.status !== 'current') throw new Error('Missing.');
        locked.resolve(pid);
        await release.promise;
      });
      let waiter: Promise<unknown> | undefined;
      try {
        const pid = await locked.promise;
        waiter = work.run(async (tx) => {
          const [{ pid: waitingPid }] = (await work
            .manager(tx)
            .query('SELECT pg_backend_pid() AS pid')) as { pid: number }[];
          waiting.resolve(waitingPid);
          const m = work.manager(tx);
          await m.query(
            `INSERT INTO knowledge_citation_event
            (event_id,claim_id,meaning_revision,village_id,source_id,actor_id,evidence_version,reason)
           VALUES($1,$2,2,$3,$4,$5,3,'Competing synthetic citation')`,
            [
              `synthetic:citation:${randomUUID()}`,
              claim.value,
              village.value,
              citationSource,
              editor,
            ],
          );
          await m.query(
            'UPDATE knowledge_citation_head SET evidence_version=3 WHERE claim_id=$1',
            [claim.value],
          );
        });
        const waiterPid = await waiting.promise;
        const deadline = Date.now() + 3000;
        let blocked = false;
        while (Date.now() < deadline) {
          const value: { blocked: boolean }[] = await source.query(
            'SELECT $1::int = ANY(pg_blocking_pids($2::int)) AS blocked',
            [pid, waiterPid],
          );
          if (value[0].blocked) {
            blocked = true;
            break;
          }
        }
        expect(blocked).toBe(true);
        release.resolve();
        await holder;
        await waiter;
        const now = await load();
        if (now.status !== 'current') throw new Error('Missing.');
        expect(now.target.evidenceVersion).toBe(3);
      } finally {
        release.resolve();
        await Promise.allSettled([holder, ...(waiter ? [waiter] : [])]);
      }
    }, 15000);
  },
);
