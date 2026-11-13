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
    this.status = status;
    this.facts = Object.freeze(
      facts.map((fact) =>
        Object.freeze({
          kind: fact.kind,
          description: requireNonBlank(
            fact.description,
            'Identity context description',
          ),
        }),
      ),
    );
    this.unresolvedReason = unresolvedReason;
    Object.freeze(this);
  }

  static resolved(
    facts: readonly IdentityContextFact[],
  ): VillageIdentityContext {
    if (facts.length === 0) {
      throw new VillageDomainError(
        'Resolved Village identity requires identifiable context.',
      );
    }

    return new VillageIdentityContext(IdentityResolutionStatus.Resolved, facts);
  }

  static unresolved(reason?: string): VillageIdentityContext {
    const unresolvedReason =
      reason === undefined
        ? undefined
        : requireNonBlank(reason, 'Unresolved identity reason');

    return new VillageIdentityContext(
      IdentityResolutionStatus.Unresolved,
      [],
      unresolvedReason,
    );
  }

  get isResolved(): boolean {
    return this.status === IdentityResolutionStatus.Resolved;
  }
}
