import {
  AdmitPopulationObservation,
  classifyPopulationSubmission,
  ClassifyPopulationSubmission,
  POPULATION_EQUIVALENCE_DIMENSION_ORDER,
  PopulationAdmissionOutcome,
  PopulationContextEvidenceAssessment,
  PopulationCount,
  PopulationCoverage,
  PopulationDefinition,
  PopulationDomainError,
  PopulationEquivalenceDimension,
  PopulationEquivalenceResult,
  PopulationObservation,
  PopulationObservationId,
  PopulationReferencePeriod,
  PopulationReferencePeriodPrecision,
  PopulationSourceContext,
  PopulationSubmissionIntent,
} from '../src/modules/population/domain';
import { VillageId } from '../src/modules/village/domain';

const D = PopulationEquivalenceDimension;
const NEW = PopulationSubmissionIntent.NewObservation;

let sequence = 0;

const knownYear = (value = '2000') =>
  PopulationReferencePeriod.known({
    value,
    precision: PopulationReferencePeriodPrecision.Year,
  });

const traceable = (
  sourceReference = 'source::synthetic/alpha',
  citationContext = 'Synthetic table 1, page 4',
) => PopulationSourceContext.traceable({ sourceReference, citationContext });

/** Admits a synthetic observation; every call gets a fresh, distinct ID. */
const observe = (
  overrides: Partial<AdmitPopulationObservation> = {},
): PopulationObservation => {
  sequence += 1;
  const decision = PopulationObservation.admit({
    id: PopulationObservationId.from(`population::synthetic/${sequence}`),
    villageId: VillageId.from('village::synthetic/alpha'),
    count: PopulationCount.from('1200'),
    referencePeriod: knownYear(),
    source: traceable(),
    contextualEvidence: PopulationContextEvidenceAssessment.Sufficient,
    definition: PopulationDefinition.from('usual-resident population'),
    coverage: PopulationCoverage.from('entire village boundary'),
    ...overrides,
  });
  if (decision.outcome === PopulationAdmissionOutcome.Rejected) {
    throw new Error(`Unexpected rejection: ${decision.reason}`);
  }
  return decision.observation;
};

const classify = (
  candidate: PopulationObservation,
  existing: PopulationObservation,
  intent: PopulationSubmissionIntent = NEW,
): PopulationEquivalenceResult =>
  classifyPopulationSubmission({ intent, candidate, existing });

const differing = (...dimensions: PopulationEquivalenceDimension[]) => ({
  kind: 'not-equivalent',
  differingDimensions: dimensions,
});

const unresolved = (...dimensions: PopulationEquivalenceDimension[]) => ({
  kind: 'indeterminate',
  unresolvedDimensions: dimensions,
});

const snapshotOf = (observation: PopulationObservation) => ({
  id: observation.id.value,
  villageId: observation.villageId.value,
  count: observation.count.value,
  referencePeriod: { ...observation.referencePeriod },
  source: { ...observation.source },
  contextualEvidence: observation.contextualEvidence,
  definition: observation.definition?.value,
  coverage: observation.coverage?.value,
});

