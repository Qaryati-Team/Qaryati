/** Real production migrations, current-pointer joins and HTTP; synthetic authority only. */
import request from 'supertest';
import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  KnowledgeProductionDatabase,
  knowledgeDatabaseEnabled,
  seedKnowledgeParents,
  SYNTHETIC_AUTHOR,
} from './support/knowledge-production-database';
import { KnowledgeCurrentMeaning1795700000000 } from '../src/modules/knowledge/infrastructure/persistence/current-meaning.migration';
import { TypeOrmKnowledgeRead } from '../src/modules/knowledge/infrastructure/persistence/typeorm-knowledge-read';
import type { KnowledgeReadAuthority } from '../src/modules/knowledge/infrastructure/persistence/typeorm-knowledge-read';
import { KnowledgeClaimId } from '../src/modules/knowledge/domain';
import { KnowledgeRetirement1795530000000 } from '../src/modules/retirement/infrastructure/persistence/retirement.migration';
import type { FieldClassification } from '../src/modules/identity/application/public-eligibility';
import {
  knowledgeReadApp,
  knowledgeReadToken,
} from './support/knowledge-read-http';

jest.setTimeout(15000);
function readBarrier() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
async function readBounded<T>(promise: Promise<T>) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error('Synthetic read barrier timeout')),
          4000,
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

