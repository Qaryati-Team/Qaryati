import {
  PopulationDomainError,
  requirePopulationNonBlank,
} from './population-domain-error';

const factoryCreatedPopulationCoverages = new WeakSet<object>();

/** Evidence-honest supplied scope describing who or what a count covers. */
export class PopulationCoverage {
  private constructor(readonly value: string) {
    Object.freeze(this);
  }

  static from(value: string): PopulationCoverage {
    const capturedValue = value;
    if (typeof capturedValue !== 'string') {
      throw invalidPopulationCoverage();
    }

    const coverage = new PopulationCoverage(
      requirePopulationNonBlank(capturedValue, 'Population coverage'),
    );
    factoryCreatedPopulationCoverages.add(coverage);
    return coverage;
  }

  static isFactoryCreated(value: unknown): value is PopulationCoverage {
    return (
      typeof value === 'object' &&
      value !== null &&
      factoryCreatedPopulationCoverages.has(value)
    );
  }

  equals(other: PopulationCoverage): boolean {
    return this.value === other.value;
  }
}

function invalidPopulationCoverage(): PopulationDomainError {
  return new PopulationDomainError('Population coverage must not be blank.');
}
