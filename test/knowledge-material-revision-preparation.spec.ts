/** Real authentication/policy/UoW/current provider; synthetic storage/authority. */
import { DataSource, EntityManager } from 'typeorm';
import type {
  TransactionContext,
  TrustedExecutionContext,
} from '../src/common/application/security-context';
import { PolicyDecision } from '../src/modules/identity/application/policy';
import { AuthorizationDeniedError } from '../src/modules/identity/domain/authorization';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import { KnowledgeClaimId } from '../src/modules/knowledge/domain';
import { CurrentMeaningPersistenceError } from '../src/modules/knowledge/application/current-meaning.ports';
import { VillageId } from '../src/modules/village/domain';
import { KnowledgeMaterialRevisionPreparation } from '../src/modules/knowledge/infrastructure/knowledge-material-revision-preparation';
import { authority, identityFixture } from './support/identity-fixture';

const villageId = VillageId.from('synthetic:v1');
const claimId = KnowledgeClaimId.from('synthetic:claim');
const intent = () => ({ villageId, claimId, expectedRevision: 7 });
async function fixture() {
  const iam = await identityFixture();
  const state = {
    pointer: '7',
    head: '5',
    villages: [villageId.value],
    allowed: true,
    valid: true,
    broken: false,
    backend: 100,
    transaction: '200',
  };
  const query = jest.fn(async (sql: string, _params?: unknown[]) => {
    void _params; // Captured by Jest for exact parameterized-query assertions.
    if (state.broken) throw new Error('PRIVATE SQL');
    if (sql.includes('pg_backend_pid'))
      return [{ backend: state.backend, transaction: state.transaction }];
    if (sql.includes('FROM knowledge_claim WHERE'))
      return [{ id: claimId.value }];
    if (sql.includes('FROM knowledge_claim_village'))
      return state.villages.map((village_id) => ({ village_id }));
    if (sql.startsWith('SELECT meaning_revision'))
      return state.pointer ? [{ meaning_revision: state.pointer }] : [];
    if (sql.includes('SELECT r.statement'))
      return [
        {
          statement: 'PRIVATE retained text',
          author_principal_id: 'synthetic:author',
        },
      ];
    if (sql.includes('SELECT DISTINCT editor'))
      return [
        { editor_principal_id: 'synthetic:author' },
        { editor_principal_id: 'synthetic:editor' },
      ];
    if (sql.includes('FROM knowledge_citation_head'))
      return state.head ? [{ evidence_version: state.head }] : [];
    return [];
  });
  const connection = {};
  const manager = { query, connection } as unknown as EntityManager;
  Object.assign(manager, {
    queryRunner: {
      manager,
      connection,
      isTransactionActive: true,
      isReleased: false,
    },
  });
  const committed = jest.fn();
  const work = new IdentityUnitOfWork({
    transaction: async (
      _isolation: string,
      fn: (m: EntityManager) => Promise<unknown>,
    ) => {
      const value = await fn(manager);
      committed();
      return value;
    },
  } as unknown as DataSource);
  const policy = new PolicyDecision(
    iam.auth,
    {
      ...iam.state,
      lock: async (tx) => {
        work.manager(tx);
      },
    },
    work,
  );
  iam.data.grants = [
    authority({
      operation: 'Maintain Historical Knowledge',
      permission: 'W',
      informationType: 'Historical Knowledge',
      scope: {
        kind: 'object',
        villageId: villageId.value,
        objectType: 'knowledge-claim',
        objectId: claimId.value,
      },
    }),
  ];
  const currentAuthority = {
    authorize: jest.fn(async () => state.allowed),
    recheck: jest.fn(async () => state.valid),
  };
  const prepare = new KnowledgeMaterialRevisionPreparation(
    work,
    iam.auth,
    policy,
    currentAuthority,
  );
  return {
    iam,
    work,
    policy,
    state,
    query,
    committed,
    manager,
    currentAuthority,
    prepare,
  };
}

