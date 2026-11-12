import { Controller, Get, Logger, Post, Body } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { IsString } from 'class-validator';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { configureApp } from '../src/config/configure-app';
import { HealthController } from '../src/health/health.controller';

class ValidationFixture {
  @IsString()
  name!: string;
}

// Test-only routes exercise the same global configuration as main.ts.
@Controller('fixture')
class FixtureController {
  @Post()
  validate(@Body() body: ValidationFixture) {
    return body;
  }

  @Get('failure')
  fail() {
    throw new Error('private database connection details');
  }
}

describe('Foundation HTTP behavior', () => {
  let app: NestExpressApplication;
  const query = jest.fn();

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [HealthController, FixtureController],
      providers: [{ provide: DataSource, useValue: { query } }],
    }).compile();
    app = module.createNestApplication<NestExpressApplication>({
      logger: false,
    });
    configureApp(app);
    await app.init();
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
  });

  beforeEach(() => query.mockResolvedValue([{ '?column?': 1 }]));

  afterAll(async () => {
    await app.close();
    jest.restoreAllMocks();
  });

  it('reports readiness only after a successful database query', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200)
      .expect('Cache-Control', 'no-store')
      .expect({ status: 'ok', database: 'up' });
    expect(query).toHaveBeenCalledWith('SELECT 1');
  });

  it('returns sanitized 503 errors when the database is unavailable', async () => {
    query.mockRejectedValueOnce(new Error('password=private'));
    const response = await request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(503)
      .expect('Content-Type', /application\/problem\+json/);
    expect(response.body).toEqual({
      type: 'about:blank',
      title: 'Service Unavailable',
      status: 503,
      detail: 'The request could not be completed.',
    });
  });

  it('rejects unknown DTO properties and invalid field types', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/fixture')
      .send({ name: 'synthetic', actorId: 'untrusted' })
      .expect(400);
    await request(app.getHttpServer())
      .post('/api/v1/fixture')
      .send({ name: 123 })
      .expect(400);
  });

  it('accepts valid DTOs without adding fields', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/fixture')
      .send({ name: 'synthetic' })
      .expect(201)
      .expect({ name: 'synthetic' });
  });

  it('hides unexpected exception details', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/fixture/failure')
      .expect(500);
    expect(response.body.detail).toBe('The request could not be completed.');
    expect(JSON.stringify(response.body)).not.toContain('private');
    expect(Logger.prototype.error).toHaveBeenCalledWith(
      'Unhandled request failure',
    );
  });

  it('uses the version prefix and a structured 404 response', async () => {
    const response = await request(app.getHttpServer())
      .get('/health')
      .expect(404);
    expect(response.body).toMatchObject({ type: 'about:blank', status: 404 });
    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  it('does not reflect query values or malformed JSON in errors', async () => {
    const missing = await request(app.getHttpServer())
      .get('/missing?token=private')
      .expect(404);
    const malformed = await request(app.getHttpServer())
      .post('/api/v1/fixture')
      .set('Content-Type', 'application/json')
      .send('{"private":')
      .expect(400);
    expect(JSON.stringify(missing.body)).not.toContain('private');
    expect(JSON.stringify(malformed.body)).not.toContain('private');
  });
});
