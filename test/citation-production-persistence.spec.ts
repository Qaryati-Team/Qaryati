import { EntityManager, QueryRunner, QueryFailedError } from 'typeorm';
import type {
  TransactionContext,
  TrustedPrincipal,
} from '../src/common/application/security-context';
import { TypeOrmCitationEvidenceRepository } from '../src/modules/sources/infrastructure/persistence/typeorm-citation-evidence.repository';
import { CitationEvidence1795340000000 } from '../src/modules/sources/infrastructure/persistence/citation-evidence.migration';
import { KnowledgeCitationEntity } from '../src/modules/sources/infrastructure/persistence/citation-evidence.entities';
import { DATABASE_MIGRATIONS } from '../src/database/database-options';
import {
  appendInput,
  knowledgeTarget,
  populationTarget,
  citationDatabaseEnabled,
  CitationProductionDatabase,
} from './support/citation-production-database';
import { SYNTHETIC_AUTHOR } from './support/knowledge-production-database';
import type { CitationAppendInput } from '../src/modules/sources/application/citation-persistence.ports';

function fixture() {
  const tx = Object.freeze({}) as TransactionContext,
    principal = Object.freeze({}) as TrustedPrincipal;
  const query = jest.fn<Promise<unknown>, [string, unknown[]?]>(async (sql) =>
    sql.startsWith('SELECT c.id') || sql.startsWith('SELECT id')
      ? [{ id: 'synthetic' }]
      : sql.startsWith('SELECT evidence_version')
        ? []
        : sql.startsWith('UPDATE')
          ? [[{}], 1]
          : [],
  );
  const insert = jest.fn<Promise<void>, [unknown, unknown]>(
    async () => undefined,
  );
  const manager = { query, insert, queryRunner: { isTransactionActive: true } };
  const work = {
    manager: jest.fn(() => manager as unknown as EntityManager),
    deny: jest.fn(),
    register: jest.fn(),
  };
  const guards = {
    authorize: jest.fn(async () => ({ actorId: SYNTHETIC_AUTHOR })),
    recheck: jest.fn(async () => true),
    participates: jest.fn(async () => true),
  };
  const audit = {
    appendKnowledge: jest.fn(async () => undefined),
    appendPopulation: jest.fn(async () => undefined),
  };
  return {
    tx,
    principal,
    query,
    insert,
    manager,
    work,
    guards,
    audit,
    repository: new TypeOrmCitationEvidenceRepository(work, guards, audit),
  };
}
describe('Production citation exact-target persistence boundaries', () => {
  it('authorizes before protected query and returns only provisional bounded evidence receipt', async () => {
    const f = fixture();
    const result = await f.repository.appendKnowledge(
      knowledgeTarget(),
      appendInput(),
      f.principal,
      f.tx,
    );
    expect(result).toEqual({
      eventId: 'synthetic:event/a',
      evidenceVersion: 1,
    });
    expect(Object.isFrozen(result)).toBe(true);
    expect(f.guards.authorize.mock.invocationCallOrder[0]).toBeLessThan(
      f.query.mock.invocationCallOrder[0],
    );
    expect(f.insert).toHaveBeenCalledWith(
      KnowledgeCitationEntity,
      expect.objectContaining({
        meaningRevision: '7',
        evidenceVersion: '1',
        actorId: SYNTHETIC_AUTHOR,
      }),
    );
    expect(f.audit.appendKnowledge).toHaveBeenCalledTimes(1);
    expect(f.work.register).toHaveBeenCalledWith(f.tx, expect.any(Function));
  });
  it('stores Population identity without a fabricated meaning revision', async () => {
    const f = fixture();
    await f.repository.appendPopulation(
      populationTarget(),
      appendInput(),
      f.principal,
      f.tx,
    );
    expect(f.insert.mock.calls[0][1]).toEqual(
      expect.objectContaining({ observationId: 'synthetic:observation' }),
    );
    expect(f.insert.mock.calls[0][1]).not.toHaveProperty('meaningRevision');
    expect(f.audit.appendPopulation).toHaveBeenCalledTimes(1);
  });
  it('fails closed without guards or required audit before querying', async () => {
    const f = fixture();
    for (const repo of [
      new TypeOrmCitationEvidenceRepository(f.work),
      new TypeOrmCitationEvidenceRepository(f.work, f.guards),
    ])
      await expect(
        repo.appendKnowledge(
          knowledgeTarget(),
          appendInput(),
          f.principal,
          f.tx,
        ),
      ).rejects.toMatchObject({ code: 'unavailable' });
    expect(f.query).not.toHaveBeenCalled();
  });
  it.each([
    null,
    {},
    [],
    { ...appendInput(), reason: '' },
    { ...appendInput(), actorId: SYNTHETIC_AUTHOR },
    { ...appendInput(), expectedEvidenceVersion: -1 },
    { ...appendInput(), expectedEvidenceVersion: 0.1 },
    { ...appendInput(), expectedEvidenceVersion: Infinity },
    { ...appendInput(), sourceId: { value: 'forged' } },
  ])('rejects invalid or authority-bearing input %#', async (value) => {
    const f = fixture();
    await expect(
      f.repository.appendKnowledge(
        knowledgeTarget(),
        value as CitationAppendInput,
        f.principal,
        f.tx,
      ),
    ).rejects.toMatchObject({ code: 'invalid' });
    expect(f.query).not.toHaveBeenCalled();
    expect(f.work.deny).toHaveBeenCalled();
  });
  it('rejects exhausted safe head without writes', async () => {
    const f = fixture();
    await expect(
      f.repository.appendKnowledge(
        knowledgeTarget(),
        appendInput('id', Number.MAX_SAFE_INTEGER),
        f.principal,
        f.tx,
      ),
    ).rejects.toMatchObject({ code: 'conflict' });
    expect(f.query).not.toHaveBeenCalled();
  });
  it('rejects accessor fields without invocation and retains each Proxy value once', async () => {
    const f = fixture(),
      getter = jest.fn();
    const hostile = Object.defineProperty(appendInput(), 'reason', {
      get: getter,
    });
    await expect(
      f.repository.appendKnowledge(
        knowledgeTarget(),
        hostile,
        f.principal,
        f.tx,
      ),
    ).rejects.toMatchObject({ code: 'invalid' });
    expect(getter).not.toHaveBeenCalled();
    let reads = 0;
    const proxy = new Proxy(appendInput(), {
      getOwnPropertyDescriptor(t, k) {
        if (k === 'reason')
          return {
            configurable: true,
            enumerable: true,
            value: ++reads === 1 ? 'Captured synthetic context' : '',
          };
        return Object.getOwnPropertyDescriptor(t, k);
      },
    });
    await f.repository.appendKnowledge(
      knowledgeTarget(),
      proxy,
      f.principal,
      f.tx,
    );
    expect(reads).toBe(1);
  });
  it('conceals hostile Proxy and dependency error messages', async () => {
    const f = fixture();
    await expect(
      f.repository.appendKnowledge(
        knowledgeTarget(),
        new Proxy(appendInput(), {
          ownKeys() {
            throw new Error('private');
          },
        }),
        f.principal,
        f.tx,
      ),
    ).rejects.toThrow('Citation persistence: invalid.');
    f.guards.authorize.mockRejectedValue(new Error('private source'));
    await expect(
      f.repository.appendKnowledge(
        knowledgeTarget(),
        appendInput(),
        f.principal,
        f.tx,
      ),
    ).rejects.toThrow('Citation persistence: unavailable.');
  });
  it('denies unauthorized source before protected target lookup', async () => {
    const f = fixture();
    f.guards.authorize.mockResolvedValue(undefined as never);
    await expect(
      f.repository.appendKnowledge(
        knowledgeTarget(),
        appendInput(),
        f.principal,
        f.tx,
      ),
    ).rejects.toMatchObject({ code: 'denied' });
    expect(f.query).not.toHaveBeenCalled();
  });
  it.each(['participation', 'recheck'] as const)(
    'fails closed on %s',
    async (phase) => {
      const f = fixture();
      if (phase === 'participation')
        f.guards.participates.mockResolvedValue(false);
      else f.guards.recheck.mockResolvedValue(false);
      await expect(
        f.repository.appendKnowledge(
          knowledgeTarget(),
          appendInput(),
          f.principal,
          f.tx,
        ),
      ).rejects.toThrow();
      expect(f.query).not.toHaveBeenCalled();
    },
  );
  it('rejects stale evidence heads without retry', async () => {
    const f = fixture();
    f.query.mockImplementation(async (sql) =>
      sql.startsWith('SELECT evidence_version')
        ? [{ evidence_version: '2' }]
        : [{ id: 'synthetic' }],
    );
    await expect(
      f.repository.appendKnowledge(
        knowledgeTarget(),
        appendInput(),
        f.principal,
        f.tx,
      ),
    ).rejects.toMatchObject({ code: 'conflict' });
    expect(f.insert).not.toHaveBeenCalled();
  });
  it('maps duplicate constraint conflict and poisons the whole unit', async () => {
    const f = fixture();
    f.insert.mockRejectedValue(
      new QueryFailedError(
        'synthetic',
        [],
        Object.assign(new Error('private'), { code: '23505' }),
      ),
    );
    await expect(
      f.repository.appendKnowledge(
        knowledgeTarget(),
        appendInput(),
        f.principal,
        f.tx,
      ),
    ).rejects.toMatchObject({ code: 'conflict' });
    expect(f.work.deny).toHaveBeenCalledWith(f.tx);
    expect(f.audit.appendKnowledge).not.toHaveBeenCalled();
  });
  it('poisons after audit failure rather than returning a receipt', async () => {
    const f = fixture();
    f.audit.appendKnowledge.mockRejectedValue(new Error('private audit'));
    await expect(
      f.repository.appendKnowledge(
        knowledgeTarget(),
        appendInput(),
        f.principal,
        f.tx,
      ),
    ).rejects.toMatchObject({ code: 'unavailable' });
    expect(f.work.deny).toHaveBeenCalled();
  });
  it('conceals a hostile dependency Error code accessor', async () => {
    const f = fixture();
    const error = Object.create(Error.prototype);
    Object.defineProperty(error, 'message', {
      get() {
        throw new Error('private');
      },
    });
    Object.setPrototypeOf(
      error,
      new Proxy(Error.prototype, {
        getPrototypeOf() {
          throw new Error('private');
        },
      }),
    );
    f.guards.authorize.mockRejectedValue(error);
    await expect(
      f.repository.appendKnowledge(
        knowledgeTarget(),
        appendInput(),
        f.principal,
        f.tx,
      ),
    ).rejects.toThrow('Citation persistence: unavailable.');
  });
  it('does not return provisional success when Audit leaves SQL transaction aborted', async () => {
    const f = fixture();
    f.audit.appendKnowledge.mockImplementation(async () => {
      f.query.mockRejectedValue(new Error('aborted private SQL'));
    });
    await expect(
      f.repository.appendKnowledge(
        knowledgeTarget(),
        appendInput(),
        f.principal,
        f.tx,
      ),
    ).rejects.toMatchObject({ code: 'unavailable' });
    expect(f.work.deny).toHaveBeenCalled();
  });
  it('rejects inactive/foreign handles without reads', async () => {
    const f = fixture();
    f.manager.queryRunner.isTransactionActive = false;
    await expect(
      f.repository.appendKnowledge(
        knowledgeTarget(),
        appendInput(),
        f.principal,
        f.tx,
      ),
    ).rejects.toThrow();
    f.work.manager.mockImplementation(() => {
      throw new Error('foreign');
    });
    await expect(
      f.repository.appendKnowledge(
        knowledgeTarget(),
        appendInput(),
        f.principal,
        f.tx,
      ),
    ).rejects.toThrow();
    expect(f.query).not.toHaveBeenCalled();
  });
  it.each(['up', 'down'] as const)(
    'requires an explicit transaction for migration %s',
    async (action) => {
      await expect(
        new CitationEvidence1795340000000()[action]({
          isTransactionActive: false,
        } as QueryRunner),
      ).rejects.toThrow('requires a transaction');
    },
  );
  it('keeps migrations unregistered and protected fields non-default-select', () => {
    expect(DATABASE_MIGRATIONS).not.toContain(CitationEvidence1795340000000);
    expect(KnowledgeCitationEntity.options.columns.locator?.select).toBe(false);
    expect(citationDatabaseEnabled({})).toBe(false);
    expect(() => new CitationProductionDatabase({})).toThrow();
    expect(() =>
      citationDatabaseEnabled({
        CITATION_TEST_ALLOW_SCHEMA: 'true',
        CITATION_TEST_DB_USER: 'other',
        CITATION_TEST_DB_PASSWORD: 'synthetic-placeholder',
      }),
    ).toThrow();
  });
});
