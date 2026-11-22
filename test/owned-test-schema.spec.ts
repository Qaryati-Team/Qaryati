import { randomUUID } from 'node:crypto';
import { QueryFailedError } from 'typeorm';
import {
  OWNED_SCHEMA_MISSING_SQLSTATE,
  OWNERSHIP_MISMATCH_SQLSTATE,
  OWNERSHIP_PROBE_TEST_SCHEMA,
  OwnedTestSchema,
  PgDatabaseError,
  SchemaAdministration,
  SchemaOwnershipProfile,
  VILLAGE_HTTP_TEST_SCHEMA,
  assertSafeSchemaIdentity,
  createOwnedSchemaSql,
  dropOwnedSchemaSql,
  newOwnershipMarker,
  sqlState,
} from './support/owned-test-schema';

const PROFILE = VILLAGE_HTTP_TEST_SCHEMA;
const NAME = 'village_http_test_0123456789abcdef0123456789abcdef';
const MARKER = 'qaryati-village-http-owner:0123456789abcdef0123456789abcdef';

type Step = { result?: unknown; error?: unknown };

/** Records every statement and answers from a script, in order. */
function administration(...steps: Step[]) {
  const statements: { sql: string; parameters?: unknown[] }[] = [];
  const admin: SchemaAdministration = {
    query: async (sql, parameters) => {
      statements.push({ sql, parameters });
      const step = steps.shift();
      if (!step) throw new Error(`unexpected statement: ${sql}`);
      if ('error' in step) throw step.error;
      return step.result;
    },
  };
  return { admin, statements };
}

const absent = { result: [{ present: false }] };
const present = { result: [{ present: true }] };
const ok = { result: undefined };
// pg ships no type declarations here; only its server error class is needed.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DatabaseError } = require('pg') as {
  readonly DatabaseError: new (
    message: string,
    length: number,
    name: string,
  ) => PgDatabaseError;
};

/** pg's DatabaseError exactly as parsed from a server ErrorResponse. */
const databaseError = (code: string) =>
  Object.assign(new DatabaseError(`server ${code}`, 0, 'error'), {
    code,
    severity: 'ERROR',
  });
/** A server-reported failure, wrapped by TypeORM like every query failure. */
const serverError = (code: string) =>
  new QueryFailedError('DO $owned$ ...', [], databaseError(code));
/** A Node socket failure: it has a `code`, but no SQLSTATE. */
const nodeTransportError = (code: string) =>
  Object.assign(new Error(`read ${code}`), {
    code,
    errno: -1,
    syscall: 'read',
  });
/** A transport failure as TypeORM surfaces it (driverError = socket error). */
const transportError = (code: string) =>
  new QueryFailedError('DO $owned$ ...', [], nodeTransportError(code));
const TRANSPORT_CODES = ['ECONNRESET', 'ETIMEDOUT', 'EPIPE'] as const;

/** Every DROP SCHEMA must be guarded by an exact-marker comparison before it. */
function expectEveryDropGuarded(sql: string, marker: string) {
  const drop = sql.indexOf('DROP SCHEMA');
  if (drop < 0) return;
  const guard = sql.indexOf(`found_marker IS DISTINCT FROM '${marker}'`);
  expect(guard).toBeGreaterThanOrEqual(0);
  expect(guard).toBeLessThan(drop);
  expect(sql).not.toMatch(/IF EXISTS/i);
  expect(sql.match(/DROP SCHEMA/g)).toHaveLength(1);
}

