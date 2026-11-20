/** Opt-in, synthetic, disposable PostgreSQL tests. NOT production integration. */
import {
  KnowledgeClaimId,
  KnowledgeStatement,
} from '../src/modules/knowledge/domain';
import {
  FixtureCommand,
  FixtureDependencies,
  integrationEnabled,
  KnowledgePostgresFixture,
  syntheticActor,
  syntheticAudit,
  testDataSource,
} from './support/knowledge-revision-postgres';

const enabled = integrationEnabled(process.env);
const databaseSuite = enabled ? describe : describe.skip;
databaseSuite('Knowledge TEST-ONLY PostgreSQL revision foundation', () => {
  const source = enabled ? testDataSource(process.env) : undefined;
  let fixture: KnowledgePostgresFixture;
  const actor = syntheticActor('synthetic:author', ['v1', 'v2']);
  const editor = syntheticActor('synthetic:editor', ['v1', 'v2']);
  const command = (
    expectedRevision = 0,
    villages = ['v1'],
  ): FixtureCommand => ({
    claimId: KnowledgeClaimId.from('synthetic:claim'),
    expectedRevision,
    statement: KnowledgeStatement.from(
      `Synthetic revision ${expectedRevision + 1}`,
    ),
    villages,
    reason: 'Synthetic meaning change',
  });
  const deps = (): FixtureDependencies => ({
    authorize: async () => true,
    admit: async () => true,
    audit: syntheticAudit,
  });
  const rows = (sql: string, params: unknown[] = []) =>
    fixture.transaction({}, ({ runner }) => runner.query(sql, params));
  const create = (villages = ['v1']) =>
    fixture.transaction(deps(), (unit) =>
      unit.append(command(0, villages), actor),
    );

  beforeAll(async () => {
    await source!.initialize();
  }, 15000);
  beforeEach(async () => {
    fixture = new KnowledgePostgresFixture(source!);
    await fixture.setup();
    await rows(
      "INSERT INTO fixture_principal VALUES ('synthetic:author'),('synthetic:editor'); INSERT INTO fixture_village VALUES ('v1'),('v2'),('v3')",
    );
  });
  afterEach(async () => {
    if (fixture) await fixture.cleanup();
  });
  afterAll(async () => {
    if (source?.isInitialized) await source.destroy();
  });

  it('creates exact revision 1 and atomically appends revision 2 with historical provenance and protected read', async () => {
    await create();
    await fixture.transaction(deps(), (unit) =>
      unit.append(command(1), editor),
    );
    expect(
      await rows(
        'SELECT meaning_revision,editor_id FROM fixture_revision ORDER BY meaning_revision',
      ),
    ).toEqual([
      { meaning_revision: '1', editor_id: actor.id },
      { meaning_revision: '2', editor_id: editor.id },
    ]);
    expect(await rows('SELECT author_id,head FROM fixture_claim')).toEqual([
      { author_id: actor.id, head: '2' },
    ]);
    expect(await rows('SELECT count(*) FROM fixture_audit')).toEqual([
      { count: '2' },
    ]);
    const result = await fixture.transaction(deps(), (unit) =>
      unit.read(command().claimId, 'v1', actor),
    );
    expect(result?.meaningRevision).toBe(2);
    expect(Object.isFrozen(result)).toBe(true);
  });
  it('enforces exact composite FK rather than accepting another claim revision', async () => {
    await create();
    await rows(
      "INSERT INTO fixture_reference VALUES ('ref1','synthetic:claim',1)",
    );
    await expect(
      rows("INSERT INTO fixture_reference VALUES ('ref2','synthetic:claim',2)"),
    ).rejects.toThrow();
    await expect(
      rows("INSERT INTO fixture_reference VALUES ('ref3','other',1)"),
    ).rejects.toThrow();
  });
  it('preserves an old revision reference after a material append', async () => {
    await create();
    await rows(
      "INSERT INTO fixture_reference VALUES ('ref','synthetic:claim',1)",
    );
    await fixture.transaction(deps(), (unit) =>
      unit.append(command(1), editor),
    );
    expect(
      await rows('SELECT meaning_revision FROM fixture_reference'),
    ).toEqual([{ meaning_revision: '1' }]);
  });
  it('rejects duplicate claim identity without overwriting', async () => {
    await create();
    await expect(create()).rejects.toThrow();
    expect(await rows('SELECT count(*) FROM fixture_revision')).toEqual([
      { count: '1' },
    ]);
  });
  it.each([
    'fixture_revision',
    'fixture_association',
    'fixture_reference',
    'fixture_audit',
  ])('rejects UPDATE/DELETE/TRUNCATE of %s', async (table) => {
    await create();
    await rows(
      "INSERT INTO fixture_reference VALUES ('ref','synthetic:claim',1)",
    );
    const column =
      table === 'fixture_revision'
        ? 'statement'
        : table === 'fixture_association'
          ? 'village_id'
          : table === 'fixture_reference'
            ? 'id'
            : 'reason';
    for (const sql of [
      `UPDATE ${table} SET ${column}=${column}`,
      `DELETE FROM ${table}`,
      `TRUNCATE ${table}`,
    ])
      await expect(rows(sql)).rejects.toThrow();
  });
  it('rejects changed authorship, head skips/resets, and missing appended revision', async () => {
    await create();
    for (const sql of [
      "UPDATE fixture_claim SET author_id='synthetic:editor',head=2",
      'UPDATE fixture_claim SET head=3',
      'UPDATE fixture_claim SET head=0',
      'UPDATE fixture_claim SET head=2',
      'DELETE FROM fixture_claim',
    ])
      await expect(rows(sql)).rejects.toThrow();
  });
  it('rejects revision duplicates, invalid numbers, blank meaning and forged editors at database level', async () => {
    await create();
    for (const [version, text, principal] of [
      [1, 'text', actor.id],
      [0, 'text', actor.id],
      [9007199254740992, 'text', actor.id],
      [2, ' ', actor.id],
      [2, 'text', 'forged'],
    ]) {
      await expect(
        rows(
          'INSERT INTO fixture_revision(claim_id,meaning_revision,statement,editor_id,reason) VALUES($1,$2,$3,$4,$5)',
          ['synthetic:claim', version, text, principal, 'synthetic'],
        ),
      ).rejects.toThrow();
    }
  });
  it('requires real fixture Village and actor foreign keys with complete rollback', async () => {
    await expect(
      fixture.transaction(deps(), (unit) =>
        unit.append(
          command(0, ['absent']),
          syntheticActor(actor.id, ['absent']),
        ),
      ),
    ).rejects.toThrow();
    await expect(
      fixture.transaction(deps(), (unit) =>
        unit.append(command(), syntheticActor('absent', ['v1'])),
      ),
    ).rejects.toThrow();
    expect(await rows('SELECT count(*) FROM fixture_claim')).toEqual([
      { count: '0' },
    ]);
  });
  it('rejects missing dependencies, denial and unevaluable admission without writes', async () => {
    for (const dependency of ['authorize', 'admit', 'audit'] as const) {
      const d = deps();
      delete d[dependency];
      await expect(
        fixture.transaction(d, (unit) => unit.append(command(), actor)),
      ).rejects.toThrow();
    }
    await expect(
      fixture.transaction({ ...deps(), authorize: async () => false }, (unit) =>
        unit.append(command(), actor),
      ),
    ).rejects.toThrow();
    await expect(
      fixture.transaction({ ...deps(), admit: async () => false }, (unit) =>
        unit.append(command(), actor),
      ),
    ).rejects.toThrow();
    await expect(
      fixture.transaction(
        {
          ...deps(),
          admit: async () => {
            throw new Error('private');
          },
        },
        (unit) => unit.append(command(), actor),
      ),
    ).rejects.toThrow('Knowledge fixture transaction rejected.');
    expect(await rows('SELECT count(*) FROM fixture_revision')).toEqual([
      { count: '0' },
    ]);
  });
  it('fails closed for malformed trusted double responses', async () => {
    for (const key of ['authorize', 'admit'] as const) {
      const dependencies = deps();
      dependencies[key] = async () => ({ allowed: true }) as unknown as boolean;
      await expect(
        fixture.transaction(dependencies, (unit) =>
          unit.append(command(), actor),
        ),
      ).rejects.toThrow();
    }
    expect(await rows('SELECT count(*) FROM fixture_claim')).toEqual([
      { count: '0' },
    ]);
  });
  it('rolls back an existing head when revision Audit fails', async () => {
    await create();
    await expect(
      fixture.transaction(
        {
          ...deps(),
          audit: async () => {
            throw new Error('private');
          },
        },
        (unit) => unit.append(command(1), editor),
      ),
    ).rejects.toThrow();
    expect(await rows('SELECT head FROM fixture_claim')).toEqual([
      { head: '1' },
    ]);
    expect(await rows('SELECT count(*) FROM fixture_revision')).toEqual([
      { count: '1' },
    ]);
    expect(await rows('SELECT count(*) FROM fixture_audit')).toEqual([
      { count: '1' },
    ]);
  });
  it('rolls back claim, association, revision and audit when audit throws after inserting, even if caught', async () => {
    const d = {
      ...deps(),
      audit: async (...args: Parameters<typeof syntheticAudit>) => {
        await syntheticAudit(...args);
        throw new Error('private audit detail');
      },
    };
    await expect(
      fixture.transaction(d, async (unit) => {
        try {
          await unit.append(command(), actor);
        } catch {
          /* must remain rollback-only */
        }
      }),
    ).rejects.toThrow('Knowledge fixture transaction rejected.');
    for (const table of [
      'fixture_claim',
      'fixture_association',
      'fixture_revision',
      'fixture_audit',
    ])
      expect(await rows(`SELECT count(*) FROM ${table}`)).toEqual([
        { count: '0' },
      ]);
  });
  it('rejects a no-op Audit double via deferred database consistency constraint', async () => {
    await expect(
      fixture.transaction({ ...deps(), audit: async () => undefined }, (unit) =>
        unit.append(command(), actor),
      ),
    ).rejects.toThrow();
    expect(await rows('SELECT count(*) FROM fixture_claim')).toEqual([
      { count: '0' },
    ]);
  });
  it('rolls back on precommit revocation and changed admission', async () => {
    for (const failure of ['authority', 'admission']) {
      let active = true;
      const d = {
        authorize: async () => failure !== 'authority' || active,
        admit: async () => failure !== 'admission' || active,
        audit: syntheticAudit,
      };
      await expect(
        fixture.transaction(d, async (unit) => {
          await unit.append(command(), actor);
          active = false;
        }),
      ).rejects.toThrow();
      expect(await rows('SELECT count(*) FROM fixture_claim')).toEqual([
        { count: '0' },
      ]);
    }
  });
  it('requires all shared Village scopes and preserves associations on rejected edits', async () => {
    await create(['v1', 'v2']);
    await expect(
      fixture.transaction(deps(), (unit) =>
        unit.append(command(1, ['v1', 'v2']), syntheticActor(actor.id, ['v1'])),
      ),
    ).rejects.toThrow();
    await expect(
      fixture.transaction(deps(), (unit) =>
        unit.append(command(1, ['v1']), actor),
      ),
    ).rejects.toThrow();
    expect(await rows('SELECT head FROM fixture_claim')).toEqual([
      { head: '1' },
    ]);
    expect(await rows('SELECT count(*) FROM fixture_association')).toEqual([
      { count: '2' },
    ]);
  });
  it('conceals reads outside actual Village association and denies forged actor before returning text', async () => {
    await create();
    expect(
      await fixture.transaction(deps(), (unit) =>
        unit.read(command().claimId, 'v2', actor),
      ),
    ).toBeUndefined();
    await expect(
      fixture.transaction(deps(), (unit) =>
        unit.read(command().claimId, 'v1', { ...actor }),
      ),
    ).rejects.toThrow('Knowledge fixture transaction rejected.');
    await expect(
      fixture.transaction(deps(), (unit) =>
        unit.read(command().claimId, 'v1', syntheticActor(actor.id, ['v2'])),
      ),
    ).rejects.toThrow();
  });
  it('atomically rejects one of two same-head writers on independent concurrent connections', async () => {
    await create();
    const pids = new Set<number>();
    let ready = 0;
    let release!: () => void;
    const barrier = new Promise<void>((resolve) => {
      release = resolve;
    });
    const contender = () => {
      const operation = fixture.transaction(deps(), async (unit) => {
        const result: { pid: number }[] = await unit.runner.query(
          'SELECT pg_backend_pid() AS pid',
        );
        pids.add(result[0].pid);
        if (++ready === 2) release();
        await barrier;
        return unit.append(command(1), editor);
      });
      // If one connection fails before the rendezvous, release its peer so
      // Promise.allSettled can complete and cleanup never strands an open unit.
      return operation.catch((error) => {
        release();
        throw error;
      });
    };
    const outcomes = await Promise.allSettled([contender(), contender()]);
    expect(pids.size).toBe(2);
    expect(outcomes.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(await rows('SELECT head FROM fixture_claim')).toEqual([
      { head: '2' },
    ]);
    expect(await rows('SELECT count(*) FROM fixture_revision')).toEqual([
      { count: '2' },
    ]);
    expect(await rows('SELECT count(*) FROM fixture_audit')).toEqual([
      { count: '2' },
    ]);
  }, 15000);
});
