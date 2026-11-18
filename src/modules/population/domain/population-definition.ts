import {
  PopulationDomainError,
  requirePopulationNonBlank,
} from './population-domain-error';

const factoryCreatedPopulationDefinitions = new WeakSet<object>();

/** Evidence-honest supplied meaning for what a Population count represents. */
export class PopulationDefinition {
  private constructor(readonly value: string) {
    Object.freeze(this);
  }

  static from(value: string): PopulationDefinition {
    const capturedValue = value;
    if (typeof capturedValue !== 'string') {
      throw invalidPopulationDefinition();
    }

    const definition = new PopulationDefinition(
      requirePopulationNonBlank(capturedValue, 'Population definition'),
    );
    factoryCreatedPopulationDefinitions.add(definition);
    return definition;
  }

  static isFactoryCreated(value: unknown): value is PopulationDefinition {
    return (
      typeof value === 'object' &&
      value !== null &&
      factoryCreatedPopulationDefinitions.has(value)
    );
  }

  equals(other: PopulationDefinition): boolean {
    return this.value === other.value;
  }
}

function invalidPopulationDefinition(): PopulationDomainError {
  return new PopulationDomainError('Population definition must not be blank.');
}
