import { DataSource, EntityManager } from 'typeorm';
import { TransactionContext } from '../src/modules/village/application';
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
  VILLAGE_ENTITIES,
  VillageAdministrativeAffiliationEntity,
  VillageEntity,
  VillageGeographicProximityEntity,
  VillageIdentityFactEntity,
  VillageNameEntity,
  VillageNameRoleEntity,
  VillagePersistence1794750000000,
  VillagePersistenceMapper,
  VillagePersistenceSnapshot,
  VillageProximityPlaceEntity,
  VillageTransactionManager,
} from '../src/modules/village/infrastructure/persistence';
import { VillageIdConflictError } from '../src/modules/village/application';

const databaseName = process.env.DB_NAME;
const isolatedDatabase = databaseName?.endsWith('_test') === true;
const postgresDescribe = isolatedDatabase ? describe : describe.skip;

class IsolatedVillageTransactions implements VillageTransactionManager {
  private readonly managers = new WeakMap<TransactionContext, EntityManager>();

  constructor(private readonly source: DataSource) {}

  async run<T>(
    work: (transaction: TransactionContext) => Promise<T>,
  ): Promise<T> {
    return this.source.transaction(async (manager) => {
      const transaction = Object.freeze({}) as TransactionContext;
      this.managers.set(transaction, manager);
      try {
        return await work(transaction);
      } finally {
        this.managers.delete(transaction);
      }
    });
  }

  manager(transaction: TransactionContext): EntityManager {
    const manager = this.managers.get(transaction);
    if (!manager) throw new Error('Inactive isolated Village transaction.');
    return manager;
  }
}

const place = (designation: string, kind: string) =>
  PlaceReference.create({ designation, kind });

const geographyFor = (state: GeographicKnowledgeState): VillageGeography => {
  const affiliationPlace = place('Synthetic Administrative Area', 'district');
  const proximityPlace = place('Synthetic Nearby Place', 'city');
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
  return VillageGeography.create({
    administrativeAffiliation: affiliation,
    proximity,
  });
};

const admittedVillage = (
  id: string,
  state = GeographicKnowledgeState.Known,
): Village =>
  Village.admit({
    id: VillageId.from(id),
    names: [
      VillageName.create({
        text: 'Shared Synthetic Village Name',
        roles: [
          VillageNameRole.CurrentCommon,
          VillageNameRole.English,
          VillageNameRole.Transliterated,
        ],
        context: { language: 'synthetic-language', script: 'synthetic-script' },
      }),
      VillageName.create({
        text: 'Synthetic Historical Name',
        roles: [VillageNameRole.Alternative, VillageNameRole.Historical],
        context: { temporalContext: 'synthetic period' },
      }),
    ],
    identityContext: VillageIdentityContext.resolved([
      {
        kind: IdentityContextKind.Place,
        description: 'Synthetic place context',
      },
      {
        kind: IdentityContextKind.GeographicContext,
        description: 'Synthetic geographic distinction',
      },
    ]),
    geography: geographyFor(state),
  });

