import { PopulationDomainError } from './population-domain-error';
import { PopulationObservation } from './population-observation';

/**
 * Declared purpose of a Population submission (S23-F03 "submission intent").
 *
 * Intent is a workflow input, not a semantic dimension of the Population
 * assertion. It is evaluated as an eligibility precondition (PA-11: "intent
 * is unchanged resubmission") before any semantic comparison. "Exact
 * resubmission" is a classification outcome and "corroborating evidence" is
 * not classified here; neither is an intent.
 */
export enum PopulationSubmissionIntent {
  /**
   * Submit a new Population assertion. Not eligible for resubmission
   * classification: matching semantic dimensions never prove that a new
   * observation is an unchanged retry.
   */
  NewObservation = 'new-observation',
  /**
   * Resubmit the same meaning and evidence (PA-11 "unchanged resubmission").
   * The only intent eligible for resubmission classification.
   */
  UnchangedResubmission = 'unchanged-resubmission',
  /**
   * Add evidence to an existing assertion (D03 "adding evidence"). Not eligible
   * for resubmission classification; the evidence-addition workflow is
   * deferred to the accepted F02 citation contract.
   */
  AdditionalEvidence = 'additional-evidence',
  /**
   * Declared correction intent for an existing observation (D03/D08). Not
   * eligible for resubmission classification.
   *
   * Declaration only: nothing here authorizes corrections or validates the
   * actor's permissions, scope, target or correction reason. Authorization
   * belongs to a separate application/security workflow. No correction or
   * revision workflow is implemented here.
   */
  Correction = 'correction',
}

/**
 * The six semantic dimensions of a Population assertion (S23-F03), declared
 * in their fixed reporting order. Submission intent is deliberately not a
 * dimension.
 */
export enum PopulationEquivalenceDimension {
  Village = 'village',
  ReferencePeriod = 'referencePeriod',
  Definition = 'definition',
  Coverage = 'coverage',
  Count = 'count',
  Source = 'source',
}

export const POPULATION_EQUIVALENCE_DIMENSION_ORDER: readonly PopulationEquivalenceDimension[] =
  Object.freeze([
    PopulationEquivalenceDimension.Village,
    PopulationEquivalenceDimension.ReferencePeriod,
    PopulationEquivalenceDimension.Definition,
    PopulationEquivalenceDimension.Coverage,
    PopulationEquivalenceDimension.Count,
    PopulationEquivalenceDimension.Source,
  ]);

export interface ClassifyPopulationSubmission {
  /** Required declared intent of the candidate submission; never defaulted. */
  readonly intent: PopulationSubmissionIntent;
  /** The submitted assertion's values. */
  readonly candidate: PopulationObservation;
  /** The stored observation the candidate is compared with. */
  readonly existing: PopulationObservation;
}

/**
 * Intent-free semantic comparison of two Population assertions over the six
 * dimensions. It reports facts only and carries no workflow meaning. Both
 * lists are always reported, so a known difference never hides unresolved
 * information and vice versa.
 *
 * - `equivalent`: every dimension is known and matches.
 * - `not-equivalent`: at least one known difference; unresolved dimensions
 *   are still reported.
 * - `indeterminate`: no known difference, but at least one dimension is
 *   unresolved, so equivalence cannot be established.
 */
export type PopulationSemanticComparison =
  | {
      readonly kind: 'equivalent';
      readonly differingDimensions: readonly [];
      readonly unresolvedDimensions: readonly [];
    }
  | {
      readonly kind: 'not-equivalent';
      readonly differingDimensions: readonly PopulationEquivalenceDimension[];
      readonly unresolvedDimensions: readonly PopulationEquivalenceDimension[];
    }
  | {
      readonly kind: 'indeterminate';
      readonly differingDimensions: readonly [];
      readonly unresolvedDimensions: readonly PopulationEquivalenceDimension[];
    };

