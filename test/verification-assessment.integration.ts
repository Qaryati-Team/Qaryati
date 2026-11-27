import { randomUUID } from 'node:crypto';
import { DataSource, type MigrationInterface } from 'typeorm';
import type {
  TransactionContext,
  TrustedPrincipal,
} from '../src/common/application/security-context';
import { DATABASE_MIGRATIONS } from '../src/database/database-options';
import {
  AuthenticationService,
  SessionIssuer,
} from '../src/modules/identity/application/authentication';
import { IDENTITY_ENTITIES } from '../src/modules/identity/infrastructure/entities';
import { IdentityStore } from '../src/modules/identity/infrastructure/identity-store';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import { KnowledgeClaimId } from '../src/modules/knowledge/domain';
import { KnowledgeStorage1795160000000 } from '../src/modules/knowledge/infrastructure/persistence/knowledge.migration';
import { ProtectedSources1795110000000 } from '../src/modules/sources/infrastructure/persistence/protected-source.migration';
import { CitationEvidence1795340000000 } from '../src/modules/sources/infrastructure/persistence/citation-evidence.migration';
import { VillageId } from '../src/modules/village/domain';
import {
  PostgresVerificationAssessment,
  VerificationAssessment1795520000000,
  VerificationAssessmentEntity,
} from '../src/modules/verification/infrastructure/persistence';

const integration =
  process.env.IDENTITY_TEST_ALLOW_SCHEMA === 'true' ? describe : describe.skip;

