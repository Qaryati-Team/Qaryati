import {
  PopulationDomainError,
  requirePopulationNonBlank,
} from './population-domain-error';

const factoryCreatedObservationIds = new WeakSet<object>();

/** Stable opaque identity for one Population observation. */
export class PopulationObservationId {
  private constructor(readonly value: string) {
    Object.freeze(this);
  }

  static from(value: string): PopulationObservationId {
    if (typeof value !== 'string') {
      throw new PopulationDomainError(
        'PopulationObservationId must not be blank.',
      );
    }

    const id = new PopulationObservationId(
      requirePopulationNonBlank(value, 'PopulationObservationId'),
    );
    factoryCreatedObservationIds.add(id);
    return id;
  }

  static isFactoryCreated(value: unknown): value is PopulationObservationId {
    return (
      typeof value === 'object' &&
      value !== null &&
      factoryCreatedObservationIds.has(value)
    );
  }

  equals(other: PopulationObservationId): boolean {
    return this.value === other.value;
  }
}
