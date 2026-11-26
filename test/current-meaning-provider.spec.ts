/** Synthetic authority/storage doubles; real UnitOfWork/claim lock/provider. */
import { DataSource, EntityManager, QueryFailedError } from 'typeorm';
import type { TransactionContext } from '../src/common/application/security-context';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import { KnowledgeClaimId } from '../src/modules/knowledge/domain';
import { VillageId } from '../src/modules/village/domain';
import { TypeOrmKnowledgeCurrentMeaning } from '../src/modules/knowledge/infrastructure/persistence/typeorm-current-meaning';
import { CurrentMeaningPersistenceError } from '../src/modules/knowledge/application/current-meaning.ports';
import type { CurrentMeaningDecisionProvider } from '../src/modules/verification/infrastructure/persistence/postgres-verification-target';

const claim = KnowledgeClaimId.from('synthetic:claim'),
  village = VillageId.from('synthetic:v1');
function fixture() {
  const state = {
    allowed: true,
    valid: true,
    missingClaim: false,
    villages: ['synthetic:v1'],
    pointer: undefined as string | undefined,
    cas: true,
    dbError: false,
  };
  const query = jest.fn(
    async (sql: string, params?: unknown[]): Promise<unknown> => {
      if (state.dbError) throw new Error('PRIVATE SQL detail');
      if (sql.includes('FROM knowledge_claim WHERE'))
        return state.missingClaim ? [] : [{ id: claim.value }];
      if (sql.includes('FROM knowledge_claim_village'))
        return state.villages.map((village_id) => ({ village_id }));
      if (sql.startsWith('SELECT meaning_revision'))
        return state.pointer === undefined
          ? []
          : [{ meaning_revision: state.pointer }];
      if (sql.startsWith('INSERT INTO knowledge_current_meaning')) {
        if (state.pointer !== undefined)
          throw new QueryFailedError(
            sql,
            params as unknown[],
            { code: '23505' } as unknown as Error,
          );
        state.pointer = String(params?.[1]);
      }
      if (sql.startsWith('UPDATE knowledge_current_meaning')) {
        if (!state.cas || state.pointer !== String(params?.[2])) return [[], 0];
        state.pointer = String(params?.[0]);
        return [[{ claim_id: claim.value }], 1];
      }
      return [];
    },
  );
  const connection = {},
    manager = { query, connection } as unknown as EntityManager;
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
  const authority = {
    authorize: jest.fn(async () => state.allowed),
    recheck: jest.fn(async () => state.valid),
  };
  const provider = new TypeOrmKnowledgeCurrentMeaning(work, authority);
  const compatible: CurrentMeaningDecisionProvider = provider;
  return {
    state,
    query,
    manager,
    work,
    authority,
    provider,
    compatible,
    committed,
  };
}
describe('PROPOSED Knowledge current meaning foundation', () => {
  it('reenters an established exact read during closed-registration precommit without registering new checks', async () => {
    const f = fixture();
    f.state.pointer = '7';
    const normal = jest.spyOn(f.work, 'register');
    const final = jest.spyOn(f.work, 'registerAuthorization');
    let result: unknown;
    await f.work.run(async (tx) => {
      expect(await f.provider.resolveLocked(village, claim, tx)).toEqual({
        status: 'current',
        meaningRevision: 7,
      });
      expect(normal).toHaveBeenCalledTimes(1);
      expect(final).toHaveBeenCalledTimes(1);
      f.work.register(tx, async () => {
        result = await f.provider.resolveLocked(village, claim, tx);
      });
    });
    expect(result).toEqual({ status: 'current', meaningRevision: 7 });
    expect(normal).toHaveBeenCalledTimes(2);
    expect(final).toHaveBeenCalledTimes(1);
    expect(f.authority.authorize).toHaveBeenCalledTimes(1);
    expect(f.committed).toHaveBeenCalledTimes(1);
  });
  it('repeated reads reuse the original request but reread pointer values', async () => {
    const f = fixture();
    f.state.pointer = '7';
    await f.work.run(async (tx) => {
      await f.provider.resolveLocked(village, claim, tx);
      const request = f.authority.authorize.mock.calls[0];
      f.state.pointer = '13';
      expect(
        await f.provider.resolveLocked(
          VillageId.from(village.value),
          KnowledgeClaimId.from(claim.value),
          tx,
        ),
      ).toEqual({ status: 'current', meaningRevision: 13 });
      expect(f.authority.authorize).toHaveBeenCalledTimes(1);
      expect(f.authority.recheck.mock.calls[0]).toEqual(request);
    });
    expect(
      f.query.mock.calls.filter(([sql]) =>
        sql.startsWith('SELECT meaning_revision'),
      ),
    ).toHaveLength(2);
  });
  it.each(['claim', 'village', 'initialize', 'advance', 'first-read'] as const)(
    'closed finalization cannot establish different participation: %s',
    async (mode) => {
      const f = fixture();
      f.state.pointer = '7';
      let result: unknown;
      let error: unknown;
      let calls = 0;
      await expect(
        f.work.run(async (tx) => {
          if (mode !== 'first-read')
            await f.provider.resolveLocked(village, claim, tx);
          calls = f.authority.authorize.mock.calls.length;
          f.work.register(tx, async () => {
            try {
              if (mode === 'initialize')
                await f.provider.initialize(village, claim, 7, tx);
              else if (mode === 'advance')
                await f.provider.advance(village, claim, 7, 13, tx);
              else
                result = await f.provider.resolveLocked(
                  mode === 'village' ? VillageId.from('synthetic:v2') : village,
                  mode === 'claim'
                    ? KnowledgeClaimId.from('synthetic:other')
                    : claim,
                  tx,
                );
            } catch (caught) {
              error = caught;
            }
          });
        }),
      ).rejects.toThrow();
      expect(f.authority.authorize).toHaveBeenCalledTimes(calls);
      if (mode === 'initialize' || mode === 'advance')
        expect(error).toEqual(
          new CurrentMeaningPersistenceError('unavailable'),
        );
      else expect(result).toEqual({ status: 'unavailable' });
      expect(f.committed).not.toHaveBeenCalled();
    },
  );
  it('read participation cannot authorize a business-phase write or a different transaction', async () => {
    const f = fixture();
    f.state.pointer = '7';
    await expect(
      f.work.run(async (tx) => {
        await f.provider.resolveLocked(village, claim, tx);
        f.state.allowed = false;
        await f.provider.advance(village, claim, 7, 13, tx);
      }),
    ).rejects.toEqual(new CurrentMeaningPersistenceError('unavailable'));
    expect(f.state.pointer).toBe('7');
    expect(f.authority.authorize).toHaveBeenCalledTimes(2);
    f.authority.authorize.mockClear();
    await expect(
      f.work.run(async (tx) => {
        await f.provider.resolveLocked(village, claim, tx);
      }),
    ).rejects.toThrow();
    expect(f.authority.authorize).toHaveBeenCalledTimes(1);
  });
  it.each(['revoked', 'sql-error', 'runner-substitution'] as const)(
    'failed exact reentry %s poisons a caught/unavailable read',
    async (mode) => {
      const f = fixture();
      f.state.pointer = '7';
      let result: unknown;
      await expect(
        f.work.run(async (tx) => {
          await f.provider.resolveLocked(village, claim, tx);
          if (mode === 'revoked') f.state.valid = false;
          if (mode === 'sql-error')
            f.authority.recheck.mockImplementation(async () => {
              f.state.dbError = true;
              try {
                await f.manager.query('SELECT 1 / 0');
              } catch {
                /* synthetic swallowed SQL */
              }
              return true;
            });
          if (mode === 'runner-substitution')
            Object.assign(f.manager, {
              queryRunner: { ...f.manager.queryRunner },
            });
          result = await f.provider.resolveLocked(village, claim, tx);
          // Restoring a synthetic decision cannot revive poisoned participation.
          f.state.valid = true;
          f.state.dbError = false;
          f.authority.recheck.mockImplementation(async () => true);
          expect(await f.provider.resolveLocked(village, claim, tx)).toEqual({
            status: 'unavailable',
          });
        }),
      ).rejects.toThrow();
      expect(result).toEqual({ status: 'unavailable' });
      expect(f.committed).not.toHaveBeenCalled();
    },
  );
  it('initializes explicitly and structurally resolves #102 without allocation or inferred revision', async () => {
    const f = fixture();
    await f.work.run(async (tx) => {
      await f.provider.initialize(village, claim, 7, tx);
      expect(await f.compatible.resolveLocked(village, claim, tx)).toEqual({
        status: 'current',
        meaningRevision: 7,
      });
    });
    expect(f.committed).toHaveBeenCalledTimes(1);
    expect(
      f.query.mock.calls.every(
        ([sql]) => !/max\(|recorded_at|ORDER BY/i.test(sql),
      ),
    ).toBe(true);
    expect(f.authority.recheck).toHaveBeenCalledTimes(2);
  });
  it('missing pointer is unavailable and poisons the unit without inserting a backfill', async () => {
    const f = fixture();
    let result;
    await expect(
      f.work.run(async (tx) => {
        result = await f.provider.resolveLocked(village, claim, tx);
      }),
    ).rejects.toThrow();
    expect(result).toEqual({ status: 'unavailable' });
    expect(f.query.mock.calls.some(([sql]) => sql.startsWith('INSERT'))).toBe(
      false,
    );
    expect(f.committed).not.toHaveBeenCalled();
  });
  it('CAS supplies an exact expected and next retained identity, not expected+1', async () => {
    const f = fixture();
    f.state.pointer = '13';
    await f.work.run((tx) => f.provider.advance(village, claim, 13, 7, tx));
    expect(
      f.query.mock.calls.find(([sql]) => sql.startsWith('UPDATE'))?.[1],
    ).toEqual([7, claim.value, 13]);
  });
  it('rejects stale CAS with conflict and poisons an ignored/caught failure', async () => {
    const f = fixture();
    f.state.cas = false;
    let failure: unknown;
    await expect(
      f.work.run(async (tx) => {
        try {
          await f.provider.advance(village, claim, 7, 13, tx);
        } catch (error) {
          failure = error;
        }
      }),
    ).rejects.toThrow();
    expect(failure).toEqual(new CurrentMeaningPersistenceError('conflict'));
    expect(f.committed).not.toHaveBeenCalled();
  });
  it('does not silently reinitialize an existing pointer', async () => {
    const f = fixture();
    f.state.pointer = '7';
    await expect(
      f.work.run((tx) => f.provider.initialize(village, claim, 13, tx)),
    ).rejects.toEqual(new CurrentMeaningPersistenceError('conflict'));
    expect(f.state.pointer).toBe('7');
  });
  it.each([0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, '7'])(
    'rejects unsafe supplied revision %p before authority/protected reads',
    async (raw) => {
      const f = fixture();
      await expect(
        f.work.run((tx) =>
          f.provider.initialize(village, claim, raw as number, tx),
        ),
      ).rejects.toThrow();
      expect(f.authority.authorize).not.toHaveBeenCalled();
      expect(f.query).not.toHaveBeenCalled();
      expect(f.committed).not.toHaveBeenCalled();
    },
  );
  it('retains the safe positive MAX_SAFE_INTEGER boundary', async () => {
    const f = fixture();
    f.state.pointer = String(Number.MAX_SAFE_INTEGER);
    await f.work.run(async (tx) => {
      expect(await f.provider.resolveLocked(village, claim, tx)).toEqual({
        status: 'current',
        meaningRevision: Number.MAX_SAFE_INTEGER,
      });
    });
  });
  it.each([0, -1, Number.MAX_SAFE_INTEGER + 1, 7])(
    'rejects invalid expected-current/no-op %p without issuing authority or writes',
    async (expected) => {
      const f = fixture();
      await expect(
        f.work.run((tx) => f.provider.advance(village, claim, expected, 7, tx)),
      ).rejects.toEqual(new CurrentMeaningPersistenceError('unavailable'));
      expect(f.authority.authorize).not.toHaveBeenCalled();
      expect(f.query).not.toHaveBeenCalled();
      expect(f.committed).not.toHaveBeenCalled();
    },
  );
  it.each(['0', '-1', '01', '9007199254740992', 'garbage'])(
    'rejects malformed pointer response %s',
    async (pointer) => {
      const f = fixture();
      f.state.pointer = pointer;
      let result;
      await expect(
        f.work.run(async (tx) => {
          result = await f.provider.resolveLocked(village, claim, tx);
        }),
      ).rejects.toThrow();
      expect(result).toEqual({ status: 'unavailable' });
    },
  );
  it.each(['absent', 'denied'] as const)(
    'missing authority %s fails before protected lookup',
    async (mode) => {
      const f = fixture();
      f.state.allowed = false;
      const provider =
        mode === 'absent'
          ? new TypeOrmKnowledgeCurrentMeaning(f.work)
          : f.provider;
      let result;
      await expect(
        f.work.run(async (tx) => {
          result = await provider.resolveLocked(village, claim, tx);
        }),
      ).rejects.toThrow();
      expect(result).toEqual({ status: 'unavailable' });
      expect(f.query).not.toHaveBeenCalled();
    },
  );
  it('records proposed ABA behavior without claiming the expected revision fences an intervening roundtrip', async () => {
    const f = fixture();
    f.state.pointer = '7';
    await f.work.run((tx) => f.provider.advance(village, claim, 7, 2, tx));
    await f.work.run((tx) => f.provider.advance(village, claim, 2, 7, tx));
    expect(f.state.pointer).toBe('7');
    await f.work.run((tx) => f.provider.advance(village, claim, 7, 13, tx));
    expect(f.state.pointer).toBe('13');
    expect(f.committed).toHaveBeenCalledTimes(3);
  });
  it('pure final authority checks do not register business/authorization callbacks during SEC-02 finalization', async () => {
    const f = fixture(),
      normal = jest.spyOn(f.work, 'register'),
      final = jest.spyOn(f.work, 'registerAuthorization');
    let counts: readonly number[] | undefined;
    try {
      await f.work.run(async (tx) => {
        await f.provider.initialize(village, claim, 7, tx);
        counts = [normal.mock.calls.length, final.mock.calls.length];
      });
      expect(counts).toEqual([1, 1]);
      expect([normal.mock.calls.length, final.mock.calls.length]).toEqual(
        counts,
      );
      expect(f.authority.recheck).toHaveBeenCalledTimes(1);
      expect(f.committed).toHaveBeenCalledTimes(1);
    } finally {
      normal.mockRestore();
      final.mockRestore();
    }
  });
  it.each(['deny', 'throw', 'late-register', 'late-authorization'] as const)(
    'final authority %s fails closed after a provisional write',
    async (mode) => {
      const f = fixture();
      let transaction!: TransactionContext;
      f.authority.recheck.mockImplementation(async () => {
        if (mode === 'throw') throw new Error('PRIVATE authority failure');
        if (mode === 'late-register')
          f.work.register(transaction, async () => {});
        if (mode === 'late-authorization')
          f.work.registerAuthorization(transaction, async () => {});
        return false;
      });
      await expect(
        f.work.run(async (tx) => {
          transaction = tx;
          await f.provider.initialize(village, claim, 7, tx);
        }),
      ).rejects.toEqual(new CurrentMeaningPersistenceError('unavailable'));
      expect(f.authority.recheck).toHaveBeenCalledTimes(1);
      expect(f.committed).not.toHaveBeenCalled();
    },
  );
  it('final authority revocation rejects a provisional successful write', async () => {
    const f = fixture();
    await expect(
      f.work.run(async (tx) => {
        await f.provider.initialize(village, claim, 7, tx);
        f.state.valid = false;
      }),
    ).rejects.toThrow();
    expect(f.authority.recheck).toHaveBeenCalled();
    expect(f.committed).not.toHaveBeenCalled();
  });
  it('rejects and poisons when final authority swallows a SQL failure and returns true', async () => {
    const f = fixture();
    const deny = jest.spyOn(f.work, 'deny');
    let swallowed: unknown;
    f.authority.recheck.mockImplementation(async () => {
      f.state.dbError = true;
      try {
        await f.manager.query('SELECT 1 / 0');
      } catch (error) {
        swallowed = error;
      }
      return true;
    });
    await expect(
      f.work.run((tx) => f.provider.initialize(village, claim, 7, tx)),
    ).rejects.toEqual(new CurrentMeaningPersistenceError('unavailable'));
    expect(swallowed).toBeInstanceOf(Error);
    expect(f.authority.recheck).toHaveBeenCalledTimes(1);
    expect(f.query.mock.calls.slice(-2).map(([sql]) => sql)).toEqual([
      'SELECT 1 / 0',
      'SELECT 1',
    ]);
    expect(deny).toHaveBeenCalledTimes(1);
    expect(f.committed).not.toHaveBeenCalled();
  });
  it.each([
    'missing-claim',
    'wrong-village',
    'shared-write',
    'database-error',
  ] as const)('conceals %s and rejects writes', async (mode) => {
    const f = fixture();
    f.state.missingClaim = mode === 'missing-claim';
    f.state.villages =
      mode === 'wrong-village'
        ? ['synthetic:v2']
        : mode === 'shared-write'
          ? ['synthetic:v1', 'synthetic:v2']
          : ['synthetic:v1'];
    f.state.dbError = mode === 'database-error';
    await expect(
      f.work.run((tx) => f.provider.initialize(village, claim, 7, tx)),
    ).rejects.toEqual(new CurrentMeaningPersistenceError('unavailable'));
    expect(f.committed).not.toHaveBeenCalled();
  });
  it('rejects forged identities, inactive and foreign transaction handles', async () => {
    const f = fixture();
    let stale!: TransactionContext;
    await f.work.run(async (tx) => {
      stale = tx;
    });
    f.committed.mockClear();
    f.query.mockClear();
    expect(await f.provider.resolveLocked(village, claim, stale)).toEqual({
      status: 'unavailable',
    });
    expect(
      await f.provider.resolveLocked(village, claim, {} as TransactionContext),
    ).toEqual({ status: 'unavailable' });
    await expect(
      f.work.run((tx) =>
        f.provider.initialize(
          village,
          Object.create(KnowledgeClaimId.prototype),
          7,
          tx,
        ),
      ),
    ).rejects.toThrow();
    expect(f.query).not.toHaveBeenCalled();
    expect(f.committed).not.toHaveBeenCalled();
  });
  it('rejects manager/runner substitution during a protected await', async () => {
    const f = fixture();
    f.authority.authorize.mockImplementation(async () => {
      Object.assign(f.manager, {
        queryRunner: {
          manager: f.manager,
          connection: f.manager.connection,
          isTransactionActive: true,
          isReleased: false,
        },
      });
      return true;
    });
    await expect(
      f.work.run((tx) => f.provider.initialize(village, claim, 7, tx)),
    ).rejects.toThrow();
    expect(f.query).not.toHaveBeenCalled();
    expect(f.committed).not.toHaveBeenCalled();
  });
});
