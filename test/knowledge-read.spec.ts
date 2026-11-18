import type { TrustedExecutionContext } from '../src/common/application/security-context';
import { VillageId } from '../src/modules/village/domain';
import {
  KnowledgeClaimId,
  KnowledgeRevision,
  KnowledgeStatement,
} from '../src/modules/knowledge/domain';
import { KnowledgeReader } from '../src/modules/knowledge/application/knowledge-reader';
import type {
  KnowledgeReadAuthorization,
  KnowledgeReadIntent,
  KnowledgeReadResult,
  KnowledgeReadScope,
  KnowledgeRecordResult,
} from '../src/modules/knowledge/application/knowledge-read.ports';

const villageId = VillageId.from('synthetic::village/alpha');
const otherVillage = VillageId.from('synthetic::village/beta');
const claimId = KnowledgeClaimId.from('synthetic::claim/alpha');
const otherClaim = KnowledgeClaimId.from('synthetic::claim/beta');
const statement = KnowledgeStatement.from('Synthetic protected meaning');
const intent = (): KnowledgeReadIntent => ({ villageId, claimId });
const revision = (meaningRevision = 2) =>
  KnowledgeRevision.create({ claimId, meaningRevision, statement });
const found = (): KnowledgeRecordResult => ({
  status: 'found',
  villageId,
  revision: revision(),
});
const summary = (meaningRevision = 2): KnowledgeReadResult => ({
  status: 'found',
  claim: { claimId, meaningRevision },
});

/** Synthetic trusted boundary/read-view doubles only. No real grants, public
 * classification, association cardinality or historical adequacy is asserted.
 */
function fixture() {
  const context = Object.freeze({}) as TrustedExecutionContext;
  const scope = Object.freeze({}) as KnowledgeReadScope;
  const contexts = new WeakMap<object, KnowledgeReadScope>([[context, scope]]);
  const authorize = jest.fn(
    async (
      input: KnowledgeReadIntent,
      supplied: TrustedExecutionContext,
    ): Promise<KnowledgeReadAuthorization> =>
      contexts.get(supplied) === scope &&
      input.villageId.value === villageId.value &&
      input.claimId.equals(claimId)
        ? { status: 'allowed', scope }
        : { status: 'denied' },
  );
  const rows = [
    { villageId, revision: revision(), eligible: true },
    { villageId: otherVillage, revision: revision(3), eligible: true },
  ];
  const findInVillage = jest.fn(
    async (
      input: KnowledgeReadIntent,
      supplied: KnowledgeReadScope,
    ): Promise<KnowledgeRecordResult> => {
      if (supplied !== scope) return { status: 'denied' };
      const eligible = rows.filter(
        (row) => row.eligible && row.villageId.value === input.villageId.value,
      );
      const row = eligible.find((row) =>
        row.revision.claimId.equals(input.claimId),
      );
      return row
        ? { status: 'found', villageId: row.villageId, revision: row.revision }
        : { status: 'missing' };
    },
  );
  const disclose = jest.fn(
    async (record: KnowledgeRecordResult): Promise<KnowledgeReadResult> =>
      record.status === 'found'
        ? {
            status: 'found',
            claim: {
              claimId: record.revision.claimId,
              meaningRevision: record.revision.meaningRevision,
            },
          }
        : record,
  );
  const writes = {
    insert: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    appendRevision: jest.fn(),
    appendCitation: jest.fn(),
    registerSource: jest.fn(),
    appendAudit: jest.fn(),
    commit: jest.fn(),
  };
  return {
    context,
    scope,
    rows,
    authorize,
    findInVillage,
    disclose,
    writes,
    reader: new KnowledgeReader(
      { authorize, disclose },
      { findInVillage, ...writes },
    ),
  };
}

