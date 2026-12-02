import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import type { TrustedPrincipal } from '../src/common/application/security-context';
import { DATABASE_MIGRATIONS } from '../src/database/database-options';
import { VerificationD11Audit1795840000000 } from '../src/modules/audit/infrastructure/verification-d11-audit.migration';
import { PostgresVerificationD11Audit } from '../src/modules/audit/infrastructure/postgres-verification-d11-audit';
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
import { PostgresVerificationAssessment } from '../src/modules/verification/infrastructure/persistence/postgres-verification-assessment';
import { VerificationAssessment1795520000000 } from '../src/modules/verification/infrastructure/persistence/verification-assessment.migration';
import {
  seedKnowledgeParents,
  SYNTHETIC_AUTHOR,
  SYNTHETIC_EDITOR,
} from './support/knowledge-production-database';

const integration =
  process.env.IDENTITY_TEST_ALLOW_SCHEMA === 'true' ? describe : describe.skip;

integration('Verification D11 Audit — isolated real PostgreSQL', () => {
  const schema = `verification_d11_test_${randomUUID().replaceAll('-', '')}`;
  const claim = KnowledgeClaimId.from(
    `synthetic:verification-d11:${randomUUID()}`,
  );
  const assessmentId = randomUUID();
  let bootstrap: DataSource;
  let source: DataSource;
  let work: IdentityUnitOfWork;
  let audit: PostgresVerificationD11Audit;
  let principal: TrustedPrincipal;
  let author: TrustedPrincipal;

  const config = () => ({
    type: 'postgres' as const,
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT ?? 5432),
    username: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    logging: false as const,
    migrationsRun: false,
    synchronize: false,
    connectTimeoutMS: 3000,
  });

  const candidate = () => ({
    claimId: claim,
    meaningRevision: 1,
    assessedEvidenceVersion: 1,
    verifierPrincipalId: SYNTHETIC_EDITOR,
  });

  const insertAssessment = async (
    manager: ReturnType<IdentityUnitOfWork['manager']>,
    id: string,
  ) => {
    await manager.query(
      `INSERT INTO verification_assessment
         (id, claim_id, village_id, meaning_revision, evidence_version,
          verifier_principal_id, reason)
       VALUES($1,$2,'synthetic:v1',1,1,$3,'Synthetic decision')`,
      [id, claim.value, SYNTHETIC_EDITOR],
    );
  };

  beforeAll(async () => {
    if (
      !/^[a-z0-9_]+_test$/.test(process.env.DB_NAME ?? '') ||
      !['127.0.0.1', 'localhost'].includes(process.env.DB_HOST ?? '') ||
      !process.env.DB_USER ||
      !process.env.DB_PASSWORD
    )
      throw new Error(
        'Verification D11 requires isolated loopback _test PostgreSQL.',
      );
    bootstrap = await new DataSource(config()).initialize();
    await bootstrap.query(`CREATE SCHEMA "${schema}"`);
    source = await new DataSource({
      ...config(),
      schema,
      entities: [...IDENTITY_ENTITIES],
      migrations: [
        ...DATABASE_MIGRATIONS,
        ProtectedSources1795110000000,
        KnowledgeStorage1795160000000,
        CitationEvidence1795340000000,
        VerificationAssessment1795520000000,
        VerificationD11Audit1795840000000,
      ],
      extra: {
        options: `-c search_path=${schema}`,
        max: 5,
        statement_timeout: 5000,
      },
    }).initialize();
    expect(await source.runMigrations()).toHaveLength(
      DATABASE_MIGRATIONS.length + 5,
    );
    expect(await source.runMigrations()).toHaveLength(0);
    await seedKnowledgeParents(source);
    await source.transaction(async (m) => {
      await m.query(
        'INSERT INTO knowledge_claim(id,author_principal_id) VALUES($1,$2)',
        [claim.value, SYNTHETIC_AUTHOR],
      );
      await m.query(
        "INSERT INTO knowledge_claim_village(claim_id,village_id) VALUES($1,'synthetic:v1')",
        [claim.value],
      );
      await m.query(
        "INSERT INTO knowledge_revision(claim_id,meaning_revision,statement,editor_principal_id,reason) VALUES($1,1,'Synthetic meaning',$2,'Synthetic creation')",
        [claim.value, SYNTHETIC_AUTHOR],
      );
      await m.query(
        "INSERT INTO information_source(id,origin_type,origin_context,title) VALUES('synthetic:verification-d11:source','archive','Synthetic','Synthetic source')",
      );
      await m.query(
        'INSERT INTO knowledge_citation_head(claim_id,evidence_version) VALUES($1,0)',
        [claim.value],
      );
      await m.query(
        'UPDATE knowledge_citation_head SET evidence_version=1 WHERE claim_id=$1',
        [claim.value],
      );
      await m.query(
        `INSERT INTO knowledge_citation_event
           (event_id,claim_id,meaning_revision,village_id,source_id,actor_id,evidence_version,reason)
         VALUES($1,$2,1,'synthetic:v1','synthetic:verification-d11:source',$3,1,'Synthetic citation')`,
        [
          `synthetic:verification-d11:citation:${randomUUID()}`,
          claim.value,
          SYNTHETIC_AUTHOR,
        ],
      );
    });
    work = new IdentityUnitOfWork(source);
    const store = new IdentityStore(source, work);
    const authentication = new AuthenticationService(store);
    audit = new PostgresVerificationD11Audit(authentication, work);
    async function authenticate(id: string): Promise<TrustedPrincipal> {
      const session = await new SessionIssuer(store, () => true).issue(
        id,
        300000,
      );
      const result = await authentication.authenticate(
        `Bearer ${session.token}`,
      );
      if (result.status !== 'authenticated')
        throw new Error('Synthetic principal unavailable');
      return result.principal;
    }
    principal = await authenticate(SYNTHETIC_EDITOR);
    author = await authenticate(SYNTHETIC_AUTHOR);
  }, 30000);

  afterAll(async () => {
    if (source?.isInitialized) await source.destroy();
    if (bootstrap?.isInitialized) {
      if (!/^verification_d11_test_[a-f0-9]{32}$/.test(schema))
        throw new Error('Unsafe schema cleanup');
      await bootstrap.query(`DROP SCHEMA "${schema}" CASCADE`);
      await bootstrap.destroy();
    }
  });

  it('appends the exact persisted assessment ID and immutable Audit in one PostgreSQL transaction', async () => {
    let first: unknown;
    let last: unknown;
    const start = Date.now();
    await work.run(async (tx) => {
      const manager = work.manager(tx);
      first = await manager.query(
        'SELECT pg_backend_pid() AS pid,txid_current()::text AS txid',
      );
      await insertAssessment(manager, assessmentId);
      await audit.append(
        Object.freeze({ assessmentId }),
        candidate(),
        'Synthetic decision',
        principal,
        tx,
      );
      last = await manager.query(
        'SELECT pg_backend_pid() AS pid,txid_current()::text AS txid',
      );
    });
    expect(first).toEqual(last);
    const rows = await source.query(
      'SELECT action,assessment_id,actor_id,reason,occurred_at FROM verification_d11_audit_event WHERE assessment_id=$1',
      [assessmentId],
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      action: 'KnowledgeAssessmentRecorded',
      assessment_id: assessmentId,
      actor_id: SYNTHETIC_EDITOR,
      reason: 'Synthetic decision',
    });
    expect(new Date(rows[0].occurred_at).getTime()).toBeGreaterThanOrEqual(
      start - 2000,
    );
  });

  it('rolls back a staged assessment when Audit reason differs from the retained reason', async () => {
    const id = randomUUID();
    await expect(
      work.run(async (tx) => {
        await insertAssessment(work.manager(tx), id);
        try {
          await audit.append(
            { assessmentId: id },
            candidate(),
            'Substituted Audit reason',
            principal,
            tx,
          );
        } catch {
          // A caught mandatory provenance mismatch must poison the work unit.
        }
      }),
    ).rejects.toThrow();
    expect(
      await source.query('SELECT id FROM verification_assessment WHERE id=$1', [
        id,
      ]),
    ).toEqual([]);
    expect(
      await source.query(
        'SELECT assessment_id FROM verification_d11_audit_event WHERE assessment_id=$1',
        [id],
      ),
    ).toEqual([]);
  });

  it('persists real assessment and typed D11 in one transaction', async () => {
    const reason = 'Synthetic paired verification';
    const writer = new PostgresVerificationAssessment(
      new AuthenticationService(new IdentityStore(source, work)),
      work,
      {
        resolveLocked: async () => ({
          status: 'current',
          meaningRevision: 1,
        }),
      },
    );
    let assessmentId = '';
    let before: unknown;
    let after: unknown;
    await work.run(async (tx) => {
      const manager = work.manager(tx);
      before = await manager.query(
        'SELECT pg_backend_pid() AS pid,txid_current()::text AS txid',
      );
      // Verify the actual retained target, head and citation prerequisites
      // independently before exercising the opaque fail-closed writer.
      expect(
        await manager.query(
          `SELECT r.meaning_revision::text AS revision,
                  h.evidence_version::text AS evidence_version,
                  e.event_id
             FROM knowledge_revision r
             JOIN knowledge_claim_village v ON v.claim_id = r.claim_id
             JOIN knowledge_citation_head h ON h.claim_id = r.claim_id
             JOIN knowledge_citation_event e ON e.claim_id = r.claim_id
                  AND e.village_id = v.village_id
                  AND e.meaning_revision = r.meaning_revision
                  AND e.evidence_version <= h.evidence_version
            WHERE r.claim_id = $1 AND v.village_id = $2
                  AND r.meaning_revision = 1`,
          [claim.value, 'synthetic:v1'],
        ),
      ).toEqual([
        expect.objectContaining({
          revision: '1',
          evidence_version: '1',
          event_id: expect.any(String),
        }),
      ]);
      const receipt = await writer.append(
        candidate(),
        VillageId.from('synthetic:v1'),
        principal,
        reason,
        tx,
      );
      assessmentId = receipt.assessmentId;
      expect(assessmentId).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      );
      await audit.append(receipt, candidate(), reason, principal, tx);
      after = await manager.query(
        'SELECT pg_backend_pid() AS pid,txid_current()::text AS txid',
      );
    });
    expect(after).toEqual(before);
    const stored = await source.query(
      `SELECT a.id, a.reason, d.assessment_id, d.actor_id
         FROM verification_assessment a
         JOIN verification_d11_audit_event d ON d.assessment_id = a.id
        WHERE a.id = $1`,
      [assessmentId],
    );
    expect(stored).toEqual([
      {
        id: assessmentId,
        reason,
        assessment_id: assessmentId,
        actor_id: SYNTHETIC_EDITOR,
      },
    ]);
  });

  it('rolls back real assessment on a foreign D11 actor', async () => {
    const writer = new PostgresVerificationAssessment(
      new AuthenticationService(new IdentityStore(source, work)),
      work,
      {
        resolveLocked: async () => ({
          status: 'current',
          meaningRevision: 1,
        }),
      },
    );
    let assessmentId = '';
    let caught = false;
    await expect(
      work.run(async (tx) => {
        const receipt = await writer.append(
          candidate(),
          VillageId.from('synthetic:v1'),
          principal,
          'Synthetic rejected paired verification',
          tx,
        );
        assessmentId = receipt.assessmentId;
        try {
          await audit.append(
            receipt,
            candidate(),
            'Synthetic rejected paired verification',
            author,
            tx,
          );
        } catch {
          caught = true;
        }
      }),
    ).rejects.toThrow();
    expect(caught).toBe(true);
    expect(
      await source.query('SELECT id FROM verification_assessment WHERE id=$1', [
        assessmentId,
      ]),
    ).toEqual([]);
    expect(
      await source.query(
        'SELECT assessment_id FROM verification_d11_audit_event WHERE assessment_id=$1',
        [assessmentId],
      ),
    ).toEqual([]);
  });

  it('poisons caught missing-target failure and rolls back assessment insertion', async () => {
    const id = randomUUID();
    await expect(
      work.run(async (tx) => {
        await insertAssessment(work.manager(tx), id);
        try {
          await audit.append(
            { assessmentId: randomUUID() },
            candidate(),
            'Wrong receipt',
            principal,
            tx,
          );
        } catch {
          // Mandatory failure cannot be swallowed into a committed unit.
        }
      }),
    ).rejects.toThrow();
    expect(
      await source.query('SELECT id FROM verification_assessment WHERE id=$1', [
        id,
      ]),
    ).toEqual([]);
  });

  it('rejects a real but different authenticated principal even if caught', async () => {
    const id = randomUUID();
    await expect(
      work.run(async (tx) => {
        await insertAssessment(work.manager(tx), id);
        try {
          await audit.append(
            { assessmentId: id },
            candidate(),
            'Wrong authenticated actor',
            author,
            tx,
          );
        } catch {
          // A human actor from another session is not this verifier.
        }
      }),
    ).rejects.toThrow();
    expect(
      await source.query('SELECT id FROM verification_assessment WHERE id=$1', [
        id,
      ]),
    ).toEqual([]);
  });

  it('rejects direct SQL Audit actor mismatch and nonexistent assessment FK', async () => {
    const sql = `INSERT INTO verification_d11_audit_event
      (id,action,assessment_id,actor_id,reason)
      VALUES($1,'KnowledgeAssessmentRecorded',$2,$3,'Synthetic direct SQL')`;
    await expect(
      source.query(sql, [randomUUID(), assessmentId, SYNTHETIC_AUTHOR]),
    ).rejects.toMatchObject({ driverError: { code: '23503' } });
    await expect(
      source.query(sql, [randomUUID(), randomUUID(), SYNTHETIC_EDITOR]),
    ).rejects.toMatchObject({ driverError: { code: '23503' } });
  });

  it('rejects a substituted Audit reason in direct SQL', async () => {
    await expect(
      source.query(
        `INSERT INTO verification_d11_audit_event
          (id,action,assessment_id,actor_id,reason)
         VALUES($1,'KnowledgeAssessmentRecorded',$2,$3,$4)`,
        [
          randomUUID(),
          assessmentId,
          SYNTHETIC_EDITOR,
          'Substituted SQL reason',
        ],
      ),
    ).rejects.toMatchObject({ driverError: { code: '23503' } });
    expect(
      await source.query(
        'SELECT id FROM verification_d11_audit_event WHERE assessment_id=$1',
        [assessmentId],
      ),
    ).toHaveLength(1);
  });

  it('rejects whitespace-only reasons in both immutable assessment and D11 Audit SQL tables', async () => {
    const id = randomUUID();
    await work.run(async (tx) => {
      await insertAssessment(work.manager(tx), id);
    });
    const invalidReasons = [' ', '\t', '\n', ' \t\n '];
    for (const reason of invalidReasons) {
      await expect(
        source.query(
          `INSERT INTO verification_assessment
             (id,claim_id,village_id,meaning_revision,evidence_version,
              verifier_principal_id,reason)
           VALUES($1,$2,'synthetic:v1',1,1,$3,$4)`,
          [randomUUID(), claim.value, SYNTHETIC_EDITOR, reason],
        ),
      ).rejects.toMatchObject({ driverError: { code: '23514' } });
      await expect(
        source.query(
          `INSERT INTO verification_d11_audit_event
             (id,action,assessment_id,actor_id,reason)
           VALUES($1,'KnowledgeAssessmentRecorded',$2,$3,$4)`,
          [randomUUID(), id, SYNTHETIC_EDITOR, reason],
        ),
      ).rejects.toMatchObject({ driverError: { code: '23514' } });
    }
    await expect(
      work.run(async (tx) => {
        try {
          await audit.append(
            { assessmentId: id },
            candidate(),
            '\t\n ',
            principal,
            tx,
          );
        } catch {
          // Even if the caller swallows invalid Audit provenance, the unit cannot commit.
        }
      }),
    ).rejects.toThrow();
  });

  it('rejects duplicate Audit, mutation and destructive down', async () => {
    await expect(
      source.query(
        `INSERT INTO verification_d11_audit_event
        (id,action,assessment_id,actor_id,reason)
       VALUES($1,'KnowledgeAssessmentRecorded',$2,$3,'Synthetic decision')`,
        [randomUUID(), assessmentId, SYNTHETIC_EDITOR],
      ),
    ).rejects.toMatchObject({ driverError: { code: '23505' } });
    for (const sql of [
      "UPDATE verification_d11_audit_event SET reason='tampered'",
      'DELETE FROM verification_d11_audit_event',
      'TRUNCATE verification_d11_audit_event',
    ])
      await expect(source.query(sql)).rejects.toMatchObject({
        driverError: { code: '55000' },
      });
    await expect(
      new VerificationD11Audit1795840000000().down(),
    ).rejects.toThrow('retention migration');
    expect(await source.runMigrations()).toHaveLength(0);
  });
});
