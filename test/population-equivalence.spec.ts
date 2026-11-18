import {
  AdmitPopulationObservation,
  classifyPopulationSubmission,
  ClassifyPopulationSubmission,
  comparePopulationObservationSemantics,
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
const UNCHANGED = PopulationSubmissionIntent.UnchangedResubmission;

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

/** Admits a fully known synthetic observation; every call gets a distinct ID. */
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
  intent: PopulationSubmissionIntent = UNCHANGED,
): PopulationEquivalenceResult =>
  classifyPopulationSubmission({ intent, candidate, existing });

const EXACT = {
  kind: 'exact-resubmission',
  differingDimensions: [],
  unresolvedDimensions: [],
};

const notEquivalent = (
  differingDimensions: PopulationEquivalenceDimension[],
  unresolvedDimensions: PopulationEquivalenceDimension[] = [],
) => ({ kind: 'not-equivalent', differingDimensions, unresolvedDimensions });

const indeterminate = (
  ...unresolvedDimensions: PopulationEquivalenceDimension[]
) => ({ kind: 'indeterminate', differingDimensions: [], unresolvedDimensions });

const unknownSource = { source: PopulationSourceContext.unknown() };
const unknownPeriod = { referencePeriod: PopulationReferencePeriod.unknown() };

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
  describe('exact resubmission (unchanged-resubmission intent only)', () => {
    it('classifies all known matching dimensions with different IDs as exact', () => {
      const existing = observe();
      const candidate = observe();

      expect(candidate.id.equals(existing.id)).toBe(false);
      expect(candidate.definition?.value).toBe(existing.definition?.value);
      expect(candidate.coverage?.value).toBe(existing.coverage?.value);
      expect(classify(candidate, existing)).toEqual(EXACT);
    });

    it('requires identical source reference, citation context and period precision', () => {
      const exactContext = {
        referencePeriod: PopulationReferencePeriod.known({
          value: '2000-07-01',
          precision: PopulationReferencePeriodPrecision.Day,
        }),
        source: traceable('source::synthetic/census', 'Table 3, row 12'),
      };

      expect(classify(observe(exactContext), observe(exactContext))).toEqual(
        EXACT,
      );
    });

    it('compares counts with exact bigint semantics', () => {
      expect(
        classify(
          observe({ count: PopulationCount.from('1200') }),
          observe({ count: PopulationCount.from(1200n) }),
        ),
      ).toEqual(EXACT);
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
      ).toEqual(EXACT);
    });
  });

  describe('submission intent eligibility', () => {
    const INELIGIBLE_INTENT = new PopulationDomainError(
      'Population submission classification supports only unchanged-resubmission intent; new-observation, additional-evidence and correction are not eligible for resubmission classification.',
    );
    const ineligibleIntents = [
      PopulationSubmissionIntent.NewObservation,
      PopulationSubmissionIntent.AdditionalEvidence,
      PopulationSubmissionIntent.Correction,
    ];

    it('declares four distinct submission intents', () => {
      expect(Object.values(PopulationSubmissionIntent)).toEqual([
        'new-observation',
        'unchanged-resubmission',
        'additional-evidence',
        'correction',
      ]);
      expect(new Set(Object.values(PopulationSubmissionIntent)).size).toBe(4);
      expect(PopulationSubmissionIntent.UnchangedResubmission).not.toBe(
        PopulationSubmissionIntent.NewObservation,
      );
    });

    it('keeps submission intents out of the semantic dimensions', () => {
      const dimensions: string[] = Object.values(
        PopulationEquivalenceDimension,
      );

      for (const intent of Object.values(PopulationSubmissionIntent)) {
        expect(dimensions).not.toContain(intent);
      }
    });

    it('never treats a new observation with six matching dimensions as an unchanged retry', () => {
      const existing = observe();
      const candidate = observe();
      let result: PopulationEquivalenceResult | undefined;

      expect(
        comparePopulationObservationSemantics(candidate, existing).kind,
      ).toBe('equivalent');
      expect(() => {
        result = classify(
          candidate,
          existing,
          PopulationSubmissionIntent.NewObservation,
        );
      }).toThrow(INELIGIBLE_INTENT);
      expect(result).toBeUndefined();
    });

    it('never reports a new observation as not-equivalent because of its intent', () => {
      const existing = observe();
      const candidate = observe({ count: PopulationCount.from('1450') });
      let result: PopulationEquivalenceResult | undefined;

      expect(
        comparePopulationObservationSemantics(candidate, existing).kind,
      ).toBe('not-equivalent');
      expect(() => {
        result = classify(
          candidate,
          existing,
          PopulationSubmissionIntent.NewObservation,
        );
      }).toThrow(INELIGIBLE_INTENT);
      expect(result).toBeUndefined();
    });

    it.each(ineligibleIntents)(
      'rejects %s intent even when every semantic dimension matches',
      (intent) => {
        expect(() => classify(observe(), observe(), intent)).toThrow(
          INELIGIBLE_INTENT,
        );
      },
    );

    it.each(ineligibleIntents)(
      'rejects %s intent instead of reporting semantic differences',
      (intent) => {
        expect(() =>
          classify(
            observe({ count: PopulationCount.from('1250'), ...unknownSource }),
            observe(),
            intent,
          ),
        ).toThrow(INELIGIBLE_INTENT);
      },
    );

    it.each(ineligibleIntents)(
      'rejects %s intent before any observation is inspected',
      (intent) => {
        const forged = Object.freeze(
          Object.create(PopulationObservation.prototype),
        ) as PopulationObservation;

        expect(() =>
          classifyPopulationSubmission({
            intent,
            candidate: forged,
            existing: forged,
          }),
        ).toThrow(INELIGIBLE_INTENT);
      },
    );

    it('classifies only unchanged-resubmission intent', () => {
      const eligible = Object.values(PopulationSubmissionIntent).filter(
        (intent) => {
          try {
            classify(observe(), observe(), intent);
            return true;
          } catch (error) {
            expect(error).toEqual(INELIGIBLE_INTENT);
            return false;
          }
        },
      );

      expect(eligible).toEqual([
        PopulationSubmissionIntent.UnchangedResubmission,
      ]);
    });

    it.each([
      ['undefined', undefined],
      ['null', null],
      ['exact-resubmission outcome used as an intent', 'exact-resubmission'],
      ['corroboration', 'corroboration'],
      ['NEW-OBSERVATION', 'NEW-OBSERVATION'],
      ['UNCHANGED-RESUBMISSION', 'UNCHANGED-RESUBMISSION'],
      ['unchanged resubmission with a space', 'unchanged resubmission'],
      ['unchanged_resubmission with an underscore', 'unchanged_resubmission'],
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
      expect(() =>
        classifyPopulationSubmission({
          candidate: observe(),
          existing: observe(),
        } as unknown as ClassifyPopulationSubmission),
      ).toThrow(
        new PopulationDomainError(
          'Population submission classification requires a supported submission intent.',
        ),
      );
    });
  });

  describe('corroboration boundary', () => {
    it('reports only dimensions without labelling corroboration', () => {
      const result = classify(
        observe({ source: traceable('source::synthetic/beta') }),
        observe({ source: traceable('source::synthetic/alpha') }),
      );

      expect(result).toEqual(notEquivalent([D.Source]));
      expect(Reflect.ownKeys(result).sort()).toEqual([
        'differingDimensions',
        'kind',
        'unresolvedDimensions',
      ]);
    });

    it('exposes no corroboration, distinct-observation or correction outcome', () => {
      const existing = observe();
      const kinds = new Set<string>([
        classify(observe(), existing).kind,
        classify(observe({ count: PopulationCount.from('1') }), existing).kind,
        classify(observe(unknownSource), existing).kind,
      ]);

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
        notEquivalent([dimension]),
      );
      expect(classify(observe(), observe(override))).toEqual(
        notEquivalent([dimension]),
      );
    });
  });

  describe('absent definition and coverage', () => {
    it('does not treat two absent definitions and coverages as a match', () => {
      const absent = { definition: undefined, coverage: undefined };

      expect(classify(observe(absent), observe(absent))).toEqual(
        indeterminate(D.Definition, D.Coverage),
      );
    });

    it.each([
      ['definition', { definition: undefined }, D.Definition],
      ['coverage', { coverage: undefined }, D.Coverage],
    ] as const)(
      'treats an absent %s on either side as unresolved, not differing',
      (_label, absent, dimension) => {
        expect(classify(observe(absent), observe())).toEqual(
          indeterminate(dimension),
        );
        expect(classify(observe(), observe(absent))).toEqual(
          indeterminate(dimension),
        );
        expect(classify(observe(absent), observe(absent))).toEqual(
          indeterminate(dimension),
        );
      },
    );

    it('never classifies a submission with absent basis information as exact', () => {
      const variants: Partial<AdmitPopulationObservation>[] = [
        {},
        { definition: undefined },
        { coverage: undefined },
        { definition: undefined, coverage: undefined },
      ];

      for (const left of variants) {
        for (const right of variants) {
          const result = classify(observe(left), observe(right));
          const bothSupplied =
            !('definition' in left) &&
            !('coverage' in left) &&
            !('definition' in right) &&
            !('coverage' in right);
          expect(result.kind === 'exact-resubmission').toBe(bothSupplied);
        }
      }
    });

    it('does not fabricate a definition or coverage for absent values', () => {
      const candidate = observe({ definition: undefined, coverage: undefined });

      classify(candidate, observe());

      expect(candidate.definition).toBeUndefined();
      expect(candidate.coverage).toBeUndefined();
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
      ).toEqual(notEquivalent([D.Definition]));
    });

    it('does not normalize Unicode (NFC versus NFD)', () => {
      const nfc = 'résidents';
      const nfd = 'résidents';
      expect(nfc).not.toBe(nfd);
      expect(nfc.normalize('NFC')).toBe(nfd.normalize('NFC'));

      expect(
        classify(
          observe({ coverage: PopulationCoverage.from(nfc) }),
          observe({ coverage: PopulationCoverage.from(nfd) }),
        ),
      ).toEqual(notEquivalent([D.Coverage]));
    });

    it('matches identical Arabic text exactly', () => {
      const arabic = {
        definition: PopulationDefinition.from('السكان المقيمون'),
        coverage: PopulationCoverage.from('كامل حدود القرية'),
      };

      expect(classify(observe(arabic), observe(arabic))).toEqual(EXACT);
    });
  });

  describe('unknown values', () => {
    it('does not treat two unknown sources as proof of equality', () => {
      expect(classify(observe(unknownSource), observe(unknownSource))).toEqual(
        indeterminate(D.Source),
      );
    });

    it('does not treat two unknown periods as proof of equality', () => {
      expect(classify(observe(unknownPeriod), observe(unknownPeriod))).toEqual(
        indeterminate(D.ReferencePeriod),
      );
    });

    it('treats known versus unknown period as unresolved, not differing', () => {
      expect(classify(observe(unknownPeriod), observe())).toEqual(
        indeterminate(D.ReferencePeriod),
      );
      expect(classify(observe(), observe(unknownPeriod))).toEqual(
        indeterminate(D.ReferencePeriod),
      );
    });

    it('treats traceable versus unknown source as unresolved, not differing', () => {
      expect(classify(observe(unknownSource), observe())).toEqual(
        indeterminate(D.Source),
      );
      expect(classify(observe(), observe(unknownSource))).toEqual(
        indeterminate(D.Source),
      );
    });

    it('reports multiple unresolved dimensions in fixed order', () => {
      // D08 rejects an observation with both period and source unknown, so
      // each side carries one unknown.
      expect(
        classify(
          observe({ ...unknownSource, coverage: undefined }),
          observe(unknownPeriod),
        ),
      ).toEqual(indeterminate(D.ReferencePeriod, D.Coverage, D.Source));
    });
  });

  describe('precedence of known differences over unresolved dimensions', () => {
    it('keeps a known count difference alongside an unknown source', () => {
      expect(
        classify(
          observe({ ...unknownSource, count: PopulationCount.from('1450') }),
          observe(unknownSource),
        ),
      ).toEqual(notEquivalent([D.Count], [D.Source]));
    });

    it('keeps a known count difference alongside an unknown period', () => {
      expect(
        classify(
          observe({ ...unknownPeriod, count: PopulationCount.from('1450') }),
          observe(),
        ),
      ).toEqual(notEquivalent([D.Count], [D.ReferencePeriod]));
    });

    it('keeps a known village difference alongside an absent coverage', () => {
      expect(
        classify(
          observe({
            villageId: VillageId.from('village::synthetic/beta'),
            coverage: undefined,
          }),
          observe(),
        ),
      ).toEqual(notEquivalent([D.Village], [D.Coverage]));
    });

    it('keeps multiple known differences and multiple unresolved dimensions', () => {
      expect(
        classify(
          observe({
            villageId: VillageId.from('village::synthetic/beta'),
            count: PopulationCount.from('1450'),
            definition: undefined,
            ...unknownSource,
          }),
          observe(unknownPeriod),
        ),
      ).toEqual(
        notEquivalent(
          [D.Village, D.Count],
          [D.ReferencePeriod, D.Definition, D.Source],
        ),
      );
    });
  });

  describe('self-comparison', () => {
    it('classifies a fully known observation compared with itself as exact', () => {
      const observation = observe();

      expect(classify(observation, observation)).toEqual(EXACT);
    });

    it('keeps an observation with an unknown period indeterminate against itself', () => {
      const observation = observe(unknownPeriod);

      expect(classify(observation, observation)).toEqual(
        indeterminate(D.ReferencePeriod),
      );
    });

    it('keeps an observation with an unknown source indeterminate against itself', () => {
      const observation = observe(unknownSource);

      expect(classify(observation, observation)).toEqual(
        indeterminate(D.Source),
      );
    });

    it('keeps an observation without definition or coverage indeterminate against itself', () => {
      const observation = observe({
        definition: undefined,
        coverage: undefined,
      });

      expect(classify(observation, observation)).toEqual(
        indeterminate(D.Definition, D.Coverage),
      );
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
    it('reports all six differences in the fixed dimension order', () => {
      const result = classify(
        observe({
          villageId: VillageId.from('village::synthetic/beta'),
          referencePeriod: knownYear('2001'),
          definition: PopulationDefinition.from('de facto population'),
          coverage: PopulationCoverage.from('registered households only'),
          count: PopulationCount.from('1450'),
          source: traceable('source::synthetic/beta'),
        }),
        observe(),
      );

      expect(result).toEqual(
        notEquivalent([...POPULATION_EQUIVALENCE_DIMENSION_ORDER]),
      );
    });

    it('returns the same result when candidate and existing swap', () => {
      const pairs: [PopulationObservation, PopulationObservation][] = [
        [observe(), observe()],
        [observe({ count: PopulationCount.from('1450') }), observe()],
        [observe(unknownSource), observe()],
        [observe({ coverage: undefined }), observe()],
        [
          observe({ count: PopulationCount.from('1450'), ...unknownSource }),
          observe(unknownPeriod),
        ],
      ];

      for (const [left, right] of pairs) {
        expect(classify(left, right)).toEqual(classify(right, left));
      }
    });

    it('declares a frozen fixed dimension order', () => {
      expect(POPULATION_EQUIVALENCE_DIMENSION_ORDER).toEqual([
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

  describe('semantic dimension structure', () => {
    it('declares exactly the six semantic dimensions and no submission intent', () => {
      const values = Object.values(PopulationEquivalenceDimension);

      expect(values).toHaveLength(6);
      expect([...values].sort()).toEqual(
        [...POPULATION_EQUIVALENCE_DIMENSION_ORDER].sort(),
      );
      expect(values).not.toContain('submissionIntent');
      expect(Object.keys(PopulationEquivalenceDimension)).not.toContain(
        'SubmissionIntent',
      );
    });

    it('never reports submission intent as a differing or unresolved dimension', () => {
      const results = [
        classify(observe(), observe()),
        classify(observe({ count: PopulationCount.from('1450') }), observe()),
        classify(observe(unknownSource), observe(unknownPeriod)),
        classify(observe({ definition: undefined }), observe()),
        classify(
          observe({
            villageId: VillageId.from('village::synthetic/beta'),
            coverage: undefined,
            ...unknownSource,
          }),
          observe(),
        ),
      ];

      for (const result of results) {
        const reported: string[] = [
          ...result.differingDimensions,
          ...result.unresolvedDimensions,
        ];
        expect(reported).not.toContain('submissionIntent');
        for (const dimension of reported) {
          expect(POPULATION_EQUIVALENCE_DIMENSION_ORDER).toContain(dimension);
        }
      }
    });
  });

  describe('intent-free semantic comparison', () => {
    it('reports equal assertions with different IDs as equivalent', () => {
      expect(
        comparePopulationObservationSemantics(observe(), observe()),
      ).toEqual({
        kind: 'equivalent',
        differingDimensions: [],
        unresolvedDimensions: [],
      });
    });

    it('accepts no submission intent and carries no workflow outcome', () => {
      const comparison = comparePopulationObservationSemantics(
        observe({ count: PopulationCount.from('1450') }),
        observe(),
      );

      expect(comparePopulationObservationSemantics).toHaveLength(2);
      expect(Reflect.ownKeys(comparison).sort()).toEqual([
        'differingDimensions',
        'kind',
        'unresolvedDimensions',
      ]);
      expect(comparison).toEqual(notEquivalent([D.Count]));
    });

    it.each([
      [
        'village',
        { villageId: VillageId.from('village::synthetic/beta') },
        D.Village,
      ],
      [
        'reference period',
        { referencePeriod: knownYear('2001') },
        D.ReferencePeriod,
      ],
      [
        'definition',
        { definition: PopulationDefinition.from('de facto population') },
        D.Definition,
      ],
      [
        'coverage',
        { coverage: PopulationCoverage.from('registered households only') },
        D.Coverage,
      ],
      ['count', { count: PopulationCount.from('1450') }, D.Count],
      ['source', { source: traceable('source::synthetic/beta') }, D.Source],
    ] as const)('reports a differing %s', (_label, override, dimension) => {
      expect(
        comparePopulationObservationSemantics(observe(override), observe()),
      ).toEqual(notEquivalent([dimension]));
    });

    it('keeps known differences and unresolved dimensions together', () => {
      expect(
        comparePopulationObservationSemantics(
          observe({ count: PopulationCount.from('1450'), ...unknownSource }),
          observe({ coverage: undefined }),
        ),
      ).toEqual(notEquivalent([D.Count], [D.Coverage, D.Source]));
    });

    it('reports unknown or absent information as indeterminate', () => {
      expect(
        comparePopulationObservationSemantics(
          observe(unknownPeriod),
          observe({ definition: undefined }),
        ),
      ).toEqual(indeterminate(D.ReferencePeriod, D.Definition));
    });

    it.each([
      [
        'prototype-forged',
        () => Object.freeze(Object.create(PopulationObservation.prototype)),
      ],
      ['spread-copied', () => Object.freeze({ ...observe() })],
      ['Proxy-wrapped', () => new Proxy(observe(), {})],
      ['null', () => null],
    ])('rejects a %s observation on either side', (_label, make) => {
      const invalid = make() as PopulationObservation;
      const error = new PopulationDomainError(
        'Population observation comparison requires valid factory-created observations.',
      );

      expect(() =>
        comparePopulationObservationSemantics(invalid, observe()),
      ).toThrow(error);
      expect(() =>
        comparePopulationObservationSemantics(observe(), invalid),
      ).toThrow(error);
    });

    it('returns frozen results and frozen dimension lists', () => {
      const comparisons = [
        comparePopulationObservationSemantics(observe(), observe()),
        comparePopulationObservationSemantics(
          observe({ count: PopulationCount.from('1450') }),
          observe(),
        ),
        comparePopulationObservationSemantics(
          observe(unknownSource),
          observe(),
        ),
      ];

      for (const comparison of comparisons) {
        expect(Object.isFrozen(comparison)).toBe(true);
        expect(Object.isFrozen(comparison.differingDimensions)).toBe(true);
        expect(Object.isFrozen(comparison.unresolvedDimensions)).toBe(true);
      }
    });

    it('matches the unchanged-resubmission classification for the same pair', () => {
      const pairs: [PopulationObservation, PopulationObservation][] = [
        [observe(), observe()],
        [observe({ count: PopulationCount.from('1450') }), observe()],
        [observe(unknownSource), observe(unknownPeriod)],
        [
          observe({
            villageId: VillageId.from('village::synthetic/beta'),
            definition: undefined,
          }),
          observe(),
        ],
      ];

      for (const [candidate, existing] of pairs) {
        const comparison = comparePopulationObservationSemantics(
          candidate,
          existing,
        );
        const classification = classify(candidate, existing);

        expect(classification.kind).toBe(
          comparison.kind === 'equivalent'
            ? 'exact-resubmission'
            : comparison.kind,
        );
        expect(classification.differingDimensions).toEqual(
          comparison.differingDimensions,
        );
        expect(classification.unresolvedDimensions).toEqual(
          comparison.unresolvedDimensions,
        );
      }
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
            intent: UNCHANGED,
            candidate: make() as PopulationObservation,
            existing: observe(),
          }),
        ).toThrow(
          new PopulationDomainError(
            'Population observation comparison requires valid factory-created observations.',
          ),
        );
      },
    );

    it.each(invalidObservations)(
      'rejects a %s existing observation',
      (_label, make) => {
        expect(() =>
          classifyPopulationSubmission({
            intent: UNCHANGED,
            candidate: observe(),
            existing: make() as PopulationObservation,
          }),
        ).toThrow(
          new PopulationDomainError(
            'Population observation comparison requires valid factory-created observations.',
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
            ? UNCHANGED
            : PopulationSubmissionIntent.NewObservation;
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

      expect(classifyPopulationSubmission(input)).toEqual(EXACT);
      expect(reads).toEqual({ intent: 1, candidate: 1, existing: 1 });
    });

    it('uses only the first value read from a Proxy input', () => {
      let intentReads = 0;
      const input = new Proxy(
        { intent: UNCHANGED, candidate: observe(), existing: observe() },
        {
          get(target, property, receiver) {
            if (property === 'intent') {
              intentReads += 1;
              return intentReads === 1
                ? UNCHANGED
                : PopulationSubmissionIntent.NewObservation;
            }
            return Reflect.get(target, property, receiver);
          },
        },
      );

      expect(classifyPopulationSubmission(input)).toEqual(EXACT);
      expect(intentReads).toBe(1);
    });
  });

  describe('immutability and input preservation', () => {
    it('returns frozen results and frozen dimension lists for every kind', () => {
      const results = [
        classify(observe(), observe()),
        classify(
          observe({ count: PopulationCount.from('1450'), ...unknownSource }),
          observe(),
        ),
        classify(observe(unknownSource), observe()),
      ];

      expect(results.map((result) => result.kind)).toEqual([
        'exact-resubmission',
        'not-equivalent',
        'indeterminate',
      ]);
      for (const result of results) {
        expect(Object.isFrozen(result)).toBe(true);
        expect(Object.isFrozen(result.differingDimensions)).toBe(true);
        expect(Object.isFrozen(result.unresolvedDimensions)).toBe(true);
      }
    });

    it('does not mutate either observation', () => {
      const candidate = observe({
        count: PopulationCount.from('1450'),
        coverage: undefined,
      });
      const existing = observe(unknownSource);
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

      expect(classify(beta, alpha)).toEqual(notEquivalent([D.Count, D.Source]));
      expect(PopulationObservation.isFactoryCreated(alpha)).toBe(true);
      expect(PopulationObservation.isFactoryCreated(beta)).toBe(true);
      expect([snapshotOf(alpha), snapshotOf(beta)]).toEqual(before);
    });
  });
});
