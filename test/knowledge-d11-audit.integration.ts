import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import type { TrustedPrincipal } from '../src/common/application/security-context';
import { DATABASE_MIGRATIONS } from '../src/database/database-options';
import { KnowledgeD11Audit1795830000000 } from '../src/modules/audit/infrastructure/knowledge-d11-audit.migration';
import { PostgresKnowledgeD11Audit } from '../src/modules/audit/infrastructure/postgres-knowledge-d11-audit';
import {
  AuthenticationService,
  SessionIssuer,
} from '../src/modules/identity/application/authentication';
import { IDENTITY_ENTITIES } from '../src/modules/identity/infrastructure/entities';
import { IdentityStore } from '../src/modules/identity/infrastructure/identity-store';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import {
  KnowledgeClaimId,
  KnowledgeRevision,
  KnowledgeStatement,
} from '../src/modules/knowledge/domain';
import { KNOWLEDGE_ENTITIES } from '../src/modules/knowledge/infrastructure/persistence/knowledge.entities';
import { KnowledgeStorage1795160000000 } from '../src/modules/knowledge/infrastructure/persistence/knowledge.migration';
import { KnowledgeCurrentMeaning1795700000000 } from '../src/modules/knowledge/infrastructure/persistence/current-meaning.migration';
import { ProtectedSources1795110000000 } from '../src/modules/sources/infrastructure/persistence/protected-source.migration';
import { CitationEvidence1795340000000 } from '../src/modules/sources/infrastructure/persistence/citation-evidence.migration';
import { SourceId } from '../src/modules/sources/domain';
import { VillageId } from '../src/modules/village/domain';
import {
  seedKnowledgeParents,
  SYNTHETIC_AUTHOR,
  SYNTHETIC_EDITOR,
} from './support/knowledge-production-database';

const integration =
  process.env.IDENTITY_TEST_ALLOW_SCHEMA === 'true' ? describe : describe.skip;

