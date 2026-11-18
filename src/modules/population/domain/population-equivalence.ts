import { PopulationDomainError } from './population-domain-error';
import { PopulationObservation } from './population-observation';

/**
 * Declared purpose of a Population submission (S23-F03 "submission intent").
 *
 * These are inputs. "Exact resubmission" and "corroborating evidence" are not
 * intents: exact resubmission is a classifier outcome, and corroboration is
 * not classified by this module.
 */
export enum PopulationSubmissionIntent {
  /** Submit an observation as a new assertion (PA-11 "unchanged resubmission" maps here). */
  NewObservation = 'new-observation',
  /** Add evidence to an existing assertion (D03 "adding evidence"). */
  AdditionalEvidence = 'additional-evidence',
  /**
   * Declared correction intent for an existing observation (D03/D08).
   *
   * Declaration only: this classifier does not authorize corrections and does
   * not validate the actor's permissions, scope, target or correction reason.
   * Authorization belongs to a separate application/security workflow. No
   * correction workflow is implemented here.
   */
  Correction = 'correction',
}

/** Semantic comparison dimensions, declared in their fixed reporting order. */
export enum PopulationEquivalenceDimension {
  SubmissionIntent = 'submissionIntent',
  Village = 'village',
  ReferencePeriod = 'referencePeriod',
  Definition = 'definition',
  Coverage = 'coverage',
  Count = 'count',
  Source = 'source',
}

export const POPULATION_EQUIVALENCE_DIMENSION_ORDER: readonly PopulationEquivalenceDimension[] =
  Object.freeze([
    PopulationEquivalenceDimension.SubmissionIntent,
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
 * `not-equivalent` only reports differing dimensions. It does not establish
 * corroboration, a distinct observation, evidence addition or a correction.
 */
export type PopulationEquivalenceResult =
  | { readonly kind: 'exact-resubmission' }
  | {
      readonly kind: 'not-equivalent';
      readonly differingDimensions: readonly PopulationEquivalenceDimension[];
    }
  | {
      readonly kind: 'indeterminate';
      readonly unresolvedDimensions: readonly PopulationEquivalenceDimension[];
    };

type DimensionComparison = 'match' | 'differs' | 'unresolved';

/**
 * Classifies whether a candidate submission is an exact unchanged
 * resubmission of an existing observation (D08, S23-F03).
 *
 * Precedence: any known difference yields `not-equivalent`; otherwise any
 * unresolved (unknown) dimension yields `indeterminate`; otherwise
 * `exact-resubmission`. Unknown values never prove equality or difference.
 *
 * Proposed slice assumption (not adopted project policy): the existing
 * observation is treated as an original `new-observation` assertion. The
 * observation records no intent, so this is not derived from `admit()`, and it
 * must be revisited when evidence-addition and revision workflows exist.
 *
 * Observation IDs, object identity and contextual-evidence assessments never
 * affect the result. Nothing is merged, suppressed, selected or deleted.
 */
export function classifyPopulationSubmission(
  input: ClassifyPopulationSubmission,
): PopulationEquivalenceResult {
  const { intent, candidate, existing } = requireClassificationInput(input);

  const comparisons: Readonly<
    Record<PopulationEquivalenceDimension, DimensionComparison>
  > = {
    [PopulationEquivalenceDimension.SubmissionIntent]:
      intent === PopulationSubmissionIntent.NewObservation
        ? 'match'
        : 'differs',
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
  if (differingDimensions.length > 0) {
    return Object.freeze({
      kind: 'not-equivalent',
      differingDimensions,
    });
  }

  const unresolvedDimensions = dimensionsWith(comparisons, 'unresolved');
  if (unresolvedDimensions.length > 0) {
    return Object.freeze({
      kind: 'indeterminate',
      unresolvedDimensions,
    });
  }

  return Object.freeze({ kind: 'exact-resubmission' });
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

  if (
    !PopulationObservation.isFactoryCreated(snapshot.candidate) ||
    !PopulationObservation.isFactoryCreated(snapshot.existing)
  ) {
    throw new PopulationDomainError(
      'Population submission classification requires valid PopulationObservation values.',
    );
  }

  return snapshot;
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

/** Both absent match; exactly one absent differs; present values compare exactly. */
function compareOptionalText(
  left: string | undefined,
  right: string | undefined,
): DimensionComparison {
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