describe('OwnedTestSchema (integration-test schema ownership marker)', () => {
  it('creates the schema and its marker atomically, then drops only with that marker', async () => {
    const { admin, statements } = administration(absent, ok, ok);
    const owned = new OwnedTestSchema(admin, NAME, PROFILE, MARKER);

    await owned.create();
    expect(owned.ownership).toBe('created');
    expect(statements[0].parameters).toEqual([NAME]);
    const create = statements[1].sql;
    // One statement: both commit or neither does.
    expect(create).toMatch(/^DO \$owned\$/);
    expect(create).toContain(`format('CREATE SCHEMA %I', '${NAME}')`);
    expect(create).toContain(
      `format('COMMENT ON SCHEMA %I IS %L', '${NAME}', '${MARKER}')`,
    );
    expect(create.indexOf('CREATE SCHEMA')).toBeLessThan(
      create.indexOf('COMMENT ON SCHEMA'),
    );

    await owned.drop();
    expect(owned.ownership).toBe('absent');
    const drop = statements[2].sql;
    expectEveryDropGuarded(drop, MARKER);
    // Confirmed creation: a vanished schema is reported, not ignored.
    expect(drop).toContain('IF true THEN');
    expect(drop).toContain(OWNED_SCHEMA_MISSING_SQLSTATE);
    expect(drop).toContain(OWNERSHIP_MISMATCH_SQLSTATE);
    expect(statements).toHaveLength(3);
  });

  it('refuses a pre-existing schema and never drops it', async () => {
    const { admin, statements } = administration(present);
    const owned = new OwnedTestSchema(admin, NAME, PROFILE, MARKER);

    await expect(owned.create()).rejects.toThrow(
      'Refusing to reuse a pre-existing schema.',
    );
    expect(owned.ownership).toBe('absent');
    await owned.drop();
    expect(statements).toHaveLength(1);
    expect(statements.some((s) => s.sql.includes('CREATE SCHEMA'))).toBe(false);
  });

  it('treats duplicate_schema (42P06) as not ours: original error kept, nothing dropped', async () => {
    const duplicate = serverError('42P06');
    const { admin, statements } = administration(absent, { error: duplicate });
    const owned = new OwnedTestSchema(admin, NAME, PROFILE, MARKER);

    await expect(owned.create()).rejects.toBe(duplicate);
    expect(owned.ownership).toBe('absent');
    await owned.drop();
    expect(statements).toHaveLength(2);
    expect(statements.some((s) => s.sql.includes('DROP SCHEMA'))).toBe(false);
  });

  it.each([
    ['a client-side timeout', new Error('Query read timeout')],
    ['a lost connection', new Error('Connection terminated unexpectedly')],
    ['a server cancellation', serverError('57014')],
  ])(
    'after an ambiguous CREATE failure (%s) drops only a schema carrying this marker',
    async (_label, failure) => {
      const { admin, statements } = administration(
        absent,
        { error: failure },
        ok,
      );
      const owned = new OwnedTestSchema(admin, NAME, PROFILE, MARKER);

      await expect(owned.create()).rejects.toBe(failure);
      expect(owned.ownership).toBe('ambiguous');

      await owned.drop();
      expect(owned.ownership).toBe('absent');
      const drop = statements[2].sql;
      expectEveryDropGuarded(drop, MARKER);
      // Possibly never created: absence is fine, a foreign schema is refused.
      expect(drop).toContain('IF false THEN');
      expect(drop).toContain(OWNERSHIP_MISMATCH_SQLSTATE);
    },
  );

  it.each<[string, Error, 'created' | 'ambiguous']>([
    // A server SQLSTATE: the statement failed and rolled back.
    [
      'a foreign marker (QP001)',
      serverError(OWNERSHIP_MISMATCH_SQLSTATE),
      'created',
    ],
    [
      'a vanished schema (QP002)',
      serverError(OWNED_SCHEMA_MISSING_SQLSTATE),
      'created',
    ],
    ['a lock failure (55P03)', serverError('55P03'), 'created'],
    // No SQLSTATE: the DROP may or may not have committed.
    [
      'a lost connection',
      new Error('Connection terminated unexpectedly'),
      'ambiguous',
    ],
  ])(
    'reports a refused or failed drop (%s) and keeps ownership so cleanup can be retried',
    async (_label, failure, afterFailure) => {
      const { admin, statements } = administration(
        absent,
        ok,
        { error: failure },
        ok,
      );
      const owned = new OwnedTestSchema(admin, NAME, PROFILE, MARKER);
      await owned.create();

      await expect(owned.drop()).rejects.toBe(failure);
      expect(owned.ownership).toBe(afterFailure);
      await owned.drop();
      expect(owned.ownership).toBe('absent');
      expect(statements).toHaveLength(4);
      const retry = statements[3].sql;
      expectEveryDropGuarded(retry, MARKER);
      expect(retry).toContain(
        afterFailure === 'created' ? 'IF true THEN' : 'IF false THEN',
      );
    },
  );

  it('never issues an unguarded DROP SCHEMA in any generated statement', () => {
    for (const requirePresent of [true, false]) {
      expectEveryDropGuarded(
        dropOwnedSchemaSql(PROFILE, NAME, MARKER, requirePresent),
        MARKER,
      );
    }
    expect(createOwnedSchemaSql(PROFILE, NAME, MARKER)).not.toContain('DROP');
  });

  it.each([
    ['public', MARKER],
    ['village_http_test_x"; DROP SCHEMA public; --', MARKER],
    ['VILLAGE_HTTP_TEST_0123456789ABCDEF0123456789ABCDEF', MARKER],
    ['population_persistence_shared_1_2', MARKER],
    [NAME, "qaryati-village-http-owner:0123'; DROP SCHEMA public; --"],
    [NAME, 'qaryati-pop02-owner:0123456789abcdef0123456789abcdef'],
    [NAME, ''],
  ])(
    'rejects an unsafe or foreign-profile name or marker before any query (%s / %s)',
    (name, marker) => {
      const { admin, statements } = administration();
      expect(() => new OwnedTestSchema(admin, name, PROFILE, marker)).toThrow(
        /Refusing/,
      );
      expect(statements).toHaveLength(0);
    },
  );

  it('draws a fresh, valid marker per instance', () => {
    const first = newOwnershipMarker(PROFILE);
    const second = newOwnershipMarker(PROFILE);
    expect(first).not.toBe(second);
    const { admin } = administration();
    const owned = new OwnedTestSchema(admin, NAME, PROFILE);
    for (const marker of [first, second, owned.marker]) {
      expect(() =>
        assertSafeSchemaIdentity(PROFILE, NAME, marker),
      ).not.toThrow();
      expect(marker.startsWith(PROFILE.markerPrefix)).toBe(true);
    }
  });

  it('accepts exactly the schema name the village HTTP suite generates', () => {
    const generated = `village_http_test_${randomUUID().replaceAll('-', '')}`;
    expect(() =>
      assertSafeSchemaIdentity(PROFILE, generated, newOwnershipMarker(PROFILE)),
    ).not.toThrow();
  });

  it('refuses a second creation attempt on the same instance', async () => {
    const { admin } = administration(absent, ok);
    const owned = new OwnedTestSchema(admin, NAME, PROFILE, MARKER);
    await owned.create();
    await expect(owned.create()).rejects.toThrow('already attempted');
  });
});

