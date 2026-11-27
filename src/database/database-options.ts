import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { IDENTITY_ENTITIES } from '../modules/identity/infrastructure/entities';
import { AUDIT_ENTITIES } from '../modules/audit/infrastructure/change-audit.entity';
import { AuditVillageCreated1794770000000 } from '../modules/audit/infrastructure/change-audit.migration';
import { VillageUpdatedAudit1795810000000 } from '../modules/audit/infrastructure/village-updated-audit.migration';
import { IdentityAccess1794740000000 } from '../modules/identity/infrastructure/identity.migration';
import {
  POPULATION_ENTITIES,
  PopulationObservationPersistence1794780000000,
} from '../modules/population/infrastructure/persistence';
import {
  VILLAGE_ENTITIES,
  VillageNameRoleIntegrity1794760000000,
  VillagePersistence1794750000000,
  VillageRevision1795800000000,
} from '../modules/village/infrastructure/persistence';

/** Authoritative ordered migration sequence shared by runtime, CLI and tests. */
export const DATABASE_MIGRATIONS = Object.freeze([
  IdentityAccess1794740000000,
  VillagePersistence1794750000000,
  VillageNameRoleIntegrity1794760000000,
  AuditVillageCreated1794770000000,
  PopulationObservationPersistence1794780000000,
  VillageRevision1795800000000,
  VillageUpdatedAudit1795810000000,
]);

export function databaseOptions(config: ConfigService): TypeOrmModuleOptions {
  return {
    type: 'postgres',
    host: config.getOrThrow<string>('DB_HOST'),
    port: config.getOrThrow<number>('DB_PORT'),
    username: config.getOrThrow<string>('DB_USER'),
    password: config.getOrThrow<string>('DB_PASSWORD'),
    database: config.getOrThrow<string>('DB_NAME'),
    entities: [
      ...IDENTITY_ENTITIES,
      ...VILLAGE_ENTITIES,
      ...AUDIT_ENTITIES,
      ...POPULATION_ENTITIES,
    ],
    migrations: [...DATABASE_MIGRATIONS],
    synchronize: false,
    migrationsRun: false,
    logging: false,
    retryAttempts: 3,
    retryDelay: 1000,
    connectTimeoutMS: 3000,
    extra: { max: 5, statement_timeout: 3000 },
  };
}
