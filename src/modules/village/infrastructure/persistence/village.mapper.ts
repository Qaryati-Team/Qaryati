import {
  AdministrativeAffiliation,
  GeographicKnowledgeState,
  GeographicProximity,
  IdentityContextKind,
  IdentityResolutionStatus,
  PlaceReference,
  Village,
  VillageGeography,
  VillageId,
  VillageIdentityContext,
  VillageName,
  VillageNameRole,
} from '../../domain';
import {
  VillageAdministrativeAffiliationRow,
  VillageGeographicProximityRow,
  VillageIdentityFactRow,
  VillageNameRoleRow,
  VillageNameRow,
  VillageProximityPlaceRow,
  VillageRow,
} from './village.entities';
import {
  MAX_VILLAGE_REVISION,
  type VersionedVillage,
} from '../../application/update-village';

export interface VillagePersistenceSnapshot {
  readonly village: Omit<VillageRow, 'revision'>;
  readonly names: readonly VillageNameRow[];
  readonly nameRoles: readonly VillageNameRoleRow[];
  readonly identityFacts: readonly VillageIdentityFactRow[];
  readonly administrativeAffiliation: VillageAdministrativeAffiliationRow;
  readonly geographicProximity: VillageGeographicProximityRow;
  readonly proximityPlaces: readonly VillageProximityPlaceRow[];
}

export class VillagePersistenceMappingError extends Error {
  constructor() {
    super('Persisted Village snapshot is invalid.');
    this.name = 'VillagePersistenceMappingError';
  }
}

export class VillagePersistenceMapper {
  static toVersionedDomain(
    snapshot: VillagePersistenceSnapshot & { readonly village: VillageRow },
  ): VersionedVillage {
    const { revision } = snapshot.village;
    if (
      !Number.isInteger(revision) ||
      revision < 1 ||
      revision > MAX_VILLAGE_REVISION
    ) {
      throw new VillagePersistenceMappingError();
    }
    // PATCH uses array positions as persisted ordinals. A legacy gap would
    // otherwise let a domain-level match conceal a rewrite or re-key.
    requireDenseOrdinals(snapshot.names, 'nameOrdinal');
    requireDenseOrdinals(snapshot.identityFacts, 'factOrdinal');
    requireDenseOrdinals(snapshot.proximityPlaces, 'placeOrdinal');
    return { village: this.toDomain(snapshot), revision };
  }

  static toSnapshot(village: Village): VillagePersistenceSnapshot {
    try {
      const villageId = village.id.value;
      const names = village.names.map((name, nameOrdinal) => ({
        villageId,
        nameOrdinal,
        nameText: name.text,
        language: name.context.language ?? null,
        script: name.context.script ?? null,
        temporalContext: name.context.temporalContext ?? null,
      }));
      const nameRoles = village.names.flatMap((name, nameOrdinal) =>
        name.roles.map((roleCode) => ({
          villageId,
          nameOrdinal,
          roleCode,
        })),
      );
      const identityFacts = village.identityContext.facts.map(
        (fact, factOrdinal) => ({
          villageId,
          factOrdinal,
          kind: fact.kind,
          description: fact.description,
        }),
      );
      const affiliation = village.geography.administrativeAffiliation.knowledge;
      const affiliationPlace = affiliation.hasSuppliedValue
        ? affiliation.value
        : undefined;
      const proximity = village.geography.proximity.knowledge;
      const proximityPlaces = proximity.hasSuppliedValue
        ? (proximity.value ?? [])
        : [];

      return {
        village: {
          id: villageId,
          identityStatus: village.identityContext.status,
        },
        names,
        nameRoles,
        identityFacts,
        administrativeAffiliation: {
          villageId,
          knowledgeState: affiliation.state,
          placeDesignation: affiliationPlace?.designation ?? null,
          placeKind: affiliationPlace?.kind ?? null,
        },
        geographicProximity: {
          villageId,
          knowledgeState: proximity.state,
        },
        proximityPlaces: proximityPlaces.map((place, placeOrdinal) => ({
          villageId,
          placeOrdinal,
          designation: place.designation,
          kind: place.kind ?? null,
        })),
      };
    } catch {
      throw new VillagePersistenceMappingError();
    }
  }

