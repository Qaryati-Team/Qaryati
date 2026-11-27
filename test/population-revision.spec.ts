import {
  type AdmitPopulationObservation,
  comparePopulationObservationSemantics,
  PopulationAdmissionOutcome,
  PopulationContextEvidenceAssessment,
  PopulationCount,
  PopulationCoverage,
  PopulationDefinition,
  PopulationDomainError,
  PopulationEquivalenceDimension,
  PopulationObservation,
  PopulationObservationId,
  PopulationReferencePeriod,
  PopulationReferencePeriodPrecision,
  PopulationRevision,
  PopulationSourceContext,
} from '../src/modules/population/domain';
import { VillageId } from '../src/modules/village/domain';

const observationId = 'population::synthetic/observation';
const villageId = 'village::synthetic/example';

function observation(overrides: Partial<AdmitPopulationObservation> = {}) {
  const decision = PopulationObservation.admit({
    id: PopulationObservationId.from(observationId),
    villageId: VillageId.from(villageId),
    count: PopulationCount.from(1200n),
    referencePeriod: PopulationReferencePeriod.known({
      value: '1945',
      precision: PopulationReferencePeriodPrecision.Year,
    }),
    definition: PopulationDefinition.from('usual residents'),
    coverage: PopulationCoverage.from('whole village'),
    source: PopulationSourceContext.traceable({
      sourceReference: 'source::synthetic/one',
      citationContext: 'Synthetic table 1',
    }),
    contextualEvidence: PopulationContextEvidenceAssessment.Sufficient,
    ...overrides,
  });
  if (decision.outcome === PopulationAdmissionOutcome.Rejected) {
    throw new Error(
      `Unexpected synthetic admission rejection: ${decision.reason}`,
    );
  }
  return decision.observation;
}

function requireCreated(
  predecessor: PopulationRevision,
  candidate: PopulationObservation,
) {
  const decision = PopulationRevision.successor(predecessor, candidate);
  if (decision.status !== 'created') {
    throw new Error(`Expected a successor, got ${decision.status}`);
  }
  return decision;
}

