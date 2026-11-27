import { ConfigService } from '@nestjs/config';
import { validateEnvironment } from '../src/config/environment';
import {
  DATABASE_MIGRATIONS,
  databaseOptions,
} from '../src/database/database-options';

const environment = {
  DB_HOST: '127.0.0.1',
  DB_USER: 'synthetic_user',
  DB_NAME: 'synthetic_database',
  DB_PASSWORD: 'synthetic_password',
};

describe('Environment and database configuration', () => {
  it('validates and converts environment port strings', () => {
    const result = validateEnvironment({ ...environment, DB_PORT: '55432' });
    expect(result.DB_PORT).toBe(55432);
    expect(result.PORT).toBe(3000);
  });

  it.each(['0', '65536', '3.5', 'invalid'])(
    'rejects invalid ports %s',
    (port) => {
      expect(() =>
        validateEnvironment({ ...environment, DB_PORT: port }),
      ).toThrow('DB_PORT');
    },
  );

  it('fails before startup without required database configuration', () => {
    expect(() => validateEnvironment({})).toThrow('DB_PASSWORD');
  });

  it('does not include rejected secret values in errors', () => {
    expect(() =>
      validateEnvironment({
        ...environment,
        DB_PASSWORD: { secret: 'private' },
      }),
    ).toThrow('Invalid environment variables: DB_PASSWORD');
  });

  it('keeps schema synchronization and migrations disabled', () => {
    const config = new ConfigService(validateEnvironment(environment));
    expect(databaseOptions(config)).toMatchObject({
      type: 'postgres',
      synchronize: false,
      migrationsRun: false,
      logging: false,
    });
    expect(databaseOptions(config).entities).toHaveLength(12);
    expect(databaseOptions(config).migrations).toHaveLength(7);
  });

  it('registers migrations with unique timestamps in execution order', () => {
    // TypeORM rejects duplicate names only, then sorts by the trailing
    // 13-digit timestamp, so equal timestamps would make the order ambiguous.
    const names = DATABASE_MIGRATIONS.map((migration) => migration.name);
    const timestamps = names.map((name) => Number(name.slice(-13)));
    expect(new Set(timestamps).size).toBe(timestamps.length);
    expect([...timestamps].sort((a, b) => a - b)).toEqual(timestamps);
    expect(names).toEqual([
      'IdentityAccess1794740000000',
      'VillagePersistence1794750000000',
      'VillageNameRoleIntegrity1794760000000',
      'AuditVillageCreated1794770000000',
      'PopulationObservationPersistence1794780000000',
      'VillageRevision1795800000000',
      'VillageUpdatedAudit1795810000000',
    ]);
  });
});
