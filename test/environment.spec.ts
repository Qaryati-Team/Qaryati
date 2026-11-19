import { ConfigService } from '@nestjs/config';
import { validateEnvironment } from '../src/config/environment';
import { databaseOptions } from '../src/database/database-options';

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
    expect(databaseOptions(config).entities).toHaveLength(11);
    expect(databaseOptions(config).migrations).toHaveLength(4);
  });
});
