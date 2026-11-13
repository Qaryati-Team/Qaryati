import { requireNonBlank } from './domain-validation';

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
    return new VillageId(requireNonBlank(value, 'VillageId'));
  }

  equals(other: VillageId): boolean {
    return this.value === other.value;
  }
}
