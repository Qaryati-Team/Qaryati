import { DataSource, EntityManager } from 'typeorm';
import type { TransactionContext } from '../src/common/application/security-context';
import { KnowledgeClaimId } from '../src/modules/knowledge/domain';
import { TypeOrmKnowledgeClaimLock } from '../src/modules/knowledge/infrastructure/persistence/typeorm-knowledge-claim-lock';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';

const id = (value: string) => KnowledgeClaimId.from(value);
function fixture() {
  const tx = Object.freeze({}) as TransactionContext;
  const query = jest.fn<Promise<unknown>, [string, unknown[]]>(
    async (_sql, params) => [{ id: params[0] }],
  );
  const manager = {
    query,
    queryRunner: { isTransactionActive: true, isReleased: false },
  };
  const work = {
    manager: jest.fn((t: TransactionContext) => {
      if (t !== tx) throw new Error('private foreign context');
      return manager as unknown as EntityManager;
    }),
    deny: jest.fn(),
  };
  return {
    tx,
    query,
    manager,
    work,
    lock: new TypeOrmKnowledgeClaimLock(work),
  };
}
describe('Production Knowledge claim lock only', () => {
  it('locks actual rows in stable ordinal order, deduplicating without reading revisions', async () => {
    const f = fixture();
    await f.lock.acquire([id('b'), id('a'), id('b')], f.tx);
    expect(f.query.mock.calls).toEqual([
      ['SELECT id FROM knowledge_claim WHERE id=$1 FOR UPDATE', ['a']],
      ['SELECT id FROM knowledge_claim WHERE id=$1 FOR UPDATE', ['b']],
    ]);
    expect(f.work.deny).not.toHaveBeenCalled();
  });
  it('permits sequential forward/reentrant acquisition across primitive instances', async () => {
    const f = fixture();
    await f.lock.acquire([id('a')], f.tx);
    await new TypeOrmKnowledgeClaimLock(f.work).acquire(
      [id('a'), id('b')],
      f.tx,
    );
    expect(f.query).toHaveBeenCalledTimes(2);
  });
  it('rejects reverse incremental order across instances before another query', async () => {
    const f = fixture();
    await f.lock.acquire([id('b')], f.tx);
    await expect(
      new TypeOrmKnowledgeClaimLock(f.work).acquire([id('a')], f.tx),
    ).rejects.toThrow('Knowledge claim lock unavailable.');
    expect(f.query).toHaveBeenCalledTimes(1);
    expect(f.work.deny).toHaveBeenCalledWith(f.tx);
  });
  it.each([null, undefined, {}, [], [{ value: 'forged' }], [undefined]])(
    'rejects invalid/sparse/forged input %#',
    async (input) => {
      const f = fixture();
      await expect(
        f.lock.acquire(input as readonly KnowledgeClaimId[], f.tx),
      ).rejects.toThrow('Knowledge claim lock unavailable.');
      expect(f.query).not.toHaveBeenCalled();
      expect(f.work.deny).toHaveBeenCalled();
    },
  );
  it('does not invoke array accessors and conceals throwing Proxies', async () => {
    const f = fixture(),
      getter = jest.fn();
    const values = [id('a')];
    Object.defineProperty(values, '0', { get: getter });
    await expect(f.lock.acquire(values, f.tx)).rejects.toThrow(
      'Knowledge claim lock unavailable.',
    );
    expect(getter).not.toHaveBeenCalled();
    const g = fixture();
    await expect(
      g.lock.acquire(
        new Proxy([id('a')], {
          getOwnPropertyDescriptor() {
            throw new Error('private');
          },
        }),
        g.tx,
      ),
    ).rejects.toThrow('Knowledge claim lock unavailable.');
  });
  it('captures retained Proxy values once before await', async () => {
    const f = fixture();
    let reads = 0;
    const values = new Proxy([id('a')], {
      getOwnPropertyDescriptor(t, k) {
        if (k === '0')
          return {
            configurable: true,
            enumerable: true,
            value: ++reads === 1 ? id('a') : id('z'),
          };
        return Object.getOwnPropertyDescriptor(t, k);
      },
    });
    await f.lock.acquire(values, f.tx);
    expect(reads).toBe(1);
    expect(f.query.mock.calls[0][1]).toEqual(['a']);
  });
  it('rejects a forged enormous array length before iterating or querying', async () => {
    const f = fixture();
    const values = new Proxy([id('a')], {
      getOwnPropertyDescriptor(t, k) {
        if (k === 'length')
          return {
            ...Object.getOwnPropertyDescriptor(t, k)!,
            value: Number.MAX_SAFE_INTEGER,
          };
        return Object.getOwnPropertyDescriptor(t, k);
      },
    });
    await expect(f.lock.acquire(values, f.tx)).rejects.toThrow(
      'Knowledge claim lock unavailable.',
    );
    expect(f.query).not.toHaveBeenCalled();
  });
  it.each([[], [{ id: 'wrong' }], [{}], null])(
    'conceals missing/malformed database result %#',
    async (rows) => {
      const f = fixture();
      f.query.mockResolvedValue(rows);
      await expect(f.lock.acquire([id('a')], f.tx)).rejects.toThrow(
        'Knowledge claim lock unavailable.',
      );
      expect(f.work.deny).toHaveBeenCalled();
    },
  );
  it('conceals database failures and poisons the owning unit', async () => {
    const f = fixture();
    f.query.mockRejectedValue(new Error('private SQL target'));
    await expect(f.lock.acquire([id('a')], f.tx)).rejects.toThrow(
      'Knowledge claim lock unavailable.',
    );
    expect(f.work.deny).toHaveBeenCalledWith(f.tx);
  });
  it.each(['foreign', 'inactive', 'released'] as const)(
    'rejects %s context before querying',
    async (mode) => {
      const f = fixture();
      if (mode === 'inactive')
        f.manager.queryRunner.isTransactionActive = false;
      if (mode === 'released') f.manager.queryRunner.isReleased = true;
      await expect(
        f.lock.acquire(
          [id('a')],
          mode === 'foreign' ? ({} as TransactionContext) : f.tx,
        ),
      ).rejects.toThrow('Knowledge claim lock unavailable.');
      expect(f.query).not.toHaveBeenCalled();
    },
  );
  it('rejects overlapping calls in the same unit instead of racing its order state', async () => {
    const f = fixture();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    f.query.mockImplementation(async (_sql, p) => {
      await gate;
      return [{ id: p[0] }];
    });
    const first = f.lock.acquire([id('b')], f.tx);
    const observed = first.catch((error) => error);
    await expect(f.lock.acquire([id('a')], f.tx)).rejects.toThrow(
      'Knowledge claim lock unavailable.',
    );
    release();
    expect(await observed).toBeInstanceOf(Error);
    expect(f.work.deny).toHaveBeenCalled();
  });
  it('does not let a caller catch protected failure and commit through actual UnitOfWork logic', async () => {
    const commits = jest.fn();
    const manager = {
      query: async () => [],
      queryRunner: { isTransactionActive: true, isReleased: false },
    };
    const source = {
      transaction: async (
        _isolation: string,
        callback: (m: EntityManager) => Promise<unknown>,
      ) => {
        const result = await callback(manager as unknown as EntityManager);
        commits();
        return result;
      },
    } as unknown as DataSource;
    const work = new IdentityUnitOfWork(source),
      lock = new TypeOrmKnowledgeClaimLock(work);
    await expect(
      work.run(async (tx) => {
        try {
          await lock.acquire([id('absent')], tx);
        } catch {
          /* failure is caught, unit still denied */
        }
      }),
    ).rejects.toThrow();
    expect(commits).not.toHaveBeenCalled();
  });
});
