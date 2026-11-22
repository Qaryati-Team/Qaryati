import {
  OWNED_SCHEMA_MISSING_SQLSTATE,
  OWNERSHIP_MARKER,
  OWNERSHIP_MISMATCH_SQLSTATE,
  OwnedSchema,
  SchemaAdministration,
  assertSafeSchemaIdentity,
  createOwnedSchemaSql,
  dropOwnedSchemaSql,
  newOwnershipMarker,
} from './support/owned-schema';

const NAME = 'population_persistence_shared_4242_1795000000000';
const MARKER = 'qaryati-pop02-owner:0123456789abcdef0123456789abcdef';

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
const driverError = (code: string) =>
  Object.assign(new Error(`driver ${code}`), { driverError: { code } });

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

describe('OwnedSchema (integration-test schema ownership marker)', () => {
  it('creates the schema and its marker atomically, then drops only with that marker', async () => {
    const { admin, statements } = administration(absent, ok, ok);
    const owned = new OwnedSchema(admin, NAME, MARKER);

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
    const owned = new OwnedSchema(admin, NAME, MARKER);

    await expect(owned.create()).rejects.toThrow(
      'Refusing to reuse a pre-existing schema.',
    );
    expect(owned.ownership).toBe('absent');
    await owned.drop();
    expect(statements).toHaveLength(1);
    expect(statements.some((s) => s.sql.includes('CREATE SCHEMA'))).toBe(false);
  });

  it('treats duplicate_schema (42P06) as not ours: original error kept, nothing dropped', async () => {
    const duplicate = driverError('42P06');
    const { admin, statements } = administration(absent, { error: duplicate });
    const owned = new OwnedSchema(admin, NAME, MARKER);

    await expect(owned.create()).rejects.toBe(duplicate);
    expect(owned.ownership).toBe('absent');
    await owned.drop();
    expect(statements).toHaveLength(2);
    expect(statements.some((s) => s.sql.includes('DROP SCHEMA'))).toBe(false);
  });

  it.each([
    ['a client-side timeout', new Error('Query read timeout')],
    ['a lost connection', new Error('Connection terminated unexpectedly')],
    ['a server cancellation', driverError('57014')],
  ])(
    'after an ambiguous CREATE failure (%s) drops only a schema carrying this marker',
    async (_label, failure) => {
      const { admin, statements } = administration(
        absent,
        { error: failure },
        ok,
      );
      const owned = new OwnedSchema(admin, NAME, MARKER);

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

  it('reports a refused or failed drop and keeps ownership so cleanup can be retried', async () => {
    const mismatch = driverError(OWNERSHIP_MISMATCH_SQLSTATE);
    const { admin, statements } = administration(
      absent,
      ok,
      { error: mismatch },
      ok,
    );
    const owned = new OwnedSchema(admin, NAME, MARKER);
    await owned.create();

    await expect(owned.drop()).rejects.toBe(mismatch);
    expect(owned.ownership).toBe('created');
    await owned.drop();
    expect(owned.ownership).toBe('absent');
    expect(statements).toHaveLength(4);
  });

  it('never issues an unguarded DROP SCHEMA in any generated statement', () => {
    for (const requirePresent of [true, false]) {
      expectEveryDropGuarded(
        dropOwnedSchemaSql(NAME, MARKER, requirePresent),
        MARKER,
      );
    }
    expect(createOwnedSchemaSql(NAME, MARKER)).not.toContain('DROP');
  });

  it.each([
    ['public', MARKER],
    ['population_persistence_x"; DROP SCHEMA public; --_1_2', MARKER],
    ['Population_persistence_shared_1_2', MARKER],
    [NAME, "qaryati-pop02-owner:0123'; DROP SCHEMA public; --"],
    [NAME, 'qaryati-pop02-owner:0123456789ABCDEF0123456789ABCDEF'],
    [NAME, ''],
  ])(
    'rejects an unsafe name or marker before any query (%s / %s)',
    (name, marker) => {
      const { admin, statements } = administration();
      expect(() => new OwnedSchema(admin, name, marker)).toThrow(/Refusing/);
      expect(statements).toHaveLength(0);
    },
  );

  it('draws a fresh, valid marker per instance', () => {
    const first = newOwnershipMarker();
    const second = newOwnershipMarker();
    expect(first).toMatch(OWNERSHIP_MARKER);
    expect(second).toMatch(OWNERSHIP_MARKER);
    expect(first).not.toBe(second);
    const { admin } = administration();
    expect(new OwnedSchema(admin, NAME).marker).toMatch(OWNERSHIP_MARKER);
  });

  it('refuses a second creation attempt on the same instance', async () => {
    const { admin } = administration(absent, ok);
    const owned = new OwnedSchema(admin, NAME, MARKER);
    await owned.create();
    await expect(owned.create()).rejects.toThrow('already attempted');
  });
});

describe('Owned-schema SQL builders validate their own inputs', () => {
  const unsafeNames: [string, unknown][] = [
    ['public', 'public'],
    [
      'quote injection',
      `population_persistence_x'); DROP SCHEMA public; --_1_2`,
    ],
    ['identifier quote', 'population_persistence_x"_1_2'],
    ['dollar-quote breakout', 'population_persistence_$owned$_1_2'],
    ['trailing newline', `${NAME}\n`],
    ['embedded newline', 'population_persistence_a\nb_1_2'],
    ['whitespace', 'population_persistence_a b_1_2'],
    ['uppercase', 'POPULATION_persistence_shared_1_2'],
    ['empty', ''],
    ['non-string', 42],
    ['undefined', undefined],
  ];
  const unsafeMarkers: [string, unknown][] = [
    ['quote injection', `qaryati-pop02-owner:x'; DROP SCHEMA public; --`],
    ['uppercase hex', 'qaryati-pop02-owner:0123456789ABCDEF0123456789ABCDEF'],
    ['short hex', 'qaryati-pop02-owner:0123'],
    ['wrong prefix', 'owner:0123456789abcdef0123456789abcdef'],
    ['trailing newline', `${MARKER}\n`],
    ['dollar-quote breakout', 'qaryati-pop02-owner:$owned$'],
    ['empty', ''],
    ['non-string', null],
  ];
  const buildCreate = (name: unknown, marker: unknown) =>
    createOwnedSchemaSql(name as string, marker as string);
  const buildDrop = (name: unknown, marker: unknown, requirePresent: unknown) =>
    dropOwnedSchemaSql(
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

  it('the shared guard accepts only exactly valid values', () => {
    expect(() => assertSafeSchemaIdentity(NAME, MARKER)).not.toThrow();
    expect(() =>
      assertSafeSchemaIdentity(NAME, newOwnershipMarker()),
    ).not.toThrow();
    expect(() => assertSafeSchemaIdentity(`${NAME} `, MARKER)).toThrow();
    expect(() => assertSafeSchemaIdentity(NAME, ` ${MARKER}`)).toThrow();
  });

  it('valid direct calls still build the expected guarded statements', () => {
    expect(buildCreate(NAME, MARKER)).toContain(`'${NAME}', '${MARKER}'`);
    for (const requirePresent of [true, false]) {
      const sql = buildDrop(NAME, MARKER, requirePresent);
      expect(sql).toContain(`IF ${requirePresent} THEN`);
      expect(sql).toContain(`found_marker IS DISTINCT FROM '${MARKER}'`);
    }
  });
});