/**
 * Resubmission classification of an eligible (`unchanged-resubmission`)
 * submission.
 * It mirrors the semantic comparison, with `equivalent` reported as
 * `exact-resubmission`.
 *
 * - `exact-resubmission`: every dimension is known and matches.
 * - `not-equivalent`: at least one known difference; unresolved dimensions
 *   are still reported. It only means "not an exact unchanged resubmission".
 *   It does not establish corroboration, a distinct observation, evidence
 *   addition or a correction, and it does not decide how a submission is
 *   stored.
 * - `indeterminate`: no known difference, but at least one dimension is
 *   unresolved, so exact equivalence cannot be established.
 */
export type PopulationEquivalenceResult =
  | {
      readonly kind: 'exact-resubmission';
      readonly differingDimensions: readonly [];
      readonly unresolvedDimensions: readonly [];
    }
  | {
      readonly kind: 'not-equivalent';
      readonly differingDimensions: readonly PopulationEquivalenceDimension[];
      readonly unresolvedDimensions: readonly PopulationEquivalenceDimension[];
    }
  | {
      readonly kind: 'indeterminate';
      readonly differingDimensions: readonly [];
      readonly unresolvedDimensions: readonly PopulationEquivalenceDimension[];
    };

type DimensionComparison = 'match' | 'differs' | 'unresolved';

const NO_DIMENSIONS = Object.freeze([]) as readonly [];

const EXACT_RESUBMISSION: PopulationEquivalenceResult = Object.freeze({
  kind: 'exact-resubmission',
  differingDimensions: NO_DIMENSIONS,
  unresolvedDimensions: NO_DIMENSIONS,
});

/**
 * Classifies whether an `unchanged-resubmission` submission is an exact
 * unchanged resubmission of an existing observation (D08, PA-11, S23-F03).
 *
 * Submission intent is evaluated first, as an eligibility precondition, and is
 * never reported as a dimension. Only `unchanged-resubmission` is eligible.
 * `new-observation`, `additional-evidence` and `correction` are rejected with
 * a `PopulationDomainError`: no project policy defines a resubmission result
 * for those workflows, so none is invented here.
 *
 * Eligible submissions are classified from the six-dimension semantic
 * comparison: `equivalent` is reported as `exact-resubmission`; otherwise the
 * comparison result is returned unchanged.
 *
 * Observation IDs, object identity and contextual-evidence assessments never
 * affect the result. Nothing is merged, suppressed, selected or deleted.
 */
export function classifyPopulationSubmission(
  input: ClassifyPopulationSubmission,
): PopulationEquivalenceResult {
  const { candidate, existing } = requireClassificationInput(input);
  const comparison = compareSemantics(candidate, existing);
  return comparison.kind === 'equivalent' ? EXACT_RESUBMISSION : comparison;
}

/**
 * Compares two Population assertions over the six semantic dimensions,
 * without any submission intent or workflow meaning.
 *
 * Precedence: any known difference yields `not-equivalent`; otherwise any
 * unresolved dimension yields `indeterminate`; otherwise `equivalent`. Both
 * lists are always reported. Unknown periods, unknown sources and absent
 * definition or coverage never prove equality or difference (D07; PA-11
 * requires the population basis to match).
 */
export function comparePopulationObservationSemantics(
  candidate: PopulationObservation,
  existing: PopulationObservation,
): PopulationSemanticComparison {
  requireObservations(candidate, existing);
  return compareSemantics(candidate, existing);
}

