import { requireNonBlank, VillageDomainError } from './domain-validation';

export enum GeographicKnowledgeState {
  Known = 'known',
  Unknown = 'unknown',
  NotApplicable = 'not-applicable',
  NotVerified = 'not-verified',
}

/**
 * Explicitly represents what is and is not known without placeholder values.
 * A not-verified claim retains its supplied value while remaining distinct
 * from established knowledge.
 */
export class GeographicKnowledge<T> {
  private constructor(
    readonly state: GeographicKnowledgeState,
    readonly value?: T,
  ) {
    Object.freeze(this);
  }

  static known<T>(value: T): GeographicKnowledge<T> {
    return new GeographicKnowledge(
      GeographicKnowledgeState.Known,
      requireSuppliedValue(value),
    );
  }

  static unknown<T>(): GeographicKnowledge<T> {
    return new GeographicKnowledge(GeographicKnowledgeState.Unknown);
  }

  static notApplicable<T>(): GeographicKnowledge<T> {
    return new GeographicKnowledge(GeographicKnowledgeState.NotApplicable);
  }

  static notVerified<T>(value: T): GeographicKnowledge<T> {
    return new GeographicKnowledge(
      GeographicKnowledgeState.NotVerified,
      requireSuppliedValue(value),
    );
  }

  get hasSuppliedValue(): boolean {
    return (
      this.state === GeographicKnowledgeState.Known ||
      this.state === GeographicKnowledgeState.NotVerified
    );
  }
}

export interface CreatePlaceReference {
  readonly designation: string;
  readonly kind?: string;
}

export class PlaceReference {
  readonly designation: string;
  readonly kind?: string;

  private constructor(input: CreatePlaceReference) {
    this.designation = requireNonBlank(
      input.designation,
      'Place reference designation',
    );
    this.kind =
      input.kind === undefined
        ? undefined
        : requireNonBlank(input.kind, 'Place reference kind');
    Object.freeze(this);
  }

  static create(input: CreatePlaceReference): PlaceReference {
    return new PlaceReference(input);
  }
}

export class AdministrativeAffiliation {
  private constructor(readonly knowledge: GeographicKnowledge<PlaceReference>) {
    Object.freeze(this);
  }

  static known(place: PlaceReference): AdministrativeAffiliation {
    return new AdministrativeAffiliation(GeographicKnowledge.known(place));
  }

  static unknown(): AdministrativeAffiliation {
    return new AdministrativeAffiliation(GeographicKnowledge.unknown());
  }

  static notApplicable(): AdministrativeAffiliation {
    return new AdministrativeAffiliation(GeographicKnowledge.notApplicable());
  }

  static notVerified(place: PlaceReference): AdministrativeAffiliation {
    return new AdministrativeAffiliation(
      GeographicKnowledge.notVerified(place),
    );
  }
}

export class GeographicProximity {
  private constructor(
    readonly knowledge: GeographicKnowledge<readonly PlaceReference[]>,
  ) {
    Object.freeze(this);
  }

  static known(places: readonly PlaceReference[]): GeographicProximity {
    return new GeographicProximity(
      GeographicKnowledge.known(requirePlaces(places)),
    );
  }

  static unknown(): GeographicProximity {
    return new GeographicProximity(GeographicKnowledge.unknown());
  }

  static notApplicable(): GeographicProximity {
    return new GeographicProximity(GeographicKnowledge.notApplicable());
  }

  static notVerified(places: readonly PlaceReference[]): GeographicProximity {
    return new GeographicProximity(
      GeographicKnowledge.notVerified(requirePlaces(places)),
    );
  }
}

export class VillageGeography {
  private constructor(
    readonly administrativeAffiliation: AdministrativeAffiliation,
    readonly proximity: GeographicProximity,
  ) {
    Object.freeze(this);
  }

  static create(input: {
    readonly administrativeAffiliation: AdministrativeAffiliation;
    readonly proximity: GeographicProximity;
  }): VillageGeography {
    return new VillageGeography(
      input.administrativeAffiliation,
      input.proximity,
    );
  }
}

function requirePlaces(
  places: readonly PlaceReference[],
): readonly PlaceReference[] {
  if (places.length === 0) {
    throw new VillageDomainError(
      'Known or not-verified proximity requires a supplied place.',
    );
  }

  return Object.freeze([...places]);
}

function requireSuppliedValue<T>(value: T): T {
  if (value === undefined || value === null) {
    throw new VillageDomainError(
      'Known or not-verified geography requires a supplied value.',
    );
  }

  return value;
}
