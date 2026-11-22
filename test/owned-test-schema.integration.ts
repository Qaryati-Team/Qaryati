import { existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { ownedSchemaDropStep, runCleanup, step } from './support/cleanup';
import {
  OWNED_SCHEMA_MISSING_SQLSTATE,
  OWNERSHIP_MISMATCH_SQLSTATE,
  OWNERSHIP_PROBE_TEST_SCHEMA,
  OwnedTestSchema,
  SchemaAdministration,
  dropOwnedSchemaSql,
  sqlState,
} from './support/owned-test-schema';

const PROFILE = OWNERSHIP_PROBE_TEST_SCHEMA;

/**
 * The ownership-marker mechanism against real PostgreSQL, including the QP001
 * (foreign marker) and QP002 (missing owned schema) refusals. Every schema
 * here is created with a marker and removed only by a marker-matched drop.
 */
describe('Owned test schema ownership on real PostgreSQL', () => {
  let admin: DataSource;
  const names: string[] = [];
  const owners = new Set<OwnedTestSchema>();

  const newName = () => {
    const name = `owned_schema_probe_${randomUUID().replaceAll('-', '')}`;
    names.push(name);
    return name;
  };
  const owner = (
    name: string,
    administration: SchemaAdministration = admin,
  ) => {
    const owned = new OwnedTestSchema(administration, name, PROFILE);
    owners.add(owned);
    return owned;
  };
  /** The schema's ownership comment, or `null` when the schema is absent. */
  const markerOf = async (name: string): Promise<string | null | undefined> => {
    const rows: { marker: string | null }[] = await admin.query(
      `SELECT obj_description(oid, 'pg_namespace') AS marker
         FROM pg_namespace WHERE nspname = $1`,
      [name],
    );
    return rows.length === 0 ? null : rows[0].marker;
  };
  const rejection = async (promise: Promise<unknown>) => {
    try {
      await promise;
    } catch (error) {
      return error;
    }
    throw new Error('expected a rejection');
  };
  /** Delegates to the admin connection but fails like a client timeout. */
  const timingOut = (runCreateFirst: boolean): SchemaAdministration => ({
    query: async (sql, parameters) => {
      if (sql.startsWith('DO $owned$') && sql.includes('CREATE SCHEMA')) {
        if (runCreateFirst) await admin.query(sql);
        throw new Error('Query read timeout');
      }
      return admin.query(sql, parameters);
    },
  });
  /** Runs the next real DROP once, then fails like a lost response. */
  const dropCommitsThenTimesOut = (): SchemaAdministration => {
    let pending = true;
    return {
      query: async (sql, parameters) => {
        if (pending && sql.includes('DROP SCHEMA')) {
          pending = false;
          await admin.query(sql);
          throw new Error('Query read timeout');
        }
        return admin.query(sql, parameters);
      },
    };
  };

  beforeAll(async () => {
    if (existsSync('.env')) process.loadEnvFile('.env');
    if (
      process.env.IDENTITY_TEST_ALLOW_SCHEMA !== 'true' ||
      !process.env.DB_NAME?.endsWith('_test')
    ) {
      throw new Error(
        'Owned-schema integration requires an isolated _test database and IDENTITY_TEST_ALLOW_SCHEMA=true.',
      );
    }
    admin = await new DataSource({
      type: 'postgres',
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT),
      username: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      synchronize: false,
      migrationsRun: false,
      logging: false,
      extra: { max: 2, statement_timeout: 5000 },
    }).initialize();
  }, 30000);

  afterAll(() =>
    runCleanup([
      // Only marker-matched drops; a refused drop is reported, never forced.
      // Never skipped while an owner exists; an unusable connection is reported.
      ...[...owners].map((owned) =>
        ownedSchemaDropStep(`drop ${owned.name}`, owned, admin),
      ),
      step(
        'verify no probe schema of this run remains',
        async () => {
          const left: { nspname: string }[] = await admin.query(
            'SELECT nspname FROM pg_namespace WHERE nspname = ANY($1)',
            [names],
          );
          if (left.length > 0) {
            throw new Error(
              `Probe schemas left in place (not dropped): ${left
                .map((row) => row.nspname)
                .join(', ')}`,
            );
          }
        },
        Boolean(admin?.isInitialized),
      ),
      step(
        'admin.destroy',
        () => admin.destroy(),
        Boolean(admin?.isInitialized),
      ),
    ]),
  );

  it('creates the schema with its marker atomically and drops it only with that marker', async () => {
    const name = newName();
    const owned = owner(name);
    await owned.create();
    expect(owned.ownership).toBe('created');
    expect(await markerOf(name)).toBe(owned.marker);

    await owned.drop();
    expect(owned.ownership).toBe('absent');
    expect(await markerOf(name)).toBeNull();
  });

  it('refuses to reuse a pre-existing schema and never drops it', async () => {
    const name = newName();
    const first = owner(name);
    await first.create();
    const second = owner(name);

    await expect(second.create()).rejects.toThrow(
      'Refusing to reuse a pre-existing schema.',
    );
    expect(second.ownership).toBe('absent');
    await second.drop();
    expect(await markerOf(name)).toBe(first.marker);

    await first.drop();
    expect(await markerOf(name)).toBeNull();
  });

  it('QP001: a drop with a foreign marker is refused and the schema is kept', async () => {
    const name = newName();
    const foreign = owner(name);
    await foreign.create();
    const otherMarker = `${PROFILE.markerPrefix}${randomUUID().replaceAll('-', '')}`;

    const error = await rejection(
      admin.query(dropOwnedSchemaSql(PROFILE, name, otherMarker, true)),
    );
    expect(sqlState(error)).toBe(OWNERSHIP_MISMATCH_SQLSTATE);
    expect(await markerOf(name)).toBe(foreign.marker);

    await foreign.drop();
    expect(await markerOf(name)).toBeNull();
  });

  it('QP001: an ambiguous creator never drops a schema created under another marker', async () => {
    const name = newName();
    const ambiguous = owner(name, timingOut(false));
    // Passes the absence check, then times out without creating anything.
    const create = ambiguous.create();
    await expect(create).rejects.toThrow('Query read timeout');
    expect(ambiguous.ownership).toBe('ambiguous');

    // Meanwhile another lifecycle (registered for cleanup) owns that name.
    const foreign = owner(name);
    await foreign.create();
    expect(foreign.marker).not.toBe(ambiguous.marker);

    const error = await rejection(ambiguous.drop());
    expect(sqlState(error)).toBe(OWNERSHIP_MISMATCH_SQLSTATE);
    expect(ambiguous.ownership).toBe('ambiguous');
    expect(await markerOf(name)).toBe(foreign.marker);

    // The real owner removes it with its own marker; nothing is forced.
    await foreign.drop();
    expect(await markerOf(name)).toBeNull();
    // Now absent: the ambiguous creator's guarded drop is a harmless no-op.
    await ambiguous.drop();
    expect(ambiguous.ownership).toBe('absent');
  });

  it('drops an ambiguous creation that actually committed with its marker', async () => {
    const name = newName();
    const ambiguous = owner(name, timingOut(true));
    await expect(ambiguous.create()).rejects.toThrow('Query read timeout');
    expect(ambiguous.ownership).toBe('ambiguous');
    expect(await markerOf(name)).toBe(ambiguous.marker);

    await ambiguous.drop();
    expect(ambiguous.ownership).toBe('absent');
    expect(await markerOf(name)).toBeNull();
  });

  it('treats an ambiguous creation that never happened as a no-op drop', async () => {
    const name = newName();
    const ambiguous = owner(name, timingOut(false));
    await expect(ambiguous.create()).rejects.toThrow('Query read timeout');
    expect(await markerOf(name)).toBeNull();

    await ambiguous.drop();
    expect(ambiguous.ownership).toBe('absent');
  });

  it('a DROP that committed before its response was lost is retried safely, without QP002', async () => {
    const name = newName();
    const owned = owner(name, dropCommitsThenTimesOut());
    await owned.create();
    expect(owned.ownership).toBe('created');

    await expect(owned.drop()).rejects.toThrow('Query read timeout');
    expect(owned.ownership).toBe('ambiguous');
    expect(await markerOf(name)).toBeNull();

    await expect(owned.drop()).resolves.toBeUndefined();
    expect(owned.ownership).toBe('absent');
  });

  it('QP002: a confirmed-created schema that disappeared is reported, not ignored', async () => {
    const name = newName();
    const owned = owner(name);
    await owned.create();
    // Removed elsewhere by a marker-matched drop (simulated external removal).
    await admin.query(dropOwnedSchemaSql(PROFILE, name, owned.marker, false));
    expect(await markerOf(name)).toBeNull();

    const error = await rejection(owned.drop());
    expect(sqlState(error)).toBe(OWNED_SCHEMA_MISSING_SQLSTATE);
    expect(owned.ownership).toBe('created');

    // Verified absent: nothing remains for this owner to clean up.
    owners.delete(owned);
  });
});
