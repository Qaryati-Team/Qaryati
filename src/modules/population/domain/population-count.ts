import { PopulationDomainError } from './population-domain-error';

export type PopulationCountInput = bigint | number | string;

const factoryCreatedPopulationCounts = new WeakSet<object>();
const decimalInteger = /^\d+$/;

/** Exact, nonnegative Population count backed by bigint. */
export class PopulationCount {
  private constructor(readonly value: bigint) {
    Object.freeze(this);
  }

  static from(value: PopulationCountInput): PopulationCount {
    const exactValue = toExactNonnegativeInteger(value);
    const count = new PopulationCount(exactValue);
    factoryCreatedPopulationCounts.add(count);
    return count;
  }

  static isFactoryCreated(value: unknown): value is PopulationCount {
    return (
      typeof value === 'object' &&
      value !== null &&
      factoryCreatedPopulationCounts.has(value)
    );
  }

  equals(other: PopulationCount): boolean {
    return this.value === other.value;
  }

  toString(): string {
    return this.value.toString(10);
  }
}

function toExactNonnegativeInteger(value: PopulationCountInput): bigint {
  if (typeof value === 'bigint') {
    if (value >= 0n) return value;
    throw invalidPopulationCount();
  }

  if (typeof value === 'number') {
    if (Number.isSafeInteger(value) && value >= 0) return BigInt(value);
    throw invalidPopulationCount();
  }

  if (typeof value === 'string' && decimalInteger.test(value)) {
    return BigInt(value);
  }

  throw invalidPopulationCount();
}

function invalidPopulationCount(): PopulationDomainError {
  return new PopulationDomainError(
    'Population count must be an exact nonnegative integer.',
  );
}
