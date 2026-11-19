import {
  DataSource,
  EntityManager,
  QueryFailedError,
  QueryRunner,
} from 'typeorm';
import type {
  TransactionContext,
  TrustedPrincipal,
} from '../src/common/application/security-context';
import {
  SourceDescriptor,
  SourceId,
  SourceOriginType,
} from '../src/modules/sources/domain';
import type { RegisterProtectedSource } from '../src/modules/sources/application/source-persistence.ports';
import type { SourceReadScope } from '../src/modules/sources/application/source-resolution.ports';
import { SourceResolver } from '../src/modules/sources/application/source-resolver';
import { ProtectedSourceEntity } from '../src/modules/sources/infrastructure/persistence/source.entity';
import { ProtectedSources1795110000000 } from '../src/modules/sources/infrastructure/persistence/protected-source.migration';
import {
  TypeOrmProtectedSourceReader,
  TypeOrmProtectedSourceWriter,
} from '../src/modules/sources/infrastructure/persistence/typeorm-protected-source';

const sourceId = SourceId.from('synthetic::protected/source');
const input = (): RegisterProtectedSource => ({
  sourceId,
  descriptor: SourceDescriptor.create({
    originType: SourceOriginType.Other,
    originContext: 'Synthetic protected context',
    title: 'Synthetic restricted title',
  }),
  reason: 'Synthetic registration',
});

function fixture() {
  const transaction = Object.freeze({}) as TransactionContext;
  const actor = Object.freeze({}) as TrustedPrincipal;
  const scope = Object.freeze({}) as SourceReadScope;
  const insert = jest.fn(async () => ({}));
  const manager = {
    queryRunner: { isTransactionActive: true },
    insert,
  } as unknown as EntityManager;
  const transactions = {
    manager: jest.fn((tx: TransactionContext) => {
      if (tx !== transaction) throw new Error('private transaction detail');
      return manager;
    }),
    deny: jest.fn(),
  };
  const authorizeForCommit = jest.fn(
    async (_id: SourceId, principal: TrustedPrincipal) => principal === actor,
  );
  const appendSourceRegistered = jest.fn(async () => {});
  const findOne = jest.fn(async () => ({
    id: sourceId.value,
    originType: SourceOriginType.Other,
    originContext: 'Synthetic protected context',
    title: null,
  }));
  const getRepository = jest.fn(() => ({ findOne }));
  const permitsDescriptor = jest.fn(
    async (_id: SourceId, handle: SourceReadScope) => handle === scope,
  );
  return {
    transaction,
    actor,
    scope,
    insert,
    manager,
    transactions,
    authorizeForCommit,
    appendSourceRegistered,
    findOne,
    getRepository,
    permitsDescriptor,
    writer: new TypeOrmProtectedSourceWriter(
      transactions,
      { authorizeForCommit },
      { appendSourceRegistered },
    ),
    reader: new TypeOrmProtectedSourceReader(
      { getRepository } as unknown as DataSource,
      { permitsDescriptor },
    ),
  };
}

