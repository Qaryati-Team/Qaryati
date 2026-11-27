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
import { QueryRunner } from 'typeorm';
import {
  TypeOrmVillageRepository,
  VillageNameRoleIntegrity1794760000000,
  VillagePersistence1794750000000,
  VillagePersistenceMapper,
  VillagePersistenceMappingError,
  VillagePersistenceSnapshot,
} from '../src/modules/village/infrastructure/persistence';

const VILLAGE_TABLES = [
  'village',
  'village_name',
  'village_name_role',
  'village_identity_fact',
  'village_administrative_affiliation',
  'village_geographic_proximity',
  'village_geographic_proximity_place',
];

/** Records migration SQL without a database, normalizing whitespace. */
async function recordSql(
  run: (queryRunner: QueryRunner) => Promise<void>,
  isTransactionActive = true,
): Promise<string[]> {
  const statements: string[] = [];
  const queryRunner = {
    isTransactionActive,
    query: async (sql: string) => {
      statements.push(sql.replace(/\s+/g, ' ').trim());
    },
  } as unknown as QueryRunner;
  await run(queryRunner);
  return statements;
}

/** Moves one persisted name ordinal and its role rows to another ordinal. */
function remapNameOrdinal(
  snapshot: VillagePersistenceSnapshot,
  from: number,
  to: number,
): VillagePersistenceSnapshot {
  return {
    ...snapshot,
    names: snapshot.names.map((name) =>
      name.nameOrdinal === from ? { ...name, nameOrdinal: to } : name,
    ),
    nameRoles: snapshot.nameRoles.map((role) =>
      role.nameOrdinal === from ? { ...role, nameOrdinal: to } : role,
    ),
  };
}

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

  it('reconstructs unsorted rows with non-contiguous ordinals in ascending order', () => {
    const original = syntheticVillage();
    const snapshot = VillagePersistenceMapper.toSnapshot(original);
    const names = [{ ...snapshot.names[1], nameOrdinal: 2 }, snapshot.names[0]];
    const nameRoles = snapshot.nameRoles
      .map((role) => ({
        ...role,
        nameOrdinal: role.nameOrdinal === 1 ? 2 : role.nameOrdinal,
      }))
      .reverse();

    const restored = VillagePersistenceMapper.toDomain({
      ...snapshot,
      names,
      nameRoles,
    });

    expect(restored.names.map((name) => name.text)).toEqual(
      original.names.map((name) => name.text),
    );
    expect(restored.names.map((name) => new Set(name.roles))).toEqual(
      original.names.map((name) => new Set(name.roles)),
    );
  });

  it('rejects unsupported persisted role data', () => {
    const snapshot = VillagePersistenceMapper.toSnapshot(syntheticVillage());
    const malformed = {
      ...snapshot,
      nameRoles: [{ ...snapshot.nameRoles[0], roleCode: 'unsupported-role' }],
    };

    expect(() => VillagePersistenceMapper.toDomain(malformed)).toThrow(
      VillagePersistenceMappingError,
    );
  });

  it('accepts the remapped control snapshot used by the ordinal tests', () => {
    // Moving a name and all of its roles to a valid gap ordinal must succeed,
    // so the rejections below are caused only by the ordinal value itself.
    const snapshot = VillagePersistenceMapper.toSnapshot(syntheticVillage());
    const restored = VillagePersistenceMapper.toDomain(
      remapNameOrdinal(snapshot, 1, 5),
    );

    expect(restored.names.map((name) => name.text)).toEqual([
      'Synthetic Village',
      'Former Synthetic Village',
    ]);
  });

  it('rejects duplicate persisted ordinals with every role still attached', () => {
    const snapshot = VillagePersistenceMapper.toSnapshot(syntheticVillage());
    const malformed = remapNameOrdinal(snapshot, 0, 1);

    expect(malformed.names.map((name) => name.nameOrdinal)).toEqual([1, 1]);
    expect(
      malformed.nameRoles.every((role) =>
        malformed.names.some((name) => name.nameOrdinal === role.nameOrdinal),
      ),
    ).toBe(true);
    expect(() => VillagePersistenceMapper.toDomain(malformed)).toThrow(
      VillagePersistenceMappingError,
    );
  });

  it.each([-1, 0.5, Number.NaN])(
    'rejects invalid persisted ordinal %p with every role still attached',
    (invalidOrdinal) => {
      const snapshot = VillagePersistenceMapper.toSnapshot(syntheticVillage());
      const malformed = remapNameOrdinal(snapshot, 0, invalidOrdinal);

      expect(malformed.names).toHaveLength(2);
      expect(
        malformed.nameRoles.filter((role) =>
          Object.is(role.nameOrdinal, invalidOrdinal),
        ),
      ).toHaveLength(3);
      expect(() => VillagePersistenceMapper.toDomain(malformed)).toThrow(
        VillagePersistenceMappingError,
      );
    },
  );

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

  it('exposes only creation and the explicit revisioned persistence operations', () => {
    expect(
      Object.getOwnPropertyNames(TypeOrmVillageRepository.prototype),
    ).toEqual(['constructor', 'insert', 'findForUpdate', 'update']);
  });
});

