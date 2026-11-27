import {
  AdministrativeAffiliation,
  CreatePlaceReference,
  CreateVillageName,
  GeographicKnowledgeState,
  GeographicProximity,
  PlaceReference,
  VillageDomainError,
  VillageGeography,
  VillageIdentityContext,
  VillageName,
} from '../domain';
import type {
  CreateAdministrativeAffiliation,
  CreateGeographicProximity,
  CreateVillageCommand,
  CreateVillageIdentityContext,
} from './create-village.contracts';

export function createNames(
  input: readonly CreateVillageName[],
): VillageName[] {
  if (!Array.isArray(input)) {
    throw new VillageDomainError('Village names must be an array.');
  }
  return Array.from(input, (name) => VillageName.create(name));
}

export function createIdentityContext(
  input: CreateVillageIdentityContext,
): VillageIdentityContext {
  if (input?.status === 'resolved') {
    return VillageIdentityContext.resolved(input.facts);
  }

  if (input?.status === 'unresolved') {
    return VillageIdentityContext.unresolved(input.reason, input.facts);
  }

  throw new VillageDomainError('Village identity status must be supported.');
}

export function createGeography(
  input: CreateVillageCommand['geography'],
): VillageGeography {
  if (!input || typeof input !== 'object') {
    throw new VillageDomainError('Village geography input must be valid.');
  }

  return VillageGeography.create({
    administrativeAffiliation: createAdministrativeAffiliation(
      input.administrativeAffiliation,
    ),
    proximity: createProximity(input.proximity),
  });
}

export function createAdministrativeAffiliation(
  input: CreateAdministrativeAffiliation,
): AdministrativeAffiliation {
  switch (input?.state) {
    case GeographicKnowledgeState.Known:
      return AdministrativeAffiliation.known(
        PlaceReference.create(input.place),
      );
    case GeographicKnowledgeState.Unknown:
      return AdministrativeAffiliation.unknown();
    case GeographicKnowledgeState.NotApplicable:
      return AdministrativeAffiliation.notApplicable();
    case GeographicKnowledgeState.NotVerified:
      return AdministrativeAffiliation.notVerified(
        PlaceReference.create(input.place),
      );
    default:
      throw new VillageDomainError(
        'Administrative affiliation state must be supported.',
      );
  }
}

export function createProximity(
  input: CreateGeographicProximity,
): GeographicProximity {
  switch (input?.state) {
    case GeographicKnowledgeState.Known:
      return GeographicProximity.known(createPlaces(input.places));
    case GeographicKnowledgeState.Unknown:
      return GeographicProximity.unknown();
    case GeographicKnowledgeState.NotApplicable:
      return GeographicProximity.notApplicable();
    case GeographicKnowledgeState.NotVerified:
      return GeographicProximity.notVerified(createPlaces(input.places));
    default:
      throw new VillageDomainError(
        'Geographic proximity state must be supported.',
      );
  }
}

function createPlaces(
  places: readonly CreatePlaceReference[],
): readonly PlaceReference[] {
  if (!Array.isArray(places)) {
    throw new VillageDomainError(
      'Geographic proximity places must be an array.',
    );
  }

  return Array.from(places, (place) => PlaceReference.create(place));
}
