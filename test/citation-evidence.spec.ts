import type {
  TransactionContext,
  TrustedExecutionContext,
  TrustedPrincipal,
} from '../src/common/application/security-context';
import { KnowledgeClaimId } from '../src/modules/knowledge/domain';
import { PopulationObservationId } from '../src/modules/population/domain';
import { VillageId } from '../src/modules/village/domain';
import { SourceId } from '../src/modules/sources/domain';
import type { EvidenceEvent } from '../src/modules/sources/domain';
import { AppendCitationEvidence } from '../src/modules/sources/application/append-citation-evidence';
import { EvidenceAppendFailure } from '../src/modules/sources/application/citation-evidence.ports';
import type {
  AppendKnowledgeEvidence,
  AppendPopulationEvidence,
  CitationEvidenceDependencies,
  EvidenceHeadRead,
} from '../src/modules/sources/application/citation-evidence.ports';
import {
  evidenceHead,
  nextEvidenceVersion,
} from '../src/modules/sources/application/evidence-head';

const villageId = VillageId.from('synthetic::village');
const claimId = KnowledgeClaimId.from('synthetic::claim');
const observationId = PopulationObservationId.from('synthetic::observation');
const sourceId = SourceId.from('synthetic::source');
const common = () => ({
  villageId,
  sourceId,
  expectedRevision: 2,
  expectedEvidenceVersion: 0,
  reason: 'Synthetic supplemental evidence',
  locator: 'Synthetic protected locator',
});
const knowledge = (): AppendKnowledgeEvidence => ({ ...common(), claimId });
const population = (): AppendPopulationEvidence => ({
  ...common(),
  observationId,
});

function fixture() {
  const context = Object.freeze({}) as TrustedExecutionContext;
  const principal = Object.freeze({}) as TrustedPrincipal;
  const transaction = Object.freeze({}) as TransactionContext;
  const resolve = jest.fn(async (supplied: TrustedExecutionContext) =>
    supplied === context
      ? { status: 'resolved' as const, principal, actorRef: 'synthetic::actor' }
      : { status: 'denied' as const },
  );
  const authorizeForCommit = jest.fn(async () => true);
  const mayCite = jest.fn(async () => true);
  const currentKnowledge = jest.fn(async (): Promise<EvidenceHeadRead> => ({
    status: 'found',
    head: { meaningRevision: 2, evidenceVersion: 0 },
  }));
  const currentPopulation = jest.fn(async (): Promise<EvidenceHeadRead> => ({
    status: 'found',
    head: { meaningRevision: 2, evidenceVersion: 0 },
  }));
  const appendKnowledge = jest.fn(async () => true);
  const appendPopulation = jest.fn(async () => true);
  const auditKnowledge = jest.fn(async () => {});
  const auditPopulation = jest.fn(async () => {});
  const deny = jest.fn();
  const run = jest.fn(
    async <T>(callback: (tx: TransactionContext) => Promise<T>) =>
      callback(transaction),
  );
  const next = jest.fn(() => 'synthetic::event');
  const now = jest.fn(() => '2026-11-19T12:00:00.000Z');
  const deps: CitationEvidenceDependencies = {
    identity: { resolve },
    policy: { authorizeForCommit, mayCite },
    work: {
      run: async <T>(callback: (tx: TransactionContext) => Promise<T>) =>
        (await run(callback)) as T,
      deny,
    },
    knowledge: { current: currentKnowledge, append: appendKnowledge },
    population: { current: currentPopulation, append: appendPopulation },
    audit: {
      appendKnowledge: auditKnowledge,
      appendPopulation: auditPopulation,
    },
    eventIds: { next },
    clock: { now },
  };
  return {
    deps,
    service: new AppendCitationEvidence(deps),
    context,
    principal,
    transaction,
    resolve,
    authorizeForCommit,
    mayCite,
    currentKnowledge,
    currentPopulation,
    appendKnowledge,
    appendPopulation,
    auditKnowledge,
    auditPopulation,
    deny,
    run,
    next,
    now,
  };
}

