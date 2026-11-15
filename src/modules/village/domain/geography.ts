import { requireNonBlank, VillageDomainError } from './domain-validation';

type DeepReadonly<T> = T extends (...args: infer Arguments) => infer Result
  ? (...args: Arguments) => Result
  : T extends readonly unknown[]
    ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
    : T extends object
      ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
      : T;

export enum GeographicKnowledgeState {
  Known = 'known',
  Unknown = 'unknown',
  NotApplicable = 'not-applicable',
  NotVerified = 'not-verified',
}

/**
 * Explicitly represents what is and is not known without placeholder values.
 * Supplied values are captured as immutable snapshots; frozen PlaceReference
 * value objects retain their identity.
 */
export class GeographicKnowledge<T> {
  private constructor(
    readonly state: GeographicKnowledgeState,
    readonly value?: DeepReadonly<T>,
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

const factoryCreatedPlaceReferences = new WeakSet<object>();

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
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      throw new VillageDomainError('Place reference requires valid input.');
    }

    const place = new PlaceReference(input);
    factoryCreatedPlaceReferences.add(place);
    return place;
  }

  static isFactoryCreated(value: unknown): value is PlaceReference {
    return (
      typeof value === 'object' &&
      value !== null &&
      factoryCreatedPlaceReferences.has(value)
    );
  }
}

function requireSuppliedValue<T>(value: T): DeepReadonly<T> {
  if (value === undefined || value === null) {
    throw new VillageDomainError(
      'Known or not-verified geography requires a supplied value.',
    );
  }

  return snapshotSuppliedValue(value, new WeakMap()) as DeepReadonly<T>;
}

function snapshotSuppliedValue(
  value: unknown,
  snapshots: WeakMap<object, unknown>,
): unknown {
  if (typeof value === 'function') {
    throw unsupportedGeographicValue();
  }

  if (value === null || typeof value !== 'object') {
    return value;
  }

  const existingSnapshot = snapshots.get(value);
  if (existingSnapshot !== undefined) {
    return existingSnapshot;
  }

  if (Array.isArray(value)) {
    const snapshot: unknown[] = new Array(value.length);
    snapshots.set(value, snapshot);

    for (const key of Reflect.ownKeys(value)) {
      if (key === 'length') {
        continue;
      }

      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !('value' in descriptor)) {
        throw unsupportedGeographicValue();
      }

      Object.defineProperty(snapshot, key, {
        ...descriptor,
        value: snapshotSuppliedValue(descriptor.value, snapshots),
      });
    }

    return Object.freeze(snapshot);
  }

  const prototype = Object.getPrototypeOf(value);
  if (prototype === Object.prototype || prototype === null) {
    const snapshot = Object.create(prototype) as Record<PropertyKey, unknown>;
    snapshots.set(value, snapshot);

    for (const key of Reflect.ownKeys(value)) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !('value' in descriptor)) {
        throw unsupportedGeographicValue();
      }

      Object.defineProperty(snapshot, key, {
        ...descriptor,
        value: snapshotSuppliedValue(descriptor.value, snapshots),
      });
    }

    return Object.freeze(snapshot);
  }

  if (PlaceReference.isFactoryCreated(value)) {
    return value;
  }

  throw unsupportedGeographicValue();
}

function unsupportedGeographicValue(): VillageDomainError {
  return new VillageDomainError(
    'Known or not-verified geography requires plain data or an immutable PlaceReference.',
  );
}

const factoryCreatedAdministrativeAffiliations = new WeakSet<object>();

export class AdministrativeAffiliation {
  private constructor(readonly knowledge: GeographicKnowledge<PlaceReference>) {
    Object.freeze(this);
  }