describe('SRC-02 protected source persistence (synthetic unit seams)', () => {
  it('uses only the caller transaction, exact supplied identity, trusted policy and required audit', async () => {
    const f = fixture();
    await f.writer.insert(input(), f.actor, f.transaction);
    expect(f.insert).toHaveBeenCalledWith(ProtectedSourceEntity, {
      id: sourceId.value,
      originType: SourceOriginType.Other,
      originContext: 'Synthetic protected context',
      title: 'Synthetic restricted title',
    });
    expect(f.authorizeForCommit).toHaveBeenCalledWith(
      sourceId,
      f.actor,
      f.transaction,
    );
    expect(f.appendSourceRegistered).toHaveBeenCalledWith({
      sourceId,
      actor: f.actor,
      transaction: f.transaction,
      reason: 'Synthetic registration',
    });
    expect(f.authorizeForCommit.mock.invocationCallOrder[0]).toBeLessThan(
      f.insert.mock.invocationCallOrder[0],
    );
    expect(f.insert.mock.invocationCallOrder[0]).toBeLessThan(
      f.appendSourceRegistered.mock.invocationCallOrder[0],
    );
  });

  it('refuses missing audit before SQL and marks the whole unit denied', async () => {
    const f = fixture();
    const writer = new TypeOrmProtectedSourceWriter(f.transactions, {
      authorizeForCommit: f.authorizeForCommit,
    });
    await expect(
      writer.insert(input(), f.actor, f.transaction),
    ).rejects.toMatchObject({ code: 'unavailable' });
    expect(f.insert).not.toHaveBeenCalled();
    expect(f.transactions.deny).toHaveBeenCalledWith(f.transaction);
  });

  it('denies forged actor and inactive/foreign transaction handles without inserting', async () => {
    const f = fixture();
    await expect(
      f.writer.insert(input(), {} as TrustedPrincipal, f.transaction),
    ).rejects.toMatchObject({ code: 'denied' });
    await expect(
      f.writer.insert(input(), f.actor, {} as TransactionContext),
    ).rejects.toMatchObject({ code: 'unavailable' });
    Object.defineProperty(f.manager.queryRunner, 'isTransactionActive', {
      value: false,
    });
    await expect(
      f.writer.insert(input(), f.actor, f.transaction),
    ).rejects.toMatchObject({ code: 'unavailable' });
    expect(f.insert).not.toHaveBeenCalled();
  });

  it.each([
    null,
    {},
    { ...input(), reason: ' ' },
    { ...input(), privateContact: 'SECRET' },
    { ...input(), sourceId: { value: 'forged' } },
  ])('rejects invalid registration %p without SQL', async (value) => {
    const f = fixture();
    await expect(
      f.writer.insert(value as RegisterProtectedSource, f.actor, f.transaction),
    ).rejects.toMatchObject({ code: 'invalid-input' });
    expect(f.insert).not.toHaveBeenCalled();
    expect(f.transactions.deny).toHaveBeenCalled();
  });

  it('rejects accessors and captures descriptor values once without trusting Proxy get', async () => {
    const f = fixture();
    const getter = jest.fn(() => sourceId);
    const hostile = Object.defineProperty({ ...input() }, 'sourceId', {
      get: getter,
    });
    await expect(
      f.writer.insert(hostile, f.actor, f.transaction),
    ).rejects.toMatchObject({ code: 'invalid-input' });
    expect(getter).not.toHaveBeenCalled();
    const get = jest.fn(() => ({ mutable: true }));
    await f.writer.insert(
      { ...input(), descriptor: new Proxy(input().descriptor, { get }) },
      f.actor,
      f.transaction,
    );
    expect(get).not.toHaveBeenCalled();
  });

  it.each(['policy', 'insert', 'audit'])(
    'poisons caught %s failure and never exposes underlying private errors',
    async (failure) => {
      const f = fixture();
      const error = new Error('SQL / private contact / credential');
      if (failure === 'policy') f.authorizeForCommit.mockRejectedValue(error);
      if (failure === 'insert') f.insert.mockRejectedValue(error);
      if (failure === 'audit')
        f.appendSourceRegistered.mockRejectedValue(error);
      await expect(
        f.writer.insert(input(), f.actor, f.transaction),
      ).rejects.toMatchObject({
        code: 'unavailable',
        message: 'Protected source persistence: unavailable.',
      });
      expect(f.transactions.deny).toHaveBeenCalledWith(f.transaction);
    },
  );

  it('maps duplicate identity to conflict without overwriting or leaking query parameters', async () => {
    const f = fixture();
    f.insert.mockRejectedValue(
      new QueryFailedError('secret SQL', ['private'], {
        code: '23505',
        constraint: 'pk_information_source',
      } as unknown as Error),
    );
    await expect(
      f.writer.insert(input(), f.actor, f.transaction),
    ).rejects.toMatchObject({
      code: 'conflict',
      message: 'Protected source persistence: conflict.',
    });
    expect(f.appendSourceRegistered).not.toHaveBeenCalled();
  });

  it('denies unrecognized read scope before repository access, including forged IDs', async () => {
    const f = fixture();
    expect(await f.reader.findById(sourceId, {} as SourceReadScope)).toEqual({
      status: 'denied',
    });
    expect(
      await f.reader.findById({ value: 'forged' } as SourceId, f.scope),
    ).toEqual({ status: 'denied' });
    expect(f.getRepository).not.toHaveBeenCalled();
  });

  it('reads only the exact permitted descriptor and rechecks scope before return', async () => {
    const f = fixture();
    const result = await f.reader.findById(sourceId, f.scope);
    expect(result).toEqual({
      status: 'found',
      source: {
        sourceId,
        descriptor: SourceDescriptor.create({
          originType: SourceOriginType.Other,
          originContext: 'Synthetic protected context',
        }),
      },
    });
    expect(Object.isFrozen(result)).toBe(true);
    expect(f.findOne).toHaveBeenCalledWith({
      where: { id: sourceId.value },
      select: { id: true, originType: true, originContext: true, title: true },
    });
    expect(f.permitsDescriptor).toHaveBeenCalledTimes(2);
  });

  it('conceals revocation and missing records without fabricating a source', async () => {
    const f = fixture();
    f.permitsDescriptor
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);
    expect(await f.reader.findById(sourceId, f.scope)).toEqual({
      status: 'denied',
    });
    f.findOne.mockResolvedValue(null as never);
    expect(await f.reader.findById(sourceId, f.scope)).toEqual({
      status: 'missing',
    });
    expect(f.insert).not.toHaveBeenCalled();
  });

  it.each(['throw', 'wrong-id', 'bad-origin', 'extra-field'])(
    'fails safely on %s reader dependency response',
    async (fault) => {
      const f = fixture();
      if (fault === 'throw')
        f.findOne.mockRejectedValue(new Error('private source detail'));
      else
        f.findOne.mockResolvedValue({
          id: fault === 'wrong-id' ? 'wrong' : sourceId.value,
          originType:
            fault === 'bad-origin' ? 'invalid' : SourceOriginType.Other,
          originContext: 'synthetic',
          title: null,
          ...(fault === 'extra-field' ? { privateContact: 'SECRET' } : {}),
        } as never);
      expect(await f.reader.findById(sourceId, f.scope)).toEqual({
        status: 'unavailable',
      });
    },
  );

  it('retains SourceResolver disclosure: protected descriptor never becomes a public payload', async () => {
    const f = fixture();
    const resolver = new SourceResolver(
      {
        authorize: async () => ({ status: 'allowed', scope: f.scope }),
        disclose: async (result) =>
          result.status === 'found'
            ? { status: 'found', source: { sourceId: result.source.sourceId } }
            : result,
      },
      f.reader,
    );
    expect(
      await resolver.resolve({ kind: 'reference', sourceId }, {} as never),
    ).toEqual({ status: 'found', source: { sourceId } });
  });

  it('excludes all descriptor metadata from default TypeORM selection', () => {
    for (const field of ['originType', 'originContext', 'title'] as const)
      expect(ProtectedSourceEntity.options.columns[field]?.select).toBe(false);
  });

  it.each(['up', 'down'] as const)(
    'refuses migration %s without a transaction',
    async (method) => {
      const runner = { isTransactionActive: false, query: jest.fn() };
      await expect(
        new ProtectedSources1795110000000()[method](
          runner as unknown as QueryRunner,
        ),
      ).rejects.toThrow('requires a transaction');
      expect(runner.query).not.toHaveBeenCalled();
    },
  );
});