integration(
  'VER-01 actual PostgreSQL assessment persistence (isolated)',
  () => {
    const schema = `ver01_test_${randomUUID().replaceAll('-', '')}`;
    const villageId = `village::ver01/${randomUUID()}`;
    const claimId = `knowledge::ver01/${randomUUID()}`;
    const sourceId = `source::ver01/${randomUUID()}`;
    const authorId = randomUUID();
    const verifierId = randomUUID();
    let admin: DataSource;
    let source: DataSource;
    let work: IdentityUnitOfWork;
    let writer: PostgresVerificationAssessment;
    let principal: TrustedPrincipal;

    const options = () => ({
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

    const candidate = () => ({
      claimId: KnowledgeClaimId.from(claimId),
      meaningRevision: 1,
      assessedEvidenceVersion: 1,
      verifierPrincipalId: verifierId,
    });

    beforeAll(async () => {
      if (
        !/^[a-z0-9_]+_test$/.test(process.env.DB_NAME ?? '') ||
        !['127.0.0.1', 'localhost', '::1'].includes(
          process.env.DB_HOST ?? '',
        ) ||
        !process.env.DB_USER ||
        !process.env.DB_PASSWORD
      ) {
        throw new Error(
          'Only explicit loopback _test PostgreSQL is permitted.',
        );
      }
      admin = await new DataSource(options()).initialize();
      await admin.query(`CREATE SCHEMA "${schema}"`);
      source = await new DataSource({
        ...options(),
        schema,
        entities: [...IDENTITY_ENTITIES, VerificationAssessmentEntity],
        migrations: [
          ...DATABASE_MIGRATIONS,
          KnowledgeStorage1795160000000,
          ProtectedSources1795110000000,
          CitationEvidence1795340000000,
          VerificationAssessment1795520000000,
        ],
        extra: {
          options: `-c search_path=${schema}`,
          max: 6,
          statement_timeout: 5000,
        },
      }).initialize();

      expect(await source.runMigrations()).toHaveLength(
        DATABASE_MIGRATIONS.length + 4,
      );
      expect(await source.runMigrations()).toHaveLength(0);
      // Isolated synthetic stand-in only: the real KnowledgeAssessmentRecorded
      // D11 schema/provider is not accepted or registered for runtime.
      await source.query(`
        CREATE TABLE verification_assessment_test_audit (
          audit_id uuid PRIMARY KEY,
          assessment_id uuid NOT NULL REFERENCES verification_assessment(id)
            ON DELETE RESTRICT,
          actor_id uuid NOT NULL REFERENCES iam_principal(id)
            ON DELETE RESTRICT,
          reason text NOT NULL CHECK (btrim(reason) <> ''),
          occurred_at timestamptz NOT NULL DEFAULT clock_timestamp()
        )
      `);
      work = new IdentityUnitOfWork(source);

      await work.run(async (transaction) => {
        const m = work.manager(transaction);
        await m.query(
          'INSERT INTO iam_principal (id, kind, disabled) VALUES ($1, $3, false), ($2, $3, false)',
          [authorId, verifierId, 'human'],
        );
        await m.query(
          "INSERT INTO village (id, identity_status) VALUES ($1, 'resolved')",
          [villageId],
        );
        await m.query(
          'INSERT INTO village_name(village_id, name_ordinal, name_text) VALUES ($1, 0, $2)',
          [villageId, 'Synthetic Verification Village'],
        );
        await m.query(
          "INSERT INTO village_name_role(village_id, name_ordinal, role_code) VALUES ($1, 0, 'current-common')",
          [villageId],
        );
        await m.query(
          "INSERT INTO village_identity_fact(village_id, fact_ordinal, kind, description) VALUES ($1, 0, 'place', 'Synthetic place')",
          [villageId],
        );
        await m.query(
          "INSERT INTO village_administrative_affiliation(village_id, knowledge_state) VALUES ($1, 'unknown')",
          [villageId],
        );
        await m.query(
          "INSERT INTO village_geographic_proximity(village_id, knowledge_state) VALUES ($1, 'unknown')",
          [villageId],
        );
        await m.query(
          'INSERT INTO knowledge_claim(id, author_principal_id) VALUES ($1, $2)',
          [claimId, authorId],
        );
        await m.query(
          'INSERT INTO knowledge_claim_village(claim_id, village_id) VALUES ($1, $2)',
          [claimId, villageId],
        );
        await m.query(
          'INSERT INTO knowledge_revision(claim_id, meaning_revision, statement, editor_principal_id, reason) VALUES ($1, 1, $2, $3, $4)',
          [
            claimId,
            'Synthetic historical statement',
            authorId,
            'Synthetic first revision',
          ],
        );
        await m.query(
          "INSERT INTO information_source(id, origin_type, origin_context) VALUES ($1, 'other', 'Synthetic restricted source')",
          [sourceId],
        );
        await m.query(
          'INSERT INTO knowledge_citation_head(claim_id, evidence_version) VALUES ($1, 0)',
          [claimId],
        );
        await m.query(
          `INSERT INTO knowledge_citation_event
          (event_id, claim_id, meaning_revision, village_id, source_id, actor_id,
           evidence_version, reason)
         VALUES ($1, $2, 1, $3, $4, $5, 1, $6)`,
          [
            `citation::${randomUUID()}`,
            claimId,
            villageId,
            sourceId,
            authorId,
            'Initial test citation',
          ],
        );
        await m.query(
          'UPDATE knowledge_citation_head SET evidence_version = 1 WHERE claim_id = $1',
          [claimId],
        );
      });
      const store = new IdentityStore(source, work);
      const issuer = new SessionIssuer(store, () => true);
      const issued = await issuer.issue(verifierId, 300000);
      const auth = new AuthenticationService(store);
      const signedIn = await auth.authenticate(`Bearer ${issued.token}`);
      if (signedIn.status !== 'authenticated') throw new Error('Auth failed.');
      principal = signedIn.principal;
      // Synthetic test-only decision; no operational current-meaning
      // provider is registered or inferred from storage order.
      writer = new PostgresVerificationAssessment(auth, work, {
        resolveLocked: async () => ({
          status: 'current' as const,
          meaningRevision: 1,
        }),
      });
    }, 30000);

    afterAll(async () => {
      if (source?.isInitialized) await source.destroy();
      if (admin?.isInitialized) {
        if (!/^ver01_test_[a-f0-9]{32}$/.test(schema))
          throw new Error('Unsafe disposable schema.');
        await admin.query(`DROP SCHEMA "${schema}" CASCADE`);
        await admin.destroy();
      }
    });

    const rows = () =>
      source.query(
        'SELECT claim_id, village_id, meaning_revision, evidence_version, verifier_principal_id, reason, assessed_at FROM verification_assessment ORDER BY assessed_at',
      );

    const append = (reason = 'Synthetic independent assessment') =>
      work.run((tx) =>
        writer.append(
          candidate(),
          VillageId.from(villageId),
          principal,
          reason,
          tx,
        ),
      );

    it('saves trusted verifier and exact immutable target/head with DB time', async () => {
      const start = Date.now();
      await append();
      const items = await rows();
      expect(items).toHaveLength(1);
      expect(items[0]).toMatchObject({
        claim_id: claimId,
        village_id: villageId,
        meaning_revision: '1',
        evidence_version: '1',
        verifier_principal_id: verifierId,
        reason: 'Synthetic independent assessment',
      });
      expect(new Date(items[0].assessed_at).getTime()).toBeGreaterThanOrEqual(
        start - 2000,
      );
    });

    it.each(['UPDATE', 'DELETE', 'TRUNCATE'])(
      'blocks %s against historical assessment rows',
      async (operation) => {
        const sql =
          operation === 'UPDATE'
            ? "UPDATE verification_assessment SET reason='tampered'"
            : operation === 'DELETE'
              ? 'DELETE FROM verification_assessment'
              : 'TRUNCATE verification_assessment';
        await expect(source.query(sql)).rejects.toMatchObject({
          // PostgreSQL blocks TRUNCATE before the row trigger when the
          // synthetic D11 audit table has a restrictive assessment FK.
          driverError: { code: operation === 'TRUNCATE' ? '0A000' : '55000' },
        });
        expect(await rows()).toHaveLength(1);
      },
    );

    it('denies forged or mismatched verifier identity and rolls back', async () => {
      const before = await rows();
      await expect(
        work.run((tx) =>
          writer.append(
            { ...candidate(), verifierPrincipalId: authorId },
            VillageId.from(villageId),
            principal,
            'Forged actor',
            tx,
          ),
        ),
      ).rejects.toThrow('Required verification assessment append failed.');
      await expect(
        work.run((tx) =>
          writer.append(
            candidate(),
            VillageId.from(villageId),
            Object.freeze({}) as TrustedPrincipal,
            'Forged handle',
            tx,
          ),
        ),
      ).rejects.toThrow();
      expect(await rows()).toEqual(before);
    });

    it('rejects zero or nonexistent citation versions before insertion', async () => {
      for (const assessedEvidenceVersion of [0, 2]) {
        await expect(
          work.run((tx) =>
            writer.append(
              { ...candidate(), assessedEvidenceVersion },
              VillageId.from(villageId),
              principal,
              'Invalid evidence version',
              tx,
            ),
          ),
        ).rejects.toThrow();
      }
      expect(await rows()).toHaveLength(1);
    });

    it('rejects wrong village, claim or meaning revisions without persistence', async () => {
      await expect(
        work.run((tx) =>
          writer.append(
            candidate(),
            VillageId.from('village::wrong'),
            principal,
            'Wrong Village association',
            tx,
          ),
        ),
      ).rejects.toThrow();
      await expect(
        work.run((tx) =>
          writer.append(
            {
              ...candidate(),
              claimId: KnowledgeClaimId.from('knowledge::absent'),
            },
            VillageId.from(villageId),
            principal,
            'Missing claim',
            tx,
          ),
        ),
      ).rejects.toThrow();
      await expect(
        work.run((tx) =>
          writer.append(
            { ...candidate(), meaningRevision: 2 },
            VillageId.from(villageId),
            principal,
            'Unaccepted revision',
            tx,
          ),
        ),
      ).rejects.toThrow();
      expect(await rows()).toHaveLength(1);
    });

    it('denies persistence without an accepted current-meaning provider', async () => {
      const before = await rows();
      const unconfigured = new PostgresVerificationAssessment(
        new AuthenticationService(new IdentityStore(source, work)),
        work,
      );
      await expect(
        work.run((tx) =>
          unconfigured.append(
            candidate(),
            VillageId.from(villageId),
            principal,
            'No authoritative current decision',
            tx,
          ),
        ),
      ).rejects.toThrow('Required verification assessment append failed.');
      expect(await rows()).toEqual(before);
    });

    it('does not mistake an out-of-order higher stored number for current', async () => {
      await work.run(async (tx) => {
        await work.manager(tx).query(
          `INSERT INTO knowledge_revision
            (claim_id, meaning_revision, statement, editor_principal_id, reason)
           VALUES ($1, 9, $2, $3, $4)`,
          [
            claimId,
            'Synthetic out-of-order revision',
            authorId,
            'Out-of-order fixture',
          ],
        );
      });
      const before = await rows();
      await expect(
        work.run(async (tx) => {
          await writer.append(
            candidate(),
            VillageId.from(villageId),
            principal,
            'Accepted synthetic revision 1 despite stored revision 9',
            tx,
          );
          const staged = await work.manager(tx).query(
            `SELECT meaning_revision, reason FROM verification_assessment
             WHERE reason = $1`,
            ['Accepted synthetic revision 1 despite stored revision 9'],
          );
          expect(staged).toEqual([
            {
              meaning_revision: '1',
              reason: 'Accepted synthetic revision 1 despite stored revision 9',
            },
          ]);
          work.deny(tx); // Preserve baseline rows for subsequent test cases.
        }),
      ).rejects.toThrow();
      expect(await rows()).toEqual(before);
      // A synthetic decision for revision 9 is not sufficient when the
      // claim-wide evidence head contains only revision-1 citation events.
      const selectedNine = new PostgresVerificationAssessment(
        new AuthenticationService(new IdentityStore(source, work)),
        work,
        {
          resolveLocked: async () => ({
            status: 'current' as const,
            meaningRevision: 9,
          }),
        },
      );
      await expect(
        work.run((tx) =>
          selectedNine.append(
            { ...candidate(), meaningRevision: 9 },
            VillageId.from(villageId),
            principal,
            'No exact-revision citation at claim watermark',
            tx,
          ),
        ),
      ).rejects.toThrow('Required verification assessment append failed.');
      expect(await rows()).toEqual(before);
      await expect(
        work.run((tx) =>
          writer.append(
            { ...candidate(), meaningRevision: 9 },
            VillageId.from(villageId),
            principal,
            'Reject greatest stored revision 9',
            tx,
          ),
        ),
      ).rejects.toThrow('Required verification assessment append failed.');
      expect(await rows()).toEqual(before);
    });

    it('uses the real owning transaction and rolls back a caught failure', async () => {
      const before = await rows();
      await expect(
        work.run(async (tx) => {
          await writer.append(
            candidate(),
            VillageId.from(villageId),
            principal,
            'Staged row',
            tx,
          );
          try {
            await writer.append(
              { ...candidate(), assessedEvidenceVersion: 100 },
              VillageId.from(villageId),
              principal,
              'Rejected second row',
              tx,
            );
          } catch {
            // Simulate a caller swallowing an error; work must still roll back.
          }
        }),
      ).rejects.toThrow();
      expect(await rows()).toEqual(before);
    });

    it('rolls back a valid staged assessment if the required audit fails', async () => {
      const before = await rows();
      await expect(
        work.run(async (tx: TransactionContext) => {
          await writer.append(
            candidate(),
            VillageId.from(villageId),
            principal,
            'Requires D11 audit',
            tx,
          );
          // No typed D11 assessment provider exists yet. Failure must abort
          // instead of leaving an unaudited assessment persisted.
          work.deny(tx);
          throw new Error('Synthetic mandatory audit failure');
        }),
      ).rejects.toThrow('Synthetic mandatory audit failure');
      expect(await rows()).toEqual(before);
    });

    it('refuses deletion by migration rollback and supports empty replay', async () => {
      expect(await source.runMigrations()).toHaveLength(0);
      const before = await rows();
      expect(before).toHaveLength(1);
      const migration: MigrationInterface =
        new VerificationAssessment1795520000000();
      await expect(
        source.transaction(async ({ queryRunner }) => {
          if (!queryRunner) throw new Error('Expected a transaction runner.');
          await migration.down(queryRunner);
        }),
      ).rejects.toThrow(
        'Protected verification assessments cannot be removed by automatic rollback.',
      );
      expect(await rows()).toEqual(before);
    });

    it('joins the exact D11 target in one transaction', async () => {
      let persistedId = '';
      await work.run(async (tx) => {
        const manager = work.manager(tx);
        const runner = manager.queryRunner;
        expect(runner?.isTransactionActive).toBe(true);
        const receipt = await writer.append(
          candidate(),
          VillageId.from(villageId),
          principal,
          'Synthetic paired assessment',
          tx,
        );
        persistedId = receipt.assessmentId;
        expect(persistedId).toMatch(/^[0-9a-f-]{36}$/i);
        const stored = await manager.query(
          'SELECT id FROM verification_assessment WHERE id = $1',
          [persistedId],
        );
        expect(stored).toEqual([{ id: persistedId }]);
        await manager.query(
          `INSERT INTO verification_assessment_test_audit
            (audit_id, assessment_id, actor_id, reason)
           VALUES ($1, $2, $3, $4)`,
          [randomUUID(), persistedId, verifierId, 'Synthetic exact D11 target'],
        );
        expect(work.manager(tx).queryRunner).toBe(runner);
      });
      const rows = await source.query(
        `SELECT a.assessment_id, v.id, a.actor_id
           FROM verification_assessment_test_audit a
           JOIN verification_assessment v ON v.id = a.assessment_id
          WHERE a.assessment_id = $1`,
        [persistedId],
      );
      expect(rows).toEqual([
        {
          assessment_id: persistedId,
          id: persistedId,
          actor_id: verifierId,
        },
      ]);
    });

    it('rolls back the assessment and D11 audit together', async () => {
      const before = await source.query(
        'SELECT count(*) AS count FROM verification_assessment_test_audit',
      );
      const previous = await rows();
      let stagedId = '';
      await expect(
        work.run(async (tx) => {
          const manager = work.manager(tx);
          const receipt = await writer.append(
            candidate(),
            VillageId.from(villageId),
            principal,
            'Synthetic paired rollback',
            tx,
          );
          stagedId = receipt.assessmentId;
          await manager.query(
            `INSERT INTO verification_assessment_test_audit
              (audit_id, assessment_id, actor_id, reason)
             VALUES ($1, $2, $3, $4)`,
            [randomUUID(), stagedId, verifierId, 'Audit then rollback'],
          );
          // A failed required participant must poison the whole physical
          // transaction, even if an inner exception is swallowed.
          try {
            await manager.query(
              `INSERT INTO verification_assessment_test_audit
                (audit_id, assessment_id, actor_id, reason)
               VALUES ($1, $2, $3, $4)`,
              [randomUUID(), randomUUID(), verifierId, 'Missing target'],
            );
          } catch {
            work.deny(tx);
          }
        }),
      ).rejects.toThrow();
      expect(
        await source.query(
          'SELECT id FROM verification_assessment WHERE id = $1',
          [stagedId],
        ),
      ).toHaveLength(0);
      expect(await rows()).toEqual(previous);
      expect(
        await source.query(
          'SELECT count(*) AS count FROM verification_assessment_test_audit',
        ),
      ).toEqual(before);
    });
  },
);