postgresDescribe('Village PostgreSQL persistence', () => {
  let administration: DataSource;
  let source: DataSource;
  let transactions: IsolatedVillageTransactions;
  let repository: TypeOrmVillageRepository;
  const schema = `village_persistence_${process.pid}_${Date.now()}`;

  beforeAll(async () => {
    administration = new DataSource(connectionOptions());
    await administration.initialize();
    await administration.query(`CREATE SCHEMA "${schema}"`);

    source = new DataSource({
      ...connectionOptions(),
      schema,
      entities: [...VILLAGE_ENTITIES],
      extra: { options: `-c search_path=${schema}` },
    });
    await source.initialize();
    const queryRunner = source.createQueryRunner();
    await queryRunner.connect();
    try {
      await new VillagePersistence1794750000000().up(queryRunner);
    } finally {
      await queryRunner.release();
    }
    transactions = new IsolatedVillageTransactions(source);
    repository = new TypeOrmVillageRepository(transactions);
  }, 20000);

  afterAll(async () => {
    if (source?.isInitialized) await source.destroy();
    if (administration?.isInitialized) {
      if (!schema.startsWith('village_persistence_')) {
        throw new Error('Refusing to remove a non-test schema.');
      }
      await administration.query(`DROP SCHEMA "${schema}" CASCADE`);
      await administration.destroy();
    }
  });

  it('runs the explicit migration with schema synchronization disabled', () => {
    expect(source.options.synchronize).toBe(false);
    expect(source.entityMetadatas).toHaveLength(7);
  });

  it('keeps same-name Villages distinct by opaque ID', async () => {
    await persist(admittedVillage('opaque::same-name/one'));
    await persist(admittedVillage('opaque::same-name/two'));

    const rows = await source.getRepository(VillageEntity).find();
    const names = await source.getRepository(VillageNameEntity).find({
      where: { nameText: 'Shared Synthetic Village Name' },
    });
    expect(rows.map((row) => row.id).sort()).toEqual([
      'opaque::same-name/one',
      'opaque::same-name/two',
    ]);
    expect(names).toHaveLength(2);
  });

  it('round-trips multiple roles, identity facts and separate geography values', async () => {
    const original = admittedVillage('opaque::round-trip');
    await persist(original);

    const restored = VillagePersistenceMapper.toDomain(
      await readSnapshot(original.id.value),
    );

    expect(restored.names).toEqual(original.names);
    expect(restored.identityContext.facts).toEqual(
      original.identityContext.facts,
    );
    expect(
      restored.geography.administrativeAffiliation.knowledge.value?.designation,
    ).toBe('Synthetic Administrative Area');
    expect(restored.geography.proximity.knowledge.value?.[0].designation).toBe(
      'Synthetic Nearby Place',
    );
  });

  it.each(Object.values(GeographicKnowledgeState))(
    'persists the explicit %s geography state',
    async (state) => {
      const id = `opaque::geography/${state}`;
      await persist(admittedVillage(id, state));

      const snapshot = await readSnapshot(id);
      expect(snapshot.administrativeAffiliation.knowledgeState).toBe(state);
      expect(snapshot.geographicProximity.knowledgeState).toBe(state);
      expect(snapshot.proximityPlaces.length).toBe(
        state === GeographicKnowledgeState.Known ||
          state === GeographicKnowledgeState.NotVerified
          ? 1
          : 0,
      );
    },
  );

  it('maps only duplicate stable Village IDs to VillageIdConflictError', async () => {
    const village = admittedVillage('opaque::duplicate');
    await persist(village);

    await expect(persist(village)).rejects.toBeInstanceOf(
      VillageIdConflictError,
    );
  });

  it('rolls back all staged Village rows with the isolated transaction', async () => {
    const village = admittedVillage('opaque::rollback');

    await expect(
      transactions.run(async (transaction) => {
        await repository.insert(village, transaction);
        throw new Error('synthetic rollback');
      }),
    ).rejects.toThrow('synthetic rollback');

    expect(
      await source.getRepository(VillageEntity).findOneBy({
        id: village.id.value,
      }),
    ).toBeNull();
  });

  it('enforces foreign keys and supported role codes', async () => {
    await expect(
      source.getRepository(VillageNameEntity).insert({
        villageId: 'opaque::missing-parent',
        nameOrdinal: 0,
        nameText: 'Orphan',
        language: null,
        script: null,
        temporalContext: null,
      }),
    ).rejects.toMatchObject({ driverError: { code: '23503' } });

    await expect(
      source.transaction(async (manager) => {
        const village = admittedVillage('opaque::unsupported-role');
        const snapshot = VillagePersistenceMapper.toSnapshot(village);
        await insertSnapshot(manager, snapshot);
        await manager.insert(VillageNameRoleEntity, {
          villageId: village.id.value,
          nameOrdinal: 0,
          roleCode: 'unsupported-role',
        });
      }),
    ).rejects.toMatchObject({ driverError: { code: '23514' } });
  });

  it('rejects a raw aggregate without a current/common name at commit', async () => {
    const snapshot = VillagePersistenceMapper.toSnapshot(
      admittedVillage('opaque::missing-current'),
    );
    const withoutCurrent = {
      ...snapshot,
      nameRoles: snapshot.nameRoles.filter(
        (role) => role.roleCode !== VillageNameRole.CurrentCommon,
      ),
    };

    await expect(
      source.transaction((manager) => insertSnapshot(manager, withoutCurrent)),
    ).rejects.toMatchObject({ driverError: { code: '23514' } });
    expect(
      await source.getRepository(VillageEntity).findOneBy({
        id: snapshot.village.id,
      }),
    ).toBeNull();
  });

  it.each([
    {
      scenario: 'removing the last current/common name role',
      id: 'opaque::mutation/missing-current',
      state: GeographicKnowledgeState.Known,
      mutate: (manager: EntityManager, id: string) =>
        manager.delete(VillageNameRoleEntity, {
          villageId: id,
          roleCode: VillageNameRole.CurrentCommon,
        }),
    },
    {
      scenario: 'removing all distinguishing identity facts',
      id: 'opaque::mutation/missing-identity',
      state: GeographicKnowledgeState.Known,
      mutate: (manager: EntityManager, id: string) =>
        manager.delete(VillageIdentityFactEntity, { villageId: id }),
    },
    {
      scenario: 'removing the administrative-affiliation state',
      id: 'opaque::mutation/missing-affiliation',
      state: GeographicKnowledgeState.Known,
      mutate: (manager: EntityManager, id: string) =>
        manager.delete(VillageAdministrativeAffiliationEntity, {
          villageId: id,
        }),
    },
    {
      scenario: 'removing the geographic-proximity state',
      id: 'opaque::mutation/missing-proximity',
      state: GeographicKnowledgeState.Unknown,
      mutate: (manager: EntityManager, id: string) =>
        manager.delete(VillageGeographicProximityEntity, { villageId: id }),
    },
    {
      scenario: 'removing the last required proximity place',
      id: 'opaque::mutation/missing-proximity-place',
      state: GeographicKnowledgeState.Known,
      mutate: (manager: EntityManager, id: string) =>
        manager.delete(VillageProximityPlaceEntity, { villageId: id }),
    },
    {
      scenario: 'changing proximity to an incompatible state',
      id: 'opaque::mutation/incompatible-proximity',
      state: GeographicKnowledgeState.Known,
      mutate: (manager: EntityManager, id: string) =>
        manager.update(
          VillageGeographicProximityEntity,
          { villageId: id },
          { knowledgeState: GeographicKnowledgeState.Unknown },
        ),
    },
  ])('rejects $scenario at commit', async ({ id, state, mutate }) => {
    await persist(admittedVillage(id, state));

    await expect(
      source.transaction((manager) => mutate(manager, id)),
    ).rejects.toMatchObject({ driverError: { code: '23514' } });
  });

  it('validates both affected Villages when an identity fact moves', async () => {
    const sourceId = 'opaque::mutation/moved-fact/source';
    const destinationId = 'opaque::mutation/moved-fact/destination';
    await persist(admittedVillage(sourceId));
    await persist(admittedVillage(destinationId));

    await expect(
      source.transaction(async (manager) => {
        await manager.delete(VillageIdentityFactEntity, {
          villageId: sourceId,
          factOrdinal: 1,
        });
        return manager.update(
          VillageIdentityFactEntity,
          { villageId: sourceId, factOrdinal: 0 },
          { villageId: destinationId, factOrdinal: 100 },
        );
      }),
    ).rejects.toMatchObject({ driverError: { code: '23514' } });
  });

  it('rejects adding a place to unknown proximity at commit', async () => {
    const id = 'opaque::mutation/place-in-unknown';
    await persist(admittedVillage(id, GeographicKnowledgeState.Unknown));

    await expect(
      source.transaction((manager) =>
        manager.insert(VillageProximityPlaceEntity, {
          villageId: id,
          placeOrdinal: 0,
          designation: 'Synthetic incompatible place',
          kind: null,
        }),
      ),
    ).rejects.toMatchObject({ driverError: { code: '23514' } });
  });

  it('reverses only its owned schema objects', async () => {
    const queryRunner = source.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    try {
      await new VillagePersistence1794750000000().down(queryRunner);
      expect(
        await queryRunner.query("SELECT to_regclass('village') AS table_name"),
      ).toEqual([{ table_name: null }]);
    } finally {
      await queryRunner.rollbackTransaction();
      await queryRunner.release();
    }
  });

  async function persist(village: Village): Promise<void> {
    await transactions.run((transaction) =>
      repository.insert(village, transaction),
    );
  }

  async function readSnapshot(id: string): Promise<VillagePersistenceSnapshot> {
    const village = await source.getRepository(VillageEntity).findOneByOrFail({
      id,
    });
    const names = await source.getRepository(VillageNameEntity).find({
      where: { villageId: id },
      order: { nameOrdinal: 'ASC' },
    });
    const nameRoles = await source.getRepository(VillageNameRoleEntity).find({
      where: { villageId: id },
      order: { nameOrdinal: 'ASC', roleCode: 'ASC' },
    });
    const identityFacts = await source
      .getRepository(VillageIdentityFactEntity)
      .find({
        where: { villageId: id },
        order: { factOrdinal: 'ASC' },
      });
    const administrativeAffiliation = await source
      .getRepository(VillageAdministrativeAffiliationEntity)
      .findOneByOrFail({ villageId: id });
    const geographicProximity = await source
      .getRepository(VillageGeographicProximityEntity)
      .findOneByOrFail({ villageId: id });
    const proximityPlaces = await source
      .getRepository(VillageProximityPlaceEntity)
      .find({
        where: { villageId: id },
        order: { placeOrdinal: 'ASC' },
      });
    return {
      village,
      names,
      nameRoles,
      identityFacts,
      administrativeAffiliation,
      geographicProximity,
      proximityPlaces,
    };
  }
});

function connectionOptions() {
  return {
    type: 'postgres' as const,
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    username: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    synchronize: false,
    migrationsRun: false,
    logging: false,
  };
}

async function insertSnapshot(
  manager: EntityManager,
  snapshot: VillagePersistenceSnapshot,
): Promise<void> {
  await manager.insert(VillageEntity, snapshot.village);
  await manager.insert(VillageNameEntity, [...snapshot.names]);
  await manager.insert(VillageNameRoleEntity, [...snapshot.nameRoles]);
  await manager.insert(VillageIdentityFactEntity, [...snapshot.identityFacts]);
  await manager.insert(
    VillageAdministrativeAffiliationEntity,
    snapshot.administrativeAffiliation,
  );
  await manager.insert(
    VillageGeographicProximityEntity,
    snapshot.geographicProximity,
  );
  if (snapshot.proximityPlaces.length > 0) {
    await manager.insert(VillageProximityPlaceEntity, [
      ...snapshot.proximityPlaces,
    ]);
  }
}
