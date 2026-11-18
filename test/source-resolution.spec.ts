import type { TrustedExecutionContext } from '../src/common/application/security-context';
import {
  SourceDescriptor,
  SourceId,
  SourceOriginType,
} from '../src/modules/sources/domain';
import type {
  SourceReadAuthorization,
  SourceReadResult,
  SourceReadScope,
  SourceResolutionBoundary,
  SourceResolutionIntent,
  SourceResolutionResult,
} from '../src/modules/sources/application/source-resolution.ports';
import { SourceResolver } from '../src/modules/sources/application/source-resolver';

const sourceId = SourceId.from('synthetic::source/alpha');
const descriptor = () =>
  SourceDescriptor.create({
    originType: SourceOriginType.OralTestimony,
    originContext: 'Synthetic restricted origin context',
    title: 'Synthetic title',
  });
const reference = (): SourceResolutionIntent => ({
  kind: 'reference',
  sourceId,
});
const found = (): SourceReadResult => ({
  status: 'found',
  source: { sourceId, descriptor: descriptor() },
});

/** Synthetic server-side double only: runtime membership establishes context,
 * not caller actor/role fields. No real permissions, equivalence or rights.
 */
function fixture() {
  const context = Object.freeze({}) as TrustedExecutionContext;
  const scope = Object.freeze({
    purpose: 'synthetic-reference-preparation',
    target: 'synthetic::village/alpha',
  }) as unknown as SourceReadScope;
  const contexts = new WeakMap<object, SourceReadScope>([[context, scope]]);
  const authorize = jest.fn(
    async (
      _intent: SourceResolutionIntent,
      supplied: TrustedExecutionContext,
    ): Promise<SourceReadAuthorization> => {
      const trusted = contexts.get(supplied);
      return trusted
        ? { status: 'allowed', scope: trusted }
        : { status: 'denied' };
    },
  );
  const disclose = jest.fn(
    async (result: SourceReadResult): Promise<SourceResolutionResult> =>
      result.status === 'found'
        ? { status: 'found', source: { sourceId: result.source.sourceId } }
        : result,
  );
  const boundary: SourceResolutionBoundary = { authorize, disclose };
  const findById = jest.fn(async (): Promise<SourceReadResult> => found());
  const resolveDescriptor = jest.fn(async (): Promise<SourceReadResult> =>
    found(),
  );
  // Runtime collaborators have traps for accidental mutation; no writer port is
  // exposed by the resolver. Lookup outcomes must leave these untouched.
  const writes = {
    insert: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    merge: jest.fn(),
    appendEvidence: jest.fn(),
    appendAudit: jest.fn(),
    commit: jest.fn(),
  };
  const reader = { findById, ...writes };
  const strategy = { resolve: resolveDescriptor, ...writes };
  return {
    context,
    scope,
    authorize,
    disclose,
    findById,
    resolveDescriptor,
    writes,
    resolver: new SourceResolver(boundary, reader, strategy),
    referenceOnly: new SourceResolver(boundary, reader),
  };
}

