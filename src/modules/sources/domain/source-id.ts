import { requireNonBlank } from './domain-validation';

const sourceIds = new WeakSet<object>();

/** Supplied opaque identity: no generation, lookup, rights or public meaning. */
export class SourceId {
  private constructor(readonly value: string) {
    Object.freeze(this);
  }

  static from(value: string): SourceId {
    const id = new SourceId(requireNonBlank(value, 'SourceId'));
    sourceIds.add(id);
    return id;
  }

  static isFactoryCreated(value: unknown): value is SourceId {
    return typeof value === 'object' && value !== null && sourceIds.has(value);
  }

  equals(other: SourceId): boolean {
    return SourceId.isFactoryCreated(other) && this.value === other.value;
  }
}