describe('Village role-integrity forward migration SQL contract', () => {
  const asReplace = (sql: string) =>
    sql.replace('CREATE FUNCTION', 'CREATE OR REPLACE FUNCTION');
  const historicalFunction = async () =>
    (
      await recordSql((runner) =>
        new VillagePersistence1794750000000().up(runner),
      )
    ).find((sql) =>
      sql.startsWith('CREATE FUNCTION assert_village_persistence_complete()'),
    ) as string;

  it.each(['up', 'down'] as const)(
    'refuses to %s outside a migration transaction before issuing any SQL',
    async (direction) => {
      let statements: string[] | undefined;
      await expect(
        (async () => {
          statements = await recordSql(
            (runner) =>
              new VillageNameRoleIntegrity1794760000000()[direction](runner),
            false,
          );
        })(),
      ).rejects.toThrow(
        'VillageNameRoleIntegrity1794760000000 must run inside a migration transaction',
      );
      expect(statements).toBeUndefined();
    },
  );

  it('locks every Village table parent-first before the preflight, then installs the protection', async () => {
    const statements = await recordSql((runner) =>
      new VillageNameRoleIntegrity1794760000000().up(runner),
    );

    expect(statements).toHaveLength(5 + VILLAGE_TABLES.length);
    expect(statements[0]).toBe(
      `LOCK TABLE ${VILLAGE_TABLES.join(', ')} IN SHARE ROW EXCLUSIVE MODE`,
    );
    expect(statements[1]).toMatch(/^DO \$\$ BEGIN IF EXISTS/);
    expect(statements[1]).toContain(
      "CONSTRAINT = 'village_name_requires_role'",
    );
    expect(statements[2]).toContain(
      "BEGIN IF current_setting('transaction_isolation') = 'repeatable read' THEN",
    );
    expect(statements[2]).toContain("ERRCODE = '0A000'");
    expect(statements[2]).toContain(
      "CONSTRAINT = 'village_name_requires_role'",
    );
    expect(statements[3]).toBe(
      'CREATE CONSTRAINT TRIGGER trg_village_name_persistence_complete AFTER INSERT OR UPDATE OR DELETE ON village_name DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION assert_village_persistence_complete()',
    );
    expect(statements[4]).toContain(
      'CREATE FUNCTION reject_village_persistence_truncate()',
    );
    expect(statements.slice(5)).toEqual(
      VILLAGE_TABLES.map(
        (table) =>
          `CREATE TRIGGER trg_${table}_reject_truncate BEFORE TRUNCATE ON ${table} FOR EACH STATEMENT EXECUTE FUNCTION reject_village_persistence_truncate()`,
      ),
    );
    expect(
      statements.filter((sql) => sql.startsWith('CREATE CONSTRAINT TRIGGER')),
    ).toHaveLength(1);
  });

  it('changes the historical function only by the isolation guard and role rule', async () => {
    const [, , guarded] = await recordSql((runner) =>
      new VillageNameRoleIntegrity1794760000000().up(runner),
    );
    const withoutAdditions = guarded
      .replace(
        /IF current_setting\('transaction_isolation'\) = 'repeatable read' THEN .*? END IF; /,
        '',
      )
      .replace(
        /IF EXISTS \( SELECT 1 FROM village_name AS name .*?CONSTRAINT = 'village_name_requires_role'; END IF; /,
        '',
      );

    expect(withoutAdditions).toBe(asReplace(await historicalFunction()));
  });

  it('restores the exact historical function and removes every added object on down', async () => {
    const statements = await recordSql((runner) =>
      new VillageNameRoleIntegrity1794760000000().down(runner),
    );

    expect(statements[0]).toBe(
      `LOCK TABLE ${VILLAGE_TABLES.join(', ')} IN ACCESS EXCLUSIVE MODE`,
    );
    expect(statements.slice(1, 1 + VILLAGE_TABLES.length)).toEqual(
      [...VILLAGE_TABLES]
        .reverse()
        .map(
          (table) => `DROP TRIGGER trg_${table}_reject_truncate ON ${table}`,
        ),
    );
    expect(statements.slice(1 + VILLAGE_TABLES.length)).toEqual([
      'DROP FUNCTION reject_village_persistence_truncate()',
      'DROP TRIGGER trg_village_name_persistence_complete ON village_name',
      asReplace(await historicalFunction()),
    ]);
  });
});