integration('Knowledge D11 typed audit — isolated PostgreSQL', () => {
  const schema = `knowledge_d11_test_${randomUUID().replaceAll('-', '')}`;
  const village = VillageId.from('synthetic:v1');
  const claimId = KnowledgeClaimId.from('synthetic:d11:claim');
  let bootstrap: DataSource;
  let source: DataSource;
  let work: IdentityUnitOfWork;
  let audit: PostgresKnowledgeD11Audit;
  let author: TrustedPrincipal;
  let editor: TrustedPrincipal;

  const config = () => ({
    type: 'postgres' as const,
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT ?? 5432),
    username: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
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
    )
      throw new Error(
        'Knowledge D11 requires a dedicated loopback _test database',
      );
    bootstrap = await new DataSource(config()).initialize();
    await bootstrap.query(`CREATE SCHEMA "${schema}"`);
    source = await new DataSource({
      ...config(),
      schema,
      entities: [...IDENTITY_ENTITIES, ...KNOWLEDGE_ENTITIES],
      migrations: [
        ...DATABASE_MIGRATIONS,
        ProtectedSources1795110000000,
        KnowledgeStorage1795160000000,
        CitationEvidence1795340000000,
        KnowledgeCurrentMeaning1795700000000,
        KnowledgeD11Audit1795830000000,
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
    await source.query(
      "INSERT INTO information_source(id,origin_type,origin_context,title) VALUES('synthetic:d11:source','archive','Synthetic citation context','Synthetic source')",
    );
    work = new IdentityUnitOfWork(source);
    const store = new IdentityStore(source, work);
    const authentication = new AuthenticationService(store);
    audit = new PostgresKnowledgeD11Audit(authentication, work);

    async function authenticated(
      principalId: string,
    ): Promise<TrustedPrincipal> {
      const issued = await new SessionIssuer(store, () => true).issue(
        principalId,
        300000,
      );
      const result = await authentication.authenticate(
        `Bearer ${issued.token}`,
      );
      if (result.status !== 'authenticated')
        throw new Error('Synthetic authentication failed');
      return result.principal;
    }
    author = await authenticated(SYNTHETIC_AUTHOR);
    editor = await authenticated(SYNTHETIC_EDITOR);
  }, 30000);

  afterAll(async () => {
    if (source?.isInitialized) await source.destroy();
    if (bootstrap?.isInitialized) {
      if (!/^knowledge_d11_test_[a-f0-9]{32}$/.test(schema))
        throw new Error('Unsafe knowledge test schema');
      await bootstrap.query(`DROP SCHEMA "${schema}" CASCADE`);
      await bootstrap.destroy();
    }
  });

  const revision = (claim: KnowledgeClaimId, number: number) =>
    KnowledgeRevision.create({
      claimId: claim,
      meaningRevision: number,
      statement: KnowledgeStatement.from(`Synthetic meaning ${number}`),
    });

  const target = (
    claim: KnowledgeClaimId,
    action: 'create' | 'material-revision',
  ) => ({
    action,
    claimId: claim,
    villageId: village,
  });

  const actor = (principal: TrustedPrincipal, actorId: string) => ({
    principal,
    actorId,
  });

  async function insertClaim(
    manager: ReturnType<IdentityUnitOfWork['manager']>,
    claim: KnowledgeClaimId,
  ) {
    await manager.query(
      'INSERT INTO knowledge_claim(id,author_principal_id) VALUES($1,$2)',
      [claim.value, SYNTHETIC_AUTHOR],
    );
    await manager.query(
      'INSERT INTO knowledge_claim_village(claim_id,village_id) VALUES($1,$2)',
      [claim.value, village.value],
    );
    await insertRevision(manager, claim, 1, SYNTHETIC_AUTHOR);
  }

  async function initializePointer(
    manager: ReturnType<IdentityUnitOfWork['manager']>,
    claim: KnowledgeClaimId,
    meaningRevision = 1,
  ) {
    await manager.query(
      'INSERT INTO knowledge_current_meaning(claim_id,meaning_revision) VALUES($1,$2)',
      [claim.value, meaningRevision],
    );
  }

  async function insertRevision(
    manager: ReturnType<IdentityUnitOfWork['manager']>,
    claim: KnowledgeClaimId,
    number: number,
    principal: string,
  ) {
    await manager.query(
      'INSERT INTO knowledge_revision(claim_id,meaning_revision,statement,editor_principal_id,reason) VALUES($1,$2,$3,$4,$5)',
      [
        claim.value,
        number,
        `Synthetic meaning ${number}`,
        principal,
        'Synthetic history',
      ],
    );
  }

  async function insertCitation(
    manager: ReturnType<IdentityUnitOfWork['manager']>,
    claim: KnowledgeClaimId,
    eventId: string,
    principal: string,
  ) {
    await manager.query(
      'INSERT INTO knowledge_citation_head(claim_id,evidence_version) VALUES($1,0)',
      [claim.value],
    );
    await manager.query(
      'UPDATE knowledge_citation_head SET evidence_version=1 WHERE claim_id=$1',
      [claim.value],
    );
    await manager.query(
      `INSERT INTO knowledge_citation_event
       (event_id,claim_id,meaning_revision,village_id,source_id,actor_id,evidence_version,reason)
       VALUES($1,$2,1,$3,'synthetic:d11:source',$4,1,'Synthetic evidence')`,
      [eventId, claim.value, village.value, principal],
    );
  }

  const evidence = (eventId: string, principal: string) => ({
    eventId,
    actorId: principal,
    evidenceVersion: 1,
    reason: 'Synthetic citation',
    sourceId: SourceId.from('synthetic:d11:source'),
  });

  it('records distinct Knowledge creation, revision and Citation events with exact typed references', async () => {
    const eventId = `synthetic:d11:citation:${randomUUID()}`;
    const before = Date.now();
    let first: unknown;
    let last: unknown;
    await work.run(async (tx) => {
      const manager = work.manager(tx);
      first = await manager.query(
        'SELECT pg_backend_pid() AS pid,txid_current()::text AS txid',
      );
      await insertClaim(manager, claimId);
      await initializePointer(manager, claimId);
      await audit.append(
        target(claimId, 'create'),
        revision(claimId, 1),
        actor(author, SYNTHETIC_AUTHOR),
        'Synthetic creation',
        tx,
      );
      await insertRevision(manager, claimId, 2, SYNTHETIC_AUTHOR);
      await audit.append(
        target(claimId, 'material-revision'),
        revision(claimId, 2),
        actor(author, SYNTHETIC_AUTHOR),
        'Synthetic material change',
        tx,
      );
      audit.bindCitationActor(tx, author);
      await insertCitation(manager, claimId, eventId, SYNTHETIC_AUTHOR);
      await audit.appendKnowledge(
        {
          kind: 'knowledge',
          claimId,
          meaningRevision: 1,
          villageId: village,
        },
        evidence(eventId, SYNTHETIC_AUTHOR),
        tx,
      );
      last = await manager.query(
        'SELECT pg_backend_pid() AS pid,txid_current()::text AS txid',
      );
    });
    expect(last).toEqual(first);
    const rows = await source.query(
      'SELECT action,claim_id,meaning_revision,village_id,citation_event_id,actor_id,occurred_at FROM knowledge_d11_audit_event ORDER BY action',
    );
    expect(rows).toHaveLength(3);
    expect(rows.map((row: { action: string }) => row.action)).toEqual([
      'KnowledgeCitationEvidenceAppended',
      'KnowledgeClaimCreated',
      'KnowledgeMeaningRevised',
    ]);
    for (const row of rows) {
      expect(row.claim_id).toBe(claimId.value);
      expect(row.actor_id).toBe(SYNTHETIC_AUTHOR);
      expect(row.village_id).toBe(village.value);
      expect(new Date(row.occurred_at).getTime()).toBeGreaterThanOrEqual(
        before - 2000,
      );
    }
    expect(rows[0].citation_event_id).toBe(eventId);
    expect(
      await source.query(
        'SELECT meaning_revision FROM knowledge_current_meaning WHERE claim_id=$1',
        [claimId.value],
      ),
    ).toEqual([{ meaning_revision: '1' }]);
  });

  it('rejects a substituted Knowledge Citation SourceId and rolls back all staged rows even if caught', async () => {
    const claim = KnowledgeClaimId.from(`synthetic:d11:source-mismatch:${randomUUID()}`);
    const eventId = `synthetic:d11:source-mismatch:${randomUUID()}`;
    let caught = false;
    await expect(
      work.run(async (tx) => {
        const manager = work.manager(tx);
        await insertClaim(manager, claim);
        await initializePointer(manager, claim);
        await insertCitation(manager, claim, eventId, SYNTHETIC_AUTHOR);
        audit.bindCitationActor(tx, author);
        try {
          await audit.appendKnowledge(
            {
              kind: 'knowledge',
              claimId: claim,
              meaningRevision: 1,
              villageId: village,
            },
            {
              ...evidence(eventId, SYNTHETIC_AUTHOR),
              sourceId: SourceId.from('synthetic:d11:substituted-source'),
            },
            tx,
          );
        } catch {
          caught = true;
        }
      }),
    ).rejects.toThrow();
    expect(caught).toBe(true);
    for (const table of [
      'knowledge_claim',
      'knowledge_revision',
      'knowledge_current_meaning',
      'knowledge_citation_head',
      'knowledge_citation_event',
      'knowledge_d11_audit_event',
    ]) {
      const field = table === 'knowledge_claim' ? 'id' : 'claim_id';
      expect(
        await source.query(
          `SELECT count(*)::int AS count FROM ${table} WHERE ${field}=$1`,
          [claim.value],
        ),
      ).toEqual([{ count: 0 }]);
    }
  });

  it.each(['missing', 'wrong-revision', 'other-claim'] as const)(
    'rolls back Claim, revision, pointer, Citation/head and D11 on caught %s creation pointer failure',
    async (mode) => {
      const claim = KnowledgeClaimId.from(
        `synthetic:pointer:${mode}:${randomUUID()}`,
      );
      const other = KnowledgeClaimId.from(`synthetic:o:${randomUUID()}`);
      const citationId = `synthetic:d11:missing-pointer:${randomUUID()}`;
      let caught = false;
      await expect(
        work.run(async (tx) => {
          const manager = work.manager(tx);
          await insertClaim(manager, claim);
          if (mode === 'wrong-revision') {
            await insertRevision(manager, claim, 2, SYNTHETIC_AUTHOR);
            await initializePointer(manager, claim, 2);
          }
          if (mode === 'other-claim') {
            await insertClaim(manager, other);
            await initializePointer(manager, other);
          }
          await insertCitation(manager, claim, citationId, SYNTHETIC_AUTHOR);
          audit.bindCitationActor(tx, author);
          await audit.appendKnowledge(
            {
              kind: 'knowledge',
              claimId: claim,
              meaningRevision: 1,
              villageId: village,
            },
            evidence(citationId, SYNTHETIC_AUTHOR),
            tx,
          );
          try {
            await audit.append(
              target(claim, 'create'),
              revision(claim, 1),
              actor(author, SYNTHETIC_AUTHOR),
              'Required creation pointer',
              tx,
            );
          } catch {
            caught = true;
          }
          // A swallowed mandatory failure must never commit staged writes.
        }),
      ).rejects.toThrow();
      expect(caught).toBe(true);
      for (const id of [claim.value, other.value]) {
        for (const table of [
          'knowledge_claim',
          'knowledge_revision',
          'knowledge_current_meaning',
          'knowledge_citation_head',
          'knowledge_citation_event',
          'knowledge_d11_audit_event',
        ]) {
          const field = table === 'knowledge_claim' ? 'id' : 'claim_id';
          const remaining = await source.query(
            `SELECT 1 FROM ${table} WHERE ${field}=$1`,
            [id],
          );
          expect(remaining).toEqual([]);
        }
      }
    },
  );

  it('caught duplicate pointer aborts all creation writes', async () => {
    const claim = KnowledgeClaimId.from(`synthetic:pdup:${randomUUID()}`);
    const eventId = `synthetic:d11:pointer-event:${randomUUID()}`;
    let caught = false;
    await expect(
      work.run(async (tx) => {
        const manager = work.manager(tx);
        await insertClaim(manager, claim);
        await initializePointer(manager, claim);
        await insertCitation(manager, claim, eventId, SYNTHETIC_AUTHOR);
        audit.bindCitationActor(tx, author);
        await audit.appendKnowledge(
          {
            kind: 'knowledge',
            claimId: claim,
            meaningRevision: 1,
            villageId: village,
          },
          evidence(eventId, SYNTHETIC_AUTHOR),
          tx,
        );
        try {
          await initializePointer(manager, claim);
        } catch {
          caught = true;
        }
      }),
    ).rejects.toThrow();
    expect(caught).toBe(true);
    for (const table of [
      'knowledge_claim',
      'knowledge_revision',
      'knowledge_current_meaning',
      'knowledge_citation_head',
      'knowledge_citation_event',
      'knowledge_d11_audit_event',
    ]) {
      const field = table === 'knowledge_claim' ? 'id' : 'claim_id';
      const remaining = await source.query(
        `SELECT count(*)::int AS count FROM ${table} WHERE ${field}=$1`,
        [claim.value],
      );
      expect(remaining).toEqual([{ count: 0 }]);
    }
  });

  it.each(['admission-first', 'citation-binding-first'] as const)(
    'rolls back all Knowledge/Citation/Audit writes for two authentic actors in %s order, even when caught',
    async (order) => {
      const claim = KnowledgeClaimId.from(
        `synthetic:d11:cross:${randomUUID()}`,
      );
      const eventId = `${claim.value}:citation`;
      await expect(
        work.run(async (tx) => {
          const manager = work.manager(tx);
          await insertClaim(manager, claim);
          await initializePointer(manager, claim);
          await insertCitation(manager, claim, eventId, SYNTHETIC_EDITOR);
          if (order === 'admission-first') {
            await audit.append(
              target(claim, 'create'),
              revision(claim, 1),
              actor(author, SYNTHETIC_AUTHOR),
              'First actor',
              tx,
            );
            try {
              audit.bindCitationActor(tx, editor);
            } catch {
              // Never allow a swallowed mandatory failure to commit.
            }
          } else {
            audit.bindCitationActor(tx, editor);
            try {
              await audit.append(
                target(claim, 'create'),
                revision(claim, 1),
                actor(author, SYNTHETIC_AUTHOR),
                'Different admission actor',
                tx,
              );
            } catch {
              // Must remain rollback-only.
            }
          }
        }),
      ).rejects.toThrow();
      expect(
        await source.query('SELECT id FROM knowledge_claim WHERE id=$1', [
          claim.value,
        ]),
      ).toEqual([]);
      expect(
        await source.query(
          'SELECT event_id FROM knowledge_citation_event WHERE event_id=$1',
          [eventId],
        ),
      ).toEqual([]);
      expect(
        await source.query(
          'SELECT claim_id FROM knowledge_citation_head WHERE claim_id=$1',
          [claim.value],
        ),
      ).toEqual([]);
      expect(
        await source.query(
          'SELECT id FROM knowledge_d11_audit_event WHERE claim_id=$1',
          [claim.value],
        ),
      ).toEqual([]);
    },
  );

  it('rejects spoofed application actor and poisons caught failure', async () => {
    const claim = KnowledgeClaimId.from(`synthetic:d11:spoof:${randomUUID()}`);
    await expect(
      work.run(async (tx) => {
        await insertClaim(work.manager(tx), claim);
        await initializePointer(work.manager(tx), claim);
        try {
          await audit.append(
            target(claim, 'create'),
            revision(claim, 1),
            actor(author, SYNTHETIC_EDITOR),
            'Spoofed actorId',
            tx,
          );
        } catch {
          // A valid principal cannot assert another principalId.
        }
      }),
    ).rejects.toThrow();
    expect(
      await source.query('SELECT id FROM knowledge_claim WHERE id=$1', [
        claim.value,
      ]),
    ).toEqual([]);
  });

  it('forbids wrong typed Knowledge revision/Village target and rolls back the owner transaction', async () => {
    const claim = KnowledgeClaimId.from(
      `synthetic:d11:bad-revision:${randomUUID()}`,
    );
    await expect(
      work.run(async (tx) => {
        await insertClaim(work.manager(tx), claim);
        await audit.append(
          target(claim, 'material-revision'),
          revision(claim, 2),
          actor(author, SYNTHETIC_AUTHOR),
          'Revision not stored',
          tx,
        );
      }),
    ).rejects.toThrow('Required Knowledge revision D11 Audit failed.');
    expect(
      await source.query('SELECT id FROM knowledge_claim WHERE id=$1', [
        claim.value,
      ]),
    ).toEqual([]);
  });

  it('rejects direct SQL creation/revision inversion and each independently valid mismatched Citation field', async () => {
    const claimA = KnowledgeClaimId.from(`synthetic:d11:sql-a:${randomUUID()}`);
    const claimB = KnowledgeClaimId.from(`synthetic:d11:sql-b:${randomUUID()}`);
    const eventId = `synthetic:d11:sql-citation:${randomUUID()}`;
    await work.run(async (tx) => {
      const manager = work.manager(tx);
      await insertClaim(manager, claimA);
      await insertRevision(manager, claimA, 2, SYNTHETIC_AUTHOR);
      await manager.query(
        'INSERT INTO knowledge_claim_village(claim_id,village_id) VALUES($1,$2)',
        [claimA.value, 'synthetic:v2'],
      );
      await insertClaim(manager, claimB);
      await insertCitation(manager, claimA, eventId, SYNTHETIC_AUTHOR);
    });

    // The underlying Knowledge revisions both exist, but D11's action has
    // a stricter, database-enforced meaning-revision relationship.
    for (const [action, meaningRevision] of [
      ['KnowledgeClaimCreated', 2],
      ['KnowledgeMeaningRevised', 1],
    ] as const) {
      await expect(
        source.query(
          `INSERT INTO knowledge_d11_audit_event
            (id,action,claim_id,meaning_revision,village_id,actor_id,reason)
           VALUES($1,$2,$3,$4,$5,$6,$7)`,
          [
            randomUUID(),
            action,
            claimA.value,
            meaningRevision,
            village.value,
            SYNTHETIC_AUTHOR,
            'Direct SQL inverted revision',
          ],
        ),
      ).rejects.toMatchObject({ driverError: { code: '23514' } });
    }

    const citationSql = `INSERT INTO knowledge_d11_audit_event
      (id,action,claim_id,meaning_revision,village_id,citation_event_id,actor_id,reason)
      VALUES($1,'KnowledgeCitationEvidenceAppended',$2,$3,$4,$5,$6,'Direct SQL Citation evidence')`;

    // Each alternate field is independently valid under the original
    // separate FKs. Only matching the complete Citation row is permitted.
    for (const mismatch of [
      {
        claim: claimB.value,
        meaningRevision: 1,
        village: village.value,
        actorId: SYNTHETIC_AUTHOR,
      },
      {
        claim: claimA.value,
        meaningRevision: 2,
        village: village.value,
        actorId: SYNTHETIC_AUTHOR,
      },
      {
        claim: claimA.value,
        meaningRevision: 1,
        village: 'synthetic:v2',
        actorId: SYNTHETIC_AUTHOR,
      },
      {
        claim: claimA.value,
        meaningRevision: 1,
        village: village.value,
        actorId: SYNTHETIC_EDITOR,
      },
    ]) {
      await expect(
        source.query(citationSql, [
          randomUUID(),
          mismatch.claim,
          mismatch.meaningRevision,
          mismatch.village,
          eventId,
          mismatch.actorId,
        ]),
      ).rejects.toMatchObject({ driverError: { code: '23503' } });
    }
    // A valid direct insert remains accepted; the constraint is not
    // a blanket denial of Citation audit evidence.
    await source.query(citationSql, [
      randomUUID(),
      claimA.value,
      1,
      village.value,
      eventId,
      SYNTHETIC_AUTHOR,
    ]);
    expect(
      await source.query(
        'SELECT claim_id,meaning_revision,village_id,actor_id FROM knowledge_d11_audit_event WHERE citation_event_id=$1',
        [eventId],
      ),
    ).toEqual([
      {
        claim_id: claimA.value,
        meaning_revision: '1',
        village_id: village.value,
        actor_id: SYNTHETIC_AUTHOR,
      },
    ]);
  });

  it('enforces PostgreSQL FK and immutable event retention and refuses destructive down', async () => {
    await expect(
      source.query(
        `INSERT INTO knowledge_d11_audit_event
          (id,action,claim_id,meaning_revision,village_id,actor_id,reason)
         VALUES($1,'KnowledgeClaimCreated','missing',1,'synthetic:v1',$2,'Not found')`,
        [randomUUID(), SYNTHETIC_AUTHOR],
      ),
    ).rejects.toMatchObject({ driverError: { code: '23503' } });
    for (const sql of [
      "UPDATE knowledge_d11_audit_event SET reason='changed'",
      'DELETE FROM knowledge_d11_audit_event',
      'TRUNCATE knowledge_d11_audit_event',
    ])
      await expect(source.query(sql)).rejects.toMatchObject({
        driverError: { code: '55000' },
      });
    await expect(new KnowledgeD11Audit1795830000000().down()).rejects.toThrow(
      'retention migration',
    );
    expect(await source.runMigrations()).toHaveLength(0);
  });

  it('blocks unsupported Population Citation and poisons transaction', async () => {
    const claim = KnowledgeClaimId.from(
      `synthetic:d11:unsupported:${randomUUID()}`,
    );
    await expect(
      work.run(async (tx) => {
        await insertClaim(work.manager(tx), claim);
        try {
          await audit.appendPopulation(
            {
              kind: 'population',
              observationId: { value: 'synthetic:unknown' } as never,
              villageId: village,
            },
            evidence('synthetic:unrelated', SYNTHETIC_AUTHOR),
            tx,
          );
        } catch {
          // Fail closed even if the caller ignores unsupported action.
        }
      }),
    ).rejects.toThrow();
    expect(
      await source.query('SELECT id FROM knowledge_claim WHERE id=$1', [
        claim.value,
      ]),
    ).toEqual([]);
  });
});