describe('PROPOSED Citation Evidence Foundation (synthetic)', () => {
  it('does not expose forged failure codes or invoke error-code getters', async () => {
    const f = fixture();
    const forged = new EvidenceAppendFailure('denied');
    Object.assign(forged, { code: 'private source information' });
    f.currentKnowledge.mockRejectedValue(forged);
    expect(await f.service.appendKnowledge(knowledge(), f.context)).toEqual({
      status: 'unavailable',
    });
    const getter = jest.fn(() => 'private');
    const accessor = Object.defineProperty(
      new EvidenceAppendFailure('denied'),
      'code',
      { get: getter },
    );
    f.currentKnowledge.mockRejectedValue(accessor);
    expect(await f.service.appendKnowledge(knowledge(), f.context)).toEqual({
      status: 'unavailable',
    });
    expect(getter).not.toHaveBeenCalled();
  });
  it.each(['knowledge', 'population'] as const)(
    'appends exact-revision %s evidence with trusted attribution and same-unit mandatory audit',
    async (kind) => {
      const f = fixture();
      const result =
        kind === 'knowledge'
          ? await f.service.appendKnowledge(knowledge(), f.context)
          : await f.service.appendPopulation(population(), f.context);
      expect(result).toEqual({
        status: 'appended',
        eventId: 'synthetic::event',
        meaningRevision: 2,
        evidenceVersion: 1,
        recordedAt: '2026-11-19T12:00:00.000Z',
      });
      const audit = kind === 'knowledge' ? f.auditKnowledge : f.auditPopulation;
      const append =
        kind === 'knowledge' ? f.appendKnowledge : f.appendPopulation;
      const call = (
        append.mock.calls as unknown as [
          unknown,
          unknown,
          EvidenceEvent,
          TransactionContext,
        ][]
      )[0];
      const event = call[2];
      expect(event.citation.target).toEqual({
        kind:
          kind === 'knowledge' ? 'knowledge-claim' : 'population-observation',
        subjectId: kind === 'knowledge' ? claimId.value : observationId.value,
        meaningRevision: 2,
      });
      expect(event.actorRef).toBe('synthetic::actor');
      expect(event.reason).toBe(common().reason);
      expect(Object.isFrozen(event)).toBe(true);
      expect(Object.isFrozen(event.citation)).toBe(true);
      expect(call[3]).toBe(f.transaction);
      expect(audit).toHaveBeenCalledWith(
        call[0],
        event,
        f.principal,
        f.transaction,
      );
      expect(f.authorizeForCommit.mock.invocationCallOrder[0]).toBeLessThan(
        append.mock.invocationCallOrder[0],
      );
      expect(append.mock.invocationCallOrder[0]).toBeLessThan(
        audit.mock.invocationCallOrder[0],
      );
      expect(JSON.stringify(result)).not.toContain('locator');
      expect(JSON.stringify(result)).not.toContain('actor');
      expect(JSON.stringify(result)).not.toContain(sourceId.value);
      expect(Object.isFrozen(result)).toBe(true);
      expect(
        kind === 'knowledge' ? f.appendPopulation : f.appendKnowledge,
      ).not.toHaveBeenCalled();
    },
  );

  it('requires both heads, including a stale meaning with unchanged evidence', async () => {
    for (const head of [
      { meaningRevision: 3, evidenceVersion: 0 },
      { meaningRevision: 2, evidenceVersion: 1 },
    ]) {
      const f = fixture();
      f.currentKnowledge.mockResolvedValue({ status: 'found', head });
      expect(await f.service.appendKnowledge(knowledge(), f.context)).toEqual({
        status: 'conflict',
      });
      expect(f.appendKnowledge).not.toHaveBeenCalled();
      expect(f.next).not.toHaveBeenCalled();
      expect(f.deny).toHaveBeenCalledWith(f.transaction);
    }
  });

  it('handles a CAS conflict after reading heads without retry or audit', async () => {
    const f = fixture();
    f.appendKnowledge.mockResolvedValue(false);
    expect(await f.service.appendKnowledge(knowledge(), f.context)).toEqual({
      status: 'conflict',
    });
    expect(f.appendKnowledge).toHaveBeenCalledTimes(1);
    expect(f.auditKnowledge).not.toHaveBeenCalled();
    expect(f.deny).toHaveBeenCalled();
  });

  it('permits the last safe evidence number and refuses overflow without changing meaning', async () => {
    const f = fixture();
    f.currentKnowledge.mockResolvedValue({
      status: 'found',
      head: {
        meaningRevision: 2,
        evidenceVersion: Number.MAX_SAFE_INTEGER - 1,
      },
    });
    const result = await f.service.appendKnowledge(
      { ...knowledge(), expectedEvidenceVersion: Number.MAX_SAFE_INTEGER - 1 },
      f.context,
    );
    expect(result).toMatchObject({
      status: 'appended',
      meaningRevision: 2,
      evidenceVersion: Number.MAX_SAFE_INTEGER,
    });
    f.currentKnowledge.mockResolvedValue({
      status: 'found',
      head: { meaningRevision: 2, evidenceVersion: Number.MAX_SAFE_INTEGER },
    });
    f.appendKnowledge.mockClear();
    f.auditKnowledge.mockClear();
    expect(
      await f.service.appendKnowledge(
        { ...knowledge(), expectedEvidenceVersion: Number.MAX_SAFE_INTEGER },
        f.context,
      ),
    ).toEqual({ status: 'version-exhausted' });
    expect(f.appendKnowledge).not.toHaveBeenCalled();
    expect(f.auditKnowledge).not.toHaveBeenCalled();
  });

  it.each(['audit', 'knowledge', 'population'] as const)(
    'fails closed with missing %s dependency',
    async (missing) => {
      const f = fixture();
      const service = new AppendCitationEvidence({
        ...f.deps,
        [missing]: undefined,
      });
      const result =
        missing === 'population'
          ? await service.appendPopulation(population(), f.context)
          : await service.appendKnowledge(knowledge(), f.context);
      expect(result).toEqual({ status: 'unavailable' });
      expect(f.run).not.toHaveBeenCalled();
    },
  );

  it('rejects forged identity contexts and unavailable identity without accessing protected targets', async () => {
    const f = fixture();
    expect(
      await f.service.appendKnowledge(knowledge(), {
        actorId: 'owner',
        roles: ['Admin'],
      } as unknown as TrustedExecutionContext),
    ).toEqual({ status: 'denied' });
    f.resolve.mockResolvedValue({ status: 'unavailable' } as never);
    expect(await f.service.appendKnowledge(knowledge(), f.context)).toEqual({
      status: 'unavailable',
    });
    expect(f.run).not.toHaveBeenCalled();
    expect(f.currentKnowledge).not.toHaveBeenCalled();
  });

  it.each(['authorization', 'source'] as const)(
    'denies failed %s before reading heads or writing',
    async (denied) => {
      const f = fixture();
      (denied === 'authorization'
        ? f.authorizeForCommit
        : f.mayCite
      ).mockResolvedValue(false);
      expect(await f.service.appendKnowledge(knowledge(), f.context)).toEqual({
        status: 'denied',
      });
      expect(f.currentKnowledge).not.toHaveBeenCalled();
      expect(f.appendKnowledge).not.toHaveBeenCalled();
      expect(f.deny).toHaveBeenCalledWith(f.transaction);
    },
  );

  it.each(['missing', 'denied', 'unavailable'] as const)(
    'returns bounded %s from a protected typed host',
    async (status) => {
      const f = fixture();
      f.currentKnowledge.mockResolvedValue({ status });
      expect(await f.service.appendKnowledge(knowledge(), f.context)).toEqual({
        status,
      });
      expect(f.appendKnowledge).not.toHaveBeenCalled();
    },
  );

  it.each([
    null,
    undefined,
    [],
    {},
    { ...knowledge(), actorRef: 'forged' },
    { ...knowledge(), verified: true },
    { ...knowledge(), observationId },
    { ...knowledge(), expectedRevision: 0 },
    { ...knowledge(), expectedRevision: 1.5 },
    { ...knowledge(), expectedEvidenceVersion: -1 },
    { ...knowledge(), expectedEvidenceVersion: Number.MAX_SAFE_INTEGER + 1 },
    { ...knowledge(), sourceId: { value: sourceId.value } },
    { ...knowledge(), locator: '' },
    { ...knowledge(), reason: ' ' },
  ])(
    'rejects invalid/authority-injecting intent %p before dependencies',
    async (input) => {
      const f = fixture();
      expect(
        await f.service.appendKnowledge(
          input as AppendKnowledgeEvidence,
          f.context,
        ),
      ).toEqual({ status: 'invalid-intent' });
      expect(f.resolve).not.toHaveBeenCalled();
      expect(f.run).not.toHaveBeenCalled();
    },
  );

  it('keeps typed identity kinds separate, rejecting forged/proxied values', async () => {
    const f = fixture();
    for (const value of [
      observationId,
      new Proxy(claimId, {}),
      Object.assign(Object.create(KnowledgeClaimId.prototype), {
        value: claimId.value,
      }),
    ])
      expect(
        await f.service.appendKnowledge(
          { ...knowledge(), claimId: value as KnowledgeClaimId },
          f.context,
        ),
      ).toEqual({ status: 'invalid-intent' });
    expect(
      await f.service.appendPopulation(
        {
          ...population(),
          observationId: claimId as unknown as PopulationObservationId,
        },
        f.context,
      ),
    ).toEqual({ status: 'invalid-intent' });
  });

  it('does not invoke getters or repeating Proxy gets and contains hostile/revoked inputs', async () => {
    const f = fixture();
    const getter = jest.fn(() => claimId);
    const accessor = Object.defineProperty(knowledge(), 'claimId', {
      get: getter,
    });
    const revoked = Proxy.revocable({}, {});
    revoked.revoke();
    const throwing = new Proxy(
      {},
      {
        ownKeys() {
          throw new Error('private');
        },
      },
    );
    for (const input of [accessor, revoked.proxy, throwing])
      expect(
        await f.service.appendKnowledge(
          input as AppendKnowledgeEvidence,
          f.context,
        ),
      ).toEqual({ status: 'invalid-intent' });
    expect(getter).not.toHaveBeenCalled();
    const get = jest.fn(() => ({ private: true }));
    expect(
      await f.service.appendKnowledge(
        new Proxy(knowledge(), { get }),
        f.context,
      ),
    ).toMatchObject({ status: 'appended' });
    expect(get).not.toHaveBeenCalled();
  });

  it('snapshots input before awaiting trusted identity', async () => {
    const f = fixture();
    const input = { ...knowledge() };
    f.resolve.mockImplementationOnce(async () => {
      input.locator = 'mutated';
      input.expectedRevision = 9;
      return {
        status: 'resolved',
        principal: f.principal,
        actorRef: 'synthetic::actor',
      };
    });
    expect(await f.service.appendKnowledge(input, f.context)).toMatchObject({
      status: 'appended',
      meaningRevision: 2,
    });
    const event = (
      f.appendKnowledge.mock.calls as unknown as [
        unknown,
        unknown,
        EvidenceEvent,
      ][]
    )[0][2];
    expect(event.citation.locator).toBe(common().locator);
  });

  it.each([
    null,
    {},
    { status: 'found', head: { meaningRevision: 2, evidenceVersion: -1 } },
    {
      status: 'found',
      head: { meaningRevision: 2, evidenceVersion: 0, private: 'hidden' },
    },
    { status: 'missing', head: {} },
    {
      status: 'found',
      head: { meaningRevision: 2, evidenceVersion: 0 },
      sourceContact: 'private',
    },
  ])('contains malformed host head %p', async (response) => {
    const f = fixture();
    f.currentKnowledge.mockResolvedValue(response as EvidenceHeadRead);
    expect(await f.service.appendKnowledge(knowledge(), f.context)).toEqual({
      status: 'unavailable',
    });
    expect(f.appendKnowledge).not.toHaveBeenCalled();
    expect(f.deny).toHaveBeenCalled();
  });

  it.each([
    'identity',
    'policy',
    'source',
    'current',
    'append',
    'audit',
    'id',
    'clock',
  ] as const)(
    'conceals thrown %s errors and poisons active writes',
    async (dependency) => {
      const f = fixture();
      const error = new Error('private source / SQL / credential');
      if (dependency === 'identity') f.resolve.mockRejectedValue(error);
      if (dependency === 'policy')
        f.authorizeForCommit.mockRejectedValue(error);
      if (dependency === 'source') f.mayCite.mockRejectedValue(error);
      if (dependency === 'current') f.currentKnowledge.mockRejectedValue(error);
      if (dependency === 'append') f.appendKnowledge.mockRejectedValue(error);
      if (dependency === 'audit') f.auditKnowledge.mockRejectedValue(error);
      if (dependency === 'id')
        f.next.mockImplementation(() => {
          throw error;
        });
      if (dependency === 'clock')
        f.now.mockImplementation(() => {
          throw error;
        });
      expect(await f.service.appendKnowledge(knowledge(), f.context)).toEqual({
        status: 'unavailable',
      });
      if (dependency !== 'identity')
        expect(f.deny).toHaveBeenCalledWith(f.transaction);
    },
  );

  it.each(['bad-clock', 'bad-id', 'malformed-append'] as const)(
    'contains %s dependency values',
    async (fault) => {
      const f = fixture();
      if (fault === 'bad-clock') f.now.mockReturnValue('not a server time');
      if (fault === 'bad-id') f.next.mockReturnValue(' ');
      if (fault === 'malformed-append')
        f.appendKnowledge.mockResolvedValue('yes' as never);
      expect(await f.service.appendKnowledge(knowledge(), f.context)).toEqual({
        status: 'unavailable',
      });
      expect(f.auditKnowledge).not.toHaveBeenCalled();
      expect(f.deny).toHaveBeenCalled();
    },
  );

  it('does not expose success until the outer unit actually commits', async () => {
    const f = fixture();
    let release!: () => void;
    const commit = new Promise<void>((resolve) => {
      release = resolve;
    });
    f.run.mockImplementation(async (callback) => {
      const result = await callback(f.transaction);
      await commit;
      return result;
    });
    let completed = false;
    const result = f.service
      .appendKnowledge(knowledge(), f.context)
      .then((value) => {
        completed = true;
        return value;
      });
    for (let turn = 0; turn < 20; turn++) await Promise.resolve();
    expect(f.auditKnowledge).toHaveBeenCalled();
    expect(completed).toBe(false);
    release();
    expect(await result).toMatchObject({ status: 'appended' });
  });

  it('maps commit failure to unavailable, not a committed receipt', async () => {
    const f = fixture();
    f.run.mockImplementation(async (callback) => {
      await callback(f.transaction);
      throw new Error('private commit failure');
    });
    expect(await f.service.appendKnowledge(knowledge(), f.context)).toEqual({
      status: 'unavailable',
    });
  });
});

describe('PROPOSED evidence head structural foundation', () => {
  it('distinguishes empty head, event versions and meaning, without mutation', () => {
    const current = evidenceHead({ meaningRevision: 3, evidenceVersion: 0 });
    expect(Object.isFrozen(current)).toBe(true);
    expect(nextEvidenceVersion(current, current)).toBe(1);
    expect(current).toEqual({ meaningRevision: 3, evidenceVersion: 0 });
  });
  it.each([
    null,
    {},
    { meaningRevision: 0, evidenceVersion: 0 },
    { meaningRevision: 1, evidenceVersion: NaN },
    { meaningRevision: 1, evidenceVersion: 1.5 },
    { meaningRevision: 1, evidenceVersion: '0' },
  ])('rejects malformed head %p', (head) =>
    expect(() => evidenceHead(head)).toThrow(),
  );
});
