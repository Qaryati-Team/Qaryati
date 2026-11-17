import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { IDENTITY_ENTITIES } from '../modules/identity/infrastructure/entities';
import { IdentityAccess1794740000000 } from '../modules/identity/infrastructure/identity.migration';
import {
  VILLAGE_ENTITIES,
  VillagePersistence1794750000000,
} from '../modules/village/infrastructure/persistence';

export function databaseOptions(config: ConfigService): TypeOrmModuleOptions {
  return {
    type: 'postgres',
    host: config.getOrThrow<string>('DB_HOST'),
    port: config.getOrThrow<number>('DB_PORT'),
    username: config.getOrThrow<string>('DB_USER'),
    password: config.getOrThrow<string>('DB_PASSWORD'),
    database: config.getOrThrow<string>('DB_NAME'),
    entities: [...IDENTITY_ENTITIES, ...VILLAGE_ENTITIES],
    migrations: [IdentityAccess1794740000000, VillagePersistence1794750000000],
    synchronize: false,
    migrationsRun: false,
    logging: false,
    retryAttempts: 3,
    retryDelay: 1000,
    connectTimeoutMS: 3000,
    extra: { max: 5, statement_timeout: 3000 },
  };
}
