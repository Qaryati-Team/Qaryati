import {
  PopulationAdmissionDecision,
  PopulationAdmissionOutcome,
  PopulationContextEvidenceAssessment,
  PopulationCount,
  PopulationCoverage,
  PopulationDefinition,
  PopulationDomainError,
  PopulationIncompletenessReason,
  PopulationObservation,
  PopulationObservationId,
  PopulationReferencePeriod,
  PopulationReferencePeriodPrecision,
  PopulationReferencePeriodQualifier,
  PopulationReferencePeriodState,
  PopulationRejectionReason,
  PopulationSourceContext,
  PopulationSourceState,
} from '../src/modules/population/domain';
import { VillageId } from '../src/modules/village/domain';

const knownYear = () =>
  PopulationReferencePeriod.known({
    value: '2000',
    precision: PopulationReferencePeriodPrecision.Year,
  });

const traceableSource = (reference = 'source::synthetic/alpha') =>
  PopulationSourceContext.traceable({
    sourceReference: reference,
    citationContext: 'Synthetic table 1, page 4',
  });

const admissionInput = () => ({
  id: PopulationObservationId.from('population::synthetic/observation-1'),
  villageId: VillageId.from('village::synthetic/alpha'),
  count: PopulationCount.from('1200'),
  referencePeriod: knownYear(),
  source: traceableSource(),
  contextualEvidence: PopulationContextEvidenceAssessment.Sufficient,
});

const expectAccepted = (
  decision: PopulationAdmissionDecision,
): PopulationObservation => {
  expect(decision.outcome).not.toBe(PopulationAdmissionOutcome.Rejected);
  if (decision.outcome === PopulationAdmissionOutcome.Rejected) {
    throw new Error(`Unexpected rejection: ${decision.reason}`);
  }
  return decision.observation;
};

