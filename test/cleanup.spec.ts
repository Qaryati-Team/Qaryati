import {
  CleanupError,
  ownedSchemaDropStep,
  runCleanup,
  step,
  villageHttpCleanupSteps,
} from './support/cleanup';
import {
  OwnedTestSchema,
  SchemaOwnership,
  VILLAGE_HTTP_TEST_SCHEMA,
  createOwnedSchemaSql,
  dropOwnedSchemaSql,
} from './support/owned-test-schema';

const qp001 = () =>
  Object.assign(new Error('ownership marker does not match'), {
    driverError: { code: 'QP001' },
  });

async function cleanupError(promise: Promise<void>): Promise<CleanupError> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(CleanupError);
    return error as CleanupError;
  }
  throw new Error('expected cleanup to fail');
}

describe('runCleanup (integration teardown)', () => {
  it('runs every step in order and resolves when all succeed', async () => {
    const calls: string[] = [];
    await expect(
      runCleanup([
        step('a', () => calls.push('a')),
        step('b', async () => {
          await Promise.resolve();
          calls.push('b');
        }),
        step('c', () => calls.push('c')),
      ]),
    ).resolves.toBeUndefined();
    expect(calls).toEqual(['a', 'b', 'c']);
  });

  it('keeps running after a rejected step and reports that exact error', async () => {
    const calls: string[] = [];
    const failure = new Error('pool close failed');
    const error = await cleanupError(
      runCleanup([
        step('first', async () => {
          calls.push('first');
          throw failure;
        }),
        step('second', () => calls.push('second')),
      ]),
    );
    expect(calls).toEqual(['first', 'second']);
    expect(error.errors).toEqual([failure]);
    expect(error.errors[0]).toBe(failure);
    expect(error.failures).toEqual([{ label: 'first', error: failure }]);
    expect(error.message).toBe(
      'Integration cleanup failed: first (pool close failed)',
    );
  });

  it('catches a synchronous throw and still runs the remaining steps', async () => {
    const after = jest.fn();
    const error = await cleanupError(
      runCleanup([
        step('sync', () => {
          throw new Error('sync failure');
        }),
        step('after', after),
      ]),
    );
    expect(after).toHaveBeenCalledTimes(1);
    expect(error.failures.map((f) => f.label)).toEqual(['sync']);
  });

  it('reports every failure, in order, without dropping any', async () => {
    const one = new Error('one');
    const two = 'two as a string';
    const error = await cleanupError(
      runCleanup([
        step('a', () => Promise.reject(one)),
        step('b', () => undefined),
        step('c', () => Promise.reject(two)),
      ]),
    );
    expect(error.errors).toEqual([one, two]);
    expect(error.message).toBe(
      'Integration cleanup failed: a (one); c (two as a string)',
    );
  });

  it('never runs a skipped step', async () => {
    const skipped = jest.fn();
    await runCleanup([step('skipped', skipped, false), undefined]);
    expect(skipped).not.toHaveBeenCalled();
  });
});

/** The real shared builder used by test/village-http.integration.ts. */
describe('villageHttpCleanupSteps (shared village HTTP teardown)', () => {
  function resources(
    options: {
      initialized?: boolean;
      ownership?: SchemaOwnership;
      withOwner?: boolean;
    } = {},
  ) {
    const {
      initialized = true,
      ownership = 'created',
      withOwner = true,
    } = options;
    const calls: string[] = [];
    const record = (label: string) =>
      jest.fn(async () => {
        calls.push(label);
      });
    const app = { close: record('app.close') };
    const source = {
      isInitialized: initialized,
      destroy: record('source.destroy'),
    };
    const owned = withOwner
      ? {
          name: 'village_http_test_0123456789abcdef0123456789abcdef',
          ownership,
          drop: record('owned.drop'),
        }
      : undefined;
    const bootstrap = {
      isInitialized: initialized,
      destroy: record('bootstrap.destroy'),
    };
    const teardown = () =>
      runCleanup(villageHttpCleanupSteps({ app, source, owned, bootstrap }));
    return { calls, app, source, owned, bootstrap, teardown };
  }

  it('closes the app, the pool, drops the owned schema, then the admin connection', async () => {
    const r = resources();
    await r.teardown();
    expect(r.calls).toEqual([
      'app.close',
      'source.destroy',
      'owned.drop',
      'bootstrap.destroy',
    ]);
  });

  it('runs every remaining step after source.destroy fails', async () => {
    const r = resources();
    const failure = new Error('pool still busy');
    r.source.destroy.mockRejectedValueOnce(failure);
    const error = await cleanupError(r.teardown());
    expect(r.calls).toEqual(['app.close', 'owned.drop', 'bootstrap.destroy']);
    expect(error.failures).toEqual([
      { label: 'source.destroy', error: failure },
    ]);
  });

  it('still closes the admin connection when the guarded drop is refused (QP001)', async () => {
    const r = resources();
    const refused = qp001();
    r.owned!.drop.mockRejectedValueOnce(refused);
    const error = await cleanupError(r.teardown());
    expect(r.bootstrap.destroy).toHaveBeenCalledTimes(1);
    expect(error.failures).toEqual([{ label: 'owned.drop', error: refused }]);
  });

  it('reports app, pool, drop and admin failures together', async () => {
    const r = resources();
    r.app.close.mockRejectedValueOnce(new Error('app'));
    r.source.destroy.mockRejectedValueOnce(new Error('pool'));
    r.owned!.drop.mockRejectedValueOnce(qp001());
    r.bootstrap.destroy.mockRejectedValueOnce(new Error('admin'));
    const error = await cleanupError(r.teardown());
    expect(error.failures.map((f) => f.label)).toEqual([
      'app.close',
      'source.destroy',
      'owned.drop',
      'bootstrap.destroy',
    ]);
  });

  it.each<SchemaOwnership>(['created', 'ambiguous'])(
    'an existing %s owner with an unavailable connection is reported, never silently skipped',
    async (ownership) => {
      const r = resources({ initialized: false, ownership });
      const error = await cleanupError(r.teardown());
      expect(error.failures).toHaveLength(1);
      expect(error.failures[0].label).toBe('owned.drop');
      expect(error.message).toContain(
        `Cannot drop owned schema ${r.owned!.name}: its administration connection is not initialized`,
      );
      // The marker-guarded drop is not bypassed or replaced by anything else.
      expect(r.owned!.drop).not.toHaveBeenCalled();
      // Remaining steps still run; unusable connections are not destroyed.
      expect(r.calls).toEqual(['app.close']);
    },
  );

  it('an owner that never held the schema is a harmless guarded no-op, even without a connection', async () => {
    const r = resources({ initialized: false, ownership: 'absent' });
    await expect(r.teardown()).resolves.toBeUndefined();
    expect(r.owned!.drop).toHaveBeenCalledTimes(1);
  });

  it('skips the drop step only when there is no owner at all', async () => {
    const r = resources({ withOwner: false });
    await r.teardown();
    expect(r.calls).toEqual([
      'app.close',
      'source.destroy',
      'bootstrap.destroy',
    ]);
    expect(
      villageHttpCleanupSteps({}).filter((cleanup) => cleanup !== undefined),
    ).toEqual([]);
  });
});