function compareSemantics(
  candidate: PopulationObservation,
  existing: PopulationObservation,
): PopulationSemanticComparison {
  const comparisons: Readonly<
    Record<PopulationEquivalenceDimension, DimensionComparison>
  > = {
    [PopulationEquivalenceDimension.Village]:
      candidate.villageId.value === existing.villageId.value
        ? 'match'
        : 'differs',
    [PopulationEquivalenceDimension.ReferencePeriod]: compareReferencePeriods(
      candidate,
      existing,
    ),
    [PopulationEquivalenceDimension.Definition]: compareOptionalText(
      candidate.definition?.value,
      existing.definition?.value,
    ),
    [PopulationEquivalenceDimension.Coverage]: compareOptionalText(
      candidate.coverage?.value,
      existing.coverage?.value,
    ),
    [PopulationEquivalenceDimension.Count]:
      candidate.count.value === existing.count.value ? 'match' : 'differs',
    [PopulationEquivalenceDimension.Source]: compareSources(
      candidate,
      existing,
    ),
  };

  const differingDimensions = dimensionsWith(comparisons, 'differs');
  const unresolvedDimensions = dimensionsWith(comparisons, 'unresolved');

  if (differingDimensions.length > 0) {
    return Object.freeze({
      kind: 'not-equivalent',
      differingDimensions,
      unresolvedDimensions,
    });
  }

  if (unresolvedDimensions.length > 0) {
    return Object.freeze({
      kind: 'indeterminate',
      differingDimensions: NO_DIMENSIONS,
      unresolvedDimensions,
    });
  }

  return Object.freeze({
    kind: 'equivalent',
    differingDimensions: NO_DIMENSIONS,
    unresolvedDimensions: NO_DIMENSIONS,
  });
}

function requireClassificationInput(
  input: ClassifyPopulationSubmission,
): ClassifyPopulationSubmission {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new PopulationDomainError(
      'Population submission classification requires valid input.',
    );
  }

  const snapshot: ClassifyPopulationSubmission = Object.freeze({
    intent: input.intent,
    candidate: input.candidate,
    existing: input.existing,
  });

  if (!Object.values(PopulationSubmissionIntent).includes(snapshot.intent)) {
    throw new PopulationDomainError(
      'Population submission classification requires a supported submission intent.',
    );
  }

  if (snapshot.intent !== PopulationSubmissionIntent.UnchangedResubmission) {
    throw new PopulationDomainError(
      'Population submission classification supports only unchanged-resubmission intent; new-observation, additional-evidence and correction are not eligible for resubmission classification.',
    );
  }

  requireObservations(snapshot.candidate, snapshot.existing);
  return snapshot;
}

function requireObservations(
  candidate: PopulationObservation,
  existing: PopulationObservation,
): void {
  if (
    !PopulationObservation.isFactoryCreated(candidate) ||
    !PopulationObservation.isFactoryCreated(existing)
  ) {
    throw new PopulationDomainError(
      'Population observation comparison requires valid factory-created observations.',
    );
  }
}

/** Unknown on either side is unresolved; known periods compare value and precision exactly. */
function compareReferencePeriods(
  candidate: PopulationObservation,
  existing: PopulationObservation,
): DimensionComparison {
  const left = candidate.referencePeriod;
  const right = existing.referencePeriod;
  if (!left.isKnown || !right.isKnown) return 'unresolved';
  return left.value === right.value && left.precision === right.precision
    ? 'match'
    : 'differs';
}

/**
 * Absence means "not supplied", not a known value: absent on either side is
 * unresolved, so it never proves a match or a difference. Two supplied
 * values compare exactly, without normalization.
 */
function compareOptionalText(
  left: string | undefined,
  right: string | undefined,
): DimensionComparison {
  if (left === undefined || right === undefined) return 'unresolved';
  return left === right ? 'match' : 'differs';
}

/** Unknown on either side is unresolved; traceable sources compare both fields exactly. */
function compareSources(
  candidate: PopulationObservation,
  existing: PopulationObservation,
): DimensionComparison {
  const left = candidate.source;
  const right = existing.source;
  if (!left.isTraceable || !right.isTraceable) return 'unresolved';
  return left.sourceReference === right.sourceReference &&
    left.citationContext === right.citationContext
    ? 'match'
    : 'differs';
}

function dimensionsWith(
  comparisons: Readonly<
    Record<PopulationEquivalenceDimension, DimensionComparison>
  >,
  state: DimensionComparison,
): readonly PopulationEquivalenceDimension[] {
  return Object.freeze(
    POPULATION_EQUIVALENCE_DIMENSION_ORDER.filter(
      (dimension) => comparisons[dimension] === state,
    ),
  );
}