describe('PopulationRevision', () => {
  it('wraps the original observation at revision 1 with no predecessor', () => {
    const original = observation();
    const initial = PopulationRevision.initial(original);

    expect(initial.observation).toBe(original);
    expect(initial.revisionNumber).toBe(1);
    expect(initial.predecessor).toBeUndefined();
    expect(PopulationRevision.isFactoryCreated(initial)).toBe(true);
    expect(Object.isFrozen(initial)).toBe(true);
  });

  it('builds consecutive immutable revisions with stable observation and Village IDs', () => {
    const original = observation({ count: PopulationCount.from(0n) });
    const first = PopulationRevision.initial(original);
    const secondMeaning = observation({
      count: PopulationCount.from(900719925474099312345678901234567890n),
    });
    const secondDecision = requireCreated(first, secondMeaning);
    const second = secondDecision.revision;
    const third = requireCreated(
      second,
      observation({ count: PopulationCount.from(42n) }),
    ).revision;

    expect(second.revisionNumber).toBe(2);
    expect(third.revisionNumber).toBe(3);
    expect(second.predecessor).toBe(first);
    expect(third.predecessor).toBe(second);
    expect(first.observation).toBe(original);
    expect(second.observation).toBe(secondMeaning);
    expect(first.observation.count.value).toBe(0n);
    expect(second.observation.count.value).toBe(
      900719925474099312345678901234567890n,
    );
    expect(first.predecessor).toBeUndefined();
    expect(second.observation.id).not.toBe(first.observation.id);

    for (const revision of [first, second, third]) {
      expect(revision.observation.id.value).toBe(observationId);
      expect(revision.observation.villageId.value).toBe(villageId);
      expect(Object.isFrozen(revision)).toBe(true);
      expect(Object.isFrozen(revision.observation)).toBe(true);
      expect(Reflect.set(revision, 'revisionNumber', 29)).toBe(false);
    }
    expect(Object.isFrozen(secondDecision)).toBe(true);
    expect(secondDecision.comparison).toEqual(
      comparePopulationObservationSemantics(secondMeaning, original),
    );
    expect(secondDecision.comparison.differingDimensions).toEqual([
      PopulationEquivalenceDimension.Count,
    ]);
  });

  it('keeps independent reports separate even when their Village and period match', () => {
    const first = PopulationRevision.initial(observation());
    const independent = observation({
      id: PopulationObservationId.from('population::synthetic/independent'),
      count: PopulationCount.from(1300n),
    });
    expect(() => PopulationRevision.successor(first, independent)).toThrow(
      PopulationDomainError,
    );

    const separate = PopulationRevision.initial(independent);
    expect(separate.observation).toBe(independent);
    expect(separate.revisionNumber).toBe(1);
    expect(separate.predecessor).toBeUndefined();
    expect(first.observation.count.value).toBe(1200n);
  });

  it('rejects a different Village even when the observation ID matches', () => {
    const first = PopulationRevision.initial(observation());
    const candidate = observation({
      villageId: VillageId.from('village::synthetic/other'),
    });

    expect(() => PopulationRevision.successor(first, candidate)).toThrow(
      PopulationDomainError,
    );
  });

  it.each([0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, 7])(
    'rejects a forged predecessor carrying sequence %s',
    (revisionNumber) => {
      const first = PopulationRevision.initial(observation());
      const forged = Object.freeze({ ...first, revisionNumber });

      expect(PopulationRevision.isFactoryCreated(forged)).toBe(false);
      expect(() =>
        PopulationRevision.successor(forged, first.observation),
      ).toThrow(PopulationDomainError);
    },
  );

  it('rejects structural copies of factory-created observations', () => {
    const original = observation();
    const forged = { ...original } as PopulationObservation;
    const first = PopulationRevision.initial(original);

    expect(() => PopulationRevision.initial(forged)).toThrow(
      PopulationDomainError,
    );
    expect(() => PopulationRevision.successor(first, forged)).toThrow(
      PopulationDomainError,
    );
    expect(PopulationRevision.isFactoryCreated(null)).toBe(false);
  });

  it('returns the equivalent comparison without creating a revision', () => {
    const original = observation();
    const candidate = observation();
    const first = PopulationRevision.initial(original);
    const decision = PopulationRevision.successor(first, candidate);

    expect(decision).toEqual({
      status: 'equivalent',
      comparison: comparePopulationObservationSemantics(candidate, original),
    });
    expect(decision).not.toHaveProperty('revision');
    expect(Object.isFrozen(decision)).toBe(true);
  });

  it('returns unresolved dimensions without creating an indeterminate successor', () => {
    const original = observation({
      referencePeriod: PopulationReferencePeriod.unknown(),
      definition: undefined,
    });
    const first = PopulationRevision.initial(original);
    const decision = PopulationRevision.successor(first, original);

    expect(decision).toEqual({
      status: 'indeterminate',
      comparison: {
        kind: 'indeterminate',
        differingDimensions: [],
        unresolvedDimensions: [
          PopulationEquivalenceDimension.ReferencePeriod,
          PopulationEquivalenceDimension.Definition,
        ],
      },
    });
    expect(decision).not.toHaveProperty('revision');
    expect(Object.isFrozen(decision)).toBe(true);
  });

  it('retains both a known difference and unresolved dimensions when creating a successor', () => {
    const original = observation({
      source: PopulationSourceContext.unknown(),
      coverage: undefined,
    });
    const first = PopulationRevision.initial(original);
    const changed = observation({
      count: PopulationCount.from(1300n),
      source: PopulationSourceContext.unknown(),
      coverage: undefined,
    });
    const { revision, comparison } = requireCreated(first, changed);

    expect(revision.observation).toBe(changed);
    expect(comparison).toEqual({
      kind: 'not-equivalent',
      differingDimensions: [PopulationEquivalenceDimension.Count],
      unresolvedDimensions: [
        PopulationEquivalenceDimension.Coverage,
        PopulationEquivalenceDimension.Source,
      ],
    });
    expect(Object.isFrozen(comparison.differingDimensions)).toBe(true);
    expect(Object.isFrozen(comparison.unresolvedDimensions)).toBe(true);
  });

  it('preserves each revision’s precision, definition, coverage, and source context', () => {
    const original = observation();
    const first = PopulationRevision.initial(original);
    const changed = observation({
      referencePeriod: PopulationReferencePeriod.known({
        value: '1945-07',
        precision: PopulationReferencePeriodPrecision.Month,
      }),
      definition: PopulationDefinition.from('people present'),
      coverage: PopulationCoverage.from('historic village boundary'),
      source: PopulationSourceContext.traceable({
        sourceReference: 'source::synthetic/one',
        citationContext: 'Synthetic table 2',
      }),
    });
    const { revision, comparison } = requireCreated(first, changed);

    expect(revision.observation).toBe(changed);
    expect(revision.predecessor?.observation).toBe(original);
    expect(revision.observation.referencePeriod).toBe(changed.referencePeriod);
    expect(revision.observation.definition).toBe(changed.definition);
    expect(revision.observation.coverage).toBe(changed.coverage);
    expect(revision.observation.source).toBe(changed.source);
    expect(comparison.differingDimensions).toEqual([
      PopulationEquivalenceDimension.ReferencePeriod,
      PopulationEquivalenceDimension.Definition,
      PopulationEquivalenceDimension.Coverage,
      PopulationEquivalenceDimension.Source,
    ]);
  });
});