  static toDomain(snapshot: VillagePersistenceSnapshot): Village {
    try {
      if (
        !snapshot ||
        snapshot.village.identityStatus !== IdentityResolutionStatus.Resolved
      ) {
        throw new VillagePersistenceMappingError();
      }

      const villageId = snapshot.village.id;
      if (
        snapshot.names.some((row) => row.villageId !== villageId) ||
        snapshot.nameRoles.some((row) => row.villageId !== villageId) ||
        snapshot.identityFacts.some((row) => row.villageId !== villageId) ||
        snapshot.administrativeAffiliation.villageId !== villageId ||
        snapshot.geographicProximity.villageId !== villageId ||
        snapshot.proximityPlaces.some((row) => row.villageId !== villageId)
      ) {
        throw new VillagePersistenceMappingError();
      }

      const names = ordered(snapshot.names, 'nameOrdinal').map((name) => {
        const roles = snapshot.nameRoles
          .filter(
            (role) =>
              role.villageId === name.villageId &&
              role.nameOrdinal === name.nameOrdinal,
          )
          .map((role) => role.roleCode as VillageNameRole);
        return VillageName.create({
          text: name.nameText,
          roles,
          context: {
            language: name.language ?? undefined,
            script: name.script ?? undefined,
            temporalContext: name.temporalContext ?? undefined,
          },
        });
      });

      if (
        snapshot.nameRoles.some(
          (role) =>
            !snapshot.names.some(
              (name) =>
                name.villageId === role.villageId &&
                name.nameOrdinal === role.nameOrdinal,
            ),
        )
      ) {
        throw new VillagePersistenceMappingError();
      }

      const facts = ordered(snapshot.identityFacts, 'factOrdinal').map(
        (fact) => ({
          kind: fact.kind as IdentityContextKind,
          description: fact.description,
        }),
      );
      const identityContext = VillageIdentityContext.resolved(facts);
      const geography = VillageGeography.create({
        administrativeAffiliation: restoreAffiliation(
          snapshot.administrativeAffiliation,
        ),
        proximity: restoreProximity(
          snapshot.geographicProximity,
          snapshot.proximityPlaces,
        ),
      });

      return Village.admit({
        id: VillageId.from(villageId),
        names,
        identityContext,
        geography,
      });
    } catch (error) {
      if (error instanceof VillagePersistenceMappingError) {
        throw error;
      }
      throw new VillagePersistenceMappingError();
    }
  }
}

function restoreAffiliation(
  row: VillageAdministrativeAffiliationRow,
): AdministrativeAffiliation {
  switch (row.knowledgeState) {
    case GeographicKnowledgeState.Known:
      return AdministrativeAffiliation.known(placeFromAffiliation(row));
    case GeographicKnowledgeState.Unknown:
      return AdministrativeAffiliation.unknown();
    case GeographicKnowledgeState.NotApplicable:
      return AdministrativeAffiliation.notApplicable();
    case GeographicKnowledgeState.NotVerified:
      return AdministrativeAffiliation.notVerified(placeFromAffiliation(row));
    default:
      throw new VillagePersistenceMappingError();
  }
}

function placeFromAffiliation(
  row: VillageAdministrativeAffiliationRow,
): PlaceReference {
  if (row.placeDesignation === null) {
    throw new VillagePersistenceMappingError();
  }
  return PlaceReference.create({
    designation: row.placeDesignation,
    kind: row.placeKind ?? undefined,
  });
}

function restoreProximity(
  row: VillageGeographicProximityRow,
  placeRows: readonly VillageProximityPlaceRow[],
): GeographicProximity {
  const places = ordered(placeRows, 'placeOrdinal').map((place) =>
    PlaceReference.create({
      designation: place.designation,
      kind: place.kind ?? undefined,
    }),
  );

  switch (row.knowledgeState) {
    case GeographicKnowledgeState.Known:
      return GeographicProximity.known(places);
    case GeographicKnowledgeState.Unknown:
      if (places.length !== 0) throw new VillagePersistenceMappingError();
      return GeographicProximity.unknown();
    case GeographicKnowledgeState.NotApplicable:
      if (places.length !== 0) throw new VillagePersistenceMappingError();
      return GeographicProximity.notApplicable();
    case GeographicKnowledgeState.NotVerified:
      return GeographicProximity.notVerified(places);
    default:
      throw new VillagePersistenceMappingError();
  }
}

function requireDenseOrdinals<T extends Record<K, number>, K extends keyof T>(
  rows: readonly T[],
  ordinal: K,
): void {
  if (ordered(rows, ordinal).some((row, index) => row[ordinal] !== index)) {
    throw new VillagePersistenceMappingError();
  }
}

function ordered<T extends Record<K, number>, K extends keyof T>(
  values: readonly T[],
  ordinal: K,
): T[] {
  if (!Array.isArray(values)) throw new VillagePersistenceMappingError();
  const result = [...values].sort(
    (left, right) => left[ordinal] - right[ordinal],
  );
  if (
    result.some(
      (value, index) =>
        !Number.isInteger(value[ordinal]) ||
        value[ordinal] < 0 ||
        (index > 0 && value[ordinal] === result[index - 1][ordinal]),
    )
  ) {
    throw new VillagePersistenceMappingError();
  }
  return result;
}
