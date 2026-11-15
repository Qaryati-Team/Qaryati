import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { NestExpressApplication } from '@nestjs/platform-express';
import type { Request } from 'express';
import request from 'supertest';
import { configureApp } from '../src/config/configure-app';
import { AuthenticationService } from '../src/modules/identity/application/authentication';
import { PolicyDecision } from '../src/modules/identity/application/policy';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import {
  authenticatedRequest,
  AuthenticationGuard,
} from '../src/modules/identity/interface/authentication.guard';
import {
  AuthorizationGuard,
  RequirePolicy,
} from '../src/modules/identity/interface/authorization.guard';
import { CREATE_REQUEST, identityFixture } from './support/identity-fixture';

@Controller('identity-fixture')
class ProtectedFixture {
  @Get()
  who(@Req() req: Request) {
    return { context: authenticatedRequest(req).context };
  }
  @Get('write-preflight')
  @UseGuards(AuthorizationGuard)
  @RequirePolicy(CREATE_REQUEST)
  preflight() {
    return { allowed: true };
  }
  @Get('missing-policy')
  @UseGuards(AuthorizationGuard)
  noPolicy() {
    return {};
  }
}

describe('Authentication and policy HTTP adapters (test-only routes)', () => {
  let app: NestExpressApplication;
  let fixture: Awaited<ReturnType<typeof identityFixture>>;
  beforeEach(async () => {
    fixture = await identityFixture();
    const module = await Test.createTestingModule({
      controllers: [ProtectedFixture],
      providers: [
        { provide: AuthenticationService, useValue: fixture.auth },
        { provide: PolicyDecision, useValue: fixture.policy },
        { provide: IdentityUnitOfWork, useValue: fixture.work },
        { provide: APP_GUARD, useClass: AuthenticationGuard },
        AuthorizationGuard,
      ],
    }).compile();
    app = module.createNestApplication<NestExpressApplication>({
      logger: false,
    });
    configureApp(app);
    await app.init();
  });
  afterEach(async () => {
    await app.close();
  });
  it('denies anonymous and actor/role spoofing with safe Problem Details', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/identity-fixture')
      .set('x-actor-id', 'admin')
      .set('x-role', 'Contributor')
      .expect(401)
      .expect('Content-Type', /application\/problem\+json/);
    expect(response.body).toEqual({
      type: 'about:blank',
      title: 'Unauthorized',
      status: 401,
      detail: 'Unauthorized',
    });
  });
  it('uses only authenticated provenance and does not expose token/session data', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/identity-fixture')
      .set('Authorization', `Bearer ${fixture.issued.token}`)
      .expect(200);
    expect(response.body).toEqual({ context: {} });
    await request(app.getHttpServer())
      .get('/api/v1/identity-fixture/write-preflight')
      .set('Authorization', `Bearer ${fixture.issued.token}`)
      .expect(200);
  });
  it('denies revoked replay and incorrect credentials', async () => {
    await fixture.store.revokeSession(fixture.issued.sessionId);
    await request(app.getHttpServer())
      .get('/api/v1/identity-fixture')
      .set('Authorization', `Bearer ${fixture.issued.token}`)
      .expect(401);
    await request(app.getHttpServer())
      .get('/api/v1/identity-fixture')
      .set('Authorization', 'Bearer invalid')
      .expect(401);
  });
  it('returns 403 for no exact grant or absent policy and 503 for unavailable identity storage', async () => {
    fixture.data.grants = [];
    await request(app.getHttpServer())
      .get('/api/v1/identity-fixture/write-preflight')
      .set('Authorization', `Bearer ${fixture.issued.token}`)
      .expect(403);
    await request(app.getHttpServer())
      .get('/api/v1/identity-fixture/missing-policy')
      .set('Authorization', `Bearer ${fixture.issued.token}`)
      .expect(403);
    jest
      .mocked(fixture.store.findActive)
      .mockRejectedValue(new Error('secret credentials'));
    const response = await request(app.getHttpServer())
      .get('/api/v1/identity-fixture')
      .set('Authorization', `Bearer ${fixture.issued.token}`)
      .expect(503);
    expect(JSON.stringify(response.body)).not.toContain('secret');
  });
  it('does not invent a login endpoint', async () => {
    await request(app.getHttpServer()).post('/api/v1/login').expect(404);
  });
});
