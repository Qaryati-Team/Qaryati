import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DataSource, type DataSourceOptions } from 'typeorm';
import { configureApp } from '../src/config/configure-app';
import { validateEnvironment } from '../src/config/environment';
import { courseworkDatabaseOptions } from './database';
import { CourseworkPopulationHistoryModule } from './population-history';
import { provisionDemo } from './provision';
import { CourseworkVisibilityModule } from './visibility';

const demoDatabase = 'qaryati_final01_demo';

async function requireDemoDatabase(source: DataSource): Promise<void> {
  const [result] = await source.query<{ ownedDemo: boolean }[]>(
    `
    SELECT (
      current_database() = $1 AND current_user = $1
      AND db.datdba = roles.oid
      AND NOT (rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls)
    ) AS "ownedDemo"
    FROM pg_database db, pg_roles roles
    WHERE db.datname = current_database() AND roles.rolname = current_user
  `,
    [demoDatabase],
  );
  if (!result?.ownedDemo) throw new Error('Unexpected demo database identity.');
}

async function requireMigrations(source: DataSource): Promise<void> {
  // TypeORM's check creates its migration ledger when it is absent.
  const [state] = await source.query<{ initialized: boolean }[]>(
    "SELECT to_regclass('public.migrations') IS NOT NULL AS initialized",
  );
  if (!state?.initialized || (await source.showMigrations())) {
    throw new Error('Run the explicit coursework migrations first.');
  }
}

async function run(): Promise<void> {
  const [action, ...extra] = process.argv.slice(2);
  const config = new ConfigService(validateEnvironment(process.env));
  if (
    !['migrate', 'seed', 'serve'].includes(action) ||
    extra.length !== 0 ||
    config.get('NODE_ENV') !== 'test' ||
    config.get('QARYATI_COURSEWORK_DEMO') !== 'true' ||
    config.get('DB_HOST') !== 'db' ||
    config.get('DB_PORT') !== 5432 ||
    config.get('DB_NAME') !== demoDatabase ||
    config.get('DB_USER') !== demoDatabase ||
    config.get('VILLAGE_NOMINATIM_ENABLED') !== false
  ) {
    throw new Error('Coursework Compose configuration required.');
  }

  if (action === 'serve') {
    const { ApplicationRuntimeModule } = await import('../src/app.module');
    const { CourseworkKnowledgeModule } = await import('./knowledge');
    const { CourseworkLifecycleModule } = await import('./lifecycle');
    @Module({
      imports: [
        ApplicationRuntimeModule.register(courseworkDatabaseOptions),
        CourseworkVisibilityModule,
        CourseworkPopulationHistoryModule,
        CourseworkKnowledgeModule,
        CourseworkLifecycleModule,
      ],
    })
    class CourseworkModule {}

    const app = await NestFactory.create<NestExpressApplication>(
      CourseworkModule,
      { logger: false, abortOnError: false },
    );
    try {
      const source = app.get(DataSource);
      await requireDemoDatabase(source);
      await requireMigrations(source);
      configureApp(app);
      app.enableShutdownHooks();
      await app.listen(config.getOrThrow<number>('PORT'), '0.0.0.0');
    } catch (error) {
      await app.close();
      throw error;
    }
    return;
  }

  const source = await new DataSource(
    courseworkDatabaseOptions(config) as DataSourceOptions,
  ).initialize();
  try {
    await requireDemoDatabase(source);
    if (action === 'migrate') {
      const migrations = await source.runMigrations();
      process.stdout.write(`Applied ${migrations.length} migration(s).\n`);
    } else {
      await requireMigrations(source);
      process.stdout.write(JSON.stringify(await provisionDemo(source)) + '\n');
    }
  } finally {
    await source.destroy();
  }
}

void run().catch(() => {
  process.stderr.write(
    'Coursework command failed. Check the demo configuration, database readiness and migration order.\n',
  );
  process.exitCode = 1;
});
