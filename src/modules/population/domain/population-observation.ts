import { VillageId } from '../../village/domain';
import {
  PopulationReferencePeriod,
  PopulationSourceContext,
} from './population-context';
import { PopulationCount } from './population-count';
import { PopulationCoverage } from './population-coverage';
import { PopulationDefinition } from './population-definition';
import { PopulationDomainError } from './population-domain-error';
import { PopulationObservationId } from './population-observation-id';

export enum PopulationContextEvidenceAssessment {
  Sufficient = 'sufficient',
  Insufficient = 'insufficient',
}

export enum PopulationAdmissionOutcome {
  Accepted = 'accepted',
  AcceptedIncomplete = 'accepted-incomplete',
  Rejected = 'rejected',
}

export enum PopulationIncompletenessReason {
  UnknownSource = 'unknown-source',
  UnknownReferencePeriod = 'unknown-reference-period',
}

export enum PopulationRejectionReason {
  UnknownPeriodAndSource = 'unknown-period-and-source',
  InsufficientContext = 'insufficient-context',
}

export interface AdmitPopulationObservation {
  readonly id: PopulationObservationId;
  readonly villageId: VillageId;
  readonly count: PopulationCount;
  readonly referencePeriod: PopulationReferencePeriod;
  readonly source: PopulationSourceContext;
  readonly contextualEvidence: PopulationContextEvidenceAssessment;
  /** Optional supplied meaning; absence is preserved and never inferred. */
  readonly definition?: PopulationDefinition;
  /** Optional supplied coverage; absence is preserved and never inferred. */
  readonly coverage?: PopulationCoverage;
}

export type PopulationAdmissionDecision =
  | {
      readonly outcome: PopulationAdmissionOutcome.Accepted;
      readonly observation: PopulationObservation;
      readonly incompletenessReasons: readonly [];
    }
  | {
      readonly outcome: PopulationAdmissionOutcome.AcceptedIncomplete;
      readonly observation: PopulationObservation;
      readonly incompletenessReasons: readonly PopulationIncompletenessReason[];
    }
  | {
      readonly outcome: PopulationAdmissionOutcome.Rejected;
      readonly reason: PopulationRejectionReason;
    };

const factoryCreatedObservations = new WeakSet<object>();

/** One independently identifiable historical Population assertion. */
export class PopulationObservation {
  private constructor(
    readonly id: PopulationObservationId,
    readonly villageId: VillageId,
    readonly count: PopulationCount,
    readonly referencePeriod: PopulationReferencePeriod,
    readonly source: PopulationSourceContext,
    readonly contextualEvidence: PopulationContextEvidenceAssessment,
    readonly definition: PopulationDefinition | undefined,
    readonly coverage: PopulationCoverage | undefined,
  ) {
    Object.freeze(this);
  }

  static admit(input: AdmitPopulationObservation): PopulationAdmissionDecision {
    const snapshot = requireAdmissionInput(input);

    if (!snapshot.referencePeriod.isKnown) {
      if (!snapshot.source.isTraceable) {
        return rejected(PopulationRejectionReason.UnknownPeriodAndSource);
      }

      if (
        snapshot.contextualEvidence !==
        PopulationContextEvidenceAssessment.Sufficient
      ) {
        return rejected(PopulationRejectionReason.InsufficientContext);
      }
    }

    const observation = new PopulationObservation(
      snapshot.id,
      snapshot.villageId,
      snapshot.count,
      snapshot.referencePeriod,
      snapshot.source,
      snapshot.contextualEvidence,
      snapshot.definition,
      snapshot.coverage,
    );
    factoryCreatedObservations.add(observation);

    const incompletenessReasons: PopulationIncompletenessReason[] = [];
    if (!snapshot.referencePeriod.isKnown) {
      incompletenessReasons.push(
        PopulationIncompletenessReason.UnknownReferencePeriod,
      );
    }
    if (!snapshot.source.isTraceable) {
      incompletenessReasons.push(PopulationIncompletenessReason.UnknownSource);
    }

    if (incompletenessReasons.length > 0) {
      return Object.freeze({
        outcome: PopulationAdmissionOutcome.AcceptedIncomplete,
        observation,
        incompletenessReasons: Object.freeze(incompletenessReasons),
      });
    }

    return Object.freeze({
      outcome: PopulationAdmissionOutcome.Accepted,
      observation,
      incompletenessReasons: Object.freeze([]) as readonly [],
    });
  }

  static isFactoryCreated(value: unknown): value is PopulationObservation {
    return (
      typeof value === 'object' &&
      value !== null &&
      factoryCreatedObservations.has(value)
    );
  }

  sameIdentityAs(other: PopulationObservation): boolean {
    return this.id.equals(other.id);
  }
}

function requireAdmissionInput(
  input: AdmitPopulationObservation,
): AdmitPopulationObservation {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new PopulationDomainError(
      'Population admission requires valid observation input.',
    );
  }

  const snapshot: AdmitPopulationObservation = Object.freeze({
    id: input.id,
    villageId: input.villageId,
    count: input.count,
    referencePeriod: input.referencePeriod,
    source: input.source,
    contextualEvidence: input.contextualEvidence,
    definition: input.definition,
    coverage: input.coverage,
  });

  if (!PopulationObservationId.isFactoryCreated(snapshot.id)) {
    throw new PopulationDomainError(
      'Population admission requires a valid PopulationObservationId.',
    );
  }

  if (!VillageId.isFactoryCreated(snapshot.villageId)) {
    throw new PopulationDomainError(
      'Population admission requires a valid VillageId.',
    );
  }

  if (!PopulationCount.isFactoryCreated(snapshot.count)) {
    throw new PopulationDomainError(
      'Population admission requires a valid PopulationCount.',
    );
  }

  if (!PopulationReferencePeriod.isFactoryCreated(snapshot.referencePeriod)) {
    throw new PopulationDomainError(
      'Population admission requires a valid reference period.',
    );
  }

  if (!PopulationSourceContext.isFactoryCreated(snapshot.source)) {
    throw new PopulationDomainError(
      'Population admission requires a valid source context.',
    );
  }

  if (
    !Object.values(PopulationContextEvidenceAssessment).includes(
      snapshot.contextualEvidence,
    )
  ) {
    throw new PopulationDomainError(
      'Population admission requires a supported contextual-evidence assessment.',
    );
  }

  if (
    snapshot.definition !== undefined &&
    !PopulationDefinition.isFactoryCreated(snapshot.definition)
  ) {
    throw new PopulationDomainError(
      'Population admission requires a valid PopulationDefinition when supplied.',
    );
  }

  if (
    snapshot.coverage !== undefined &&
    !PopulationCoverage.isFactoryCreated(snapshot.coverage)
  ) {
    throw new PopulationDomainError(
      'Population admission requires a valid PopulationCoverage when supplied.',
    );
  }

  return snapshot;
}

function rejected(
  reason: PopulationRejectionReason,
): PopulationAdmissionDecision {
  return Object.freeze({
    outcome: PopulationAdmissionOutcome.Rejected,
    reason,
  });
}
