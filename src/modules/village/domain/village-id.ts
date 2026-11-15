import { requireNonBlank } from './domain-validation';

const factoryCreatedVillageIds = new WeakSet<object>();

/**
 * A supplied, opaque Village identifier.
 *
 * The domain deliberately assigns no format, generation, persistence, or
 * external-provider meaning to this value.
 */
export class VillageId {
  private constructor(readonly value: string) {
    Object.freeze(this);
  }

  static from(value: string): VillageId {
    const id = new VillageId(requireNonBlank(value, 'VillageId'));
    factoryCreatedVillageIds.add(id);
    return id;
  }

  static isFactoryCreated(value: unknown): value is VillageId {
    return (
      typeof value === 'object' &&
      value !== null &&
      factoryCreatedVillageIds.has(value)
    );
  }

  equals(other: VillageId): boolean {
    return this.value === other.value;
  }
}
