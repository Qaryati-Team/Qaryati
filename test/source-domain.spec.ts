import {
  Citation,
  CitationTarget,
  CreateEvidenceEvent,
  EvidenceEvent,
  SourceDescriptor,
  SourceDomainError,
  SourceId,
  SourceOriginType,
} from '../src/modules/sources/domain';

const target = (meaningRevision = 1): CitationTarget => ({
  kind: 'knowledge-claim',
  subjectId: 'synthetic::claim/alpha',
  meaningRevision,
});
const source = () => SourceId.from('synthetic::source/alpha');
const citation = (meaningRevision = 1) =>
  Citation.create({ sourceId: source(), target: target(meaningRevision) });
const eventInput = (): CreateEvidenceEvent => ({
  eventId: 'synthetic::event/alpha',
  citation: citation(2),
  evidenceVersion: 7,
  actorRef: 'synthetic::actor/alpha',
  recordedAt: '2026-11-17T10:00:00.000Z',
  reason: 'Synthetic evidence supplementation',
});

describe('SRC-01 M1 synthetic domain values', () => {
  describe('SourceId', () => {
    it('preserves supplied opaque identity without normalization or generation', () => {
      const id = SourceId.from(' synthetic::source/alpha ');
      expect(id.value).toBe(' synthetic::source/alpha ');
      expect(id.equals(SourceId.from(id.value))).toBe(true);
      expect(id.equals(source())).toBe(false);
      expect(Object.isFrozen(id)).toBe(true);
      expect(() => Object.assign(id, { value: 'replacement' })).toThrow(
        TypeError,
      );
    });

    it.each(['', '  ', null, undefined, 42, {}, []])(
      'rejects invalid identity %p',
      (value) => {
        expect(() => SourceId.from(value as string)).toThrow(SourceDomainError);
      },
    );

    it('rejects prototype-forged identity values at composition boundaries', () => {
      const forged = Object.assign(Object.create(SourceId.prototype), {
        value: 'forged',
      });
      expect(SourceId.isFactoryCreated(forged)).toBe(false);
      expect(source().equals(forged)).toBe(false);
      expect(() =>
        Citation.create({ sourceId: forged, target: target() }),
      ).toThrow(SourceDomainError);
    });
  });

  describe('SourceDescriptor', () => {
    it.each(Object.values(SourceOriginType))(
      'supports %s with absent optional title',
      (originType) => {
        const descriptor = SourceDescriptor.create({
          originType,
          originContext: 'Synthetic supplied origin',
        });
        expect(descriptor.originType).toBe(originType);
        expect(descriptor.title).toBeUndefined();
        expect(Object.isFrozen(descriptor)).toBe(true);
      },
    );

    it('copies text without inventing dates, authors or publication status', () => {
      const input = {
        originType: SourceOriginType.Archive,
        originContext: '  Synthetic item A  ',
        title: 'Synthetic title',
      };
      const descriptor = SourceDescriptor.create(input);
      input.originContext = 'changed';
      input.title = 'changed';
      expect(descriptor.originContext).toBe('  Synthetic item A  ');
      expect(descriptor.title).toBe('Synthetic title');
      expect(Object.keys(descriptor).sort()).toEqual([
        'originContext',
        'originType',
        'title',
      ]);
      expect(() => Object.assign(descriptor, { title: 'changed' })).toThrow(
        TypeError,
      );
    });

    it.each([
      { originType: 'unsupported', originContext: 'Synthetic' },
      { originType: SourceOriginType.Other, originContext: '' },
      { originType: SourceOriginType.Other, originContext: null },
      {
        originType: SourceOriginType.Other,
        originContext: 'Synthetic',
        title: ' ',
      },
      {
        originType: SourceOriginType.Other,
        originContext: 'Synthetic',
        title: null,
      },
      {
        originType: SourceOriginType.Other,
        originContext: 'Synthetic',
        public: true,
      },
      null,
      [],
      undefined,
    ])('rejects malformed descriptor %p', (input) => {
      expect(() =>
        SourceDescriptor.create(
          input as Parameters<typeof SourceDescriptor.create>[0],
        ),
      ).toThrow(SourceDomainError);
    });

    it('rejects accessor-backed and inherited input without invoking getters', () => {
      const getter = jest.fn(() => 'Synthetic');
      const input = { originType: SourceOriginType.Other };
      Object.defineProperty(input, 'originContext', { get: getter });
      expect(() =>
        SourceDescriptor.create(
          input as Parameters<typeof SourceDescriptor.create>[0],
        ),
      ).toThrow(SourceDomainError);
      expect(getter).not.toHaveBeenCalled();
      expect(() =>
        SourceDescriptor.create(
          Object.create({
            originType: SourceOriginType.Other,
            originContext: 'Synthetic',
          }),
        ),
      ).toThrow(SourceDomainError);
    });

    it('does not equate descriptor shape validity with adequate D16 origin', () => {
      const descriptor = SourceDescriptor.create({
        originType: SourceOriginType.Other,
        originContext: 'local history',
      });
      expect(descriptor.originContext).toBe('local history');
      expect('adequate' in descriptor).toBe(false);
      expect('verified' in descriptor).toBe(false);
    });
  });

  describe('Citation', () => {
    it.each([null, undefined, [], 'synthetic', 42, true, {}, () => undefined])(
      'rejects invalid outer input %p with a domain error',
      (input) => {
        expect(() =>
          Citation.create(input as Parameters<typeof Citation.create>[0]),
        ).toThrow(SourceDomainError);
      },
    );

    it('captures each outer Proxy property once and retains the validated source', () => {
      const id = source();
      const mutableReplacement = { value: 'replacement' };
      const reads = new Map<PropertyKey, number>();
      const input = new Proxy(
        {
          sourceId: id,
          target: target(),
          locator: 'Synthetic locator',
          usageContext: 'Synthetic use',
        },
        {
          get(object, key, receiver) {
            const count = (reads.get(key) ?? 0) + 1;
            reads.set(key, count);
            if (key === 'sourceId' && count > 1) return mutableReplacement;
            return Reflect.get(object, key, receiver);
          },
        },
      );
      const value = Citation.create(input);
      mutableReplacement.value = 'changed after construction';
      expect(value.sourceId).toBe(id);
      expect(value.sourceId.value).toBe('synthetic::source/alpha');
      expect(Object.isFrozen(value.sourceId)).toBe(true);
      for (const key of ['sourceId', 'target', 'locator', 'usageContext']) {
        expect(reads.get(key)).toBe(1);
      }
    });

    it('captures each nested target property once before retaining the snapshot', () => {
      const suppliedTarget = target();
      const reads = new Map<PropertyKey, number>();
      const proxyTarget = new Proxy(suppliedTarget, {
        get(object, key, receiver) {
          const count = (reads.get(key) ?? 0) + 1;
          reads.set(key, count);
          if (key === 'kind' && count > 1) return 'unsupported';
          return Reflect.get(object, key, receiver);
        },
      });
      const value = Citation.create({
        sourceId: source(),
        target: proxyTarget,
      });
      Object.assign(suppliedTarget, { meaningRevision: 99 });
      expect(value.target).toEqual(target());
      expect(Object.isFrozen(value.target)).toBe(true);
      for (const key of ['kind', 'subjectId', 'meaningRevision']) {
        expect(reads.get(key)).toBe(1);
      }
    });

    it('validates the first captured Proxy source instead of a later valid value', () => {
      let reads = 0;
      const input = new Proxy(
        { sourceId: source(), target: target() },
        {
          get: (object, key) =>
            key === 'sourceId' && ++reads === 1
              ? { value: 'forged' }
              : Reflect.get(object, key),
        },
      );
      expect(() => Citation.create(input)).toThrow(SourceDomainError);
      expect(reads).toBe(1);
    });

    it('accepts Number.MAX_SAFE_INTEGER as an exact meaning revision', () => {
      expect(citation(Number.MAX_SAFE_INTEGER).target.meaningRevision).toBe(
        Number.MAX_SAFE_INTEGER,
      );
    });

    it('reuses a source across typed subjects with independent use context', () => {
      const id = source();
      const first = Citation.create({
        sourceId: id,
        target: target(),
        locator: 'Synthetic page 1',
        usageContext: 'Synthetic naming claim',
      });
      const second = Citation.create({
        sourceId: id,
        target: {
          kind: 'population-observation',
          subjectId: 'synthetic::observation/beta',
          meaningRevision: 3,
        },
        locator: 'Synthetic page 8',
      });
      expect(first.sourceId).toBe(second.sourceId);
      expect(first.target.kind).toBe('knowledge-claim');
      expect(second.target.kind).toBe('population-observation');
      expect(second.locator).toBe('Synthetic page 8');
      expect(first.locator).toBe('Synthetic page 1');
      expect(second.usageContext).toBeUndefined();
    });

    it('allows multiple sources for the same exact meaning revision', () => {
      const first = citation();
      const second = Citation.create({
        sourceId: SourceId.from('synthetic::source/beta'),
        target: target(),
      });
      expect(first.target).toEqual(second.target);
      expect(first.sourceId.equals(second.sourceId)).toBe(false);
    });

    it('snapshots caller-owned target and freezes the retained graph', () => {
      const suppliedTarget = target();
      const input = {
        sourceId: source(),
        target: suppliedTarget,
        locator: 'Synthetic locator',
      };
      const value = Citation.create(input);
      Object.assign(suppliedTarget, {
        subjectId: 'changed',
        meaningRevision: 99,
      });
      input.locator = 'changed';
      expect(value.target).toEqual(target());
      expect(value.locator).toBe('Synthetic locator');
      expect(Object.isFrozen(value.target)).toBe(true);
      expect(Object.isFrozen(value.sourceId)).toBe(true);
      expect(Object.isFrozen(value)).toBe(true);
      expect(() =>
        Object.assign(value.target, { meaningRevision: 99 }),
      ).toThrow(TypeError);
    });

    it.each([0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, '1'])(
      'rejects invalid meaning revision %p',
      (revision) => {
        expect(() => citation(revision as number)).toThrow(SourceDomainError);
      },
    );

    it.each([
      { kind: 'village', subjectId: 'synthetic', meaningRevision: 1 },
      { kind: 'knowledge-claim', subjectId: '', meaningRevision: 1 },
      { kind: 'knowledge-claim', subjectId: 'synthetic' },
      null,
      [],
    ])('rejects invalid exact target %p', (value) => {
      expect(() =>
        Citation.create({
          sourceId: source(),
          target: value as CitationTarget,
        }),
      ).toThrow(SourceDomainError);
    });

    it('allows absent use context but rejects blank or non-string supplied context', () => {
      expect(citation().locator).toBeUndefined();
      expect(() =>
        Citation.create({ sourceId: source(), target: target(), locator: ' ' }),
      ).toThrow(SourceDomainError);
      expect(() =>
        Citation.create({
          sourceId: source(),
          target: target(),
          usageContext: null as unknown as string,
        }),
      ).toThrow(SourceDomainError);
    });

    it('rejects unknown authority fields and target accessors', () => {
      expect(() =>
        Citation.create({
          sourceId: source(),
          target: target(),
          verified: true,
        } as Parameters<typeof Citation.create>[0]),
      ).toThrow(SourceDomainError);
      const getter = jest.fn(() => 1);
      const suppliedTarget = {
        kind: 'knowledge-claim',
        subjectId: 'synthetic',
      };
      Object.defineProperty(suppliedTarget, 'meaningRevision', { get: getter });
      expect(() =>
        Citation.create({
          sourceId: source(),
          target: suppliedTarget as CitationTarget,
        }),
      ).toThrow(SourceDomainError);
      expect(getter).not.toHaveBeenCalled();
    });
  });

  describe('EvidenceEvent', () => {
    it.each([null, undefined, [], 'synthetic', 42, true, {}, () => undefined])(
      'rejects invalid outer input %p with a domain error',
      (input) => {
        expect(() =>
          EvidenceEvent.create(input as CreateEvidenceEvent),
        ).toThrow(SourceDomainError);
      },
    );

    it('captures each Proxy property once and retains the validated citation', () => {
      const supplied = eventInput();
      const mutableReplacement = { target: { meaningRevision: 999 } };
      const reads = new Map<PropertyKey, number>();
      const input = new Proxy(supplied, {
        get(object, key, receiver) {
          const count = (reads.get(key) ?? 0) + 1;
          reads.set(key, count);
          if (key === 'citation' && count > 1) return mutableReplacement;
          return Reflect.get(object, key, receiver);
        },
      });
      const event = EvidenceEvent.create(input);
      mutableReplacement.target.meaningRevision = 1000;
      expect(event.citation).toBe(supplied.citation);
      expect(event.meaningRevision).toBe(2);
      expect(Object.isFrozen(event.citation)).toBe(true);
      for (const key of Object.keys(supplied)) {
        expect(reads.get(key)).toBe(1);
      }
    });

    it('validates captured Proxy evidence versions rather than later valid replacements', () => {
      let reads = 0;
      const input = new Proxy(eventInput(), {
        get(object, key, receiver) {
          if (key === 'evidenceVersion') return ++reads === 1 ? 0 : 1;
          return Reflect.get(object, key, receiver);
        },
      });
      expect(() => EvidenceEvent.create(input)).toThrow(SourceDomainError);
      expect(reads).toBe(1);
    });

    it('accepts Number.MAX_SAFE_INTEGER independently for both versions', () => {
      const event = EvidenceEvent.create({
        ...eventInput(),
        citation: citation(Number.MAX_SAFE_INTEGER),
        evidenceVersion: Number.MAX_SAFE_INTEGER,
      });
      expect(event.meaningRevision).toBe(Number.MAX_SAFE_INTEGER);
      expect(event.evidenceVersion).toBe(Number.MAX_SAFE_INTEGER);
    });

    it('separates meaning revision from supplied evidence version without a head manager', () => {
      const input = eventInput();
      const first = EvidenceEvent.create(input);
      const second = EvidenceEvent.create({
        ...input,
        eventId: 'synthetic::event/beta',
        evidenceVersion: 8,
      });
      expect(first.meaningRevision).toBe(2);
      expect(first.evidenceVersion).toBe(7);
      expect(second.meaningRevision).toBe(2);
      expect(second.evidenceVersion).toBe(8);
      expect(first.citation).toBe(second.citation);
      expect(first.evidenceVersion).toBe(7);
    });

    it('retains immutable supplied values rather than caller records or Dates', () => {
      const input = eventInput();
      const event = EvidenceEvent.create(input);
      Object.assign(input, {
        actorRef: 'changed',
        recordedAt: 'changed',
        reason: 'changed',
        citation: citation(9),
      });
      expect(event.actorRef).toBe('synthetic::actor/alpha');
      expect(event.recordedAt).toBe('2026-11-17T10:00:00.000Z');
      expect(event.reason).toBe('Synthetic evidence supplementation');
      expect(event.meaningRevision).toBe(2);
      expect(Object.isFrozen(event)).toBe(true);
      expect(Object.isFrozen(event.citation)).toBe(true);
      expect(() => Object.assign(event, { evidenceVersion: 9 })).toThrow(
        TypeError,
      );
    });

    it.each([0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, '7'])(
      'rejects invalid event evidence version %p',
      (version) => {
        expect(() =>
          EvidenceEvent.create({
            ...eventInput(),
            evidenceVersion: version as number,
          }),
        ).toThrow(SourceDomainError);
      },
    );

    it.each([
      'not a date',
      '2026-02-30T10:00:00.000Z',
      '2026-11-17',
      '2026-11-17T12:00:00.000+02:00',
      '',
      new Date('2026-11-17T10:00:00.000Z'),
    ])('rejects invalid or noncanonical supplied time %p', (time) => {
      expect(() =>
        EvidenceEvent.create({ ...eventInput(), recordedAt: time as string }),
      ).toThrow(SourceDomainError);
    });

    it.each(['eventId', 'actorRef', 'reason'] as const)(
      'requires nonblank %s',
      (field) => {
        expect(() =>
          EvidenceEvent.create({ ...eventInput(), [field]: ' ' }),
        ).toThrow(SourceDomainError);
      },
    );

    it('rejects forged citations and unknown permission flags', () => {
      const forged = Object.assign(
        Object.create(Citation.prototype),
        citation(),
      );
      expect(() =>
        EvidenceEvent.create({ ...eventInput(), citation: forged }),
      ).toThrow(SourceDomainError);
      expect(() =>
        EvidenceEvent.create({
          ...eventInput(),
          public: true,
        } as CreateEvidenceEvent),
      ).toThrow(SourceDomainError);
    });

    it('does not authenticate supplied attribution or grant rights/verification', () => {
      const event = EvidenceEvent.create(eventInput());
      expect(event.actorRef).toBe('synthetic::actor/alpha');
      for (const flag of [
        'authorized',
        'verified',
        'public',
        'rightsApproved',
      ]) {
        expect(flag in event).toBe(false);
      }
    });
  });
});
