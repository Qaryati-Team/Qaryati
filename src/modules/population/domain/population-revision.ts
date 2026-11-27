import { PopulationDomainError } from './population-domain-error';
import {
  comparePopulationObservationSemantics,
  type PopulationSemanticComparison,
} from './population-equivalence';
import { PopulationObservation } from './population-observation';

type Comparison<Kind extends PopulationSemanticComparison['kind']> = Extract<
  PopulationSemanticComparison,
  { kind: Kind }
>;

export type PopulationRevisionDecision =
  | Readonly<{
      status: 'created';
      revision: PopulationRevision;
      comparison: Comparison<'not-equivalent'>;
    }>
  | Readonly<{ status: 'equivalent'; comparison: Comparison<'equivalent'> }>
  | Readonly<{
      status: 'indeterminate';
      comparison: Comparison<'indeterminate'>;
    }>;

const factoryCreatedRevisions = new WeakSet<object>();

/** Immutable meaning in one observation's lineage. */
export class PopulationRevision {
  readonly revisionNumber: number;

  private constructor(
    readonly observation: PopulationObservation,
    readonly predecessor: PopulationRevision | undefined,
  ) {
    this.revisionNumber = (predecessor?.revisionNumber ?? 0) + 1;
    if (!Number.isSafeInteger(this.revisionNumber) || this.revisionNumber < 1) {
      throw new PopulationDomainError(
        'Population revision sequence is invalid.',
      );
    }
    Object.freeze(this);
  }

  static initial(observation: PopulationObservation): PopulationRevision {
    if (!PopulationObservation.isFactoryCreated(observation)) {
      throw new PopulationDomainError(
        'Population revision requires a valid observation.',
      );
    }
    return PopulationRevision.#create(observation, undefined);
  }

  static successor(
    predecessor: PopulationRevision,
    candidate: PopulationObservation,
  ): PopulationRevisionDecision {
    if (!PopulationRevision.isFactoryCreated(predecessor)) {
      throw new PopulationDomainError(
        'Population revision requires a valid predecessor.',
      );
    }
    if (!PopulationObservation.isFactoryCreated(candidate)) {
      throw new PopulationDomainError(
        'Population revision requires a valid observation.',
      );
    }

    const previous = predecessor.observation;
    if (
      !previous.sameIdentityAs(candidate) ||
      !previous.villageId.equals(candidate.villageId)
    ) {
      throw new PopulationDomainError(
        'Population revision must retain the same observation and Village.',
      );
    }

    const comparison = comparePopulationObservationSemantics(
      candidate,
      previous,
    );
    switch (comparison.kind) {
      case 'equivalent':
        return Object.freeze({ status: 'equivalent', comparison });
      case 'indeterminate':
        return Object.freeze({ status: 'indeterminate', comparison });
      case 'not-equivalent':
        return Object.freeze({
          status: 'created',
          revision: PopulationRevision.#create(candidate, predecessor),
          comparison,
        });
    }
  }

  static isFactoryCreated(value: unknown): value is PopulationRevision {
    return (
      typeof value === 'object' &&
      value !== null &&
      factoryCreatedRevisions.has(value)
    );
  }

  static #create(
    observation: PopulationObservation,
    predecessor: PopulationRevision | undefined,
  ): PopulationRevision {
    const revision = new PopulationRevision(observation, predecessor);
    factoryCreatedRevisions.add(revision);
    return revision;
  }
}
