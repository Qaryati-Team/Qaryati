import request from 'supertest';
import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  AuthenticationService,
  tokenDigest,
} from '../src/modules/identity/application/authentication';
import { KnowledgeClaimId } from '../src/modules/knowledge/domain';
import { VillageId } from '../src/modules/village/domain';
import { SourceId } from '../src/modules/sources/domain';
import {
  knowledgeCreateApp,
  knowledgeCreateBody,
} from './support/knowledge-create-http';

describe('Unregistered Knowledge creation HTTP contract', () => {
  const token = 'qar_' + 'a'.repeat(43),
    root = '/api/v1/villages/synthetic:v1/knowledge-claims';
  const create = jest.fn();
  let app: NestExpressApplication;
  beforeEach(async () => {
    create.mockReset().mockResolvedValue({
      status: 'admitted',
      claimId: KnowledgeClaimId.from('server:claim'),
      meaningRevision: 1,
      actorId: 'PRIVATE',
    });
    const auth = new AuthenticationService({
      findActive: async (digest) =>
        digest === tokenDigest(token)
          ? {
              sessionId: 'synthetic:session',
              principalId: 'synthetic:actor',
              kind: 'human',
            }
          : undefined,
      insertSession: async () => undefined,
      revokeSession: async () => undefined,
    });
    app = await knowledgeCreateApp({ create }, auth);
  });
  afterEach(async () => {
    await app.close();
  });
  it('maps native values and returns only the committed-result receipt', async () => {
    const r = await request(app.getHttpServer())
      .post(root)
      .auth(token, { type: 'bearer' })
      .send(knowledgeCreateBody())
      .expect(201);
    expect(r.body).toEqual({ claimId: 'server:claim', meaningRevision: 1 });
    expect(r.headers['cache-control']).toBe('no-store');
    const [command, context] = create.mock.calls[0];
    expect(VillageId.isFactoryCreated(command.villageId)).toBe(true);
    expect(command.villageId.value).toBe('synthetic:v1');
    expect(SourceId.isFactoryCreated(command.origins[0].sourceId)).toBe(true);
    expect(Object.isFrozen(command)).toBe(true);
    expect(context).toBeDefined();
    expect(command).not.toHaveProperty('actor');
  });
  it('requires real guard authentication before invoking the handler', async () => {
    const r = await request(app.getHttpServer())
      .post(root)
      .send(knowledgeCreateBody())
      .expect(401);
    expect(r.headers['cache-control']).toBe('no-store');
    await request(app.getHttpServer())
      .post(root)
      .auth('qar_' + 'b'.repeat(43), { type: 'bearer' })
      .send(knowledgeCreateBody())
      .expect(401);
    expect(create).not.toHaveBeenCalled();
  });
  it.each([
    {},
    { statement: ' ', reason: 'r', origins: [{ sourceId: 's' }] },
    { ...knowledgeCreateBody(), origins: [] },
    { ...knowledgeCreateBody(), origins: [{ sourceId: 1 }] },
    {
      ...knowledgeCreateBody(),
      origins: [{ sourceId: 's', privateContact: 'x' }],
    },
    {
      ...knowledgeCreateBody(),
      origins: [{ sourceId: 's', source: { title: 'inline' } }],
    },
    { ...knowledgeCreateBody(), claimId: 'caller' },
    { ...knowledgeCreateBody(), meaningRevision: 7 },
    { ...knowledgeCreateBody(), actorId: 'admin' },
    { ...knowledgeCreateBody(), rights: true },
    { ...knowledgeCreateBody(), kind: 'invented' },
    { ...knowledgeCreateBody(), origins: [{ sourceId: 'bad\0id' }] },
    { ...knowledgeCreateBody(), reason: null },
  ])(
    'rejects invalid/unsupported body %# before application execution',
    async (body) => {
      await request(app.getHttpServer())
        .post(root)
        .auth(token, { type: 'bearer' })
        .send(body)
        .expect(400);
      expect(create).not.toHaveBeenCalled();
    },
  );
  it.each(['%20', '%00'])('rejects invalid native Village %s', async (id) => {
    await request(app.getHttpServer())
      .post('/api/v1/villages/' + id + '/knowledge-claims')
      .auth(token, { type: 'bearer' })
      .send(knowledgeCreateBody())
      .expect(400);
    expect(create).not.toHaveBeenCalled();
  });
  it.each([
    ['invalid-intent', 400],
    ['denied', 403],
    ['missing', 404],
    ['conflict', 409],
    ['unsupported', 422],
    ['unavailable', 503],
  ] as const)('maps %s to sanitized %s', async (status, code) => {
    create.mockResolvedValue({ status });
    const r = await request(app.getHttpServer())
      .post(root)
      .auth(token, { type: 'bearer' })
      .send(knowledgeCreateBody())
      .expect(code);
    expect(r.headers['cache-control']).toBe('no-store');
    expect(r.body).not.toHaveProperty('claimId');
  });
  it('sanitizes thrown provider/database errors', async () => {
    create.mockRejectedValue(new Error('PRIVATE SOURCE SQL PASSWORD'));
    const r = await request(app.getHttpServer())
      .post(root)
      .auth(token, { type: 'bearer' })
      .send(knowledgeCreateBody())
      .expect(503);
    expect(JSON.stringify(r.body)).not.toContain('PRIVATE');
  });
});
