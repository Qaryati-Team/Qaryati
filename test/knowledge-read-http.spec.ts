import request from 'supertest';
import type { DataSource, EntityManager } from 'typeorm';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { KnowledgeReadApiError } from '../src/modules/knowledge/application/knowledge-read-api';
import {
  KnowledgeClaimId,
  KnowledgeStatement,
} from '../src/modules/knowledge/domain';
import { TypeOrmKnowledgeRead } from '../src/modules/knowledge/infrastructure/persistence/typeorm-knowledge-read';
import { VillageId } from '../src/modules/village/domain';
import type { TrustedExecutionContext } from '../src/common/application/security-context';
import {
  knowledgeReadApp,
  knowledgeReadToken,
} from './support/knowledge-read-http';

describe('Unregistered Knowledge HTTP routes', () => {
  let app: NestExpressApplication;
  const claim = {
    claimId: KnowledgeClaimId.from('claim:opaque'),
    meaningRevision: 3,
    statement: KnowledgeStatement.from('Synthetic heritage'),
  };
  const reads = { list: jest.fn(), detail: jest.fn() };
  const root = '/api/v1/villages/village:opaque/knowledge-claims';
  beforeEach(async () => {
    reads.list.mockReset().mockResolvedValue({
      items: [{ ...claim, privateLocator: 'never', actorId: 'never' }],
      nextCursor: 'claim:opaque',
    });
    reads.detail.mockReset().mockResolvedValue(claim);
    app = await knowledgeReadApp(reads);
  });
  afterEach(async () => {
    await app.close();
  });
  it('lists a safe projection with native cursor and exact-ID filter', async () => {
    const response = await request(app.getHttpServer())
      .get(root + '?limit=1&cursor=claim:before&claimId=claim:opaque')
      .auth(knowledgeReadToken, { type: 'bearer' })
      .expect(200);
    expect(response.body).toEqual({
      items: [
        {
          claimId: 'claim:opaque',
          meaningRevision: 3,
          statement: 'Synthetic heritage',
        },
      ],
      page: { nextCursor: 'claim:opaque', hasMore: true },
    });
    const [village, query] = reads.list.mock.calls[0];
    expect(VillageId.isFactoryCreated(village)).toBe(true);
    expect(KnowledgeClaimId.isFactoryCreated(query.after)).toBe(true);
    expect(query.limit).toBe(1);
    expect(query.claimId.value).toBe('claim:opaque');
  });
  it('returns detail without source, provenance or Audit fields', async () => {
    const protectedFields = {
      privateLocator: 'synthetic-private-locator',
      sourceContact: 'synthetic-private-contact',
      actorId: 'synthetic-private-actor',
      provenance: 'synthetic-protected-provenance',
      audit: 'synthetic-protected-audit',
    };
    reads.detail.mockResolvedValueOnce({ ...claim, ...protectedFields });
    const response = await request(app.getHttpServer())
      .get(root + '/claim:opaque')
      .auth(knowledgeReadToken, { type: 'bearer' })
      .expect(200);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.body).toEqual({
      claimId: 'claim:opaque',
      meaningRevision: 3,
      statement: 'Synthetic heritage',
    });
    for (const sentinel of Object.values(protectedFields))
      expect(JSON.stringify(response.body)).not.toContain(sentinel);
  });
  it('rejects unauthenticated access before calling reads', async () => {
    const response = await request(app.getHttpServer()).get(root).expect(401);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(reads.list).not.toHaveBeenCalled();
    await request(app.getHttpServer())
      .get(root)
      .auth('qar_' + 'b'.repeat(43), { type: 'bearer' })
      .expect(401);
    expect(reads.list).not.toHaveBeenCalled();
  });
  it.each([
    '?limit=0',
    '?limit=101',
    '?limit=1.2',
    '?limit=2&limit=3',
    '?kind=heritage',
    '?claimId=%20',
    '?actor=admin',
    '?claimId=%00',
  ])('rejects unsupported or invalid query %s', async (suffix) => {
    // Range is also checked by the application adapter; transport must reject it.
    await request(app.getHttpServer())
      .get(root + suffix)
      .auth(knowledgeReadToken, { type: 'bearer' })
      .expect(400);
    expect(reads.list).not.toHaveBeenCalled();
  });
  it.each([
    '/api/v1/villages/%20/knowledge-claims/claim',
    '/api/v1/villages/village/knowledge-claims/%20',
    '/api/v1/villages/%00/knowledge-claims/claim',
    '/api/v1/villages/village/knowledge-claims/%00',
  ])('rejects invalid native path identities at %s', async (path) => {
    await request(app.getHttpServer())
      .get(path)
      .auth(knowledgeReadToken, { type: 'bearer' })
      .expect(400);
    expect(reads.detail).not.toHaveBeenCalled();
  });
  it('maps missing and denied records without raw errors', async () => {
    reads.detail.mockResolvedValueOnce(undefined);
    await request(app.getHttpServer())
      .get(root + '/missing')
      .auth(knowledgeReadToken, { type: 'bearer' })
      .expect(404);
    reads.detail.mockRejectedValueOnce(new KnowledgeReadApiError('denied'));
    await request(app.getHttpServer())
      .get(root + '/claim')
      .auth(knowledgeReadToken, { type: 'bearer' })
      .expect(403);
    reads.detail.mockRejectedValueOnce(new Error('private Source locator'));
    const r = await request(app.getHttpServer())
      .get(root + '/claim')
      .auth(knowledgeReadToken, { type: 'bearer' })
      .expect(503);
    expect(JSON.stringify(r.body)).not.toContain('private');
    expect(r.headers['cache-control']).toBe('no-store');
  });
  it('fails closed without a real disclosure provider', async () => {
    await expect(
      new TypeOrmKnowledgeRead().detail(
        VillageId.from('v'),
        KnowledgeClaimId.from('c'),
        {} as TrustedExecutionContext,
      ),
    ).rejects.toMatchObject({ outcome: 'unavailable' });
  });
});