describe('Owned-test-schema SQL builders validate their own inputs', () => {
  const unsafeNames: [string, unknown][] = [
    ['public', 'public'],
    ['quote injection', `village_http_test_x'); DROP SCHEMA public; --`],
    ['identifier quote', 'village_http_test_"0123456789abcdef0123456789abcde'],
    ['dollar-quote breakout', 'village_http_test_$owned$'],
    ['trailing newline', `${NAME}\n`],
    ['whitespace', 'village_http_test_0123456789abcdef 123456789abcdef'],
    ['uppercase', NAME.toUpperCase()],
    ['short suffix', 'village_http_test_0123'],
    ['empty', ''],
    ['non-string', 42],
    ['undefined', undefined],
  ];
  const unsafeMarkers: [string, unknown][] = [
    [
      'quote injection',
      `qaryati-village-http-owner:x'; DROP SCHEMA public; --`,
    ],
    [
      'uppercase hex',
      'qaryati-village-http-owner:0123456789ABCDEF0123456789ABCDEF',
    ],
    ['short hex', 'qaryati-village-http-owner:0123'],
    ['foreign profile', 'qaryati-pop02-owner:0123456789abcdef0123456789abcdef'],
    ['trailing newline', `${MARKER}\n`],
    ['dollar-quote breakout', 'qaryati-village-http-owner:$owned$'],
    ['empty', ''],
    ['non-string', null],
  ];
  const buildCreate = (name: unknown, marker: unknown) =>
    createOwnedSchemaSql(PROFILE, name as string, marker as string);
  const buildDrop = (name: unknown, marker: unknown, requirePresent: unknown) =>
    dropOwnedSchemaSql(
      PROFILE,
      name as string,
      marker as string,
      requirePresent as boolean,
    );

  it.each(unsafeNames)(
    'both builders reject an unsafe schema name directly (%s)',
    (_label, name) => {
      expect(() => buildCreate(name, MARKER)).toThrow('non-test schema');
      expect(() => buildDrop(name, MARKER, true)).toThrow('non-test schema');
      expect(() => buildDrop(name, MARKER, false)).toThrow('non-test schema');
    },
  );

  it.each(unsafeMarkers)(
    'both builders reject an unsafe ownership marker directly (%s)',
    (_label, marker) => {
      expect(() => buildCreate(NAME, marker)).toThrow('ownership marker');
      expect(() => buildDrop(NAME, marker, true)).toThrow('ownership marker');
      expect(() => buildDrop(NAME, marker, false)).toThrow('ownership marker');
    },
  );

  it.each([undefined, null, 'true', 1, 0])(
    'the drop builder rejects a non-boolean presence rule (%p)',
    (requirePresent) => {
      expect(() => buildDrop(NAME, MARKER, requirePresent)).toThrow(
        'explicit presence rule',
      );
    },
  );

  it('valid direct calls still build the expected guarded statements', () => {
    expect(buildCreate(NAME, MARKER)).toContain(`'${NAME}', '${MARKER}'`);
    for (const requirePresent of [true, false]) {
      const sql = buildDrop(NAME, MARKER, requirePresent);
      expect(sql).toContain(`IF ${requirePresent} THEN`);
      expect(sql).toContain(`found_marker IS DISTINCT FROM '${MARKER}'`);
    }
  });
});

