import {
  CreateKnowledgeRevision,
  KnowledgeClaimId,
  KnowledgeDomainError,
  KnowledgeRevision,
  KnowledgeStatement,
} from '../src/modules/knowledge/domain';

const input = (): CreateKnowledgeRevision => ({
  claimId: KnowledgeClaimId.from('synthetic::claim/alpha'),
  meaningRevision: 1,
  statement: KnowledgeStatement.from(
    'Synthetic claim meaning; not admitted historical data.',
  ),
});

describe('HIS-01 independent synthetic domain values', () => {
  it('preserves opaque claim identity exactly and compares by value', () => {
    const id = KnowledgeClaimId.from(' synthetic::claim/alpha ');
    expect(id.value).toBe(' synthetic::claim/alpha ');
    expect(id.equals(KnowledgeClaimId.from(id.value))).toBe(true);
    expect(id.equals(input().claimId)).toBe(false);
    expect(Object.isFrozen(id)).toBe(true);
    expect(() => Object.assign(id, { value: 'changed' })).toThrow(TypeError);
  });

  it.each(['', ' ', null, undefined, 42, {}, [], true])(
    'rejects invalid identity/text %p',
    (value) => {
      expect(() => KnowledgeClaimId.from(value as string)).toThrow(
        KnowledgeDomainError,
      );
      expect(() => KnowledgeStatement.from(value as string)).toThrow(
        KnowledgeDomainError,
      );
    },
  );

  it('preserves supplied multilingual and uncertain text without inventing context', () => {
    const text = '  Synthetic: رواية غير متحققة — date unknown\nSecond line.  ';
    const statement = KnowledgeStatement.from(text);
    expect(statement.text).toBe(text);
    expect(Object.isFrozen(statement)).toBe(true);
    expect(Object.keys(statement)).toEqual(['text']);
    expect(() => Object.assign(statement, { text: 'changed' })).toThrow(
      TypeError,
    );
  });

  it('preserves old meaning when a separately supplied revision is created', () => {
    const first = KnowledgeRevision.create(input());
    const second = KnowledgeRevision.create({
      claimId: first.claimId,
      meaningRevision: 2,
      statement: KnowledgeStatement.from('Synthetic different meaning.'),
    });
    expect(first.meaningRevision).toBe(1);
    expect(first.statement.text).toBe(input().statement.text);
    expect(second.claimId).toBe(first.claimId);
    expect(second.statement).not.toBe(first.statement);
    expect(Object.isFrozen(first)).toBe(true);
    expect(Object.isFrozen(first.statement)).toBe(true);
    expect(() => Object.assign(first, { meaningRevision: 9 })).toThrow(
      TypeError,
    );
  });

  it.each(['', ' ', null, undefined, 42, {}, []])(
    'rejects invalid statement text %p',
    (value) => {
      expect(() => KnowledgeStatement.from(value as string)).toThrow(
        KnowledgeDomainError,
      );
    },
  );

  it('rejects forged nested values rather than retaining mutable objects', () => {
    const forgedId = Object.assign(Object.create(KnowledgeClaimId.prototype), {
      value: 'synthetic',
    });
    const forgedStatement = Object.assign(
      Object.create(KnowledgeStatement.prototype),
      { text: 'synthetic' },
    );
    expect(() =>
      KnowledgeRevision.create({ ...input(), claimId: forgedId }),
    ).toThrow(KnowledgeDomainError);
    expect(() =>
      KnowledgeRevision.create({ ...input(), statement: forgedStatement }),
    ).toThrow(KnowledgeDomainError);
  });

  it('rejects getters without calling them and captures Proxy descriptors once', () => {
    const supplied = input();
    const getter = jest.fn(() => supplied.statement);
    const accessorInput = { ...supplied };
    Object.defineProperty(accessorInput, 'statement', { get: getter });
    expect(() => KnowledgeRevision.create(accessorInput)).toThrow(
      KnowledgeDomainError,
    );
    expect(getter).not.toHaveBeenCalled();
    const reads = new Map<PropertyKey, number>();
    const getTrap = jest.fn(() => {
      throw new Error('Property get must not run');
    });
    const proxy = new Proxy(supplied, {
      get: getTrap,
      getOwnPropertyDescriptor(object, key) {
        reads.set(key, (reads.get(key) ?? 0) + 1);
        return Reflect.getOwnPropertyDescriptor(object, key);
      },
    });
    const revision = KnowledgeRevision.create(proxy);
    expect(revision.statement).toBe(supplied.statement);
    expect(getTrap).not.toHaveBeenCalled();
    for (const key of ['claimId', 'meaningRevision', 'statement'])
      expect(reads.get(key)).toBe(1);
  });

  it('retains no mutable caller-owned record', () => {
    const supplied = input();
    const revision = KnowledgeRevision.create(supplied);
    Object.assign(supplied, {
      claimId: KnowledgeClaimId.from('synthetic::other'),
      meaningRevision: 9,
      statement: KnowledgeStatement.from('Changed'),
    });
    expect(revision.claimId.value).toBe('synthetic::claim/alpha');
    expect(revision.meaningRevision).toBe(1);
    expect(revision.statement.text).toBe(input().statement.text);
  });

  it.each([
    0,
    -1,
    1.5,
    NaN,
    Infinity,
    Number.MAX_SAFE_INTEGER + 1,
    '1',
    undefined,
    null,
  ])('rejects invalid meaning revision %p', (value) => {
    expect(() =>
      KnowledgeRevision.create({
        ...input(),
        meaningRevision: value as number,
      }),
    ).toThrow(KnowledgeDomainError);
  });

  it('accepts the exact safe integer boundary without assigning a sequence', () => {
    expect(
      KnowledgeRevision.create({
        ...input(),
        meaningRevision: Number.MAX_SAFE_INTEGER,
      }).meaningRevision,
    ).toBe(Number.MAX_SAFE_INTEGER);
  });

  it.each([null, undefined, [], 42, 'synthetic', true, {}, () => undefined])(
    'rejects invalid outer input %p',
    (value) => {
      expect(() =>
        KnowledgeRevision.create(value as CreateKnowledgeRevision),
      ).toThrow(KnowledgeDomainError);
    },
  );

  it('rejects prototype-forged value objects', () => {
    const forgedId = Object.assign(Object.create(KnowledgeClaimId.prototype), {
      value: 'synthetic',
    });
    const forgedText = Object.assign(
      Object.create(KnowledgeStatement.prototype),
      { text: 'synthetic' },
    );
    expect(input().claimId.equals(forgedId)).toBe(false);
    expect(() =>
      KnowledgeRevision.create({ ...input(), claimId: forgedId }),
    ).toThrow(KnowledgeDomainError);
    expect(() =>
      KnowledgeRevision.create({ ...input(), statement: forgedText }),
    ).toThrow(KnowledgeDomainError);
  });

  it('rejects accessors and inherited fields without invoking getters', () => {
    const getter = jest.fn(() => input().statement);
    const supplied = { ...input() };
    Object.defineProperty(supplied, 'statement', { get: getter });
    expect(() => KnowledgeRevision.create(supplied)).toThrow(
      KnowledgeDomainError,
    );
    expect(getter).not.toHaveBeenCalled();
    expect(() => KnowledgeRevision.create(Object.create(input()))).toThrow(
      KnowledgeDomainError,
    );
  });

  it('uses captured descriptor values without repeated Proxy property reads', () => {
    const supplied = input();
    const get = jest.fn(() => ({ text: 'mutable forged value' }));
    const revision = KnowledgeRevision.create(new Proxy(supplied, { get }));
    expect(get).not.toHaveBeenCalled();
    expect(revision.claimId).toBe(supplied.claimId);
    expect(revision.statement).toBe(supplied.statement);
  });

  it.each([
    'verified',
    'public',
    'rightsApproved',
    'category',
    'evidenceVersion',
  ])('rejects unsupported field %s', (field) => {
    expect(() =>
      KnowledgeRevision.create({ ...input(), [field]: true }),
    ).toThrow(KnowledgeDomainError);
  });

  it('rejects symbol properties and allows own data on null-prototype records', () => {
    expect(() =>
      KnowledgeRevision.create({ ...input(), [Symbol('hidden')]: 'synthetic' }),
    ).toThrow(KnowledgeDomainError);
    const revision = KnowledgeRevision.create(
      Object.assign(Object.create(null), input()),
    );
    expect(revision.meaningRevision).toBe(1);
  });

  it('does not turn unsupported important history into an admitted/verified/public claim', () => {
    const revision = KnowledgeRevision.create({
      ...input(),
      statement: KnowledgeStatement.from(
        'Synthetic unsupported naming-origin assertion',
      ),
    });
    expect(Object.keys(revision).sort()).toEqual([
      'claimId',
      'meaningRevision',
      'statement',
    ]);
    for (const field of [
      'admitted',
      'verified',
      'public',
      'adequate',
      'rightsApproved',
    ]) {
      expect(field in revision).toBe(false);
    }
  });
});
