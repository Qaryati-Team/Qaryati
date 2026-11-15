import { existsSync } from 'node:fs';
import { ConfigService } from '@nestjs/config';
import { DataSource, DataSourceOptions } from 'typeorm';
import { validateEnvironment } from '../config/environment';
import { databaseOptions } from './database-options';

// Explicit CLI only; application startup never executes migrations.
if (existsSync('.env')) process.loadEnvFile('.env');
export default new DataSource(
  databaseOptions(
    new ConfigService(validateEnvironment(process.env)),
  ) as DataSourceOptions,
);