describe('Shared cleanup of an ambiguous creation that actually committed', () => {
  const NAME = 'village_http_test_0123456789abcdef0123456789abcdef';
  const MARKER = 'qaryati-village-http-owner:0123456789abcdef0123456789abcdef';

  /**
   * A scripted administration connection with a tiny catalog: the marked
   * CREATE really "commits" (the schema appears with its marker) and then the
   * client times out; a marker-guarded DROP removes it only on an exact match.
   */
  function committingThenTimingOut() {
    const catalog = new Map<string, string>();
    const statements: string[] = [];
    const administration = {
      isInitialized: true,
      destroy: jest.fn(),
      query: jest.fn(async (sql: string, parameters?: unknown[]) => {
        statements.push(sql);
        if (sql.startsWith('SELECT EXISTS')) {
          return [{ present: catalog.has(parameters?.[0] as string) }];
        }
        if (sql.includes('CREATE SCHEMA')) {
          expect(sql).toBe(
            createOwnedSchemaSql(VILLAGE_HTTP_TEST_SCHEMA, NAME, MARKER),
          );
          catalog.set(NAME, MARKER);
          throw new Error('Query read timeout');
        }
        if (sql.includes('DROP SCHEMA')) {
          if (sql.includes(`IS DISTINCT FROM '${catalog.get(NAME)}'`)) {
            catalog.delete(NAME);
            return undefined;
          }
          throw Object.assign(new Error('mismatch'), {
            driverError: { code: 'QP001' },
          });
        }
        throw new Error(`unexpected statement: ${sql}`);
      }),
    };
    return { administration, catalog, statements };
  }

  it('is cleaned up by the shared village teardown, through the marker-guarded drop', async () => {
    const { administration, catalog, statements } = committingThenTimingOut();
    // Registered (handed to the teardown resources) before create() is called.
    const owned = new OwnedTestSchema(
      administration,
      NAME,
      VILLAGE_HTTP_TEST_SCHEMA,
      MARKER,
    );
    const teardownResources = { owned, bootstrap: administration };

    await expect(owned.create()).rejects.toThrow('Query read timeout');
    expect(owned.ownership).toBe('ambiguous');
    expect(catalog.get(NAME)).toBe(MARKER);
    // The test itself does not drop the schema; only the shared path does.

    await runCleanup(villageHttpCleanupSteps(teardownResources));

    const drop = statements.at(-1)!;
    expect(drop).toBe(
      dropOwnedSchemaSql(VILLAGE_HTTP_TEST_SCHEMA, NAME, MARKER, false),
    );
    expect(drop).toContain(`found_marker IS DISTINCT FROM '${MARKER}'`);
    expect(drop).toContain('IF false THEN');
    expect(drop.indexOf('IS DISTINCT FROM')).toBeLessThan(
      drop.indexOf('DROP SCHEMA'),
    );
    expect(owned.ownership).toBe('absent');
    expect(catalog.has(NAME)).toBe(false);
    expect(administration.destroy).toHaveBeenCalledTimes(1);
  });

  it('is cleaned up by the shared per-owner drop step used by the ownership suite', async () => {
    const { administration, catalog } = committingThenTimingOut();
    const owners = new Set<OwnedTestSchema>();
    const owned = new OwnedTestSchema(
      administration,
      NAME,
      VILLAGE_HTTP_TEST_SCHEMA,
      MARKER,
    );
    owners.add(owned);
    await expect(owned.create()).rejects.toThrow('Query read timeout');

    await runCleanup(
      [...owners].map((owner) =>
        ownedSchemaDropStep(`drop ${owner.name}`, owner, administration),
      ),
    );
    expect(owned.ownership).toBe('absent');
    expect(catalog.has(NAME)).toBe(false);
  });
});