describe('Unregistered Knowledge Material Revision storage preparation, no writes', () => {
  it('joins actual policy/current provider with exact revision, watermark and immutable provenance', async () => {
    const f = await fixture();
    await f.work.run(async (tx) => {
      const result = await f.prepare.prepare(
        intent(),
        f.iam.resolved.context,
        tx,
      );
      expect(result.status).toBe('prepared');
      if (result.status !== 'prepared') throw new Error('Expected preparation');
      expect(result.snapshot.revision.meaningRevision).toBe(7);
      expect(result.snapshot.revision.claimId).toBe(claimId);
      expect(result.snapshot).toMatchObject({
        evidenceVersion: 5,
        authorId: 'synthetic:author',
        materialEditorIds: ['synthetic:author', 'synthetic:editor'],
      });
      expect(Object.isFrozen(result.snapshot)).toBe(true);
      expect(Object.isFrozen(result.snapshot.villages)).toBe(true);
      expect(Object.isFrozen(result.snapshot.materialEditorIds)).toBe(true);
    });
    expect(f.committed).toHaveBeenCalledTimes(1);
    expect(
      f.query.mock.calls.some(([sql]) =>
        /INSERT|UPDATE|DELETE|TRUNCATE|MAX\(/.test(
          sql.replace('FOR UPDATE', ''),
        ),
      ),
    ).toBe(false);
    expect(f.iam.state.authorities).toHaveBeenCalled();
    const history = f.query.mock.calls.find(([sql]) =>
      sql.startsWith('SELECT DISTINCT editor'),
    );
    expect(history).toEqual([
      'SELECT DISTINCT editor_principal_id FROM knowledge_revision WHERE claim_id=$1 ORDER BY editor_principal_id',
      [claimId.value],
    ]);
    expect(
      f.query.mock.calls.findIndex(([sql]) => sql.includes('FOR UPDATE')),
    ).toBeLessThan(
      f.query.mock.calls.findIndex(([sql]) =>
        sql.includes('knowledge_citation_head'),
      ),
    );
  });
  it.each(['none', 'village', 'wrong-claim'] as const)(
    'denies %s authority before protected reads',
    async (mode) => {
      const f = await fixture();
      if (mode === 'none') f.iam.data.grants = [];
      else
        f.iam.data.grants = [
          {
            ...f.iam.data.grants[0],
            scope:
              mode === 'village'
                ? { kind: 'village', villageId: villageId.value }
                : {
                    kind: 'object',
                    villageId: villageId.value,
                    objectType: 'knowledge-claim',
                    objectId: 'other',
                  },
          },
        ];
      await expect(
        f.work.run(async (tx) => {
          expect(
            await f.prepare.prepare(intent(), f.iam.resolved.context, tx),
          ).toEqual({ status: 'denied' });
        }),
      ).rejects.toBeInstanceOf(AuthorizationDeniedError);
      expect(f.query).not.toHaveBeenCalled();
      expect(f.currentAuthority.authorize).not.toHaveBeenCalled();
    },
  );
  it('rejects forged context before protected reads', async () => {
    const f = await fixture();
    await expect(
      f.work.run(async (tx) => {
        expect(
          await f.prepare.prepare(intent(), {} as TrustedExecutionContext, tx),
        ).toEqual({ status: 'denied' });
      }),
    ).rejects.toBeInstanceOf(AuthorizationDeniedError);
    expect(f.query).not.toHaveBeenCalled();
  });
  it.each([0, -1, 1.5, NaN, Number.MAX_SAFE_INTEGER + 1])(
    'rejects invalid expected revision %s',
    async (expectedRevision) => {
      const f = await fixture();
      await expect(
        f.work.run(async (tx) => {
          expect(
            await f.prepare.prepare(
              { ...intent(), expectedRevision },
              f.iam.resolved.context,
              tx,
            ),
          ).toEqual({ status: 'invalid-intent' });
        }),
      ).rejects.toBeInstanceOf(AuthorizationDeniedError);
      expect(f.query).not.toHaveBeenCalled();
    },
  );
  it('accepts safe integer boundary without allocating a successor', async () => {
    const f = await fixture();
    f.state.pointer = String(Number.MAX_SAFE_INTEGER);
    await f.work.run(async (tx) => {
      expect(
        (
          await f.prepare.prepare(
            { ...intent(), expectedRevision: Number.MAX_SAFE_INTEGER },
            f.iam.resolved.context,
            tx,
          )
        ).status,
      ).toBe('prepared');
    });
  });
  it('rejects accessors without executing them and poisons the unit', async () => {
    const f = await fixture(),
      getter = jest.fn();
    const input = Object.defineProperty(intent(), 'claimId', { get: getter });
    await expect(
      f.work.run(async (tx) => {
        expect(
          await f.prepare.prepare(input, f.iam.resolved.context, tx),
        ).toEqual({ status: 'invalid-intent' });
      }),
    ).rejects.toBeInstanceOf(AuthorizationDeniedError);
    expect(getter).not.toHaveBeenCalled();
  });
  it('returns exact stale conflict without loading protected statement', async () => {
    const f = await fixture();
    await expect(
      f.work.run(async (tx) => {
        expect(
          await f.prepare.prepare(
            { ...intent(), expectedRevision: 6 },
            f.iam.resolved.context,
            tx,
          ),
        ).toEqual({ status: 'conflict' });
      }),
    ).rejects.toBeInstanceOf(AuthorizationDeniedError);
    expect(
      f.query.mock.calls.some(([sql]) => sql.includes('SELECT r.statement')),
    ).toBe(false);
  });
  it.each([
    'pointer',
    'head',
    'unsafe-head',
    'shared',
    'wrong-village',
    'authority',
    'sql',
  ] as const)('fails closed on %s without a receipt', async (mode) => {
    const f = await fixture();
    if (mode === 'pointer') f.state.pointer = '';
    if (mode === 'head') f.state.head = '';
    if (mode === 'unsafe-head') f.state.head = '9007199254740992';
    if (mode === 'shared') f.state.villages.push('synthetic:v2');
    if (mode === 'wrong-village') f.state.villages = ['synthetic:v2'];
    if (mode === 'authority') f.state.allowed = false;
    if (mode === 'sql') f.state.broken = true;
    await expect(
      f.work.run(async (tx) => {
        const result = await f.prepare.prepare(
          intent(),
          f.iam.resolved.context,
          tx,
        );
        expect(result).toEqual({
          status: mode === 'shared' ? 'unsupported' : 'unavailable',
        });
        expect(JSON.stringify(result)).not.toMatch(
          /PRIVATE|statement|source|author/,
        );
      }),
    ).rejects.toBeInstanceOf(AuthorizationDeniedError);
    expect(f.committed).not.toHaveBeenCalled();
  });
  it('fails closed without a current authority dependency', async () => {
    const f = await fixture();
    const prep = new KnowledgeMaterialRevisionPreparation(
      f.work,
      f.iam.auth,
      f.policy,
    );
    await expect(
      f.work.run(async (tx) => {
        expect(
          await prep.prepare(intent(), f.iam.resolved.context, tx),
        ).toEqual({ status: 'unavailable' });
      }),
    ).rejects.toBeInstanceOf(AuthorizationDeniedError);
    expect(f.query).not.toHaveBeenCalled();
  });
  it('rejects foreign and inactive handles', async () => {
    const f = await fixture();
    let closed!: TransactionContext;
    await f.work.run(async (tx) => {
      closed = tx;
    });
    for (const tx of [{} as TransactionContext, closed])
      expect(
        await f.prepare.prepare(intent(), f.iam.resolved.context, tx),
      ).toEqual({ status: 'unavailable' });
  });
  it('forbids a second preparation that could reacquire IAM after claim locking', async () => {
    const f = await fixture();
    await expect(
      f.work.run(async (tx) => {
        expect(
          (await f.prepare.prepare(intent(), f.iam.resolved.context, tx))
            .status,
        ).toBe('prepared');
        expect(
          await f.prepare.prepare(intent(), f.iam.resolved.context, tx),
        ).toEqual({ status: 'unavailable' });
      }),
    ).rejects.toBeInstanceOf(AuthorizationDeniedError);
    expect(f.currentAuthority.authorize).toHaveBeenCalledTimes(1);
  });
  it('uses pure final rechecks without registering during SEC-02 finalization', async () => {
    const f = await fixture();
    const register = jest.spyOn(f.work, 'register'),
      final = jest.spyOn(f.work, 'registerAuthorization');
    let counts: number[] = [];
    await f.work.run(async (tx) => {
      expect(
        (await f.prepare.prepare(intent(), f.iam.resolved.context, tx)).status,
      ).toBe('prepared');
      counts = [register.mock.calls.length, final.mock.calls.length];
    });
    expect([register.mock.calls.length, final.mock.calls.length]).toEqual(
      counts,
    );
    expect(f.currentAuthority.recheck).toHaveBeenCalledTimes(1);
  });
  it('revoked original policy or current authority prevents commit', async () => {
    for (const mode of ['policy', 'current']) {
      const f = await fixture();
      await expect(
        f.work.run(async (tx) => {
          expect(
            (await f.prepare.prepare(intent(), f.iam.resolved.context, tx))
              .status,
          ).toBe('prepared');
          if (mode === 'policy')
            f.iam.data.grants = [{ ...f.iam.data.grants[0], revoked: true }];
          else f.state.valid = false;
        }),
      ).rejects.toBeInstanceOf(
        mode === 'policy'
          ? AuthorizationDeniedError
          : CurrentMeaningPersistenceError,
      );
      expect(f.committed).not.toHaveBeenCalled();
    }
  });
  it('permits snapshot access only while its exact owner remains active, not as a durable receipt', async () => {
    const f = await fixture();
    let result!: Awaited<ReturnType<typeof f.prepare.prepare>>;
    let data: unknown;
    await f.work.run(async (tx) => {
      result = await f.prepare.prepare(intent(), f.iam.resolved.context, tx);
      if (result.status !== 'prepared') throw new Error('Expected preparation');
      data = result.snapshot;
      expect(Object.isFrozen(data)).toBe(true);
    });
    if (result.status !== 'prepared') throw new Error('Expected preparation');
    const prepared = result;
    expect(() => prepared.snapshot).toThrow();
    expect(() => JSON.stringify(prepared)).toThrow();
    // Already disclosed immutable data cannot be revoked. There is no write
    // method accepting it or granting authority; any future writer needs IAM/D16.
    expect(Object.isFrozen(data)).toBe(true);
    await f.work.run(async () => {
      expect(() => prepared.snapshot).toThrow();
    });
  });
  it.each(['backend', 'transaction', 'runner', 'connection', 'sql'] as const)(
    'rejects %s substitution/failure at precommit without a successful receipt',
    async (mode) => {
      const f = await fixture();
      await expect(
        f.work.run(async (tx) => {
          expect(
            (await f.prepare.prepare(intent(), f.iam.resolved.context, tx))
              .status,
          ).toBe('prepared');
          if (mode === 'backend') f.state.backend++;
          if (mode === 'transaction') f.state.transaction = '201';
          if (mode === 'sql') f.state.broken = true;
          if (mode === 'runner')
            Object.assign(f.manager, {
              queryRunner: { ...f.manager.queryRunner },
            });
          if (mode === 'connection') {
            const connection = {};
            Object.assign(f.manager, { connection });
            Object.assign(f.manager.queryRunner!, { connection });
          }
        }),
      ).rejects.toThrow('Knowledge preparation unavailable.');
      expect(f.committed).not.toHaveBeenCalled();
    },
  );
  it('poisons a caught snapshot-owner mismatch even if the runner is restored', async () => {
    const f = await fixture();
    await expect(
      f.work.run(async (tx) => {
        const result = await f.prepare.prepare(
          intent(),
          f.iam.resolved.context,
          tx,
        );
        if (result.status !== 'prepared')
          throw new Error('Expected preparation');
        const runner = f.manager.queryRunner;
        Object.assign(f.manager, { queryRunner: { ...runner } });
        expect(() => result.snapshot).toThrow(
          'Knowledge preparation unavailable.',
        );
        Object.assign(f.manager, { queryRunner: runner });
      }),
    ).rejects.toBeInstanceOf(AuthorizationDeniedError);
    expect(f.committed).not.toHaveBeenCalled();
  });
});
