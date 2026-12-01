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
            const retired = await manager.query<{ claim_id: string }[]>(
              'SELECT claim_id FROM knowledge_retirement WHERE claim_id=ANY($1::text[])',
              [decision.records.map((record) => record.claimId.value)],
            );
            return retired.length === 0;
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
    beforeEach(() => {
      denied = false;
      statements = true;
      availability.classification = true;
      availability.rights = true;
      availability.lifecycle = true;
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
  },
);
