import { EntityManager, QueryRunner } from 'typeorm';
import type { TransactionContext } from '../src/common/application/security-context';
import {
  KnowledgeClaimId,
  KnowledgeRevision,
  KnowledgeStatement,
} from '../src/modules/knowledge/domain';
import { VillageId } from '../src/modules/village/domain';
import {
  StoreKnowledgeClaim,
  StoreKnowledgeRevision,
} from '../src/modules/knowledge/application/knowledge-persistence.ports';
import { TypeOrmKnowledgeRepository } from '../src/modules/knowledge/infrastructure/persistence/typeorm-knowledge.repository';
import { KnowledgeStorage1795160000000 } from '../src/modules/knowledge/infrastructure/persistence/knowledge.migration';
import {
  KNOWLEDGE_ENTITIES,
  KnowledgeRevisionEntity,
} from '../src/modules/knowledge/infrastructure/persistence/knowledge.entities';
import { DATABASE_MIGRATIONS } from '../src/database/database-options';
import {
  knowledgeDatabaseEnabled,
  KnowledgeProductionDatabase,
  SYNTHETIC_AUTHOR,
} from './support/knowledge-production-database';

function input(): StoreKnowledgeClaim {
  return {
    revision: KnowledgeRevision.create({
      claimId: KnowledgeClaimId.from('synthetic:claim'),
      meaningRevision: 7,
      statement: KnowledgeStatement.from('Synthetic meaning'),
    }),
    editorPrincipalId: SYNTHETIC_AUTHOR,
    reason: 'Synthetic storage exercise',
    villages: [VillageId.from('synthetic:v1')],
  };
}
function setup() {
  const transaction = Object.freeze({}) as TransactionContext;
  const insert = jest.fn<Promise<void>, [unknown, unknown]>(
    async () => undefined,
  );
  const manager = { insert, queryRunner: { isTransactionActive: true } };
  const transactions = {
    manager: jest.fn(() => manager as unknown as EntityManager),
    deny: jest.fn(),
  };
  return {
    transaction,
    insert,
    manager,
    transactions,
    repository: new TypeOrmKnowledgeRepository(transactions),
  };
}
describe('Unregistered production Knowledge storage primitive', () => {
  it('uses only the supplied transaction and supplied number with no allocation/retry/read', async () => {
    const f = setup();
    await f.repository.insertClaim(input(), f.transaction);
    expect(f.transactions.manager).toHaveBeenCalledWith(f.transaction);
    expect(f.insert).toHaveBeenCalledTimes(3);
    expect(f.insert.mock.calls[2]).toEqual([
      KnowledgeRevisionEntity,
      {
        claimId: 'synthetic:claim',
        meaningRevision: '7',
        statement: 'Synthetic meaning',
        editorPrincipalId: SYNTHETIC_AUTHOR,
        reason: 'Synthetic storage exercise',
      },
    ]);
  });
  it('inserts revisions without rewriting identity or associations', async () => {
    const f = setup();
    const { villages: unused, ...revision } = input();
    void unused;
    await f.repository.insertRevision(revision, f.transaction);
    expect(f.insert).toHaveBeenCalledTimes(1);
  });
  it.each([
    null,
    [],
    {},
    { ...input(), reason: '' },
    { ...input(), editorPrincipalId: 'not-uuid' },
    { ...input(), villages: [] },
    { ...input(), villages: [VillageId.from('v'), VillageId.from('v')] },
    {
      ...input(),
      revision: {
        claimId: { value: 'forged' },
        meaningRevision: 1,
        statement: KnowledgeStatement.from('synthetic'),
      },
    },
  ])(
    'rejects malformed input %# without writes and poisons unit',
    async (value) => {
      const f = setup();
      await expect(
        f.repository.insertClaim(value as StoreKnowledgeClaim, f.transaction),
      ).rejects.toMatchObject({ code: 'invalid' });
      expect(f.insert).not.toHaveBeenCalled();
      expect(f.transactions.deny).toHaveBeenCalledWith(f.transaction);
    },
  );
  it('captures descriptor values once and rejects accessor execution', async () => {
    const f = setup();
    let reads = 0;
    const proxy = new Proxy(input(), {
      getOwnPropertyDescriptor(target, key) {
        if (key === 'reason')
          return {
            configurable: true,
            enumerable: true,
            value: ++reads === 1 ? 'Synthetic retained reason' : '',
          };
        return Object.getOwnPropertyDescriptor(target, key);
      },
    });
    await f.repository.insertClaim(proxy, f.transaction);
    expect(reads).toBe(1);
    const getter = jest.fn();
    const value = Object.defineProperty(input(), 'reason', { get: getter });
    await expect(
      f.repository.insertClaim(value, f.transaction),
    ).rejects.toMatchObject({ code: 'invalid' });
    expect(getter).not.toHaveBeenCalled();
  });
  it('conceals throwing Proxy errors', async () => {
    const f = setup();
    await expect(
      f.repository.insertClaim(
        new Proxy(input(), {
          ownKeys() {
            throw new Error('private');
          },
        }),
        f.transaction,
      ),
    ).rejects.toThrow('Knowledge persistence: invalid.');
  });
  it('rejects inactive and foreign units before writes', async () => {
    const f = setup();
    f.manager.queryRunner.isTransactionActive = false;
    await expect(
      f.repository.insertClaim(input(), f.transaction),
    ).rejects.toMatchObject({ code: 'unavailable' });
    f.transactions.manager.mockImplementation(() => {
      throw new Error('private transaction');
    });
    await expect(
      f.repository.insertClaim(input(), f.transaction),
    ).rejects.toMatchObject({ code: 'unavailable' });
    expect(f.insert).not.toHaveBeenCalled();
  });
  it('poisons the transaction after a partial insertion failure and conceals details', async () => {
    const f = setup();
    f.insert.mockRejectedValueOnce(new Error('private database content'));
    await expect(
      f.repository.insertClaim(input(), f.transaction),
    ).rejects.toThrow('Knowledge persistence: unavailable.');
    expect(f.transactions.deny).toHaveBeenCalled();
    expect(f.insert).toHaveBeenCalledTimes(1);
  });
  it('rejects extra authority fields rather than interpreting them as grants', async () => {
    const f = setup();
    const value = { ...input(), authorized: true };
    await expect(
      f.repository.insertClaim(value, f.transaction),
    ).rejects.toMatchObject({ code: 'invalid' });
  });
  it('accepts the existing Domain safe-integer boundary without allocating', async () => {
    const f = setup();
    const value = input();
    await f.repository.insertRevision(
      {
        revision: KnowledgeRevision.create({
          claimId: value.revision.claimId,
          meaningRevision: Number.MAX_SAFE_INTEGER,
          statement: value.revision.statement,
        }),
        editorPrincipalId: value.editorPrincipalId,
        reason: value.reason,
      } satisfies StoreKnowledgeRevision,
      f.transaction,
    );
    expect(f.insert.mock.calls[0]).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          meaningRevision: String(Number.MAX_SAFE_INTEGER),
        }),
      ]),
    );
  });
  it('keeps entities/migration opt-in and protected columns non-default-select', () => {
    expect(KNOWLEDGE_ENTITIES).toHaveLength(3);
    expect(DATABASE_MIGRATIONS).not.toContain(KnowledgeStorage1795160000000);
    expect(KnowledgeRevisionEntity.options.columns.statement?.select).toBe(
      false,
    );
  });
  it.each(['up', 'down'] as const)(
    'requires active transaction for migration %s',
    async (method) => {
      await expect(
        new KnowledgeStorage1795160000000()[method]({
          isTransactionActive: false,
        } as QueryRunner),
      ).rejects.toThrow('requires a transaction');
    },
  );
  it('requires explicit local test opt-in and credentials without connecting', () => {
    expect(knowledgeDatabaseEnabled({})).toBe(false);
    expect(
      knowledgeDatabaseEnabled({ KNOWLEDGE_TEST_ALLOW_SCHEMA: 'true' }),
    ).toBe(false);
    expect(() => new KnowledgeProductionDatabase({})).toThrow();
    expect(() =>
      knowledgeDatabaseEnabled({
        KNOWLEDGE_TEST_ALLOW_SCHEMA: 'true',
        CITATION_TEST_DB_USER: 'other',
        CITATION_TEST_DB_PASSWORD: 'synthetic-placeholder',
      }),
    ).toThrow('Unsupported local test role');
  });
});
