import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD, NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DataSource, type DataSourceOptions } from 'typeorm';
import { configureApp } from '../../src/config/configure-app';
import { validateEnvironment } from '../../src/config/environment';
import { AuthenticationService } from '../../src/modules/identity/application/authentication';
import { AuthenticationGuard } from '../../src/modules/identity/interface/authentication.guard';
import { KnowledgeReadApi } from '../../src/modules/knowledge/application/knowledge-read-api';
import { database, realDatabaseOptions, requireRealDatabase } from './database';
import { createIdentity, loaderId, readerId } from './identity';
import { loadInventory } from './load';
import {
  createKnowledgeReads,
  REAL_IDENTITY,
  RealCourseworkController,
  RealKnowledgeController,
} from './read';

async function run() {
  const [action, ...extra] = process.argv.slice(2);
  const config = new ConfigService(validateEnvironment(process.env));
  const host = config.get<string>('DB_HOST');
  const port = config.getOrThrow<number>('PORT');
  if (
    !['migrate', 'load', 'serve', 'reader-token', 'revoke'].includes(action) ||
    extra.length ||
    config.get('NODE_ENV') !== 'test' ||
    process.env.QARYATI_REAL_DATA_02 !== 'true' ||
    process.env.QARYATI_COURSEWORK_DEMO === 'true' ||
    config.get('DB_NAME') !== database ||
    config.get('DB_USER') !== database ||
    config.get('VILLAGE_NOMINATIM_ENABLED') !== false ||
    (host !== '127.0.0.1' && (host !== 'db' || config.get('DB_PORT') !== 5432))
  ) {
    throw new Error('Dedicated opt-in REAL-DATA-02 configuration required.');
  }
  const source = await new DataSource(
    realDatabaseOptions(config) as DataSourceOptions,
  ).initialize();
  try {
    await requireRealDatabase(source);
    const iam = createIdentity(source);
    if (action === 'serve') {
      await requireMigrations(source);
      @Module({
        controllers: [RealCourseworkController, RealKnowledgeController],
        providers: [
          { provide: DataSource, useValue: source },
          { provide: REAL_IDENTITY, useValue: iam },
          { provide: AuthenticationService, useValue: iam.authentication },
          {
            provide: KnowledgeReadApi,
            useValue: createKnowledgeReads(source, iam),
          },
          { provide: APP_GUARD, useClass: AuthenticationGuard },
        ],
      })
      class RealCourseworkModule {}
      const app = await NestFactory.create<NestExpressApplication>(
        RealCourseworkModule,
        { logger: false, abortOnError: false },
      );
      try {
        configureApp(app);
        app.use(
          (
            _request: unknown,
            response: { setHeader(name: string, value: string): void },
            next: () => void,
          ) => {
            response.setHeader('Cache-Control', 'no-store');
            next();
          },
        );
        await app.listen(port, host === 'db' ? '0.0.0.0' : '127.0.0.1');
        process.stdout.write('REAL-DATA-02 local API is ready.\n');
        await new Promise<void>((resolve) => {
          process.once('SIGTERM', resolve);
          process.once('SIGINT', resolve);
        });
      } finally {
        await app.close();
      }
      return;
    }

    const lock = source.createQueryRunner();
    await lock.connect();
    try {
      await lock.query("SET statement_timeout = '60s'");
      await lock.query('SELECT pg_advisory_lock(72619, 188)');
      if (action === 'migrate') {
        const applied = await source.runMigrations();
        process.stdout.write(
          'Applied ' + applied.length + ' REAL-DATA-02 migrations.\n',
        );
        return;
      }
      await requireMigrations(source);
      if (action === 'load')
        process.stdout.write(
          JSON.stringify(await loadInventory(source, iam)) + '\n',
        );
      if (action === 'reader-token')
        process.stdout.write((await iam.issue(readerId)).token + '\n');
      if (action === 'revoke') {
        await iam.revoke(loaderId);
        await iam.revoke(readerId);
      }
    } finally {
      await lock.query('SELECT pg_advisory_unlock(72619, 188)');
      await lock.release();
    }
  } finally {
    await source.destroy();
  }
}

async function requireMigrations(source: DataSource) {
  const [row] = await source.query<{ present: boolean }[]>(
    "SELECT to_regclass('public.migrations') IS NOT NULL AS present",
  );
  if (!row?.present || (await source.showMigrations()))
    throw new Error('Run the isolated migrations explicitly first.');
}

void run().catch((error: unknown) => {
  // Do not print errors with driver details, request data or secrets.
  const messages =
    error instanceof Error && !('query' in error)
      ? error.message
      : 'Database operation failed.';
  process.stderr.write('REAL-DATA-02: ' + messages + '\n');
  process.exitCode = 1;
});
