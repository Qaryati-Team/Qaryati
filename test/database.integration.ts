import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/config/configure-app';

describe('Real PostgreSQL foundation smoke test', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication<NestExpressApplication>({
      logger: false,
    });
    configureApp(app);
    await app.listen(0, '127.0.0.1');
  }, 20000);

  afterAll(async () => {
    if (app) await app.close();
  });

  it('connects through TypeORM to PostgreSQL and serves HTTP readiness', async () => {
    const source = app.get(DataSource);
    expect(source.isInitialized).toBe(true);
    expect(await source.query('SELECT 1 AS connected')).toEqual([
      { connected: 1 },
    ]);
    await request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200)
      .expect({ status: 'ok', database: 'up' });
  });

  it('registers no entities or migrations and creates no application tables', async () => {
    const source = app.get(DataSource);
    expect(source.entityMetadatas).toHaveLength(0);
    expect(source.options.synchronize).toBe(false);
    expect(source.options.migrationsRun).toBe(false);
    const tables = await source.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'",
    );
    expect(tables).toEqual([]);
  });
});