  static known(place: PlaceReference): AdministrativeAffiliation {
    return AdministrativeAffiliation.#fromKnowledge(
      GeographicKnowledge.known(requirePlaceReference(place)),
    );
  }

  static unknown(): AdministrativeAffiliation {
    return AdministrativeAffiliation.#fromKnowledge(
      GeographicKnowledge.unknown(),
    );
  }

  static notApplicable(): AdministrativeAffiliation {
    return AdministrativeAffiliation.#fromKnowledge(
      GeographicKnowledge.notApplicable(),
    );
  }

  static notVerified(place: PlaceReference): AdministrativeAffiliation {
    return AdministrativeAffiliation.#fromKnowledge(
      GeographicKnowledge.notVerified(requirePlaceReference(place)),
    );
  }

  static isFactoryCreated(value: unknown): value is AdministrativeAffiliation {
    return (
      typeof value === 'object' &&
      value !== null &&
      factoryCreatedAdministrativeAffiliations.has(value)
    );
  }

  static #fromKnowledge(
    knowledge: GeographicKnowledge<PlaceReference>,
  ): AdministrativeAffiliation {
    const affiliation = new AdministrativeAffiliation(knowledge);
    factoryCreatedAdministrativeAffiliations.add(affiliation);
    return affiliation;
  }
}

const factoryCreatedGeographicProximities = new WeakSet<object>();

export class GeographicProximity {
  private constructor(
    readonly knowledge: GeographicKnowledge<readonly PlaceReference[]>,
  ) {
    Object.freeze(this);
  }

  static known(places: readonly PlaceReference[]): GeographicProximity {
    return GeographicProximity.#fromKnowledge(
      GeographicKnowledge.known(requirePlaces(places)),
    );
  }

  static unknown(): GeographicProximity {
    return GeographicProximity.#fromKnowledge(GeographicKnowledge.unknown());
  }

  static notApplicable(): GeographicProximity {
    return GeographicProximity.#fromKnowledge(
      GeographicKnowledge.notApplicable(),
    );
  }

  static notVerified(places: readonly PlaceReference[]): GeographicProximity {
    return GeographicProximity.#fromKnowledge(
      GeographicKnowledge.notVerified(requirePlaces(places)),
    );
  }

  static isFactoryCreated(value: unknown): value is GeographicProximity {
    return (
      typeof value === 'object' &&
      value !== null &&
      factoryCreatedGeographicProximities.has(value)
    );
  }

  static #fromKnowledge(
    knowledge: GeographicKnowledge<readonly PlaceReference[]>,
  ): GeographicProximity {
    const proximity = new GeographicProximity(knowledge);
    factoryCreatedGeographicProximities.add(proximity);
    return proximity;
  }
}

const factoryCreatedVillageGeographies = new WeakSet<object>();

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
    if (
      !input ||
      !AdministrativeAffiliation.isFactoryCreated(
        input.administrativeAffiliation,
      ) ||
      !GeographicProximity.isFactoryCreated(input.proximity)
    ) {
      throw new VillageDomainError(
        'Village geography requires valid affiliation and proximity values.',
      );
    }

    const geography = new VillageGeography(
      input.administrativeAffiliation,
      input.proximity,
    );
    factoryCreatedVillageGeographies.add(geography);
    return geography;
  }

  static isFactoryCreated(value: unknown): value is VillageGeography {
    return (
      typeof value === 'object' &&
      value !== null &&
      factoryCreatedVillageGeographies.has(value)
    );
  }
}

function requirePlaceReference(place: PlaceReference): PlaceReference {
  if (!PlaceReference.isFactoryCreated(place)) {
    throw new VillageDomainError(
      'Administrative affiliation requires a valid PlaceReference.',
    );
  }

  return place;
}

function requirePlaces(
  places: readonly PlaceReference[],
): readonly PlaceReference[] {
  if (!Array.isArray(places) || places.length === 0) {
    throw new VillageDomainError(
      'Known or not-verified proximity requires a supplied place.',
    );
  }

  return Object.freeze(
    Array.from(places, (place) => {
      if (!PlaceReference.isFactoryCreated(place)) {
        throw new VillageDomainError(
          'Geographic proximity requires valid PlaceReference values.',
        );
      }

      return place;
    }),
  );
}