describe('SchemaOwnershipProfile cannot authorize unrestricted schemas', () => {
  const VALID_MARKER_PREFIX = PROFILE.markerPrefix;
  const asProfile = (value: unknown) => value as SchemaOwnershipProfile;
  const unsafeProfiles: [string, unknown][] = [
    [
      'the legacy permissive name pattern',
      { namePattern: /^.*$/, markerPrefix: VALID_MARKER_PREFIX },
    ],
    [
      'a permissive pattern next to a valid prefix',
      {
        namePattern: /^.*$/,
        schemaPrefix: 'village_http_test_',
        markerPrefix: VALID_MARKER_PREFIX,
      },
    ],
    [
      'an empty schema prefix',
      { schemaPrefix: '', markerPrefix: VALID_MARKER_PREFIX },
    ],
    [
      'a prefix without a trailing underscore',
      { schemaPrefix: 'public', markerPrefix: VALID_MARKER_PREFIX },
    ],
    [
      'the reserved pg_ prefix',
      { schemaPrefix: 'pg_temp_', markerPrefix: VALID_MARKER_PREFIX },
    ],
    [
      'a leading underscore',
      { schemaPrefix: '_x_', markerPrefix: VALID_MARKER_PREFIX },
    ],
    [
      'an uppercase prefix',
      { schemaPrefix: 'X_', markerPrefix: VALID_MARKER_PREFIX },
    ],
    [
      'a quote in the prefix',
      { schemaPrefix: "x'_", markerPrefix: VALID_MARKER_PREFIX },
    ],
    [
      'a regex metacharacter in the prefix',
      { schemaPrefix: 'x.*_', markerPrefix: VALID_MARKER_PREFIX },
    ],
    [
      'a dollar sign in the prefix',
      { schemaPrefix: 'x$_', markerPrefix: VALID_MARKER_PREFIX },
    ],
    [
      'a prefix too long for a 63-byte identifier',
      { schemaPrefix: `${'a'.repeat(39)}_`, markerPrefix: VALID_MARKER_PREFIX },
    ],
    [
      'a non-string prefix',
      { schemaPrefix: /^.*$/, markerPrefix: VALID_MARKER_PREFIX },
    ],
    [
      'an unsafe marker prefix',
      { schemaPrefix: 'village_http_test_', markerPrefix: "evil'; --:" },
    ],
    ['a missing marker prefix', { schemaPrefix: 'village_http_test_' }],
    ['null', null],
    ['a string', 'village_http_test_'],
  ];
  const unrestricted = [
    'public',
    'pg_catalog',
    'information_schema',
    'village',
    NAME,
  ];

  it.each(unsafeProfiles)(
    'a profile with %s cannot build SQL or an owner for any schema',
    (_label, profile) => {
      for (const name of unrestricted) {
        expect(() =>
          createOwnedSchemaSql(asProfile(profile), name, MARKER),
        ).toThrow(/Refusing/);
        for (const requirePresent of [true, false]) {
          expect(() =>
            dropOwnedSchemaSql(
              asProfile(profile),
              name,
              MARKER,
              requirePresent,
            ),
          ).toThrow(/Refusing/);
        }
        const { admin, statements } = administration();
        expect(
          () => new OwnedTestSchema(admin, name, asProfile(profile), MARKER),
        ).toThrow(/Refusing/);
        expect(statements).toHaveLength(0);
      }
    },
  );

  it.each(['public', 'pg_catalog', 'information_schema', 'village'])(
    'the valid profiles never authorize the unrestricted schema %s',
    (name) => {
      for (const profile of [PROFILE, OWNERSHIP_PROBE_TEST_SCHEMA]) {
        const marker = newOwnershipMarker(profile);
        expect(() => createOwnedSchemaSql(profile, name, marker)).toThrow(
          'non-test schema',
        );
        expect(() => dropOwnedSchemaSql(profile, name, marker, false)).toThrow(
          'non-test schema',
        );
      }
    },
  );

  it('a valid profile accepts exactly its prefix plus 32 lowercase hex digits', () => {
    const hex = '0123456789abcdef0123456789abcdef';
    const prefix = PROFILE.schemaPrefix;
    expect(() =>
      assertSafeSchemaIdentity(PROFILE, `${prefix}${hex}`, MARKER),
    ).not.toThrow();
    for (const name of [
      `${prefix}${hex.slice(1)}`,
      `${prefix}${hex}0`,
      `${prefix}${hex.toUpperCase()}`,
      `x${prefix}${hex}`,
      `${OWNERSHIP_PROBE_TEST_SCHEMA.schemaPrefix}${hex}`,
    ]) {
      expect(() => assertSafeSchemaIdentity(PROFILE, name, MARKER)).toThrow(
        'non-test schema',
      );
    }
  });
});