describe('HIS-01 PROPOSED read application core (synthetic)', () => {
  it('authorizes before lookup and returns a bounded immutable projection without statement by default', async () => {
    const f = fixture();
    const result = await f.reader.read(intent(), f.context);
    expect(result).toEqual(summary());
    expect(f.authorize).toHaveBeenCalledWith(intent(), f.context);
    expect(f.findInVillage).toHaveBeenCalledWith(intent(), f.scope);
    expect(f.authorize.mock.invocationCallOrder[0]).toBeLessThan(
      f.findInVillage.mock.invocationCallOrder[0],
    );
    expect(f.findInVillage.mock.invocationCallOrder[0]).toBeLessThan(
      f.disclose.mock.invocationCallOrder[0],
    );
    expect(Object.isFrozen(f.authorize.mock.calls[0][0])).toBe(true);
    expect(Object.isFrozen(result)).toBe(true);
    if (result.status !== 'found') throw new Error('Expected synthetic claim.');
    expect(Object.isFrozen(result.claim)).toBe(true);
    expect(() => Object.assign(result.claim, { statement })).toThrow();
    expect(JSON.stringify(result)).not.toContain(statement.text);
    expect(JSON.stringify(result)).not.toContain(otherVillage.value);
  });

  it('discloses only explicitly permitted original statement meaning', async () => {
    const f = fixture();
    f.disclose.mockResolvedValue({
      status: 'found',
      claim: { claimId, meaningRevision: 2, statement },
    });
    const result = await f.reader.read(intent(), f.context);
    expect(result).toEqual({
      status: 'found',
      claim: { claimId, meaningRevision: 2, statement },
    });
    if (result.status !== 'found') throw new Error('Expected synthetic claim.');
    expect(Object.isFrozen(result.claim.statement)).toBe(true);
  });

  it.each(['denied', 'unavailable'] as const)(
    'returns %s authorization before any record read',
    async (status) => {
      const f = fixture();
      f.authorize.mockResolvedValue({ status });
      expect(await f.reader.read(intent(), f.context)).toEqual({ status });
      expect(f.findInVillage).not.toHaveBeenCalled();
      expect(f.disclose).not.toHaveBeenCalled();
    },
  );

  it('limits the injected view to eligible records and actual requested Village association before lookup', async () => {
    const f = fixture();
    f.rows[0].eligible = false;
    // An eligible same-claim revision in another Village is not a fallback.
    expect(await f.reader.read(intent(), f.context)).toEqual({
      status: 'missing',
    });
    expect(f.disclose).toHaveBeenCalledWith({ status: 'missing' }, f.scope);
    f.rows.splice(0);
    expect(await f.reader.read(intent(), f.context)).toEqual({
      status: 'missing',
    });
  });

  it.each(['found', 'missing'] as const)(
    'allows disclosure boundary to conceal %s uniformly',
    async (status) => {
      const f = fixture();
      f.findInVillage.mockResolvedValue(
        status === 'found' ? found() : { status },
      );
      f.disclose.mockResolvedValue({ status: 'denied' });
      expect(await f.reader.read(intent(), f.context)).toEqual({
        status: 'denied',
      });
    },
  );

  it.each(['denied', 'unavailable'] as const)(
    'returns bounded reader %s without private data',
    async (status) => {
      const f = fixture();
      f.findInVillage.mockResolvedValue({ status });
      expect(await f.reader.read(intent(), f.context)).toEqual({ status });
      expect(f.disclose).not.toHaveBeenCalled();
    },
  );

  it.each([
    null,
    undefined,
    {},
    {
      actorId: 'owner',
      roles: ['Admin'],
      grants: ['*'],
      public: true,
      verified: true,
    },
  ])(
    'denies unrecognized trusted context %p without lookup',
    async (context) => {
      const f = fixture();
      expect(
        await f.reader.read(intent(), context as TrustedExecutionContext),
      ).toEqual({ status: 'denied' });
      expect(f.findInVillage).not.toHaveBeenCalled();
    },
  );

  it('binds trusted purpose to the requested Village and claim instead of treating context as global authority', async () => {
    const f = fixture();
    for (const request of [
      { villageId: otherVillage, claimId },
      { villageId, claimId: otherClaim },
    ]) {
      expect(await f.reader.read(request, f.context)).toEqual({
        status: 'denied',
      });
    }
    expect(f.findInVillage).not.toHaveBeenCalled();
  });

  it.each([
    null,
    undefined,
    true,
    4,
    'claim',
    [],
    new Date(),
    {},
    { villageId },
    { claimId },
    { villageId: villageId.value, claimId },
    { villageId, claimId: claimId.value },
    { villageId, claimId, actorId: 'injected' },
    { villageId, claimId, public: true },
    { villageId, claimId, verified: true },
    { villageId, claimId, [Symbol('hidden')]: true },
  ])(
    'rejects invalid intent %p without invoking any dependency',
    async (input) => {
      const f = fixture();
      expect(
        await f.reader.read(input as KnowledgeReadIntent, f.context),
      ).toEqual({ status: 'invalid-intent' });
      expect(f.authorize).not.toHaveBeenCalled();
      expect(f.findInVillage).not.toHaveBeenCalled();
    },
  );

  it('rejects forged/Proxy-wrapped identity values', async () => {
    const f = fixture();
    const forged = Object.assign(Object.create(KnowledgeClaimId.prototype), {
      value: claimId.value,
    });
    const forgedVillage = Object.assign(Object.create(VillageId.prototype), {
      value: villageId.value,
    });
    for (const request of [
      { villageId, claimId: forged },
      { villageId, claimId: new Proxy(claimId, {}) },
      { villageId: forgedVillage, claimId },
      { villageId: new Proxy(villageId, {}), claimId },
    ])
      expect(await f.reader.read(request, f.context)).toEqual({
        status: 'invalid-intent',
      });
  });

  it('captures supplied identities once without invoking input accessors or Proxy get traps', async () => {
    const f = fixture();
    const getter = jest.fn(() => claimId);
    const input = Object.defineProperty({ villageId }, 'claimId', {
      get: getter,
    });
    expect(
      await f.reader.read(input as KnowledgeReadIntent, f.context),
    ).toEqual({ status: 'invalid-intent' });
    expect(getter).not.toHaveBeenCalled();
    const get = jest.fn(() => 'mutable attack');
    expect(
      await f.reader.read(new Proxy(intent(), { get }), f.context),
    ).toEqual(summary());
    expect(get).not.toHaveBeenCalled();
  });

  it('contains throwing and revoked input proxies without returning private messages', async () => {
    const f = fixture();
    const hostile = new Proxy(
      {},
      {
        getPrototypeOf() {
          throw new Error('private relationship');
        },
      },
    );
    const revoked = Proxy.revocable({}, {});
    revoked.revoke();
    for (const input of [hostile, revoked.proxy])
      expect(
        await f.reader.read(input as KnowledgeReadIntent, f.context),
      ).toEqual({ status: 'invalid-intent' });
  });

  it('snapshots intent before asynchronous dependencies can mutate the original', async () => {
    const f = fixture();
    const input = intent() as {
      villageId: VillageId;
      claimId: KnowledgeClaimId;
    };
    f.authorize.mockImplementationOnce(async () => {
      input.claimId = otherClaim;
      input.villageId = otherVillage;
      return { status: 'allowed', scope: f.scope };
    });
    expect(await f.reader.read(input, f.context)).toEqual(summary());
    expect(f.findInVillage).toHaveBeenCalledWith(intent(), f.scope);
  });

  it.each([
    null,
    {},
    { status: 'allowed' },
    { status: 'allowed', scope: null },
    { status: 'allowed', scope: [] },
    { status: 'allowed', scope: true },
    { status: 'denied', scope: {} },
  ])('fails closed on malformed authorization %p', async (response) => {
    const f = fixture();
    f.authorize.mockResolvedValue(response as KnowledgeReadAuthorization);
    expect(await f.reader.read(intent(), f.context)).toEqual({
      status: 'unavailable',
    });
    expect(f.findInVillage).not.toHaveBeenCalled();
  });

  it.each([
    null,
    {},
    { status: 'found' },
    { status: 'unknown' },
    { status: 'found', villageId: otherVillage, revision: revision() },
    {
      status: 'found',
      villageId,
      revision: KnowledgeRevision.create({
        claimId: otherClaim,
        meaningRevision: 2,
        statement,
      }),
    },
    { status: 'missing', revision: revision() },
    { status: 'missing', villageIds: [otherVillage] },
    {
      status: 'found',
      villageId,
      revision: revision(),
      sources: ['private'],
      verified: true,
    },
  ])(
    'rejects wrong identity/association or malformed record %p',
    async (response) => {
      const f = fixture();
      f.findInVillage.mockResolvedValue(response as KnowledgeRecordResult);
      expect(await f.reader.read(intent(), f.context)).toEqual({
        status: 'unavailable',
      });
      expect(f.disclose).not.toHaveBeenCalled();
    },
  );

  it.each([
    0,
    -1,
    1.5,
    NaN,
    Infinity,
    Number.MAX_SAFE_INTEGER + 1,
    '2',
    undefined,
  ])('rejects malformed revision number %p', async (meaningRevision) => {
    const f = fixture();
    f.findInVillage.mockResolvedValue({
      status: 'found',
      villageId,
      revision: { claimId, meaningRevision, statement },
    } as KnowledgeRecordResult);
    expect(await f.reader.read(intent(), f.context)).toEqual({
      status: 'unavailable',
    });
    expect(f.disclose).not.toHaveBeenCalled();
  });

  it('accepts the domain safe-integer boundary without allocating or advancing revisions', async () => {
    const f = fixture();
    f.findInVillage.mockResolvedValue({
      status: 'found',
      villageId,
      revision: revision(Number.MAX_SAFE_INTEGER),
    });
    expect(await f.reader.read(intent(), f.context)).toEqual(
      summary(Number.MAX_SAFE_INTEGER),
    );
  });

  it('rejects forged statement values and extra revision fields without implying historical adequacy', async () => {
    const f = fixture();
    const forgedStatement = Object.assign(
      Object.create(KnowledgeStatement.prototype),
      { text: statement.text },
    );
    for (const candidate of [
      { claimId, meaningRevision: 2, statement: forgedStatement },
      { claimId, meaningRevision: 2, statement, evidenceVersion: 8 },
    ]) {
      f.findInVillage.mockResolvedValue({
        status: 'found',
        villageId,
        revision: candidate,
      } as KnowledgeRecordResult);
      expect(await f.reader.read(intent(), f.context)).toEqual({
        status: 'unavailable',
      });
    }
  });

  it('rejects accessor-backed revision fields without invoking them', async () => {
    const f = fixture();
    const getter = jest.fn(() => statement);
    const candidate = Object.create(KnowledgeRevision.prototype);
    Object.defineProperties(candidate, {
      claimId: { value: claimId },
      meaningRevision: { value: 2 },
      statement: { get: getter },
    });
    f.findInVillage.mockResolvedValue({
      status: 'found',
      villageId,
      revision: candidate,
    });
    expect(await f.reader.read(intent(), f.context)).toEqual({
      status: 'unavailable',
    });
    expect(getter).not.toHaveBeenCalled();
  });

  it('validates retained revision values from descriptor traps exactly once', async () => {
    const f = fixture();
    let reads = 0;
    const candidate = new Proxy(
      { claimId, meaningRevision: 2, statement },
      {
        getOwnPropertyDescriptor(target, key) {
          if (key === 'meaningRevision')
            return {
              configurable: true,
              enumerable: true,
              value: ++reads === 1 ? [] : 2,
            };
          return Reflect.getOwnPropertyDescriptor(target, key);
        },
      },
    );
    f.findInVillage.mockResolvedValue({
      status: 'found',
      villageId,
      revision: candidate as unknown as KnowledgeRevision,
    });
    expect(await f.reader.read(intent(), f.context)).toEqual({
      status: 'unavailable',
    });
    expect(reads).toBe(1);
  });

  it('creates an immutable structural revision snapshot before disclosure', async () => {
    const f = fixture();
    const candidate = { claimId, meaningRevision: 2, statement };
    f.findInVillage.mockResolvedValue({
      status: 'found',
      villageId,
      revision: candidate as KnowledgeRevision,
    });
    f.disclose.mockImplementationOnce(async (record) => {
      candidate.meaningRevision = 3;
      candidate.statement = KnowledgeStatement.from('changed private text');
      if (record.status !== 'found') throw new Error('Expected record.');
      expect(Object.isFrozen(record)).toBe(true);
      expect(Object.isFrozen(record.revision)).toBe(true);
      expect(record.revision.meaningRevision).toBe(2);
      return summary();
    });
    expect(await f.reader.read(intent(), f.context)).toEqual(summary());
  });

  it.each([
    null,
    {},
    { status: 'missing' },
    { status: 'denied', claim: { claimId } },
    { status: 'found', claim: { claimId: otherClaim, meaningRevision: 2 } },
    { status: 'found', claim: { claimId, meaningRevision: 3 } },
    {
      status: 'found',
      claim: {
        claimId,
        meaningRevision: 2,
        statement: KnowledgeStatement.from('substituted meaning'),
      },
    },
    {
      status: 'found',
      claim: {
        claimId,
        meaningRevision: 2,
        statement: { text: statement.text },
      },
    },
    { status: 'found', claim: { claimId, meaningRevision: 2, verified: true } },
    {
      status: 'found',
      claim: { claimId, meaningRevision: 2, sourceId: 'private' },
    },
    {
      status: 'found',
      claim: { claimId, meaningRevision: 2, villageIds: [otherVillage] },
    },
  ])(
    'rejects disclosure substitution/extra protected data %p',
    async (response) => {
      const f = fixture();
      f.disclose.mockResolvedValue(response as KnowledgeReadResult);
      expect(await f.reader.read(intent(), f.context)).toEqual({
        status: 'unavailable',
      });
    },
  );

  it('cannot disclose a found claim from missing', async () => {
    const f = fixture();
    f.rows.splice(0);
    f.disclose.mockResolvedValue(summary());
    expect(await f.reader.read(intent(), f.context)).toEqual({
      status: 'unavailable',
    });
  });

  it.each(['authorization', 'record', 'disclosure'] as const)(
    'conceals thrown %s errors',
    async (dependency) => {
      const f = fixture();
      const error = new Error('private statement / SQL / source contact');
      if (dependency === 'authorization') f.authorize.mockRejectedValue(error);
      if (dependency === 'record') f.findInVillage.mockRejectedValue(error);
      if (dependency === 'disclosure') f.disclose.mockRejectedValue(error);
      expect(await f.reader.read(intent(), f.context)).toEqual({
        status: 'unavailable',
      });
    },
  );

  it('contains throwing dependency proxies and disclosure getters without leaking errors', async () => {
    const f = fixture();
    f.findInVillage.mockResolvedValue(
      new Proxy(
        {},
        {
          ownKeys() {
            throw new Error('private association');
          },
        },
      ) as KnowledgeRecordResult,
    );
    expect(await f.reader.read(intent(), f.context)).toEqual({
      status: 'unavailable',
    });
    f.findInVillage.mockResolvedValue(found());
    const getter = jest.fn(() => summary());
    f.disclose.mockResolvedValue(
      Object.defineProperty({ status: 'found' }, 'claim', {
        get: getter,
      }) as KnowledgeReadResult,
    );
    expect(await f.reader.read(intent(), f.context)).toEqual({
      status: 'unavailable',
    });
    expect(getter).not.toHaveBeenCalled();
  });

  it('performs no writes for found, missing, denied or unavailable outcomes', async () => {
    const f = fixture();
    for (const record of [
      found(),
      { status: 'missing' } as const,
      { status: 'denied' } as const,
      { status: 'unavailable' } as const,
    ]) {
      f.findInVillage.mockResolvedValue(record);
      await f.reader.read(intent(), f.context);
    }
    for (const write of Object.values(f.writes))
      expect(write).not.toHaveBeenCalled();
  });
});
