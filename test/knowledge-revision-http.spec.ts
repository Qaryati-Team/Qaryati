import request from 'supertest';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { configureApp } from '../src/config/configure-app';
import {
  AuthenticationService,
  tokenDigest,
} from '../src/modules/identity/application/authentication';
import { AuthenticationGuard } from '../src/modules/identity/interface/authentication.guard';
import { KnowledgeClaimId } from '../src/modules/knowledge/domain';
import {
  KNOWLEDGE_REVISION_APPLICATION,
  KnowledgeRevisionController,
} from '../src/modules/knowledge/interface/http/knowledge-revision.controller';

describe('Knowledge revision HTTP', () => {
  const token = 'qar_' + 'a'.repeat(43),
    root = '/api/v1/villages/village:one/knowledge-claims/claim:one/revisions';
  const body = {
    expectedRevision: 7,
    statement: 'Updated',
    citations: [{ sourceId: 'source:one' }],
    changeReason: 'Correction',
  };
  const reviseMaterialMeaning = jest.fn();
  let app: Awaited<ReturnType<typeof setup>>;
  async function setup() {
    const auth = new AuthenticationService({
      findActive: async (digest) =>
        digest === tokenDigest(token)
          ? { sessionId: 'session', principalId: 'actor', kind: 'human' }
          : undefined,
      insertSession: async () => {},
      revokeSession: async () => {},
    });
    const m = await Test.createTestingModule({
      controllers: [KnowledgeRevisionController],
      providers: [
        {
          provide: KNOWLEDGE_REVISION_APPLICATION,
          useValue: { reviseMaterialMeaning },
        },
        { provide: AuthenticationService, useValue: auth },
        { provide: APP_GUARD, useClass: AuthenticationGuard },
      ],
    }).compile();
    const a = m.createNestApplication<NestExpressApplication>();
    configureApp(a);
    await a.init();
    return a;
  }
  beforeEach(async () => {
    reviseMaterialMeaning.mockReset().mockResolvedValue({
      status: 'admitted',
      claimId: KnowledgeClaimId.from('claim:one'),
      meaningRevision: 8,
    });
    app = await setup();
  });
  afterEach(async () => {
    await app.close();
  });
  it('maps a native scoped request and returns a minimal receipt', async () => {
    const r = await request(app.getHttpServer())
      .post(root)
      .auth(token, { type: 'bearer' })
      .send(body)
      .expect(201);
    expect(r.body).toEqual({ claimId: 'claim:one', meaningRevision: 8 });
    expect(r.headers['cache-control']).toBe('no-store');
    expect(reviseMaterialMeaning.mock.calls[0][0]).toMatchObject({
      expectedRevision: 7,
      claimId: { value: 'claim:one' },
      reason: 'Correction',
    });
  });
  it.each([
    { ...body, expectedEvidenceVersion: 2 },
    { ...body, meaningRevision: 8 },
    { ...body, expectedRevision: 0 },
    { ...body, citations: [{ sourceId: 'x', actorId: 'x' }] },
  ])('rejects unsupported or invalid properties %#', async (b) => {
    await request(app.getHttpServer())
      .post(root)
      .auth(token, { type: 'bearer' })
      .send(b)
      .expect(400);
    expect(reviseMaterialMeaning).not.toHaveBeenCalled();
  });
  it('maps a stale writer conflict without exposing records', async () => {
    reviseMaterialMeaning.mockResolvedValue({ status: 'conflict' });
    const r = await request(app.getHttpServer())
      .post(root)
      .auth(token, { type: 'bearer' })
      .send(body)
      .expect(409);
    expect(r.headers['cache-control']).toBe('no-store');
    expect(r.body).not.toHaveProperty('claimId');
  });
  it('requires authentication', async () => {
    await request(app.getHttpServer()).post(root).send(body).expect(401);
    expect(reviseMaterialMeaning).not.toHaveBeenCalled();
  });
});