describe('OwnedTestSchema ambiguous DROP outcomes (idempotent retry)', () => {
  /**
   * A scripted connection with a one-schema catalog that executes the
   * marker-guarded DO blocks faithfully: create, then a marker-checked drop.
   * `afterNextDrop` decides what the client sees for the next DROP.
   */
  function catalogAdministration() {
    const catalog = new Map<string, string>();
    const statements: string[] = [];
    type DropMode =
      | 'commit'
      | 'commit-then-timeout'
      | 'lost-before-commit'
      | 'server-error'
      | 'commit-then-transport'
      | 'transport-before-commit';
    let nextDrop: DropMode = 'commit';
    let transportCode = 'ECONNRESET';
    const admin: SchemaAdministration = {
      query: async (sql, parameters) => {
        statements.push(sql);
        if (sql.startsWith('SELECT EXISTS')) {
          return [{ present: catalog.has(parameters?.[0] as string) }];
        }
        if (sql.includes('CREATE SCHEMA')) {
          catalog.set(NAME, MARKER);
          return undefined;
        }
        if (sql.includes('DROP SCHEMA')) {
          const mode = nextDrop;
          nextDrop = 'commit';
          if (mode === 'lost-before-commit') {
            throw new Error('Connection terminated unexpectedly');
          }
          if (mode === 'server-error') throw serverError('55P03');
          if (mode === 'transport-before-commit') {
            throw transportError(transportCode);
          }
          // Faithful to dropOwnedSchemaSql: missing / mismatch / drop.
          if (!catalog.has(NAME)) {
            if (sql.includes('IF true THEN')) {
              throw serverError(OWNED_SCHEMA_MISSING_SQLSTATE);
            }
          } else if (!sql.includes(`IS DISTINCT FROM '${catalog.get(NAME)}'`)) {
            throw serverError(OWNERSHIP_MISMATCH_SQLSTATE);
          } else {
            catalog.delete(NAME);
          }
          if (mode === 'commit-then-timeout') {
            throw new Error('Query read timeout');
          }
          if (mode === 'commit-then-transport') {
            throw transportError(transportCode);
          }
          return undefined;
        }
        throw new Error(`unexpected statement: ${sql}`);
      },
    };
    return {
      admin,
      catalog,
      statements,
      failNextDrop: (mode: DropMode, code = 'ECONNRESET') => {
        nextDrop = mode;
        transportCode = code;
      },
    };
  }

  async function createdOwner() {
    const fake = catalogAdministration();
    const owned = new OwnedTestSchema(fake.admin, NAME, PROFILE, MARKER);
    await owned.create();
    expect(owned.ownership).toBe('created');
    expect(fake.catalog.get(NAME)).toBe(MARKER);
    return { owned, ...fake };
  }

  it('DROP committed but the response was lost: the retry is a safe no-op, not QP002', async () => {
    const { owned, catalog, statements, failNextDrop } = await createdOwner();
    failNextDrop('commit-then-timeout');

    await expect(owned.drop()).rejects.toThrow('Query read timeout');
    expect(catalog.has(NAME)).toBe(false);
    expect(owned.ownership).toBe('ambiguous');

    await expect(owned.drop()).resolves.toBeUndefined();
    expect(owned.ownership).toBe('absent');
    const retry = statements.at(-1)!;
    expectEveryDropGuarded(retry, MARKER);
    expect(retry).toContain('IF false THEN');

    // Further retries are idempotent no-ops.
    const count = statements.length;
    await owned.drop();
    expect(statements).toHaveLength(count);
  });

  it('connection lost before the DROP committed: the retry drops it with the marker', async () => {
    const { owned, catalog, statements, failNextDrop } = await createdOwner();
    failNextDrop('lost-before-commit');

    await expect(owned.drop()).rejects.toThrow(
      'Connection terminated unexpectedly',
    );
    expect(catalog.get(NAME)).toBe(MARKER);
    expect(owned.ownership).toBe('ambiguous');

    await owned.drop();
    expect(owned.ownership).toBe('absent');
    expect(catalog.has(NAME)).toBe(false);
    expect(statements.at(-1)).toContain('IF false THEN');
  });

  it('a server-reported failure before commit keeps confirmed ownership (presence still required)', async () => {
    const { owned, catalog, statements, failNextDrop } = await createdOwner();
    failNextDrop('server-error');

    await expect(owned.drop()).rejects.toMatchObject({
      driverError: { code: '55P03' },
    });
    expect(catalog.get(NAME)).toBe(MARKER);
    expect(owned.ownership).toBe('created');

    await owned.drop();
    expect(owned.ownership).toBe('absent');
    expect(statements.at(-1)).toContain('IF true THEN');
  });

  it('never treats a foreign schema as owned after an ambiguous drop (QP001)', async () => {
    const { owned, catalog, failNextDrop } = await createdOwner();
    failNextDrop('commit-then-timeout');
    await expect(owned.drop()).rejects.toThrow('Query read timeout');
    expect(owned.ownership).toBe('ambiguous');

    // Another lifecycle takes the freed name with its own marker.
    const foreignMarker = newOwnershipMarker(PROFILE);
    catalog.set(NAME, foreignMarker);

    await expect(owned.drop()).rejects.toMatchObject({
      driverError: { code: OWNERSHIP_MISMATCH_SQLSTATE },
    });
    expect(catalog.get(NAME)).toBe(foreignMarker);
    expect(owned.ownership).toBe('ambiguous');
  });

  it('keeps QP002 for a confirmed schema that vanished without an ambiguous drop', async () => {
    const { owned, catalog } = await createdOwner();
    catalog.delete(NAME);

    await expect(owned.drop()).rejects.toMatchObject({
      driverError: { code: OWNED_SCHEMA_MISSING_SQLSTATE },
    });
    expect(owned.ownership).toBe('created');
  });
  describe.each(TRANSPORT_CODES)(
    'transport error %s (driverError.code set, but no SQLSTATE)',
    (code) => {
      it('DROP committed before the transport error reached the caller: ambiguous, then a safe no-op retry', async () => {
        const { owned, catalog, statements, failNextDrop } =
          await createdOwner();
        failNextDrop('commit-then-transport', code);

        const failure = await owned.drop().then(
          () => undefined,
          (error: unknown) => error,
        );
        expect(failure).toBeInstanceOf(QueryFailedError);
        expect(failure).toMatchObject({ driverError: { code } });
        expect(sqlState(failure)).toBeUndefined();
        expect(catalog.has(NAME)).toBe(false);
        expect(owned.ownership).toBe('ambiguous');

        await expect(owned.drop()).resolves.toBeUndefined();
        expect(owned.ownership).toBe('absent');
        const retry = statements.at(-1)!;
        expect(retry).toBe(dropOwnedSchemaSql(PROFILE, NAME, MARKER, false));
        expectEveryDropGuarded(retry, MARKER);
        expect(retry).toContain('IF false THEN');
      });

      it('DROP failed before commit: ambiguous, then the retry drops it with the marker', async () => {
        const { owned, catalog, statements, failNextDrop } =
          await createdOwner();
        failNextDrop('transport-before-commit', code);

        await expect(owned.drop()).rejects.toBeInstanceOf(QueryFailedError);
        expect(catalog.get(NAME)).toBe(MARKER);
        expect(owned.ownership).toBe('ambiguous');

        await owned.drop();
        expect(owned.ownership).toBe('absent');
        expect(catalog.has(NAME)).toBe(false);
        expect(statements.at(-1)).toBe(
          dropOwnedSchemaSql(PROFILE, NAME, MARKER, false),
        );
      });

      it('never drops a foreign schema that took the name after the ambiguous drop (QP001)', async () => {
        const { owned, catalog, failNextDrop } = await createdOwner();
        failNextDrop('commit-then-transport', code);
        await expect(owned.drop()).rejects.toBeInstanceOf(QueryFailedError);
        expect(owned.ownership).toBe('ambiguous');

        const foreignMarker = newOwnershipMarker(PROFILE);
        catalog.set(NAME, foreignMarker);

        const refused = await owned.drop().then(
          () => undefined,
          (error: unknown) => error,
        );
        expect(sqlState(refused)).toBe(OWNERSHIP_MISMATCH_SQLSTATE);
        expect(catalog.get(NAME)).toBe(foreignMarker);
        expect(owned.ownership).toBe('ambiguous');
      });

      it('a transport error during CREATE stays ambiguous (never mistaken for 42P06)', async () => {
        const { admin, statements } = administration(
          absent,
          { error: transportError(code) },
          ok,
        );
        const owned = new OwnedTestSchema(admin, NAME, PROFILE, MARKER);
        await expect(owned.create()).rejects.toBeInstanceOf(QueryFailedError);
        expect(owned.ownership).toBe('ambiguous');

        await owned.drop();
        expect(owned.ownership).toBe('absent');
        expect(statements[2].sql).toBe(
          dropOwnedSchemaSql(PROFILE, NAME, MARKER, false),
        );
      });
    },
  );

  it('a genuine 42P06 during CREATE still means "not ours": nothing is dropped', async () => {
    const { admin, statements } = administration(absent, {
      error: serverError('42P06'),
    });
    const owned = new OwnedTestSchema(admin, NAME, PROFILE, MARKER);
    await expect(owned.create()).rejects.toBeInstanceOf(QueryFailedError);
    expect(owned.ownership).toBe('absent');
    await owned.drop();
    expect(statements).toHaveLength(2);
  });
});