describe('SRC-01 PROPOSED source resolution core (synthetic doubles)', () => {
  it('resolves an authorized exact reference with purpose-scoped immutable output', async () => {
    const f = fixture();
    const result = await f.resolver.resolve(reference(), f.context);
    expect(f.findById).toHaveBeenCalledWith(sourceId, f.scope);
    expect(f.authorize).toHaveBeenCalledWith(reference(), f.context);
    expect(f.disclose).toHaveBeenCalledWith(found(), f.scope);
    expect(result).toEqual({ status: 'found', source: { sourceId } });
    expect(Object.isFrozen(result)).toBe(true);
    if (result.status !== 'found')
      throw new Error('Expected synthetic source.');
    expect(Object.isFrozen(result.source)).toBe(true);
    expect(() => Object.assign(result.source, { title: 'injected' })).toThrow();
    expect(JSON.stringify(result)).not.toContain('restricted origin');
    expect(JSON.stringify(result)).not.toContain('Synthetic title');
  });

  it('returns title only after an explicit synthetic disclosure decision', async () => {
    const f = fixture();
    f.disclose.mockResolvedValue({
      status: 'found',
      source: { sourceId, title: 'Synthetic title' },
    });
    expect(await f.resolver.resolve(reference(), f.context)).toEqual({
      status: 'found',
      source: { sourceId, title: 'Synthetic title' },
    });
  });

  it('uses only an explicitly injected descriptor strategy, with no production equivalence claim', async () => {
    const f = fixture();
    const input = { kind: 'descriptor', descriptor: descriptor() } as const;
    expect(await f.resolver.resolve(input, f.context)).toEqual({
      status: 'found',
      source: { sourceId },
    });
    expect(f.resolveDescriptor).toHaveBeenCalledWith(input.descriptor, f.scope);
    expect(f.findById).not.toHaveBeenCalled();
    const captured = f.authorize.mock.calls[0][0];
    expect(captured).not.toBe(input);
    expect(Object.isFrozen(captured)).toBe(true);
    if (captured.kind !== 'descriptor') throw new Error('Expected descriptor.');
    expect(captured.descriptor).not.toBe(input.descriptor);
    expect(Object.isFrozen(captured.descriptor)).toBe(true);
  });

  it('does not invent a descriptor strategy when one is absent', async () => {
    const f = fixture();
    expect(
      await f.referenceOnly.resolve(
        { kind: 'descriptor', descriptor: descriptor() },
        f.context,
      ),
    ).toEqual({ status: 'unsupported' });
    expect(f.findById).not.toHaveBeenCalled();
    expect(f.resolveDescriptor).not.toHaveBeenCalled();
  });

  it.each(['missing', 'ambiguous', 'denied', 'unavailable'] as const)(
    'returns bounded %s without identity, details or ambiguity counts',
    async (status) => {
      const f = fixture();
      f.resolveDescriptor.mockResolvedValue({ status });
      const result = await f.resolver.resolve(
        { kind: 'descriptor', descriptor: descriptor() },
        f.context,
      );
      expect(result).toEqual({ status });
      expect(Object.isFrozen(result)).toBe(true);
      expect(JSON.stringify(result)).not.toContain(sourceId.value);
      for (const write of Object.values(f.writes))
        expect(write).not.toHaveBeenCalled();
    },
  );

  it.each(['found', 'missing', 'ambiguous'] as const)(
    'can conceal %s after scope-aware reading without returning protected details',
    async (status) => {
      const f = fixture();
      f.findById.mockResolvedValue(status === 'found' ? found() : { status });
      f.disclose.mockResolvedValue({ status: 'denied' });
      expect(await f.resolver.resolve(reference(), f.context)).toEqual({
        status: 'denied',
      });
    },
  );

  it.each([
    {},
    { actorId: 'owner', roles: ['Admin'], grants: ['*'], public: true },
    null,
    undefined,
  ])(
    'denies forged runtime context %p before reading any sources',
    async (context) => {
      const f = fixture();
      expect(
        await f.resolver.resolve(
          reference(),
          context as TrustedExecutionContext,
        ),
      ).toEqual({ status: 'denied' });
      expect(f.findById).not.toHaveBeenCalled();
      expect(f.resolveDescriptor).not.toHaveBeenCalled();
      expect(f.disclose).not.toHaveBeenCalled();
    },
  );

  it('does not reveal descriptor support to a denied context', async () => {
    const f = fixture();
    expect(
      await f.referenceOnly.resolve(
        { kind: 'descriptor', descriptor: descriptor() },
        {} as TrustedExecutionContext,
      ),
    ).toEqual({ status: 'denied' });
  });

  it.each([
    null,
    undefined,
    true,
    7,
    'reference',
    [],
    new Date(),
    {},
    { kind: 'reference' },
    { kind: 'reference', sourceId: { value: sourceId.value } },
    { kind: 'reference', sourceId, descriptor: undefined },
    { kind: 'reference', sourceId, actorId: 'forged' },
    { kind: 'reference', sourceId, [Symbol('hidden')]: true },
    { kind: 'descriptor', descriptor: null },
    {
      kind: 'descriptor',
      descriptor: { originType: 'invented', originContext: 'x' },
    },
    {
      kind: 'descriptor',
      descriptor: { originType: SourceOriginType.Other, originContext: ' ' },
    },
    {
      kind: 'descriptor',
      descriptor: {
        originType: SourceOriginType.Other,
        originContext: 'x',
        title: 42,
      },
    },
    {
      kind: 'descriptor',
      descriptor: {
        originType: SourceOriginType.Other,
        originContext: 'x',
        public: true,
      },
    },
    { kind: 'anything', sourceId },
  ])('rejects invalid intent %p before calling dependencies', async (input) => {
    const f = fixture();
    expect(
      await f.resolver.resolve(input as SourceResolutionIntent, f.context),
    ).toEqual({ status: 'invalid-intent' });
    expect(f.authorize).not.toHaveBeenCalled();
    expect(f.findById).not.toHaveBeenCalled();
    expect(f.resolveDescriptor).not.toHaveBeenCalled();
  });

  it('rejects forged and Proxy-wrapped SourceId instances', async () => {
    const f = fixture();
    const forged = Object.assign(Object.create(SourceId.prototype), {
      value: sourceId.value,
    });
    for (const id of [forged, new Proxy(sourceId, {})]) {
      expect(
        await f.resolver.resolve(
          { kind: 'reference', sourceId: id },
          f.context,
        ),
      ).toEqual({ status: 'invalid-intent' });
    }
  });

  it('does not invoke accessors, including nested descriptor accessors', async () => {
    const f = fixture();
    const getter = jest.fn(() => sourceId);
    const input = { kind: 'reference' };
    Object.defineProperty(input, 'sourceId', { get: getter });
    const nested = { originType: SourceOriginType.Other };
    Object.defineProperty(nested, 'originContext', { get: getter });
    for (const value of [input, { kind: 'descriptor', descriptor: nested }]) {
      expect(
        await f.resolver.resolve(value as SourceResolutionIntent, f.context),
      ).toEqual({ status: 'invalid-intent' });
    }
    expect(getter).not.toHaveBeenCalled();
  });

  it('captures data descriptors instead of alternating Proxy get values', async () => {
    const f = fixture();
    const get = jest.fn(() => ({ forged: 'mutable' }));
    const input = new Proxy(reference(), { get });
    expect(await f.resolver.resolve(input, f.context)).toEqual({
      status: 'found',
      source: { sourceId },
    });
    expect(get).not.toHaveBeenCalled();
    const nested = new Proxy(descriptor(), { get });
    expect(
      await f.resolver.resolve(
        { kind: 'descriptor', descriptor: nested },
        f.context,
      ),
    ).toEqual({ status: 'found', source: { sourceId } });
    expect(get).not.toHaveBeenCalled();
  });

  it('contains throwing/revoked Proxy inputs without exposing trap errors', async () => {
    const f = fixture();
    const throwing = new Proxy(
      {},
      {
        ownKeys() {
          throw new Error('private input');
        },
      },
    );
    const revoked = Proxy.revocable({}, {});
    revoked.revoke();
    for (const input of [throwing, revoked.proxy]) {
      expect(
        await f.resolver.resolve(input as SourceResolutionIntent, f.context),
      ).toEqual({ status: 'invalid-intent' });
    }
  });

  it('validates exact captured descriptor values even when descriptor traps alternate', async () => {
    const f = fixture();
    let reads = 0;
    const input = new Proxy(
      { originType: SourceOriginType.Other, originContext: 'synthetic' },
      {
        getOwnPropertyDescriptor(target, key) {
          if (key === 'originContext') {
            reads++;
            return {
              configurable: true,
              enumerable: true,
              writable: true,
              value: reads === 1 ? [] : 'synthetic',
            };
          }
          return Reflect.getOwnPropertyDescriptor(target, key);
        },
      },
    );
    expect(
      await f.resolver.resolve(
        { kind: 'descriptor', descriptor: input as SourceDescriptor },
        f.context,
      ),
    ).toEqual({ status: 'invalid-intent' });
    expect(reads).toBe(1);
    expect(f.authorize).not.toHaveBeenCalled();
  });

  it('snapshots input before asynchronous boundaries can mutate the original', async () => {
    const f = fixture();
    const input = {
      kind: 'descriptor',
      descriptor: {
        originType: SourceOriginType.Other,
        originContext: 'synthetic original',
      },
    };
    f.authorize.mockImplementationOnce(async (captured) => {
      input.descriptor.originContext = 'changed';
      expect(
        captured.kind === 'descriptor' && captured.descriptor.originContext,
      ).toBe('synthetic original');
      return { status: 'allowed', scope: f.scope };
    });
    await f.resolver.resolve(input as SourceResolutionIntent, f.context);
    expect(f.resolveDescriptor).toHaveBeenCalledWith(
      SourceDescriptor.create({
        originType: SourceOriginType.Other,
        originContext: 'synthetic original',
      }),
      f.scope,
    );
  });

  it.each(['authorization', 'reference', 'descriptor', 'disclosure'])(
    'conceals thrown %s dependency errors',
    async (dependency) => {
      const f = fixture();
      const error = new Error('private contact / SQL / credentials');
      if (dependency === 'authorization') f.authorize.mockRejectedValue(error);
      if (dependency === 'reference') f.findById.mockRejectedValue(error);
      if (dependency === 'descriptor')
        f.resolveDescriptor.mockRejectedValue(error);
      if (dependency === 'disclosure') f.disclose.mockRejectedValue(error);
      const intent =
        dependency === 'descriptor'
          ? ({ kind: 'descriptor', descriptor: descriptor() } as const)
          : reference();
      expect(await f.resolver.resolve(intent, f.context)).toEqual({
        status: 'unavailable',
      });
    },
  );

  it.each([
    null,
    {},
    { status: 'allowed' },
    { status: 'allowed', scope: true },
    { status: 'allowed', scope: null },
    { status: 'denied', scope: {} },
  ])('fails closed on malformed authorization %p', async (decision) => {
    const f = fixture();
    f.authorize.mockResolvedValue(decision as SourceReadAuthorization);
    expect(await f.resolver.resolve(reference(), f.context)).toEqual({
      status: 'unavailable',
    });
    expect(f.findById).not.toHaveBeenCalled();
  });

  it.each([
    null,
    {},
    { status: 'unexpected' },
    { status: 'found' },
    { status: 'ambiguous', count: 12, candidateIds: ['secret'] },
    { status: 'missing', source: { sourceId } },
    {
      status: 'found',
      source: { sourceId: SourceId.from('wrong'), descriptor: descriptor() },
    },
    {
      status: 'found',
      source: { sourceId, descriptor: descriptor(), privateContact: 'secret' },
    },
  ])(
    'rejects malformed/wrong-identity reader response %p safely',
    async (response) => {
      const f = fixture();
      f.findById.mockResolvedValue(response as SourceReadResult);
      expect(await f.resolver.resolve(reference(), f.context)).toEqual({
        status: 'unavailable',
      });
      expect(f.disclose).not.toHaveBeenCalled();
    },
  );

  it.each([
    null,
    {},
    { status: 'missing' },
    { status: 'found', source: { sourceId: SourceId.from('substitution') } },
    { status: 'found', source: { sourceId, title: 'not original' } },
    { status: 'found', source: { sourceId, originContext: 'protected' } },
    { status: 'denied', source: { sourceId } },
  ])(
    'rejects malformed or expanding disclosure %p without leaking it',
    async (response) => {
      const f = fixture();
      f.disclose.mockResolvedValue(response as SourceResolutionResult);
      expect(await f.resolver.resolve(reference(), f.context)).toEqual({
        status: 'unavailable',
      });
    },
  );

  it('cannot fabricate a found result or reveal counts from missing/ambiguous results', async () => {
    const f = fixture();
    for (const status of ['missing', 'ambiguous'] as const) {
      f.findById.mockResolvedValue({ status });
      f.disclose.mockResolvedValue({ status: 'found', source: { sourceId } });
      expect(await f.resolver.resolve(reference(), f.context)).toEqual({
        status: 'unavailable',
      });
      f.disclose.mockResolvedValue({
        status,
        count: 12,
      } as SourceResolutionResult);
      expect(await f.resolver.resolve(reference(), f.context)).toEqual({
        status: 'unavailable',
      });
    }
  });

  it('rejects accessor-backed and revoked dependency results without invoking getters', async () => {
    const f = fixture();
    const getter = jest.fn(() => 'found');
    const response = Object.defineProperty({}, 'status', { get: getter });
    f.findById.mockResolvedValue(response as SourceReadResult);
    expect(await f.resolver.resolve(reference(), f.context)).toEqual({
      status: 'unavailable',
    });
    expect(getter).not.toHaveBeenCalled();
    const revoked = Proxy.revocable({}, {});
    f.disclose.mockImplementation(async () => {
      revoked.revoke();
      return revoked.proxy as SourceResolutionResult;
    });
    f.findById.mockResolvedValue(found());
    expect(await f.resolver.resolve(reference(), f.context)).toEqual({
      status: 'unavailable',
    });
  });

  it('performs no writes on successful and missing reference/descriptor lookup', async () => {
    const f = fixture();
    for (const result of [found(), { status: 'missing' } as const]) {
      f.findById.mockResolvedValue(result);
      f.resolveDescriptor.mockResolvedValue(result);
      await f.resolver.resolve(reference(), f.context);
      await f.resolver.resolve(
        { kind: 'descriptor', descriptor: descriptor() },
        f.context,
      );
    }
    for (const write of Object.values(f.writes))
      expect(write).not.toHaveBeenCalled();
  });
});