describe('Population Domain Core', () => {
  describe('stable identity', () => {
    it('preserves an opaque observation ID independent of Village and period', () => {
      const id = PopulationObservationId.from(
        'supplied::not-derived-from-village-or-2000',
      );

      expect(id.value).toBe('supplied::not-derived-from-village-or-2000');
      expect(
        id.equals(
          PopulationObservationId.from(
            'supplied::not-derived-from-village-or-2000',
          ),
        ),
      ).toBe(true);
      expect(Object.isFrozen(id)).toBe(true);
    });

    it.each(['', '   ', null, undefined, 42, {}])(
      'rejects invalid observation identity %p',
      (value) => {
        expect(() => PopulationObservationId.from(value as string)).toThrow(
          'PopulationObservationId must not be blank.',
        );
      },
    );
  });

  describe('exact count', () => {
    it('accepts zero and preserves it as an exact integer', () => {
      const count = PopulationCount.from(0);

      expect(count.value).toBe(0n);
      expect(count.toString()).toBe('0');
    });

    it('preserves integers larger than JavaScript safe-number precision', () => {
      const exact = '900719925474099312345678901234567890';
      const count = PopulationCount.from(exact);

      expect(count.value).toBe(BigInt(exact));
      expect(count.toString()).toBe(exact);
      expect(count.equals(PopulationCount.from(BigInt(exact)))).toBe(true);
    });

    it('accepts only safe integer number inputs before converting to bigint', () => {
      expect(PopulationCount.from(Number.MAX_SAFE_INTEGER).value).toBe(
        BigInt(Number.MAX_SAFE_INTEGER),
      );
      expect(() => PopulationCount.from(Number.MAX_SAFE_INTEGER + 1)).toThrow(
        'Population count must be an exact nonnegative integer.',
      );
    });

    it.each([
      -1,
      -1n,
      1200.5,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      '',
      ' ',
      '-1',
      '1200.5',
      '1e3',
      null,
      undefined,
      {},
    ])(
      'rejects missing, negative, fractional or imprecise count %p',
      (value) => {
        expect(() => PopulationCount.from(value as never)).toThrow(
          'Population count must be an exact nonnegative integer.',
        );
      },
    );
  });

  describe('reference period precision', () => {
    it.each([
      ['2000', PopulationReferencePeriodPrecision.Year],
      ['2000-07', PopulationReferencePeriodPrecision.Month],
      ['2000-02-29', PopulationReferencePeriodPrecision.Day],
    ] as const)('preserves %s at %s precision', (value, precision) => {
      const period = PopulationReferencePeriod.known({ value, precision });

      expect(period.state).toBe(PopulationReferencePeriodState.Known);
      expect(period.value).toBe(value);
      expect(period.precision).toBe(precision);
      expect(period.isKnown).toBe(true);
    });

    it('preserves a mid-year qualifier without inventing a calendar day', () => {
      const period = PopulationReferencePeriod.known({
        value: '2021',
        precision: PopulationReferencePeriodPrecision.Year,
        qualifier: PopulationReferencePeriodQualifier.MidYear,
      });

      expect(period.value).toBe('2021');
      expect(period.precision).toBe(PopulationReferencePeriodPrecision.Year);
      expect(period.qualifier).toBe(PopulationReferencePeriodQualifier.MidYear);
      expect(
        period.equals(
          PopulationReferencePeriod.known({
            value: '2021',
            precision: PopulationReferencePeriodPrecision.Year,
          }),
        ),
      ).toBe(false);
    });

    it.each([
      ['2021-06', PopulationReferencePeriodPrecision.Month],
      ['2021-06-15', PopulationReferencePeriodPrecision.Day],
    ] as const)(
      'rejects a mid-year qualifier at %s precision %s',
      (value, precision) => {
        expect(() =>
          PopulationReferencePeriod.known({
            value,
            precision,
            qualifier: PopulationReferencePeriodQualifier.MidYear,
          }),
        ).toThrow(
          'Population reference period must match its supported precision.',
        );
      },
    );

    it('represents an unknown period without inventing a date or precision', () => {
      const period = PopulationReferencePeriod.unknown();

      expect(period.state).toBe(PopulationReferencePeriodState.Unknown);
      expect(period.value).toBeUndefined();
      expect(period.precision).toBeUndefined();
      expect(period.isKnown).toBe(false);
    });

    it.each([
      ['2000-01', PopulationReferencePeriodPrecision.Year],
      ['2000-13', PopulationReferencePeriodPrecision.Month],
      ['2001-02-29', PopulationReferencePeriodPrecision.Day],
      ['2000', 'century'],
    ])(
      'rejects period %s with unsupported precision %s',
      (value, precision) => {
        expect(() =>
          PopulationReferencePeriod.known({
            value,
            precision: precision as PopulationReferencePeriodPrecision,
          }),
        ).toThrow(
          'Population reference period must match its supported precision.',
        );
      },
    );

    it('captures stateful period properties exactly once', () => {
      let valueReads = 0;
      let precisionReads = 0;
      const input = {
        get value() {
          valueReads += 1;
          return valueReads === 1 ? '2000' : 'not-a-period';
        },
        get precision() {
          precisionReads += 1;
          return precisionReads === 1
            ? PopulationReferencePeriodPrecision.Year
            : ('century' as PopulationReferencePeriodPrecision);
        },
      };

      const period = PopulationReferencePeriod.known(input);

      expect(period.value).toBe('2000');
      expect(period.precision).toBe(PopulationReferencePeriodPrecision.Year);
      expect(valueReads).toBe(1);
      expect(precisionReads).toBe(1);
    });

    it('rejects an invalid Proxy precision without rereading it', () => {
      let precisionReads = 0;
      const input = new Proxy(
        {
          value: '2000',
          precision: PopulationReferencePeriodPrecision.Year,
        },
        {
          get(target, property, receiver) {
            if (property === 'precision') {
              precisionReads += 1;
              return precisionReads === 1
                ? 'century'
                : PopulationReferencePeriodPrecision.Year;
            }
            return Reflect.get(target, property, receiver);
          },
        },
      );

      expect(() => PopulationReferencePeriod.known(input)).toThrow(
        'Population reference period must match its supported precision.',
      );
      expect(precisionReads).toBe(1);
    });
  });

  describe('source context', () => {
    it('preserves a traceable reference without implying verification', () => {
      const source = traceableSource();

      expect(source.state).toBe(PopulationSourceState.Traceable);
      expect(source.sourceReference).toBe('source::synthetic/alpha');
      expect(source.citationContext).toBe('Synthetic table 1, page 4');
      expect(source.isTraceable).toBe(true);
      expect(Object.isFrozen(source)).toBe(true);
      expect(source).not.toHaveProperty('verified');
      expect(source).not.toHaveProperty('public');
    });

    it('represents an explicitly unknown source without placeholder values', () => {
      const source = PopulationSourceContext.unknown();

      expect(source.state).toBe(PopulationSourceState.Unknown);
      expect(source.sourceReference).toBeUndefined();
      expect(source.citationContext).toBeUndefined();
      expect(source.isTraceable).toBe(false);
    });

    it('rejects incomplete traceable-source input', () => {
      expect(() =>
        PopulationSourceContext.traceable({
          sourceReference: 'source::synthetic',
          citationContext: ' ',
        }),
      ).toThrow('Population citation context must not be blank.');
      expect(() => PopulationSourceContext.traceable(null as never)).toThrow(
        'Population source context requires valid traceable input.',
      );
    });
  });

  describe('D03 and D08 admission', () => {
    it('accepts a known period with traceable source context', () => {
      const decision = PopulationObservation.admit(admissionInput());
      const observation = expectAccepted(decision);

      expect(decision).toMatchObject({
        outcome: PopulationAdmissionOutcome.Accepted,
        incompletenessReasons: [],
      });
      expect(observation.count.toString()).toBe('1200');
      expect(observation.villageId.value).toBe('village::synthetic/alpha');
    });

    it('accepts a known period with unknown source as incomplete', () => {
      const decision = PopulationObservation.admit({
        ...admissionInput(),
        source: PopulationSourceContext.unknown(),
      });

      expect(decision).toMatchObject({
        outcome: PopulationAdmissionOutcome.AcceptedIncomplete,
        incompletenessReasons: [PopulationIncompletenessReason.UnknownSource],
      });
    });

    it('accepts a known period with unknown source as incomplete even when contextual evidence is insufficient', () => {
      const decision = PopulationObservation.admit({
        ...admissionInput(),
        source: PopulationSourceContext.unknown(),
        contextualEvidence: PopulationContextEvidenceAssessment.Insufficient,
      });

      expect(decision).toMatchObject({
        outcome: PopulationAdmissionOutcome.AcceptedIncomplete,
        incompletenessReasons: [PopulationIncompletenessReason.UnknownSource],
      });
    });

    it('accepts zero as an actual Population observation count', () => {
      const decision = PopulationObservation.admit({
        ...admissionInput(),
        count: PopulationCount.from(0),
      });
      const observation = expectAccepted(decision);

      expect(decision.outcome).toBe(PopulationAdmissionOutcome.Accepted);
      expect(observation.count.value).toBe(0n);
    });

    it('accepts an unknown period only with traceable and sufficient context', () => {
      const decision = PopulationObservation.admit({
        ...admissionInput(),
        referencePeriod: PopulationReferencePeriod.unknown(),
        contextualEvidence: PopulationContextEvidenceAssessment.Sufficient,
      });

      expect(decision).toMatchObject({
        outcome: PopulationAdmissionOutcome.AcceptedIncomplete,
        incompletenessReasons: [
          PopulationIncompletenessReason.UnknownReferencePeriod,
        ],
      });
      const observation = expectAccepted(decision);
      expect(observation.referencePeriod.value).toBeUndefined();
    });

    it('rejects an unknown period with unknown source', () => {
      expect(
        PopulationObservation.admit({
          ...admissionInput(),
          referencePeriod: PopulationReferencePeriod.unknown(),
          source: PopulationSourceContext.unknown(),
        }),
      ).toEqual({
        outcome: PopulationAdmissionOutcome.Rejected,
        reason: PopulationRejectionReason.UnknownPeriodAndSource,
      });
    });

    it('rejects an unknown period when traceable context is insufficient', () => {
      expect(
        PopulationObservation.admit({
          ...admissionInput(),
          referencePeriod: PopulationReferencePeriod.unknown(),
          contextualEvidence: PopulationContextEvidenceAssessment.Insufficient,
        }),
      ).toEqual({
        outcome: PopulationAdmissionOutcome.Rejected,
        reason: PopulationRejectionReason.InsufficientContext,
      });
    });

    it('preserves competing same-period observations without selecting a winner', () => {
      const common = {
        villageId: VillageId.from('village::synthetic/shared'),
        referencePeriod: knownYear(),
        contextualEvidence: PopulationContextEvidenceAssessment.Sufficient,
      };
      const first = expectAccepted(
        PopulationObservation.admit({
          ...common,
          id: PopulationObservationId.from('population::competing/alpha'),
          count: PopulationCount.from('1200'),
          source: traceableSource('source::synthetic/alpha'),
        }),
      );
      const second = expectAccepted(
        PopulationObservation.admit({
          ...common,
          id: PopulationObservationId.from('population::competing/beta'),
          count: PopulationCount.from('1450'),
          source: traceableSource('source::synthetic/beta'),
        }),
      );

      expect(first.sameIdentityAs(second)).toBe(false);
      expect(first.villageId.equals(second.villageId)).toBe(true);
      expect(first.referencePeriod.equals(second.referencePeriod)).toBe(true);
      expect([first.count.toString(), second.count.toString()]).toEqual([
        '1200',
        '1450',
      ]);
    });

    it('requires authentic factory-created domain dependencies', () => {
      const input = admissionInput();

      expect(() =>
        PopulationObservation.admit({
          ...input,
          id: Object.freeze(
            Object.create(PopulationObservationId.prototype),
          ) as PopulationObservationId,
        }),
      ).toThrow(
        'Population admission requires a valid PopulationObservationId.',
      );
      expect(() =>
        PopulationObservation.admit({
          ...input,
          villageId: Object.freeze(
            Object.create(VillageId.prototype),
          ) as VillageId,
        }),
      ).toThrow('Population admission requires a valid VillageId.');
      expect(() =>
        PopulationObservation.admit({
          ...input,
          count: Object.freeze(
            Object.create(PopulationCount.prototype),
          ) as PopulationCount,
        }),
      ).toThrow('Population admission requires a valid PopulationCount.');
      expect(() =>
        PopulationObservation.admit({
          ...input,
          referencePeriod: Object.freeze(
            Object.create(PopulationReferencePeriod.prototype),
          ) as PopulationReferencePeriod,
        }),
      ).toThrow('Population admission requires a valid reference period.');
      expect(() =>
        PopulationObservation.admit({
          ...input,
          source: Object.freeze(
            Object.create(PopulationSourceContext.prototype),
          ) as PopulationSourceContext,
        }),
      ).toThrow('Population admission requires a valid source context.');
    });

    it.each([null, []])('rejects non-record admission input %p', (input) => {
      expect(() => PopulationObservation.admit(input as never)).toThrow(
        'Population admission requires valid observation input.',
      );
    });

    it('captures every stateful admission property exactly once', () => {
      const valid = admissionInput();
      const reads = {
        id: 0,
        villageId: 0,
        count: 0,
        referencePeriod: 0,
        source: 0,
        contextualEvidence: 0,
      };
      const input = {
        get id() {
          reads.id += 1;
          return valid.id;
        },
        get villageId() {
          reads.villageId += 1;
          return valid.villageId;
        },
        get count() {
          reads.count += 1;
          return valid.count;
        },
        get referencePeriod() {
          reads.referencePeriod += 1;
          return valid.referencePeriod;
        },
        get source() {
          reads.source += 1;
          return valid.source;
        },
        get contextualEvidence() {
          reads.contextualEvidence += 1;
          return valid.contextualEvidence;
        },
      };

      const observation = expectAccepted(PopulationObservation.admit(input));

      expect(observation.id).toBe(valid.id);
      expect(reads).toEqual({
        id: 1,
        villageId: 1,
        count: 1,
        referencePeriod: 1,
        source: 1,
        contextualEvidence: 1,
      });
    });

    it('uses only the validated snapshot when a Proxy changes later reads', () => {
      const valid = admissionInput();
      const forgedSource = Object.freeze(
        Object.create(PopulationSourceContext.prototype),
      ) as PopulationSourceContext;
      let sourceReads = 0;
      const input = new Proxy(valid, {
        get(target, property, receiver) {
          if (property === 'source') {
            sourceReads += 1;
            return sourceReads === 1 ? valid.source : forgedSource;
          }
          return Reflect.get(target, property, receiver);
        },
      });

      const observation = expectAccepted(PopulationObservation.admit(input));

      expect(observation.source).toBe(valid.source);
      expect(PopulationSourceContext.isFactoryCreated(observation.source)).toBe(
        true,
      );
      expect(sourceReads).toBe(1);
    });

    it('rejects missing values rather than inventing a population observation', () => {
      expect(() =>
        PopulationObservation.admit({
          ...admissionInput(),
          count: undefined as never,
        }),
      ).toThrow('Population admission requires a valid PopulationCount.');
    });

    it('rejects unsupported contextual-evidence assessments', () => {
      expect(() =>
        PopulationObservation.admit({
          ...admissionInput(),
          contextualEvidence: 'self-asserted' as never,
        }),
      ).toThrow(
        'Population admission requires a supported contextual-evidence assessment.',
      );
    });

    it('returns immutable decisions and observations', () => {
      const decision = PopulationObservation.admit(admissionInput());
      const observation = expectAccepted(decision);

      expect(Object.isFrozen(decision)).toBe(true);
      if (decision.outcome === PopulationAdmissionOutcome.Rejected) {
        throw new Error(`Unexpected rejection: ${decision.reason}`);
      }
      expect(Object.isFrozen(decision.incompletenessReasons)).toBe(true);
      expect(Object.isFrozen(observation)).toBe(true);
      expect(PopulationObservation.isFactoryCreated(observation)).toBe(true);
    });
  });

  it('uses a Population-specific domain error type', () => {
    expect(() => PopulationCount.from(-1)).toThrow(PopulationDomainError);
  });

  describe('optional definition and coverage', () => {
    const definition = () =>
      PopulationDefinition.from('usual-resident population');
    const coverage = () => PopulationCoverage.from('entire village boundary');

    it('preserves supplied definition and coverage values exactly', () => {
      const suppliedDefinition = definition();
      const suppliedCoverage = coverage();
      const observation = expectAccepted(
        PopulationObservation.admit({
          ...admissionInput(),
          definition: suppliedDefinition,
          coverage: suppliedCoverage,
        }),
      );

      expect(observation.definition).toBe(suppliedDefinition);
      expect(observation.coverage).toBe(suppliedCoverage);
      expect(Object.isFrozen(observation)).toBe(true);
    });

    it('preserves absence without inventing a definition or coverage', () => {
      const observation = expectAccepted(
        PopulationObservation.admit(admissionInput()),
      );

      expect(observation.definition).toBeUndefined();
      expect(observation.coverage).toBeUndefined();
    });

    it('accepts one optional value while the other remains absent', () => {
      const observation = expectAccepted(
        PopulationObservation.admit({
          ...admissionInput(),
          coverage: coverage(),
        }),
      );

      expect(observation.definition).toBeUndefined();
      expect(observation.coverage?.value).toBe('entire village boundary');
    });

    it.each([
      [
        'prototype-forged definition',
        {
          definition: Object.freeze(
            Object.create(PopulationDefinition.prototype),
          ),
        },
        'Population admission requires a valid PopulationDefinition when supplied.',
      ],
      [
        'spread-forged definition',
        { definition: Object.freeze({ ...definition() }) },
        'Population admission requires a valid PopulationDefinition when supplied.',
      ],
      [
        'coverage supplied as definition',
        { definition: coverage() },
        'Population admission requires a valid PopulationDefinition when supplied.',
      ],
      [
        'null definition',
        { definition: null },
        'Population admission requires a valid PopulationDefinition when supplied.',
      ],
      [
        'raw string definition',
        { definition: 'usual-resident population' },
        'Population admission requires a valid PopulationDefinition when supplied.',
      ],
      [
        'prototype-forged coverage',
        {
          coverage: Object.freeze(Object.create(PopulationCoverage.prototype)),
        },
        'Population admission requires a valid PopulationCoverage when supplied.',
      ],
      [
        'Proxy-wrapped coverage',
        { coverage: new Proxy(coverage(), {}) },
        'Population admission requires a valid PopulationCoverage when supplied.',
      ],
      [
        'definition supplied as coverage',
        { coverage: definition() },
        'Population admission requires a valid PopulationCoverage when supplied.',
      ],
      [
        'null coverage',
        { coverage: null },
        'Population admission requires a valid PopulationCoverage when supplied.',
      ],
    ])('rejects %s', (_label, override, message) => {
      expect(() =>
        PopulationObservation.admit({
          ...admissionInput(),
          ...(override as object),
        }),
      ).toThrow(new PopulationDomainError(message));
    });

    it('captures optional definition and coverage exactly once', () => {
      const valid = admissionInput();
      const suppliedDefinition = definition();
      const suppliedCoverage = coverage();
      const forgedDefinition = Object.freeze(
        Object.create(PopulationDefinition.prototype),
      ) as PopulationDefinition;
      const reads = { definition: 0, coverage: 0 };
      const input = {
        ...valid,
        get definition() {
          reads.definition += 1;
          return reads.definition === 1 ? suppliedDefinition : forgedDefinition;
        },
        get coverage() {
          reads.coverage += 1;
          return reads.coverage === 1 ? suppliedCoverage : undefined;
        },
      };

      const observation = expectAccepted(PopulationObservation.admit(input));

      expect(observation.definition).toBe(suppliedDefinition);
      expect(observation.coverage).toBe(suppliedCoverage);
      expect(reads).toEqual({ definition: 1, coverage: 1 });
    });

    describe('D08 regression with definition and coverage supplied', () => {
      const summarize = (decision: PopulationAdmissionDecision) =>
        decision.outcome === PopulationAdmissionOutcome.Rejected
          ? { outcome: decision.outcome, reason: decision.reason }
          : {
              outcome: decision.outcome,
              incompletenessReasons: [...decision.incompletenessReasons],
            };

      it.each([
        [
          'known period and traceable source',
          {},
          {
            outcome: PopulationAdmissionOutcome.Accepted,
            incompletenessReasons: [],
          },
        ],
        [
          'known period and unknown source',
          { source: PopulationSourceContext.unknown() },
          {
            outcome: PopulationAdmissionOutcome.AcceptedIncomplete,
            incompletenessReasons: [
              PopulationIncompletenessReason.UnknownSource,
            ],
          },
        ],
        [
          'known period, unknown source and insufficient context',
          {
            source: PopulationSourceContext.unknown(),
            contextualEvidence:
              PopulationContextEvidenceAssessment.Insufficient,
          },
          {
            outcome: PopulationAdmissionOutcome.AcceptedIncomplete,
            incompletenessReasons: [
              PopulationIncompletenessReason.UnknownSource,
            ],
          },
        ],
        [
          'unknown period with traceable and sufficient context',
          { referencePeriod: PopulationReferencePeriod.unknown() },
          {
            outcome: PopulationAdmissionOutcome.AcceptedIncomplete,
            incompletenessReasons: [
              PopulationIncompletenessReason.UnknownReferencePeriod,
            ],
          },
        ],
        [
          'unknown period and unknown source',
          {
            referencePeriod: PopulationReferencePeriod.unknown(),
            source: PopulationSourceContext.unknown(),
          },
          {
            outcome: PopulationAdmissionOutcome.Rejected,
            reason: PopulationRejectionReason.UnknownPeriodAndSource,
          },
        ],
        [
          'unknown period with insufficient context',
          {
            referencePeriod: PopulationReferencePeriod.unknown(),
            contextualEvidence:
              PopulationContextEvidenceAssessment.Insufficient,
          },
          {
            outcome: PopulationAdmissionOutcome.Rejected,
            reason: PopulationRejectionReason.InsufficientContext,
          },
        ],
      ])('keeps the D08 outcome for %s', (_label, override, expected) => {
        const base = { ...admissionInput(), ...override };
        const withoutValues = PopulationObservation.admit(base);
        const withValues = PopulationObservation.admit({
          ...base,
          definition: definition(),
          coverage: coverage(),
        });

        expect(summarize(withoutValues)).toEqual(expected);
        expect(summarize(withValues)).toEqual(expected);
      });
    });
  });
});
