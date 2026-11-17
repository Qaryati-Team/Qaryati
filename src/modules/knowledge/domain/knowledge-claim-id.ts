import { requireNonBlank } from './domain-validation';

const claimIds = new WeakSet<object>();

/** Supplied opaque identity; no matching, generation or persistence semantics. */
export class KnowledgeClaimId {
  private constructor(readonly value: string) {
    Object.freeze(this);
  }

  static from(value: string): KnowledgeClaimId {
    const id = new KnowledgeClaimId(
      requireNonBlank(value, 'Knowledge claim ID'),
    );
    claimIds.add(id);
    return id;
  }

  static isFactoryCreated(value: unknown): value is KnowledgeClaimId {
    return typeof value === 'object' && value !== null && claimIds.has(value);
  }

  equals(other: KnowledgeClaimId): boolean {
    return (
      KnowledgeClaimId.isFactoryCreated(other) && this.value === other.value
    );
  }
}