describe('sqlState distinguishes PostgreSQL server errors from transport errors', () => {
  it.each(['QP001', 'QP002', '42P06', '55P03', '57014'])(
    'returns the SQLSTATE %s of a genuine server ErrorResponse (wrapped or bare)',
    (code) => {
      expect(sqlState(serverError(code))).toBe(code);
      expect(sqlState(databaseError(code))).toBe(code);
    },
  );

  it.each(TRANSPORT_CODES)(
    'returns undefined for the transport error %s (wrapped or bare)',
    (code) => {
      const wrapped = transportError(code);
      expect(wrapped.driverError.code).toBe(code);
      expect(sqlState(wrapped)).toBeUndefined();
      expect(sqlState(nodeTransportError(code))).toBeUndefined();
    },
  );

  it.each<[string, unknown]>([
    [
      'a plain object shaped like a server error',
      { driverError: { code: 'QP001' } },
    ],
    [
      'an Error with a SQLSTATE-like driverError.code',
      Object.assign(new Error('x'), { driverError: { code: 'QP001' } }),
    ],
    [
      'a bare Error with a code',
      Object.assign(new Error('x'), { code: '42P06' }),
    ],
    [
      'a DatabaseError without a severity',
      Object.assign(new DatabaseError('x', 0, 'error'), { code: 'QP001' }),
    ],
    [
      'a DatabaseError with a malformed code',
      Object.assign(new DatabaseError('x', 0, 'error'), {
        code: 'econnreset',
        severity: 'ERROR',
      }),
    ],
    ['a client timeout', new Error('Query read timeout')],
    ['a lost connection', new Error('Connection terminated unexpectedly')],
    ['undefined', undefined],
    ['null', null],
    ['a string', 'QP001'],
  ])('returns undefined for %s', (_label, error) => {
    expect(sqlState(error)).toBeUndefined();
  });
});