describe('Population submission equivalence (POP-01 Slice B)', () => {
  describe('exact resubmission (new-observation intent only)', () => {
    it('classifies fully known identical meaning with different IDs as exact', () => {
      const existing = observe();
      const candidate = observe();

      expect(candidate.id.equals(existing.id)).toBe(false);
      expect(classify(candidate, existing)).toEqual({
        kind: 'exact-resubmission',
      });
    });

    it('matches when definition and coverage are both absent', () => {
      const absent = { definition: undefined, coverage: undefined };

      expect(classify(observe(absent), observe(absent))).toEqual({
        kind: 'exact-resubmission',
      });
    });

    it('compares counts with exact bigint semantics', () => {
      expect(
        classify(
          observe({ count: PopulationCount.from('1200') }),
          observe({ count: PopulationCount.from(1200n) }),
        ),
      ).toEqual({ kind: 'exact-resubmission' });
    });

    it('excludes the contextual-evidence assessment from comparison', () => {
      expect(
        classify(
          observe({
            contextualEvidence: PopulationContextEvidenceAssessment.Sufficient,
          }),
          observe({
            contextualEvidence:
              PopulationContextEvidenceAssessment.Insufficient,
          }),
        ),
      ).toEqual({ kind: 'exact-resubmission' });
    });
  });

  describe('submission intent', () => {
    it.each([
      PopulationSubmissionIntent.Correction,
      PopulationSubmissionIntent.AdditionalEvidence,
    ])(
      'never classifies %s intent as exact even when every field matches',
      (intent) => {
        expect(classify(observe(), observe(), intent)).toEqual(
          differing(D.SubmissionIntent),
        );
      },
    );

    it('reports a declared correction together with other known differences', () => {
      expect(
        classify(
          observe({ count: PopulationCount.from('1250') }),
          observe(),
          PopulationSubmissionIntent.Correction,
        ),
      ).toEqual(differing(D.SubmissionIntent, D.Count));
    });

    it('does not hide a known intent difference behind an unresolved source', () => {
      const unknownSource = { source: PopulationSourceContext.unknown() };

      expect(
        classify(
          observe(unknownSource),
          observe(unknownSource),
          PopulationSubmissionIntent.Correction,
        ),
      ).toEqual(differing(D.SubmissionIntent));
    });

    it.each([
      ['undefined', undefined],
      ['null', null],
      ['exact-resubmission outcome used as an intent', 'exact-resubmission'],
      ['corroboration', 'corroboration'],
      ['NEW-OBSERVATION', 'NEW-OBSERVATION'],
      ['empty string', ''],
    ])('rejects unsupported intent: %s', (_label, intent) => {
      expect(() =>
        classifyPopulationSubmission({
          intent: intent as never,
          candidate: observe(),
          existing: observe(),
        }),
      ).toThrow(
        new PopulationDomainError(
          'Population submission classification requires a supported submission intent.',
        ),
      );
    });

    it('never defaults an omitted intent, even when every field matches', () => {
      const existing = observe();
      const candidate = observe();

      expect(() =>
        classifyPopulationSubmission({
          candidate,
          existing,
        } as unknown as ClassifyPopulationSubmission),
      ).toThrow(PopulationDomainError);
    });
  });

  describe('corroboration boundary', () => {
    it('reports only differing dimensions without labelling corroboration', () => {
      const result = classify(
        observe({ source: traceable('source::synthetic/beta') }),
        observe({ source: traceable('source::synthetic/alpha') }),
      );

      expect(result).toEqual(differing(D.Source));
      expect(Reflect.ownKeys(result).sort()).toEqual([
        'differingDimensions',
        'kind',
      ]);
    });

    it('exposes no corroboration, distinct-observation or correction outcome', () => {
      const kinds = new Set<string>();
      const existing = observe();
      kinds.add(classify(observe(), existing).kind);
      kinds.add(
        classify(observe({ count: PopulationCount.from('1') }), existing).kind,
      );
      kinds.add(
        classify(
          observe({ source: PopulationSourceContext.unknown() }),
          existing,
        ).kind,
      );

      expect([...kinds].sort()).toEqual([
        'exact-resubmission',
        'indeterminate',
        'not-equivalent',
      ]);
      expect(Object.values(PopulationSubmissionIntent)).not.toContain(
        'exact-resubmission',
      );
      expect(Object.values(PopulationSubmissionIntent)).not.toContain(
        'corroboration',
      );
    });
  });

  describe('each single differing dimension', () => {
    it.each([
      [
        'village',
        { villageId: VillageId.from('village::synthetic/beta') },
        D.Village,
      ],
      [
        'period value',
        { referencePeriod: knownYear('2001') },
        D.ReferencePeriod,
      ],
      [
        'period precision',
        {
          referencePeriod: PopulationReferencePeriod.known({
            value: '2000-01',
            precision: PopulationReferencePeriodPrecision.Month,
          }),
        },
        D.ReferencePeriod,
      ],
      [
        'definition text',
        { definition: PopulationDefinition.from('de facto population') },
        D.Definition,
      ],
      [
        'coverage text',
        { coverage: PopulationCoverage.from('registered households only') },
        D.Coverage,
      ],
      [
        'definition present on one side only',
        { definition: undefined },
        D.Definition,
      ],
      [
        'coverage present on one side only',
        { coverage: undefined },
        D.Coverage,
      ],
      ['count', { count: PopulationCount.from('1450') }, D.Count],
      [
        'source reference',
        { source: traceable('source::synthetic/beta') },
        D.Source,
      ],
      [
        'citation context',
        {
          source: traceable('source::synthetic/alpha', 'Synthetic table 2'),
        },
        D.Source,
      ],
    ] as const)('reports a differing %s', (_label, override, dimension) => {
      expect(classify(observe(override), observe())).toEqual(
        differing(dimension),
      );
      expect(classify(observe(), observe(override))).toEqual(
        differing(dimension),
      );
    });
  });

  describe('exact string semantics', () => {
    it.each([
      ['letter case', 'Usual-resident population'],
      ['leading whitespace', ' usual-resident population'],
      ['trailing whitespace', 'usual-resident population '],
      ['internal whitespace', 'usual-resident  population'],
    ])('treats a %s-only definition difference as a difference', (_l, text) => {
      expect(
        classify(
          observe({ definition: PopulationDefinition.from(text) }),
          observe(),
        ),
      ).toEqual(differing(D.Definition));
    });

    it('does not normalize Unicode (NFC versus NFD)', () => {
      const nfc = 'résidents';
      const nfd = 'résidents';
      expect(nfc.normalize('NFC')).toBe(nfd.normalize('NFC'));

      expect(
        classify(
          observe({ coverage: PopulationCoverage.from(nfc) }),
          observe({ coverage: PopulationCoverage.from(nfd) }),
        ),
      ).toEqual(differing(D.Coverage));
    });

    it('matches identical Arabic text exactly', () => {
      const arabic = {
        definition: PopulationDefinition.from('السكان المقيمون'),
        coverage: PopulationCoverage.from('كامل حدود القرية'),
      };

      expect(classify(observe(arabic), observe(arabic))).toEqual({
        kind: 'exact-resubmission',
      });
    });
  });

  describe('unknown values', () => {
    const unknownSource = { source: PopulationSourceContext.unknown() };
    const unknownPeriod = {
      referencePeriod: PopulationReferencePeriod.unknown(),
    };

    it('does not treat two unknown sources as proof of equality', () => {
      expect(classify(observe(unknownSource), observe(unknownSource))).toEqual(
        unresolved(D.Source),
      );
    });

    it('does not treat two unknown periods as proof of equality', () => {
      expect(classify(observe(unknownPeriod), observe(unknownPeriod))).toEqual(
        unresolved(D.ReferencePeriod),
      );
    });

    it('treats known versus unknown period as unresolved, not differing', () => {
      expect(classify(observe(unknownPeriod), observe())).toEqual(
        unresolved(D.ReferencePeriod),
      );
      expect(classify(observe(), observe(unknownPeriod))).toEqual(
        unresolved(D.ReferencePeriod),
      );
    });

    it('treats traceable versus unknown source as unresolved, not differing', () => {
      expect(classify(observe(unknownSource), observe())).toEqual(
        unresolved(D.Source),
      );
      expect(classify(observe(), observe(unknownSource))).toEqual(
        unresolved(D.Source),
      );
    });

    it('reports all unresolved dimensions in fixed order', () => {
      // D08 rejects an observation with both unknown, so each side carries one.
      expect(classify(observe(unknownSource), observe(unknownPeriod))).toEqual(
        unresolved(D.ReferencePeriod, D.Source),
      );
      expect(classify(observe(unknownPeriod), observe(unknownSource))).toEqual(
        unresolved(D.ReferencePeriod, D.Source),
      );
    });

    it('never hides a known difference behind an unknown value', () => {
      expect(
        classify(
          observe({ ...unknownSource, count: PopulationCount.from('1450') }),
          observe(unknownSource),
        ),
      ).toEqual(differing(D.Count));
    });
  });

  describe('self-comparison', () => {
    it('classifies a fully known observation compared with itself as exact', () => {
      const observation = observe();

      expect(classify(observation, observation)).toEqual({
        kind: 'exact-resubmission',
      });
    });

    it('keeps an observation with an unknown period indeterminate against itself', () => {
      const observation = observe({
        referencePeriod: PopulationReferencePeriod.unknown(),
      });

      expect(classify(observation, observation)).toEqual(
        unresolved(D.ReferencePeriod),
      );
    });

    it('keeps an observation with an unknown source indeterminate against itself', () => {
      const observation = observe({
        source: PopulationSourceContext.unknown(),
      });

      expect(classify(observation, observation)).toEqual(unresolved(D.Source));
    });

    it('cannot self-compare an observation with both unknown because D08 rejects it', () => {
      // D08 rejects unknown period plus unknown source, so no such observation exists.
      expect(
        PopulationObservation.admit({
          id: PopulationObservationId.from('population::self/both-unknown'),
          villageId: VillageId.from('village::synthetic/alpha'),
          count: PopulationCount.from('1200'),
          referencePeriod: PopulationReferencePeriod.unknown(),
          source: PopulationSourceContext.unknown(),
          contextualEvidence: PopulationContextEvidenceAssessment.Sufficient,
        }),
      ).toMatchObject({ outcome: PopulationAdmissionOutcome.Rejected });
    });
  });

  describe('determinism', () => {
    it('reports several differences in the fixed dimension order', () => {
      const result = classify(
        observe({
          villageId: VillageId.from('village::synthetic/beta'),
          referencePeriod: knownYear('2001'),
          definition: PopulationDefinition.from('de facto population'),
          coverage: undefined,
          count: PopulationCount.from('1450'),
          source: traceable('source::synthetic/beta'),
        }),
        observe(),
        PopulationSubmissionIntent.Correction,
      );

      expect(result).toEqual(
        differing(...POPULATION_EQUIVALENCE_DIMENSION_ORDER),
      );
    });

    it('returns the same kind and dimensions when candidate and existing swap', () => {
      const pairs: [PopulationObservation, PopulationObservation][] = [
        [observe(), observe()],
        [observe({ count: PopulationCount.from('1450') }), observe()],
        [observe({ source: PopulationSourceContext.unknown() }), observe()],
        [observe({ coverage: undefined }), observe()],
      ];

      for (const [left, right] of pairs) {
        expect(classify(left, right)).toEqual(classify(right, left));
      }
    });

    it('declares a frozen fixed dimension order', () => {
      expect(POPULATION_EQUIVALENCE_DIMENSION_ORDER).toEqual([
        'submissionIntent',
        'village',
        'referencePeriod',
        'definition',
        'coverage',
        'count',
        'source',
      ]);
      expect(Object.isFrozen(POPULATION_EQUIVALENCE_DIMENSION_ORDER)).toBe(
        true,
      );
    });
  });

  describe('invalid inputs', () => {
    it.each([
      ['null', null],
      ['undefined', undefined],
      ['array', []],
      ['string', 'new-observation'],
    ])('rejects a non-record input: %s', (_label, input) => {
      expect(() => classifyPopulationSubmission(input as never)).toThrow(
        new PopulationDomainError(
          'Population submission classification requires valid input.',
        ),
      );
    });

    const invalidObservations: [string, () => unknown][] = [
      ['missing', () => undefined],
      ['null', () => null],
      ['plain record', () => ({})],
      [
        'prototype-forged',
        () => Object.freeze(Object.create(PopulationObservation.prototype)),
      ],
      ['spread-copied', () => Object.freeze({ ...observe() })],
      ['Proxy-wrapped', () => new Proxy(observe(), {})],
    ];

    it.each(invalidObservations)(
      'rejects a %s candidate observation',
      (_label, make) => {
        expect(() =>
          classifyPopulationSubmission({
            intent: NEW,
            candidate: make() as PopulationObservation,
            existing: observe(),
          }),
        ).toThrow(
          new PopulationDomainError(
            'Population submission classification requires valid PopulationObservation values.',
          ),
        );
      },
    );

    it.each(invalidObservations)(
      'rejects a %s existing observation',
      (_label, make) => {
        expect(() =>
          classifyPopulationSubmission({
            intent: NEW,
            candidate: observe(),
            existing: make() as PopulationObservation,
          }),
        ).toThrow(
          new PopulationDomainError(
            'Population submission classification requires valid PopulationObservation values.',
          ),
        );
      },
    );

    it('captures each input property exactly once', () => {
      const existing = observe();
      const candidate = observe();
      const forged = Object.freeze(
        Object.create(PopulationObservation.prototype),
      ) as PopulationObservation;
      const reads = { intent: 0, candidate: 0, existing: 0 };
      const input = {
        get intent() {
          reads.intent += 1;
          return reads.intent === 1
            ? NEW
            : PopulationSubmissionIntent.Correction;
        },
        get candidate() {
          reads.candidate += 1;
          return reads.candidate === 1 ? candidate : forged;
        },
        get existing() {
          reads.existing += 1;
          return reads.existing === 1 ? existing : forged;
        },
      };

      expect(classifyPopulationSubmission(input)).toEqual({
        kind: 'exact-resubmission',
      });
      expect(reads).toEqual({ intent: 1, candidate: 1, existing: 1 });
    });

    it('uses only the first value read from a Proxy input', () => {
      let intentReads = 0;
      const input = new Proxy(
        { intent: NEW, candidate: observe(), existing: observe() },
        {
          get(target, property, receiver) {
            if (property === 'intent') {
              intentReads += 1;
              return intentReads === 1
                ? NEW
                : PopulationSubmissionIntent.Correction;
            }
            return Reflect.get(target, property, receiver);
          },
        },
      );

      expect(classifyPopulationSubmission(input)).toEqual({
        kind: 'exact-resubmission',
      });
      expect(intentReads).toBe(1);
    });
  });

  describe('immutability and input preservation', () => {
    it('returns frozen results and frozen dimension lists', () => {
      const exact = classify(observe(), observe());
      const different = classify(
        observe({ count: PopulationCount.from('1450') }),
        observe(),
      );
      const indeterminate = classify(
        observe({ source: PopulationSourceContext.unknown() }),
        observe(),
      );

      expect(Object.isFrozen(exact)).toBe(true);
      expect(Object.isFrozen(different)).toBe(true);
      expect(Object.isFrozen(indeterminate)).toBe(true);
      if (different.kind !== 'not-equivalent') throw new Error('unexpected');
      if (indeterminate.kind !== 'indeterminate') throw new Error('unexpected');
      expect(Object.isFrozen(different.differingDimensions)).toBe(true);
      expect(Object.isFrozen(indeterminate.unresolvedDimensions)).toBe(true);
    });

    it('does not mutate either observation', () => {
      const candidate = observe({ count: PopulationCount.from('1450') });
      const existing = observe();
      const before = [snapshotOf(candidate), snapshotOf(existing)];

      classify(candidate, existing);

      expect([snapshotOf(candidate), snapshotOf(existing)]).toEqual(before);
      expect(Object.isFrozen(candidate)).toBe(true);
      expect(Object.isFrozen(existing)).toBe(true);
    });
  });

  describe('D03 regression', () => {
    it('preserves competing same-period observations without selecting a winner', () => {
      const alpha = observe({
        count: PopulationCount.from('1200'),
        source: traceable('source::synthetic/alpha'),
      });
      const beta = observe({
        count: PopulationCount.from('1450'),
        source: traceable('source::synthetic/beta'),
      });
      const before = [snapshotOf(alpha), snapshotOf(beta)];

      expect(classify(beta, alpha)).toEqual(differing(D.Count, D.Source));
      expect(PopulationObservation.isFactoryCreated(alpha)).toBe(true);
      expect(PopulationObservation.isFactoryCreated(beta)).toBe(true);
      expect([snapshotOf(alpha), snapshotOf(beta)]).toEqual(before);
    });
  });
});