(knowledgeDatabaseEnabled(process.env) ? describe : describe.skip)(
  'Knowledge HTTP on isolated PostgreSQL',
  () => {
    let db: KnowledgeProductionDatabase, app: NestExpressApplication;
    let denied: boolean, statements: boolean;
    const availability = {
      classification: true,
      rights: true,
      lifecycle: true,
    };
    const root = '/api/v1/villages/synthetic:v1/knowledge-claims';
    const authoritySamples: {
      phase: string;
      allowed: boolean;
      version: number;
    }[] = [];
    beforeAll(async () => {
      db = new KnowledgeProductionDatabase(process.env);
      try {
        await db.start();
        expect(
          await db.source.query(
            "SELECT current_database() db,current_user role,(rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls OR has_schema_privilege('public','CREATE')) elevated FROM pg_roles WHERE rolname=current_user",
          ),
        ).toEqual([
          {
            db: 'qaryati_src02_test',
            role: 'qaryati_test_user',
            elevated: false,
          },
        ]);
        await db.source.transaction(async (manager) => {
          await new KnowledgeCurrentMeaning1795700000000().up(
            manager.queryRunner!,
          );
          await new KnowledgeRetirement1795530000000().up(manager.queryRunner!);
        });
        await seedKnowledgeParents(db.source);
        await db.source.query(
          'CREATE TABLE synthetic_read_authority(id text PRIMARY KEY,allowed boolean NOT NULL,version integer NOT NULL)',
        );
        await db.source.query(
          "INSERT INTO synthetic_read_authority VALUES('synthetic:read',true,0)",
        );
        await db.source.transaction(async (manager) => {
          for (const id of [
            'claim:a',
            'claim:b',
            'claim:other',
            'claim:missing-pointer',
            'claim:retired',
            'claim:private',
            'claim:unknown',
            'claim:no-rights',
          ]) {
            await manager.query('INSERT INTO knowledge_claim VALUES($1,$2)', [
              id,
              SYNTHETIC_AUTHOR,
            ]);
            await manager.query(
              "INSERT INTO knowledge_revision(claim_id,meaning_revision,statement,editor_principal_id,reason) VALUES($1,3,'Selected meaning',$2,'synthetic'),($1,9,'Not current',$2,'synthetic')",
              [id, SYNTHETIC_AUTHOR],
            );
            await manager.query(
              'INSERT INTO knowledge_claim_village VALUES($1,$2)',
              [id, id === 'claim:other' ? 'synthetic:v2' : 'synthetic:v1'],
            );
            if (id !== 'claim:missing-pointer')
              await manager.query(
                'INSERT INTO knowledge_current_meaning VALUES($1,3)',
                [id],
              );
          }
          await manager.query(
            'INSERT INTO knowledge_retirement(claim_id,village_id,meaning_revision,retired_by,reason) VALUES($1,$2,3,$3,$4)',
            [
              'claim:retired',
              'synthetic:v1',
              SYNTHETIC_AUTHOR,
              'Synthetic lifecycle fixture',
            ],
          );
        });
        const decisions = new WeakMap<
          object,
          {
            manager: unknown;
            context: unknown;
            village: unknown;
            claim: unknown;
            version: number;
          }
        >();
        const authority: KnowledgeReadAuthority = {
          resolve: async (manager, _context, _village, claim) => {
            expect(manager.queryRunner?.isTransactionActive).toBe(true);
            if (denied) return { status: 'denied' };
            if (
              !availability.classification ||
              !availability.rights ||
              !availability.lifecycle
            )
              return { status: 'unavailable' };
            const [grant] = await manager.query<
              { allowed: boolean; version: number }[]
            >(
              "SELECT allowed,version FROM synthetic_read_authority WHERE id='synthetic:read'",
            );
            if (!grant) return { status: 'unavailable' };
            authoritySamples.push({ phase: 'resolve', ...grant });
            if (!grant.allowed) return { status: 'denied' };
            const candidates = claim
              ? [claim.value]
              : [
                  'claim:a',
                  'claim:b',
                  'claim:other',
                  'claim:missing-pointer',
                  'claim:retired',
                  'claim:private',
                  'claim:unknown',
                  'claim:no-rights',
                ];
            const retired = await manager.query<{ claim_id: string }[]>(
              'SELECT claim_id FROM knowledge_retirement WHERE claim_id=ANY($1::text[])',
              [candidates],
            );
            const decision: Extract<
              Awaited<ReturnType<KnowledgeReadAuthority['resolve']>>,
              { status: 'allowed' }
            > = {
              status: 'allowed',
              records: candidates
                .filter((id) => {
                  const classification: FieldClassification =
                    id === 'claim:private'
                      ? 'Protected'
                      : id === 'claim:unknown'
                        ? 'Unknown'
                        : 'Public';
                  return (
                    classification === 'Public' &&
                    id !== 'claim:no-rights' &&
                    !retired.some((row) => row.claim_id === id)
                  );
                })
                .map((id) => ({
                  claimId: KnowledgeClaimId.from(id),
                  statement: statements,
                })),
            };
            decisions.set(decision, {
              manager,
              context: _context,
              village: _village,
              claim,
              version: grant.version,
            });
            return decision;
          },
          recheck: async (manager, context, village, claim, decision) => {
            const issued = decisions.get(decision);
            if (
              !issued ||
              issued.manager !== manager ||
              issued.context !== context ||
              issued.village !== village ||
              issued.claim !== claim ||
              !Object.values(availability).every(Boolean) ||
              denied
            )
              return false;
            const [current] = await manager.query<
              { allowed: boolean; version: number; retired: boolean }[]
            >(
              "SELECT a.allowed,a.version,EXISTS(SELECT 1 FROM knowledge_retirement WHERE claim_id=ANY($1::text[])) retired FROM synthetic_read_authority a WHERE a.id='synthetic:read'",
              [decision.records.map((record) => record.claimId.value)],
            );
            if (!current) return false;
            authoritySamples.push({
              phase: 'recheck',
              allowed: current.allowed,
              version: current.version,
            });
            return (
              current.allowed &&
              current.version === issued.version &&
              !current.retired
            );
          },
        };
        app = await knowledgeReadApp(
          new TypeOrmKnowledgeRead(db.source, authority),
        );
      } catch (error) {
        await db.close();
        throw error;
      }
    });
    afterAll(async () => {
      try {
        await app?.close();
      } finally {
        await db?.close();
      }
    });
    beforeEach(async () => {
      denied = false;
      statements = true;
      availability.classification = true;
      availability.rights = true;
      availability.lifecycle = true;
      authoritySamples.length = 0;
      await db.source.query(
        "UPDATE synthetic_read_authority SET allowed=true,version=0 WHERE id='synthetic:read'",
      );
      await db.source.query(
        "UPDATE knowledge_current_meaning SET meaning_revision=3 WHERE claim_id IN ('claim:a','claim:b') AND meaning_revision<>3",
      );
    });
    it('retrieves current pointer instead of highest retained revision with pagination', async () => {
      const first = await request(app.getHttpServer())
        .get(root + '?limit=1')
        .auth(knowledgeReadToken, { type: 'bearer' })
        .expect(200);
      expect(first.body).toEqual({
        items: [
          {
            claimId: 'claim:a',
            meaningRevision: 3,
            statement: 'Selected meaning',
          },
        ],
        page: { nextCursor: 'claim:a', hasMore: true },
      });
      const second = await request(app.getHttpServer())
        .get(root + '?limit=1&cursor=claim:a')
        .auth(knowledgeReadToken, { type: 'bearer' })
        .expect(200);
      expect(
        second.body.items.map((x: { claimId: string }) => x.claimId),
      ).toEqual(['claim:b']);
      expect(second.body.page.hasMore).toBe(false);
    });
    it('filters and retrieves detail with exact Village association', async () => {
      const r = await request(app.getHttpServer())
        .get(root + '?claimId=claim:b')
        .auth(knowledgeReadToken, { type: 'bearer' })
        .expect(200);
      expect(r.body.items).toHaveLength(1);
      expect(r.body.items[0].claimId).toBe('claim:b');
      await request(app.getHttpServer())
        .get(root + '/claim:other')
        .auth(knowledgeReadToken, { type: 'bearer' })
        .expect(404);
      const detail = await request(app.getHttpServer())
        .get(root + '/claim:a')
        .auth(knowledgeReadToken, { type: 'bearer' })
        .expect(200);
      expect(detail.body).toEqual({
        claimId: 'claim:a',
        meaningRevision: 3,
        statement: 'Selected meaning',
      });
    });
    it('does not fall back when the authoritative pointer is absent', async () => {
      await request(app.getHttpServer())
        .get(root + '/claim:missing-pointer')
        .auth(knowledgeReadToken, { type: 'bearer' })
        .expect(404);
    });
    it('conceals retired private unknown and rights-denied records from detail filters and pagination', async () => {
      for (const id of [
        'claim:retired',
        'claim:private',
        'claim:unknown',
        'claim:no-rights',
        'not:present',
      ]) {
        const response = await request(app.getHttpServer())
          .get(root + '?claimId=' + id)
          .auth(knowledgeReadToken, { type: 'bearer' })
          .expect(200);
        expect(response.body).toEqual({
          items: [],
          page: { nextCursor: null, hasMore: false },
        });
        await request(app.getHttpServer())
          .get(root + '/' + id)
          .auth(knowledgeReadToken, { type: 'bearer' })
          .expect(404);
      }
    });
    it.each(['classification', 'rights'] as const)(
      'unavailable %s fails closed before protected selection',
      async (mode) => {
        availability[mode] = false;
        const response = await request(app.getHttpServer())
          .get(root)
          .auth(knowledgeReadToken, { type: 'bearer' })
          .expect(503);
        expect(response.body.detail).toBe(
          'The request could not be completed.',
        );
        expect(response.body).not.toHaveProperty('items');
      },
    );
    it.each(['classification', 'rights', 'lifecycle'] as const)(
      'rejects %s loss during actual retrieval without releasing data or cursors',
      async (mode) => {
        const original = db.source.driver.createQueryRunner.bind(
          db.source.driver,
        );
        const spy = jest.spyOn(db.source.driver, 'createQueryRunner');
        let retrieved = false;
        spy.mockImplementation((kind) => {
          const runner = original(kind),
            query = runner.query.bind(runner);
          runner.query = async (...args: Parameters<typeof runner.query>) => {
            const result = await query(...args);
            if (String(args[0]).includes('FROM knowledge_current_meaning')) {
              retrieved = true;
              availability[mode] = false;
            }
            return result;
          };
          return runner;
        });
        try {
          const response = await request(app.getHttpServer())
            .get(root + '?limit=1')
            .auth(knowledgeReadToken, { type: 'bearer' })
            .expect(403);
          expect(retrieved).toBe(true);
          expect(response.body).not.toHaveProperty('items');
          expect(response.body).not.toHaveProperty('page');
          expect(JSON.stringify(response.body)).not.toContain(
            'Selected meaning',
          );
        } finally {
          spy.mockRestore();
        }
      },
    );
    it('denies before any Knowledge retrieval and excludes unclassified statement records', async () => {
      const runners: ReturnType<typeof db.source.createQueryRunner>[] = [];
      const original = db.source.driver.createQueryRunner.bind(
        db.source.driver,
      );
      const query = jest.spyOn(db.source.driver, 'createQueryRunner');
      query.mockImplementation((mode) => {
        const runner = original(mode);
        runners.push(runner);
        jest.spyOn(runner, 'query');
        return runner;
      });
      try {
        denied = true;
        await request(app.getHttpServer())
          .get(root)
          .auth(knowledgeReadToken, { type: 'bearer' })
          .expect(403);
        expect(
          runners
            .flatMap((r) => jest.mocked(r.query).mock.calls)
            .some((call) => /FROM knowledge_/i.test(String(call[0]))),
        ).toBe(false);
      } finally {
        query.mockRestore();
      }
      denied = false;
      statements = false;
      const r = await request(app.getHttpServer())
        .get(root)
        .auth(knowledgeReadToken, { type: 'bearer' })
        .expect(200);
      expect(r.body.items).toEqual([]);
    });
    async function readAcrossCommit(
      path: string,
      change: 'revoke' | 'pointers',
    ) {
      const writer = db.source.createQueryRunner();
      const selected = readBarrier(),
        resume = readBarrier();
      const original = db.source.driver.createQueryRunner.bind(
        db.source.driver,
      );
      let captured = false,
        readerPid: number | undefined;
      const spy = jest.spyOn(db.source.driver, 'createQueryRunner');
      spy.mockImplementation((kind) => {
        const runner = original(kind),
          query = runner.query.bind(runner);
        runner.query = async (...args: Parameters<typeof runner.query>) => {
          const result = await query(...args);
          if (
            !captured &&
            String(args[0]).includes('FROM knowledge_current_meaning') &&
            String(args[0]).includes('r.statement')
          ) {
            captured = true;
            const [identity] = await query('SELECT pg_backend_pid() pid');
            readerPid = identity.pid;
            selected.resolve();
            await readBounded(resume.promise);
          }
          return result;
        };
        return runner;
      });
      const pending = request(app.getHttpServer())
        .get(path)
        .auth(knowledgeReadToken, { type: 'bearer' })
        .then((response) => response);
      void pending.catch(() => undefined);
      try {
        await readBounded(selected.promise);
        expect(captured).toBe(true);
        expect(authoritySamples.length).toBeGreaterThanOrEqual(2);
        expect(
          authoritySamples.every(
            (sample) => sample.allowed && sample.version === 0,
          ),
        ).toBe(true);
        await writer.connect();
        await writer.startTransaction('READ COMMITTED');
        const [identity] = await writer.query('SELECT pg_backend_pid() pid');
        expect(identity.pid).not.toBe(readerPid);
        if (change === 'revoke')
          await writer.query(
            "UPDATE synthetic_read_authority SET allowed=false,version=version+1 WHERE id='synthetic:read'",
          );
        else
          await writer.query(
            "UPDATE knowledge_current_meaning SET meaning_revision=9 WHERE claim_id IN ('claim:a','claim:b')",
          );
        await writer.commitTransaction();
        // B has actually committed before A can perform its final authority SQL.
        if (change === 'revoke')
          expect(
            await writer.query(
              "SELECT allowed,version FROM synthetic_read_authority WHERE id='synthetic:read'",
            ),
          ).toEqual([{ allowed: false, version: 1 }]);
        resume.resolve();
        return await readBounded(pending);
      } finally {
        resume.resolve();
        spy.mockRestore();
        if (writer.isTransactionActive) await writer.rollbackTransaction();
        await writer.release();
        await readBounded(pending).catch(() => undefined);
      }
    }
    it.each(['collection', 'detail'] as const)(
      'fresh final authority rejects a separately committed revocation before %s disclosure',
      async (kind) => {
        const path =
          kind === 'collection' ? root + '?limit=1' : root + '/claim:a';
        // Negative control: force only the old isolation on this HTTP read.
        // The real second connection commits revocation, but RR still sees
        // version 0 and wrongly releases the synthetic protected response.
        const transaction = db.source.transaction.bind(db.source);
        const oldIsolation = jest.spyOn(db.source, 'transaction');
        oldIsolation.mockImplementation((_isolation, callback) =>
          transaction('REPEATABLE READ', callback),
        );
        try {
          const reference = await readAcrossCommit(path, 'revoke');
          expect(reference.status).toBe(200);
          expect(authoritySamples.at(-1)).toEqual({
            phase: 'recheck',
            allowed: true,
            version: 0,
          });
        } finally {
          oldIsolation.mockRestore();
        }
        await db.source.query(
          "UPDATE synthetic_read_authority SET allowed=true,version=0 WHERE id='synthetic:read'",
        );
        authoritySamples.length = 0;
        const response = await readAcrossCommit(path, 'revoke');
        expect(response.status).toBe(403);
        expect(response.headers['cache-control']).toBe('no-store');
        expect(response.body).not.toHaveProperty('items');
        expect(response.body).not.toHaveProperty('page');
        expect(response.body).not.toHaveProperty('claimId');
        expect(response.body).not.toHaveProperty('statement');
        expect(JSON.stringify(response.body)).not.toContain('Selected meaning');
        expect(authoritySamples.at(-1)).toEqual({
          phase: 'recheck',
          allowed: false,
          version: 1,
        });
      },
    );
    it('returns one captured page snapshot while final authority sees fresh state after concurrent pointer changes', async () => {
      const response = await readAcrossCommit(root + '?limit=2', 'pointers');
      expect(response.status).toBe(200);
      expect(response.body.items).toEqual(
        ['claim:a', 'claim:b'].map((claimId) => ({
          claimId,
          meaningRevision: 3,
          statement: 'Selected meaning',
        })),
      );
      expect(response.body.page).toEqual({ nextCursor: null, hasMore: false });
      expect(authoritySamples.at(-1)).toEqual({
        phase: 'recheck',
        allowed: true,
        version: 0,
      });
      const next = await request(app.getHttpServer())
        .get(root + '?limit=2')
        .auth(knowledgeReadToken, { type: 'bearer' })
        .expect(200);
      expect(
        next.body.items.map(
          (item: { meaningRevision: number }) => item.meaningRevision,
        ),
      ).toEqual([9, 9]);
    });
  },
);
