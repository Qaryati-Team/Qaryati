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
import {
  KNOWLEDGE_CITATION_APPLICATION,
  KnowledgeCitationController,
} from '../src/modules/sources/interface/http/knowledge-citation.controller';

describe('Knowledge Citation HTTP', () => {
  const token = 'qar_' + 'a'.repeat(43),
    root = '/api/v1/villages/village:one/knowledge-claims/claim:one/citations';
  const body = {
    expectedRevision: 7,
    expectedEvidenceVersion: 2,
    citation: { sourceRef: 'source:one', locator: 'page 2' },
    changeReason: 'Citation',
  };
  const execute = jest.fn();
  let app: NestExpressApplication;
  beforeEach(async () => {
    execute.mockReset().mockResolvedValue({
      status: 'appended',
      eventId: 'event:one',
      subjectRevision: 7,
      evidenceVersion: 3,
    });
    const auth = new AuthenticationService({
      findActive: async (digest) =>
        digest === tokenDigest(token)
          ? { sessionId: 'session', principalId: 'actor', kind: 'human' }
          : undefined,
      insertSession: async () => {},
      revokeSession: async () => {},
    });
    const module = await Test.createTestingModule({
      controllers: [KnowledgeCitationController],
      providers: [
        { provide: KNOWLEDGE_CITATION_APPLICATION, useValue: { execute } },
        { provide: AuthenticationService, useValue: auth },
        { provide: APP_GUARD, useClass: AuthenticationGuard },
      ],
    }).compile();
    app = module.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();
  });
  afterEach(async () => {
    await app.close();
  });
  it('maps the exact request and returns only the committed receipt', async () => {
    const r = await request(app.getHttpServer())
      .post(root)
      .auth(token, { type: 'bearer' })
      .send(body)
      .expect(201);
    expect(r.body).toEqual({
      eventId: 'event:one',
      subjectRevision: 7,
      evidenceVersion: 3,
    });
    expect(r.headers['cache-control']).toBe('no-store');
    expect(execute.mock.calls[0][0]).toMatchObject({
      claimId: { value: 'claim:one' },
      villageId: { value: 'village:one' },
      sourceId: { value: 'source:one' },
      expectedRevision: 7,
      expectedEvidenceVersion: 2,
    });
  });
  it.each([
    { ...body, expectedRevision: 0 },
    { ...body, expectedEvidenceVersion: -1 },
    { ...body, expectedEvidenceVersion: Number.MAX_SAFE_INTEGER },
    { ...body, actor: 'spoof' },
    { ...body, citation: { sourceRef: 'source:one', approval: true } },
    { ...body, citation: { source: { originType: 'archive' } } },
    { ...body, citation: null },
    { ...body, changeReason: ' ' },
  ])('rejects invalid or authority fields %#', async (invalid) => {
    await request(app.getHttpServer())
      .post(root)
      .auth(token, { type: 'bearer' })
      .send(invalid)
      .expect(400);
    expect(execute).not.toHaveBeenCalled();
  });
  it('rejects malformed native identifiers', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/villages/%20/knowledge-claims/claim:one/citations')
      .auth(token, { type: 'bearer' })
      .send(body)
      .expect(400);
    expect(execute).not.toHaveBeenCalled();
  });
  it('requires authentication', async () => {
    await request(app.getHttpServer()).post(root).send(body).expect(401);
    expect(execute).not.toHaveBeenCalled();
  });
  it.each([
    ['conflict', 409],
    ['denied', 404],
    ['unavailable', 503],
  ] as const)('sanitizes %s', async (status, code) => {
    execute.mockResolvedValue({ status, secret: 'protected metadata' });
    const r = await request(app.getHttpServer())
      .post(root)
      .auth(token, { type: 'bearer' })
      .send(body)
      .expect(code);
    expect(r.headers['cache-control']).toBe('no-store');
    expect(JSON.stringify(r.body)).not.toContain('protected metadata');
  });
  it.each([
    {
      status: 'appended',
      eventId: 'e',
      subjectRevision: 8,
      evidenceVersion: 3,
    },
    {
      status: 'appended',
      eventId: 'e',
      subjectRevision: 7,
      evidenceVersion: 4,
    },
    {
      status: 'appended',
      eventId: ' ',
      subjectRevision: 7,
      evidenceVersion: 3,
    },
  ])('rejects a substituted receipt %#', async (receipt) => {
    execute.mockResolvedValue(receipt);
    await request(app.getHttpServer())
      .post(root)
      .auth(token, { type: 'bearer' })
      .send(body)
      .expect(503);
  });
  it('does not respond with success before the application completes', async () => {
    let finish!: (value: unknown) => void;
    execute.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    let responseArrived = false;
    const response = request(app.getHttpServer())
      .post(root)
      .auth(token, { type: 'bearer' })
      .send(body)
      .then((r) => {
        responseArrived = true;
        return r;
      });
    for (let i = 0; i < 100 && !finish; i++)
      await new Promise((resolve) => setImmediate(resolve));
    expect(finish).toBeDefined();
    expect(responseArrived).toBe(false);
    finish({ status: 'unavailable' });
    expect((await response).status).toBe(503);
  });
});
