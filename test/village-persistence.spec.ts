import {
  AdministrativeAffiliation,
  GeographicKnowledgeState,
  GeographicProximity,
  IdentityContextKind,
  PlaceReference,
  Village,
  VillageGeography,
  VillageId,
  VillageIdentityContext,
  VillageName,
  VillageNameRole,
} from '../src/modules/village/domain';
import {
  TypeOrmVillageRepository,
  VillagePersistenceMapper,
  VillagePersistenceMappingError,
} from '../src/modules/village/infrastructure/persistence';

const syntheticVillage = (
  id = 'village::persistence-unit',
  state: GeographicKnowledgeState = GeographicKnowledgeState.Known,
): Village => {
  const affiliationPlace = PlaceReference.create({
    designation: 'Synthetic District',
    kind: 'district',
  });
  const proximityPlace = PlaceReference.create({
    designation: 'Synthetic City',
    kind: 'city',
  });
  const affiliation = {
    [GeographicKnowledgeState.Known]: () =>
      AdministrativeAffiliation.known(affiliationPlace),
    [GeographicKnowledgeState.Unknown]: () =>
      AdministrativeAffiliation.unknown(),
    [GeographicKnowledgeState.NotApplicable]: () =>
      AdministrativeAffiliation.notApplicable(),
    [GeographicKnowledgeState.NotVerified]: () =>
      AdministrativeAffiliation.notVerified(affiliationPlace),
  }[state]();
  const proximity = {
    [GeographicKnowledgeState.Known]: () =>
      GeographicProximity.known([proximityPlace]),
    [GeographicKnowledgeState.Unknown]: () => GeographicProximity.unknown(),
    [GeographicKnowledgeState.NotApplicable]: () =>
      GeographicProximity.notApplicable(),
    [GeographicKnowledgeState.NotVerified]: () =>
      GeographicProximity.notVerified([proximityPlace]),
  }[state]();

  return Village.admit({
    id: VillageId.from(id),
    names: [
      VillageName.create({
        text: 'Synthetic Village',
        roles: [
          VillageNameRole.CurrentCommon,
          VillageNameRole.English,
          VillageNameRole.Transliterated,
        ],
        context: { language: 'synthetic-language', script: 'synthetic-script' },
      }),
      VillageName.create({
        text: 'Former Synthetic Village',
        roles: [VillageNameRole.Alternative, VillageNameRole.Historical],
        context: { temporalContext: 'synthetic historical period' },
      }),
    ],
    identityContext: VillageIdentityContext.resolved([
      {
        kind: IdentityContextKind.Place,
        description: 'Synthetic distinguishing place',
      },
      {
        kind: IdentityContextKind.AdministrativeAffiliation,
        description: 'Synthetic distinguishing affiliation',
      },
    ]),
    geography: VillageGeography.create({
      administrativeAffiliation: affiliation,
      proximity,
    }),
  });
};

describe('Village persistence mapping', () => {
  it('round-trips ordered names, overlapping roles, facts and distinct geography', () => {
    const original = syntheticVillage();

    const restored = VillagePersistenceMapper.toDomain(
      VillagePersistenceMapper.toSnapshot(original),
    );

    expect(restored.id.value).toBe(original.id.value);
    expect(restored.names).toEqual(original.names);
    expect(restored.identityContext.facts).toEqual(
      original.identityContext.facts,
    );
    expect(restored.geography.administrativeAffiliation).toEqual(
      original.geography.administrativeAffiliation,
    );
    expect(restored.geography.proximity).toEqual(original.geography.proximity);
  });

  it.each(Object.values(GeographicKnowledgeState))(
    'preserves the explicit %s geography state',
    (state) => {
      const restored = VillagePersistenceMapper.toDomain(
        VillagePersistenceMapper.toSnapshot(
          syntheticVillage(`village::${state}`, state),
        ),
      );

      expect(restored.geography.administrativeAffiliation.knowledge.state).toBe(
        state,
      );
      expect(restored.geography.proximity.knowledge.state).toBe(state);
    },
  );

  it('rejects malformed persisted role and ordinal data', () => {
    const snapshot = VillagePersistenceMapper.toSnapshot(syntheticVillage());
    const malformed = {
      ...snapshot,
      names: [{ ...snapshot.names[0], nameOrdinal: 2 }],
      nameRoles: [{ ...snapshot.nameRoles[0], roleCode: 'unsupported-role' }],
    };

    expect(() => VillagePersistenceMapper.toDomain(malformed)).toThrow(
      VillagePersistenceMappingError,
    );
  });

  it('rejects rows belonging to a different Village snapshot', () => {
    const snapshot = VillagePersistenceMapper.toSnapshot(syntheticVillage());
    const malformed = {
      ...snapshot,
      identityFacts: [
        { ...snapshot.identityFacts[0], villageId: 'village::foreign' },
      ],
    };

    expect(() => VillagePersistenceMapper.toDomain(malformed)).toThrow(
      VillagePersistenceMappingError,
    );
  });

  it('exposes only insert behavior on the concrete repository', () => {
    expect(
      Object.getOwnPropertyNames(TypeOrmVillageRepository.prototype),
    ).toEqual(['constructor', 'insert']);
  });
});