describe('Knowledge PostgreSQL adapter boundaries (unit doubles, not database evidence)', () => {
  const village = VillageId.from('v'),
    claim = KnowledgeClaimId.from('c');
  const context = {} as TrustedExecutionContext;
  function fixture() {
    const query = jest.fn().mockResolvedValue([]);
    const manager = { query } as unknown as EntityManager;
    const source = {
      isInitialized: true,
      transaction: jest.fn(
        async (
          _level: string,
          work: (manager: EntityManager) => Promise<unknown>,
        ) => work(manager),
      ),
    } as unknown as DataSource;
    return { query, manager, source };
  }
  it('authorizes before protected retrieval and binds the selected exact pointer', async () => {
    const f = fixture();
    const resolve = jest.fn(async () => {
      expect(f.query.mock.calls.map((c) => c[0])).toEqual([
        'SET TRANSACTION READ ONLY',
      ]);
      f.query.mockResolvedValue([
        { meaning_revision: '3', statement: 'Retained selected meaning' },
      ]);
      return {
        status: 'allowed' as const,
        records: [{ claimId: claim, statement: true }],
      };
    });
    const recheck = jest.fn(async () => true);
    const result = await new TypeOrmKnowledgeRead(f.source, {
      resolve,
      recheck,
    }).detail(village, claim, context);
    expect(result?.meaningRevision).toBe(3);
    expect(result?.statement?.text).toBe('Retained selected meaning');
    expect(resolve).toHaveBeenCalledWith(f.manager, context, village, claim);
    const [sql, params] = f.query.mock.calls[1];
    expect(sql).toContain('knowledge_current_meaning');
    expect(sql).toContain(
      '(r.claim_id,r.meaning_revision)=(m.claim_id,m.meaning_revision)',
    );
    expect(sql).not.toMatch(/MAX\s*\(/i);
    expect(params).toEqual(['c', 'v', true]);
    expect(recheck).toHaveBeenCalledTimes(2);
    expect(f.source.transaction).toHaveBeenCalledWith(
      'READ COMMITTED',
      expect.any(Function),
    );
    expect(recheck.mock.calls[1]).toEqual(recheck.mock.calls[0]);
  });
  it('performs no protected lookup after a denied decision', async () => {
    const f = fixture();
    await expect(
      new TypeOrmKnowledgeRead(f.source, {
        resolve: async () => ({ status: 'denied' }),
        recheck: async () => true,
      }).detail(village, claim, context),
    ).rejects.toMatchObject({ outcome: 'denied' });
    expect(f.query.mock.calls).toEqual([['SET TRANSACTION READ ONLY']]);
  });
  it('rejects substituted target authority without fetching a protected record', async () => {
    const f = fixture();
    await expect(
      new TypeOrmKnowledgeRead(f.source, {
        resolve: async () => ({
          status: 'allowed',
          records: [
            { claimId: KnowledgeClaimId.from('other'), statement: true },
          ],
        }),
        recheck: async () => true,
      }).detail(village, claim, context),
    ).rejects.toMatchObject({ outcome: 'unavailable' });
    expect(f.query.mock.calls).toEqual([['SET TRANSACTION READ ONLY']]);
  });
  it.each(['classification', 'lifecycle', 'rights'] as const)(
    'rejects %s revocation during retrieval before returning protected data',
    async (mode) => {
      const f = fixture();
      const eligible = { classification: true, lifecycle: true, rights: true };
      const decision = {
        status: 'allowed' as const,
        records: [{ claimId: claim, statement: true }],
      };
      f.query.mockImplementation(async (sql: string) => {
        if (sql.includes('FROM knowledge_current_meaning')) {
          eligible[mode] = false;
          return [{ meaning_revision: '3', statement: 'Must not escape' }];
        }
        return [];
      });
      const recheck = jest.fn(async () =>
        Object.values(eligible).every(Boolean),
      );
      const reads = new TypeOrmKnowledgeRead(f.source, {
        resolve: async () => decision,
        recheck,
      });
      await expect(reads.detail(village, claim, context)).rejects.toMatchObject(
        { outcome: 'denied' },
      );
      expect(recheck).toHaveBeenCalledTimes(2);
      expect(recheck.mock.calls[0]).toEqual([
        f.manager,
        context,
        village,
        claim,
        decision,
      ]);
      expect(recheck.mock.calls[1]).toEqual(recheck.mock.calls[0]);
    },
  );
  it('conceals ineligible detail without a protected record query', async () => {
    const f = fixture();
    const reads = new TypeOrmKnowledgeRead(f.source, {
      resolve: async () => ({ status: 'allowed', records: [] }),
      recheck: async () => true,
    });
    expect(await reads.detail(village, claim, context)).toBeUndefined();
    expect(f.query.mock.calls).toEqual([['SET TRANSACTION READ ONLY']]);
  });
  it('rejects conflicting duplicate eligibility before protected lookup', async () => {
    const f = fixture();
    const reads = new TypeOrmKnowledgeRead(f.source, {
      resolve: async () => ({
        status: 'allowed',
        records: [
          { claimId: claim, statement: false },
          { claimId: claim, statement: true },
        ],
      }),
      recheck: async () => true,
    });
    await expect(reads.detail(village, claim, context)).rejects.toMatchObject({
      outcome: 'unavailable',
    });
    expect(f.query.mock.calls).toEqual([['SET TRANSACTION READ ONLY']]);
  });
  it('materializes the ordered page and exact revision fields in one protected statement', async () => {
    const f = fixture();
    f.query.mockImplementation(async (sql) =>
      sql.includes('FROM knowledge_current_meaning')
        ? [
            { claim_id: 'c', meaning_revision: '3', statement: 'Captured C' },
            { claim_id: 'd', meaning_revision: '3', statement: 'Captured D' },
          ]
        : [],
    );
    const reads = new TypeOrmKnowledgeRead(f.source, {
      resolve: async () => ({
        status: 'allowed',
        records: [
          { claimId: claim, statement: true },
          { claimId: KnowledgeClaimId.from('d'), statement: true },
        ],
      }),
      recheck: async () => true,
    });
    expect(await reads.list(village, { limit: 1 }, context)).toMatchObject({
      items: [{ meaningRevision: 3, statement: { text: 'Captured C' } }],
      nextCursor: 'c',
    });
    expect(f.query.mock.calls).toHaveLength(2);
    expect(f.query.mock.calls[1][0]).toContain('r.statement');
    expect(f.query.mock.calls[1][1]).toEqual(['v', ['c', 'd'], null, null, 2]);
  });
});
