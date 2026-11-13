import { requireNonBlank, VillageDomainError } from './domain-validation';

export enum IdentityContextKind {
  Place = 'place',
  AdministrativeAffiliation = 'administrative-affiliation',
  GeographicContext = 'geographic-context',
}

export interface IdentityContextFact {
  readonly kind: IdentityContextKind;
  readonly description: string;
}

export enum IdentityResolutionStatus {
  Resolved = 'resolved',
  Unresolved = 'unresolved',
}

/**
 * Evidence-honest context used to distinguish a Village from same-name places.
 * It records a decision state; it does not perform matching or merging.
 */
export class VillageIdentityContext {
  readonly status: IdentityResolutionStatus;
  readonly facts: readonly Readonly<IdentityContextFact>[];
  readonly unresolvedReason?: string;

  private constructor(
    status: IdentityResolutionStatus,
    facts: readonly IdentityContextFact[],
    unresolvedReason?: string,
  ) {
    if (!Array.isArray(facts)) {
      throw new VillageDomainError('Village identity facts must be an array.');
    }

    this.status = status;
    this.facts = Object.freeze(
      facts.map((fact) => {
        if (
          !fact ||
          !Object.values(IdentityContextKind).includes(fact.kind)
        ) {
          throw new VillageDomainError(
            'Identity context fact kind must be supported.',
          );
        }

        return Object.freeze({
          kind: fact.kind,
          description: requireNonBlank(
            fact.description,
            'Identity context description',
          ),
        });
      }),
    );
    this.unresolvedReason = unresolvedReason;
    Object.freeze(this);
  }

  static resolved(
    facts: readonly IdentityContextFact[],
  ): VillageIdentityContext {
    if (!Array.isArray(facts)) {
      throw new VillageDomainError('Village identity facts must be an array.');
    }

    if (facts.length === 0) {
      throw new VillageDomainError(
        'Resolved Village identity requires identifiable context.',
      );
    }

    return new VillageIdentityContext(IdentityResolutionStatus.Resolved, facts);
  }

  /**
   * Retains any supplied partial facts while explicitly marking identity
   * resolution as unresolved. The existing reason-first call shape remains
   * compatible with current callers.
   */
  static unresolved(
    reason?: string,
    facts: readonly IdentityContextFact[] = [],
  ): VillageIdentityContext {
    const unresolvedReason =
      reason === undefined
        ? undefined
        : requireNonBlank(reason, 'Unresolved identity reason');

    return new VillageIdentityContext(
      IdentityResolutionStatus.Unresolved,
      facts,
      unresolvedReason,
    );
  }

  get isResolved(): boolean {
    return this.status === IdentityResolutionStatus.Resolved;
  }
}
