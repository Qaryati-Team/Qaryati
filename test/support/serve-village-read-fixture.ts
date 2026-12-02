import 'reflect-metadata';
import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { existsSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { DataSource } from 'typeorm';
import { configureApp } from '../../src/config/configure-app';
import { PublicEligibility } from '../../src/modules/identity/application/public-eligibility';
import { VILLAGE_READ_VISIBILITY } from '../../src/modules/village/infrastructure/persistence/typeorm-village-read.repository';
import {
  classifyVillageReadFixture,
  resolveVillageReadFixture,
  seedVillageReadFixture,
} from './village-read-fixture';

@Global()
@Module({
  providers: [
    {
      provide: VILLAGE_READ_VISIBILITY,
      useValue: { resolve: resolveVillageReadFixture },
    },
  ],
  exports: [VILLAGE_READ_VISIBILITY],
})
class VillageReadFixtureModule {}

async function serve(): Promise<void> {
  const env = process.env;
  if (
    env.NODE_ENV !== 'test' ||
    env.DB_HOST !== '127.0.0.1' ||
    env.DB_USER !== 'qaryati_perf_app' ||
    !env.DB_NAME ||
    !/^qaryati_perf_[a-z0-9_]+_test$/.test(env.DB_NAME) ||
    env.PERF_DB_NAME !== env.DB_NAME ||
    env.PERF_RUN_OPT_IN !== 'yes' ||
    env.PERF_SYNTHETIC_ONLY !== 'yes' ||
    env.VILLAGE_NOMINATIM_ENABLED !== 'false' ||
    existsSync('.env') ||
    Object.values(networkInterfaces()).some((addresses) =>
      addresses?.some(({ internal }) => !internal),
    )
  ) {
    throw new Error(
      'Village read fixture requires the disposable PERF-01 environment.',
    );
  }

  const { AppModule } = await import('../../src/app.module');
  const compiled = await Test.createTestingModule({
    imports: [AppModule, VillageReadFixtureModule],
  })
    .overrideProvider(PublicEligibility)
    .useValue(
      new PublicEligibility({
        classify: async (_type, field) => classifyVillageReadFixture(field),
      }),
    )
    .compile();
  const app = compiled.createNestApplication<NestExpressApplication>({
    logger: false,
  });
  try {
    configureApp(app);
    app.enableShutdownHooks();
    const source = app.get(DataSource);
    const [identity] = await source.query<
      { db: string; disposable: boolean }[]
    >(`
      SELECT current_database() AS db,
        (inet_server_addr() = '127.0.0.1'::inet
          AND NOT (rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls)
          AND NOT EXISTS (SELECT 1 FROM village)
          AND NOT EXISTS (SELECT 1 FROM iam_principal)
          AND NOT EXISTS (SELECT 1 FROM change_audit_event)) AS disposable
      FROM pg_roles WHERE rolname = current_user AND rolname = 'qaryati_perf_app'
    `);
    if (identity?.db !== env.DB_NAME || identity.disposable !== true) {
      throw new Error(
        'Village read fixture requires an empty migrated test database.',
      );
    }
    await seedVillageReadFixture(source);
    const port = app.get(ConfigService).getOrThrow<number>('PORT');
    await app.listen(port, '127.0.0.1');
  } catch (error) {
    await app.close();
    throw error;
  }
}

void serve();
