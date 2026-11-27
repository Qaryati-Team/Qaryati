import { DataSource, EntityManager, QueryRunner } from 'typeorm';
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
  VillageNameRoleIntegrity1794760000000,
  VillagePersistence1794750000000,
  VillageRevision1795800000000,
  VillagePersistenceMapper,
  VillagePersistenceSnapshot,
  VillageProximityPlaceEntity,
  VillageTransactionManager,
} from '../src/modules/village/infrastructure/persistence';
import { VillageIdConflictError } from '../src/modules/village/application';

const databaseName = process.env.DB_NAME;
const isolatedDatabase = databaseName?.endsWith('_test') === true;
const postgresDescribe = isolatedDatabase ? describe : describe.skip;

const ROLE_CONSTRAINT = 'village_name_requires_role';
const roleViolation = {
  driverError: { code: '23514', constraint: ROLE_CONSTRAINT },
};
const isolationViolation = {
  driverError: {
    code: '0A000',
    message: 'Village writes require READ COMMITTED or SERIALIZABLE isolation.',
  },
};
const truncateViolation = {
  driverError: {
    code: '0A000',
    message: 'TRUNCATE bypasses Village aggregate integrity checks.',
  },
};

type IsolationLevel = 'READ COMMITTED' | 'REPEATABLE READ' | 'SERIALIZABLE';

/** Resolves to 'committed' or to the rejection, so pending operations never leak. */
const settle = (operation: Promise<unknown>): Promise<unknown> =>
  operation.then(
    () => 'committed',
    (error: unknown) => error,
  );

// Kept in JavaScript sort order to match the sorted catalog helper.
const EXPECTED_TRIGGERS = [
  'trg_village_administrative_affiliation_persistence_complete',
  'trg_village_administrative_affiliation_reject_truncate',
  'trg_village_geographic_proximity_persistence_complete',
  'trg_village_geographic_proximity_place_persistence_complete',
  'trg_village_geographic_proximity_place_reject_truncate',
  'trg_village_geographic_proximity_reject_truncate',
  'trg_village_identity_fact_persistence_complete',
  'trg_village_identity_fact_reject_truncate',
  'trg_village_name_persistence_complete',
  'trg_village_name_reject_truncate',
  'trg_village_name_role_persistence_complete',
  'trg_village_name_role_reject_truncate',
  'trg_village_persistence_complete',
  'trg_village_reject_truncate',
];
const HISTORICAL_TRIGGERS = EXPECTED_TRIGGERS.filter(
  (trigger) =>
    trigger.endsWith('_persistence_complete') &&
    trigger !== 'trg_village_name_persistence_complete',
);
const EXPECTED_TABLES = [
  'village',
  'village_administrative_affiliation',
  'village_geographic_proximity',
  'village_geographic_proximity_place',
  'village_identity_fact',
  'village_name',
  'village_name_role',
];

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
      // Mirrors TypeORM's default "all" mode for the Village migrations.
      await queryRunner.startTransaction();
      await new VillagePersistence1794750000000().up(queryRunner);
      await new VillageNameRoleIntegrity1794760000000().up(queryRunner);
      await new VillageRevision1795800000000().up(queryRunner);
      await queryRunner.commitTransaction();
    } finally {
      if (queryRunner.isTransactionActive) {
        await queryRunner.rollbackTransaction();
      }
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

  it('rejects inserting a name without a role at commit', async () => {
    const id = 'opaque::mutation/name-without-role';
    await persist(admittedVillage(id));

    await expect(
      source.transaction((manager) =>
        manager.insert(VillageNameEntity, {
          villageId: id,
          nameOrdinal: 2,
          nameText: 'Synthetic roleless name',
          language: 'en',
          script: null,
          temporalContext: null,
        }),
      ),
    ).rejects.toMatchObject(roleViolation);
  });

  it('accepts inserting a name and its roles in the same transaction', async () => {
    const id = 'opaque::mutation/name-with-roles';
    await persist(admittedVillage(id));

    await source.transaction((manager) =>
      insertNameWithRoles(manager, id, 2, [
        VillageNameRole.Historical,
        VillageNameRole.Alternative,
      ]),
    );

    await expect(
      source.getRepository(VillageNameRoleEntity).countBy({
        villageId: id,
        nameOrdinal: 2,
      }),
    ).resolves.toBe(2);
  });

  it('rejects deleting every role from an existing name at commit', async () => {
    const id = 'opaque::mutation/delete-all-name-roles';
    await persist(admittedVillage(id));

    await expect(
      source.transaction((manager) =>
        manager.delete(VillageNameRoleEntity, {
          villageId: id,
          nameOrdinal: 1,
        }),
      ),
    ).rejects.toMatchObject(roleViolation);
    expect(await roleCodes(id, 1)).toEqual([
      VillageNameRole.Alternative,
      VillageNameRole.Historical,
    ]);
  });

  it('accepts deleting one role when another role remains', async () => {
    const id = 'opaque::mutation/delete-one-name-role';
    await persist(admittedVillage(id));

    await source.transaction((manager) =>
      manager.delete(VillageNameRoleEntity, {
        villageId: id,
        nameOrdinal: 1,
        roleCode: VillageNameRole.Historical,
      }),
    );

    await expect(
      source.getRepository(VillageNameRoleEntity).findBy({
        villageId: id,
        nameOrdinal: 1,
      }),
    ).resolves.toMatchObject([{ roleCode: VillageNameRole.Alternative }]);
  });

  describe('name role movement validates each affected parent', () => {
    // Setup commits separately, so the rejected transaction contains only the
    // role UPDATE. Its destination stays valid, so only OLD can fail.
    it('rejects moving the only role of a name to another Village (old parent)', async () => {
      const sourceId = 'opaque::mutation/moved-role/source';
      const destinationId = 'opaque::mutation/moved-role/destination';
      await persist(admittedVillage(sourceId));
      await persist(admittedVillage(destinationId));
      await source.transaction((manager) =>
        insertNameWithRoles(manager, sourceId, 2, [VillageNameRole.Historical]),
      );

      await expect(
        source.transaction((manager) =>
          manager.update(
            VillageNameRoleEntity,
            {
              villageId: sourceId,
              nameOrdinal: 2,
              roleCode: VillageNameRole.Historical,
            },
            { villageId: destinationId, nameOrdinal: 0 },
          ),
        ),
      ).rejects.toMatchObject(roleViolation);
      expect(await roleCodes(sourceId, 2)).toEqual([
        VillageNameRole.Historical,
      ]);
    });

    it('rejects moving the only role of a name to another name in the same Village (old parent)', async () => {
      const id = 'opaque::mutation/moved-role/same-village';
      await persist(admittedVillage(id));
      await source.transaction((manager) =>
        insertNameWithRoles(manager, id, 2, [VillageNameRole.English]),
      );

      await expect(
        source.transaction((manager) =>
          manager.update(
            VillageNameRoleEntity,
            {
              villageId: id,
              nameOrdinal: 2,
              roleCode: VillageNameRole.English,
            },
            { nameOrdinal: 1 },
          ),
        ),
      ).rejects.toMatchObject(roleViolation);
      expect(await roleCodes(id, 1)).toEqual([
        VillageNameRole.Alternative,
        VillageNameRole.Historical,
      ]);
    });

    it('validates the NEW parent Village through the role UPDATE trigger alone', async () => {
      // Every committed state of an ordinary schema already satisfies the
      // invariant, so a move into a valid Village can never fail on NEW. To
      // isolate NEW, a disposable schema receives one deliberately invalid
      // legacy name by bypassing only the name trigger; the trigger is
      // re-enabled immediately and the schema is dropped afterwards.
      await withIsolatedSchema('new_parent', async (runner) => {
        const sourceId = 'opaque::new-parent/source';
        const invalidId = 'opaque::new-parent/legacy-invalid';
        const validId = 'opaque::new-parent/valid';
        await commitIn(runner, async () => {
          await new VillagePersistence1794750000000().up(runner);
          await new VillageNameRoleIntegrity1794760000000().up(runner);
        });
        await commitIn(runner, async (manager) => {
          for (const id of [sourceId, invalidId, validId]) {
            await insertSnapshot(
              manager,
              VillagePersistenceMapper.toSnapshot(admittedVillage(id)),
            );
          }
        });
        await runner.query(
          'ALTER TABLE village_name DISABLE TRIGGER trg_village_name_persistence_complete',
        );
        try {
          await commitIn(runner, (manager) =>
            insertNameWithRoles(manager, invalidId, 2, []),
          );
        } finally {
          await runner.query(
            'ALTER TABLE village_name ENABLE TRIGGER trg_village_name_persistence_complete',
          );
        }
        expect(
          await runner.query(
            `SELECT tgenabled AS state FROM pg_trigger
              WHERE tgname = 'trg_village_name_persistence_complete'
                AND tgrelid = 'village_name'::regclass`,
          ),
        ).toEqual([{ state: 'O' }]);
        const move = (roleCode: VillageNameRole, villageId: string) =>
          commitIn(runner, (manager) =>
            manager.update(
              VillageNameRoleEntity,
              { villageId: sourceId, nameOrdinal: 0, roleCode },
              { villageId, nameOrdinal: 1 },
            ),
          );

        // Control: a spare role leaving the source is accepted (OLD stays valid).
        await move(VillageNameRole.English, validId);
        // The only trigger event is the role UPDATE; OLD is valid, so NEW fails.
        await expect(
          move(VillageNameRole.Transliterated, invalidId),
        ).rejects.toMatchObject(roleViolation);

        const remaining: { role: string }[] = await runner.query(
          `SELECT role_code AS role FROM village_name_role
            WHERE village_id = $1 AND name_ordinal = 0 ORDER BY role_code`,
          [sourceId],
        );
        expect(remaining.map((row) => row.role)).toEqual([
          VillageNameRole.CurrentCommon,
          VillageNameRole.Transliterated,
        ]);
      });
    });

    it('accepts a moved role that completes a name inserted in the same transaction', async () => {
      const sourceId = 'opaque::mutation/moved-role/spare-source';
      const destinationId = 'opaque::mutation/moved-role/roleless-destination';
      await persist(admittedVillage(sourceId));
      await persist(admittedVillage(destinationId));

      await source.transaction(async (manager) => {
        await insertNameWithRoles(manager, destinationId, 2, []);
        await manager.update(
          VillageNameRoleEntity,
          {
            villageId: sourceId,
            nameOrdinal: 1,
            roleCode: VillageNameRole.Historical,
          },
          { villageId: destinationId, nameOrdinal: 2 },
        );
      });

      expect(await roleCodes(sourceId, 1)).toEqual([
        VillageNameRole.Alternative,
      ]);
      expect(await roleCodes(destinationId, 2)).toEqual([
        VillageNameRole.Historical,
      ]);
    });

    it('rejects the same roleless new parent when no role moves into it (control)', async () => {
      const destinationId = 'opaque::mutation/moved-role/roleless-control';
      await persist(admittedVillage(destinationId));

      await expect(
        source.transaction((manager) =>
          insertNameWithRoles(manager, destinationId, 2, []),
        ),
      ).rejects.toMatchObject(roleViolation);
      expect(
        await source
          .getRepository(VillageNameEntity)
          .countBy({ villageId: destinationId, nameOrdinal: 2 }),
      ).toBe(0);
    });
  });

  describe('concurrent role deletion and transaction isolation', () => {
    it('serializes READ COMMITTED deletions so the name keeps a role', async () => {
      const id = 'opaque::concurrency/read-committed';
      await persist(admittedVillage(id));

      await withTwoTransactions('READ COMMITTED', async (first, second) => {
        const firstPid = await backendPid(first);
        const secondPid = await backendPid(second);
        // The first check runs immediately and keeps the Village row locked.
        await first.query('SET CONSTRAINTS ALL IMMEDIATE');
        await deleteRole(first, id, VillageNameRole.Alternative);
        const firstTransactionId = await ownTransactionId(firstPid);
        await deleteRole(second, id, VillageNameRole.Historical);

        const secondCommit = settle(second.commitTransaction());
        // Proof, not timing: the second COMMIT's deferred check must be waiting
        // on the first transaction for the Village row lock.
        const wait = await waitUntilBlocked(secondPid, firstPid);
        expect(wait.query).toBe('COMMIT');
        expect(wait.locks).toContainEqual(
          expect.objectContaining({
            locktype: 'transactionid',
            granted: false,
            transactionid: firstTransactionId,
          }),
        );
        expect(wait.locks).toContainEqual(
          expect.objectContaining({
            locktype: 'tuple',
            relname: 'village',
            granted: true,
          }),
        );

        await first.commitTransaction();

        expect(await secondCommit).toMatchObject(roleViolation);
      });

      expect(await roleCodes(id, 1)).toEqual([VillageNameRole.Historical]);
    }, 30000);

    it('never commits both SERIALIZABLE deletions of a name’s roles', async () => {
      const id = 'opaque::concurrency/serializable';
      await persist(admittedVillage(id));

      await withTwoTransactions('SERIALIZABLE', async (first, second) => {
        await deleteRole(first, id, VillageNameRole.Alternative);
        await deleteRole(second, id, VillageNameRole.Historical);

        const outcomes = await Promise.all([
          settle(first.commitTransaction()),
          settle(second.commitTransaction()),
        ]);
        const failures = outcomes.filter((outcome) => outcome !== 'committed');

        expect(failures.length).toBeGreaterThanOrEqual(1);
        for (const failure of failures) {
          expect(['40001', '23514']).toContain(
            (failure as { driverError?: { code?: string } }).driverError?.code,
          );
        }
      });

      expect((await roleCodes(id, 1)).length).toBeGreaterThanOrEqual(1);
    });

    it('rejects a REPEATABLE READ role deletion at commit', async () => {
      const id = 'opaque::concurrency/repeatable-read-single';
      await persist(admittedVillage(id));

      await withTwoTransactions('REPEATABLE READ', async (first) => {
        await deleteRole(first, id, VillageNameRole.Alternative);
        await expect(first.commitTransaction()).rejects.toMatchObject(
          isolationViolation,
        );
      });

      expect(await roleCodes(id, 1)).toEqual([
        VillageNameRole.Alternative,
        VillageNameRole.Historical,
      ]);
    });

    it('rejects both concurrent REPEATABLE READ deletions', async () => {
      const id = 'opaque::concurrency/repeatable-read-pair';
      await persist(admittedVillage(id));

      await withTwoTransactions('REPEATABLE READ', async (first, second) => {
        await deleteRole(first, id, VillageNameRole.Alternative);
        await deleteRole(second, id, VillageNameRole.Historical);

        const outcomes = await Promise.all([
          settle(first.commitTransaction()),
          settle(second.commitTransaction()),
        ]);

        const rejectedForIsolation = expect.objectContaining({
          driverError: expect.objectContaining(isolationViolation.driverError),
        });
        expect(outcomes).toEqual([rejectedForIsolation, rejectedForIsolation]);
      });

      expect(await roleCodes(id, 1)).toEqual([
        VillageNameRole.Alternative,
        VillageNameRole.Historical,
      ]);
    });

    it('rejects a REPEATABLE READ insertion of a complete Village', async () => {
      const village = admittedVillage(
        'opaque::concurrency/repeatable-read-insert',
      );

      await withTwoTransactions('REPEATABLE READ', async (first) => {
        await insertSnapshot(
          first.manager,
          VillagePersistenceMapper.toSnapshot(village),
        );
        await expect(first.commitTransaction()).rejects.toMatchObject(
          isolationViolation,
        );
      });

      expect(
        await source
          .getRepository(VillageEntity)
          .findOneBy({ id: village.id.value }),
      ).toBeNull();
    });

    it('allows REPEATABLE READ transactions that only read Village data', async () => {
      const id = 'opaque::concurrency/repeatable-read-read-only';
      await persist(admittedVillage(id));

      await withTwoTransactions('REPEATABLE READ', async (first) => {
        expect(
          await first.manager
            .getRepository(VillageNameRoleEntity)
            .countBy({ villageId: id }),
        ).toBe(5);
        await first.commitTransaction();
      });
    });

    it('still commits a valid SERIALIZABLE role deletion', async () => {
      const id = 'opaque::concurrency/serializable-single';
      await persist(admittedVillage(id));

      await withTwoTransactions('SERIALIZABLE', async (first) => {
        await deleteRole(first, id, VillageNameRole.Historical);
        await first.commitTransaction();
      });

      expect(await roleCodes(id, 1)).toEqual([VillageNameRole.Alternative]);
    });
  });

  it.each(['village_name_role', 'village CASCADE'])(
    'rejects TRUNCATE %s because it bypasses row-level integrity checks',
    async (target) => {
      const id = `opaque::truncate/${target.split(' ')[0]}`;
      await persist(admittedVillage(id));
      const rolesBefore = await source
        .getRepository(VillageNameRoleEntity)
        .count();

      await expect(source.query(`TRUNCATE ${target}`)).rejects.toMatchObject(
        truncateViolation,
      );
      expect(await source.getRepository(VillageNameRoleEntity).count()).toBe(
        rolesBefore,
      );
    },
  );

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

  describe('migration upgrade and rollback in isolated schemas', () => {
    const historicalUp = (runner: QueryRunner) =>
      commitIn(runner, () => new VillagePersistence1794750000000().up(runner));
    const bothUp = (runner: QueryRunner) =>
      commitIn(runner, async () => {
        await new VillagePersistence1794750000000().up(runner);
        await new VillageNameRoleIntegrity1794760000000().up(runner);
      });

    it('refuses to run the forward migration outside a transaction', async () => {
      await withIsolatedSchema('no_transaction', async (runner, schemaName) => {
        await historicalUp(runner);
        const message =
          'VillageNameRoleIntegrity1794760000000 must run inside a migration transaction';

        await expect(
          new VillageNameRoleIntegrity1794760000000().up(runner),
        ).rejects.toThrow(message);
        expect((await catalog(runner, schemaName)).functions).toEqual([
          'assert_village_persistence_complete',
        ]);
        await expect(
          new VillageNameRoleIntegrity1794760000000().down(runner),
        ).rejects.toThrow(message);
      });
    });

    it('waits for an in-flight writer, then refuses to finish over its committed roleless name', async () => {
      await withIsolatedSchema(
        'race_writer_first',
        async (runner, schemaName, isolatedSource) => {
          const id = 'opaque::race/writer-first';
          await historicalUp(runner);
          await commitIn(runner, (manager) =>
            insertSnapshot(
              manager,
              VillagePersistenceMapper.toSnapshot(admittedVillage(id)),
            ),
          );

          await withConnections(isolatedSource, async (writer, migrator) => {
            const writerPid = await backendPid(writer);
            const migratorPid = await backendPid(migrator);
            await writer.startTransaction();
            // Legal under the historical schema, which does not check names.
            await insertNameWithRoles(writer.manager, id, 2, []);

            await migrator.startTransaction();
            const migration = settle(
              new VillageNameRoleIntegrity1794760000000().up(migrator),
            );
            const wait = await waitUntilBlocked(migratorPid, writerPid);
            expect(wait.query).toMatch(/^LOCK TABLE /);
            expect(wait.locks).toContainEqual(
              expect.objectContaining({
                locktype: 'relation',
                relname: 'village_name',
                mode: 'ShareRowExclusiveLock',
                granted: false,
              }),
            );

            await writer.commitTransaction();

            // The preflight runs only after the lock, so it sees the commit.
            expect(await migration).toMatchObject(roleViolation);
          });

          expect((await catalog(runner, schemaName)).functions).toEqual([
            'assert_village_persistence_complete',
          ]);
          expect(
            await runner.query(
              'SELECT count(*)::int AS names FROM village_name WHERE village_id = $1',
              [id],
            ),
          ).toEqual([{ names: 3 }]);
        },
      );
    }, 30000);

    it('makes a new writer wait for the migration, then rejects its roleless name', async () => {
      await withIsolatedSchema(
        'race_migration_first',
        async (runner, schemaName, isolatedSource) => {
          const id = 'opaque::race/migration-first';
          await historicalUp(runner);
          await commitIn(runner, (manager) =>
            insertSnapshot(
              manager,
              VillagePersistenceMapper.toSnapshot(admittedVillage(id)),
            ),
          );

          await withConnections(isolatedSource, async (migrator, writer) => {
            const migratorPid = await backendPid(migrator);
            const writerPid = await backendPid(writer);
            await migrator.startTransaction();
            await new VillageNameRoleIntegrity1794760000000().up(migrator);

            await writer.startTransaction();
            const insertion = settle(
              insertNameWithRoles(writer.manager, id, 2, []),
            );
            const wait = await waitUntilBlocked(writerPid, migratorPid);
            expect(wait.query).toMatch(/^INSERT INTO /);
            expect(wait.locks).toContainEqual(
              expect.objectContaining({
                locktype: 'relation',
                relname: 'village_name',
                mode: 'RowExclusiveLock',
                granted: false,
              }),
            );

            await migrator.commitTransaction();

            expect(await insertion).toBe('committed');
            await expect(writer.commitTransaction()).rejects.toMatchObject(
              roleViolation,
            );
          });

          expect(await catalog(runner, schemaName)).toEqual({
            tables: EXPECTED_TABLES,
            functions: [
              'assert_village_persistence_complete',
              'reject_village_persistence_truncate',
            ],
            triggers: EXPECTED_TRIGGERS,
          });
          expect(
            await runner.query(
              'SELECT count(*)::int AS names FROM village_name WHERE village_id = $1',
              [id],
            ),
          ).toEqual([{ names: 2 }]);
        },
      );
    }, 30000);

    it('upgrades a schema that already ran the historical migration and contains valid data', async () => {
      await withIsolatedSchema('upgrade', async (runner, schemaName) => {
        await historicalUp(runner);
        await commitIn(runner, (manager) =>
          insertSnapshot(
            manager,
            VillagePersistenceMapper.toSnapshot(
              admittedVillage('opaque::upgrade/valid'),
            ),
          ),
        );

        await commitIn(runner, () =>
          new VillageNameRoleIntegrity1794760000000().up(runner),
        );

        expect(await catalog(runner, schemaName)).toEqual({
          tables: EXPECTED_TABLES,
          functions: [
            'assert_village_persistence_complete',
            'reject_village_persistence_truncate',
          ],
          triggers: EXPECTED_TRIGGERS,
        });
        await expect(
          commitIn(runner, (manager) =>
            manager.delete(VillageNameRoleEntity, {
              villageId: 'opaque::upgrade/valid',
              nameOrdinal: 1,
            }),
          ),
        ).rejects.toMatchObject(roleViolation);
      });
    });

    it('refuses to upgrade a schema that already contains a roleless name', async () => {
      await withIsolatedSchema('preflight', async (runner, schemaName) => {
        await historicalUp(runner);
        // The historical schema did not validate village_name, so this commits.
        await commitIn(runner, async (manager) => {
          await insertSnapshot(
            manager,
            VillagePersistenceMapper.toSnapshot(
              admittedVillage('opaque::upgrade/roleless'),
            ),
          );
          await insertNameWithRoles(manager, 'opaque::upgrade/roleless', 2, []);
        });

        await expect(
          commitIn(runner, () =>
            new VillageNameRoleIntegrity1794760000000().up(runner),
          ),
        ).rejects.toMatchObject(roleViolation);
        expect((await catalog(runner, schemaName)).functions).toEqual([
          'assert_village_persistence_complete',
        ]);
      });
    });

    it('restores the historical schema when only the forward migration is reversed', async () => {
      await withIsolatedSchema('forward-down', async (runner, schemaName) => {
        await bothUp(runner);

        await commitIn(runner, () =>
          new VillageNameRoleIntegrity1794760000000().down(runner),
        );

        expect(await catalog(runner, schemaName)).toEqual({
          tables: EXPECTED_TABLES,
          functions: ['assert_village_persistence_complete'],
          triggers: HISTORICAL_TRIGGERS,
        });
        const [{ definition }] = await runner.query(
          `SELECT pg_get_functiondef(p.oid) AS definition
             FROM pg_proc p
             JOIN pg_namespace n ON n.oid = p.pronamespace
            WHERE n.nspname = $1
              AND p.proname = 'assert_village_persistence_complete'`,
          [schemaName],
        );
        expect(definition).not.toContain('transaction_isolation');
        expect(definition).not.toContain(ROLE_CONSTRAINT);
      });
    });

    it('removes every owned schema object when both migrations are reversed', async () => {
      await withIsolatedSchema('down', async (runner, schemaName) => {
        await bothUp(runner);

        expect(await catalog(runner, schemaName)).toEqual({
          tables: EXPECTED_TABLES,
          functions: [
            'assert_village_persistence_complete',
            'reject_village_persistence_truncate',
          ],
          triggers: EXPECTED_TRIGGERS,
        });

        await commitIn(runner, async () => {
          await new VillageNameRoleIntegrity1794760000000().down(runner);
          await new VillagePersistence1794750000000().down(runner);
        });

        expect(await catalog(runner, schemaName)).toEqual({
          tables: [],
          functions: [],
          triggers: [],
        });
      });
    });
  });

  async function persist(village: Village): Promise<void> {
    await transactions.run((transaction) =>
      repository.insert(village, transaction),
    );
  }

  async function roleCodes(
    villageId: string,
    nameOrdinal: number,
  ): Promise<string[]> {
    const roles = await source.getRepository(VillageNameRoleEntity).find({
      where: { villageId, nameOrdinal },
      order: { roleCode: 'ASC' },
    });
    return roles.map((role) => role.roleCode);
  }

  async function deleteRole(
    runner: QueryRunner,
    villageId: string,
    roleCode: VillageNameRole,
  ): Promise<void> {
    await runner.manager.delete(VillageNameRoleEntity, {
      villageId,
      nameOrdinal: 1,
      roleCode,
    });
  }

  /** Two independent PostgreSQL connections, each with its own transaction. */
  async function withTwoTransactions(
    isolation: IsolationLevel,
    work: (first: QueryRunner, second: QueryRunner) => Promise<void>,
  ): Promise<void> {
    const first = source.createQueryRunner();
    const second = source.createQueryRunner();
    try {
      await first.connect();
      await second.connect();
      await first.startTransaction(isolation);
      await second.startTransaction(isolation);
      await work(first, second);
    } finally {
      for (const runner of [first, second]) {
        if (runner.isTransactionActive) {
          await runner.rollbackTransaction().catch(() => undefined);
        }
        await runner.release();
      }
    }
  }

  async function commitIn(
    runner: QueryRunner,
    work: (manager: EntityManager) => Promise<unknown>,
  ): Promise<void> {
    await runner.startTransaction();
    try {
      await work(runner.manager);
      await runner.commitTransaction();
    } finally {
      if (runner.isTransactionActive) {
        await runner.rollbackTransaction().catch(() => undefined);
      }
    }
  }

  /** Runs work in a uniquely named, always-removed schema of the _test database. */
  async function withIsolatedSchema(
    label: string,
    work: (
      runner: QueryRunner,
      schemaName: string,
      isolatedSource: DataSource,
    ) => Promise<void>,
  ): Promise<void> {
    const schemaName = `village_persistence_${label.replace(/-/g, '_')}_${process.pid}_${Date.now()}`;
    if (!/^village_persistence_[a-z_]+_\d+_\d+$/.test(schemaName)) {
      throw new Error('Refusing to use a non-test schema.');
    }
    await administration.query(`CREATE SCHEMA "${schemaName}"`);
    const isolatedSource = new DataSource({
      ...connectionOptions(),
      schema: schemaName,
      entities: [...VILLAGE_ENTITIES],
      extra: { options: `-c search_path=${schemaName}` },
    });
    let runner: QueryRunner | undefined;
    try {
      await isolatedSource.initialize();
      runner = isolatedSource.createQueryRunner();
      await runner.connect();
      await work(runner, schemaName, isolatedSource);
    } finally {
      if (runner?.isTransactionActive) {
        await runner.rollbackTransaction().catch(() => undefined);
      }
      await runner?.release();
      if (isolatedSource.isInitialized) await isolatedSource.destroy();
      await administration.query(`DROP SCHEMA "${schemaName}" CASCADE`);
    }
  }

  /** Two independent connections without implicit transactions; always released. */
  async function withConnections(
    dataSource: DataSource,
    work: (first: QueryRunner, second: QueryRunner) => Promise<void>,
  ): Promise<void> {
    const first = dataSource.createQueryRunner();
    const second = dataSource.createQueryRunner();
    try {
      await first.connect();
      await second.connect();
      await work(first, second);
    } finally {
      for (const runner of [first, second]) {
        if (runner.isTransactionActive) {
          await runner.rollbackTransaction().catch(() => undefined);
        }
        await runner.release();
      }
    }
  }

  async function backendPid(runner: QueryRunner): Promise<number> {
    const [{ pid }] = (await runner.query(
      'SELECT pg_backend_pid() AS pid',
    )) as { pid: number }[];
    return pid;
  }

  /** The transaction ID a backend holds its own exclusive lock on. */
  async function ownTransactionId(pid: number): Promise<string> {
    const [{ xid }] = (await administration.query(
      `SELECT transactionid::text AS xid
         FROM pg_locks
        WHERE pid = $1 AND locktype = 'transactionid'
          AND mode = 'ExclusiveLock' AND granted`,
      [pid],
    )) as { xid: string }[];
    return xid;
  }

  interface BlockedLock {
    readonly locktype: string;
    readonly mode: string;
    readonly granted: boolean;
    readonly relname: string | null;
    readonly transactionid: string | null;
  }

  /**
   * Polls from a third connection until `blockedPid` waits on a lock held by
   * `blockingPid`. The poll interval only spaces the checks; success requires
   * PostgreSQL to report the actual lock wait.
   */
  async function waitUntilBlocked(
    blockedPid: number,
    blockingPid: number,
    timeoutMs = 10000,
  ): Promise<{ query: string; locks: BlockedLock[] }> {
    const deadline = Date.now() + timeoutMs;
    let lastActivity: unknown;
    while (Date.now() < deadline) {
      const [activity] = (await administration.query(
        `SELECT pg_blocking_pids(pid) AS blockers, wait_event_type, state, query
           FROM pg_stat_activity
          WHERE pid = $1`,
        [blockedPid],
      )) as {
        blockers: number[];
        wait_event_type: string | null;
        state: string;
        query: string;
      }[];
      lastActivity = activity;
      if (
        activity?.wait_event_type === 'Lock' &&
        activity.blockers.includes(blockingPid)
      ) {
        const locks = (await administration.query(
          `SELECT l.locktype, l.mode, l.granted, c.relname,
                  l.transactionid::text AS transactionid
             FROM pg_locks l
             LEFT JOIN pg_class c ON c.oid = l.relation
            WHERE l.pid = $1`,
          [blockedPid],
        )) as BlockedLock[];
        return { query: activity.query, locks };
      }
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    throw new Error(
      `Backend ${blockedPid} was not blocked by backend ${blockingPid} within ${timeoutMs} ms; last activity: ${JSON.stringify(lastActivity)}`,
    );
  }

  /** Migration-owned objects in one schema, read from pg_catalog. */
  async function catalog(
    runner: QueryRunner,
    schemaName: string,
  ): Promise<{ tables: string[]; functions: string[]; triggers: string[] }> {
    // Sorted in JavaScript so the result never depends on database collation.
    const names = async (sql: string): Promise<string[]> =>
      ((await runner.query(sql, [schemaName])) as { name: string }[])
        .map((row) => row.name)
        .sort();
    return {
      tables: await names(
        `SELECT c.relname AS name
           FROM pg_class c
           JOIN pg_namespace n ON n.oid = c.relnamespace
          WHERE n.nspname = $1 AND c.relkind = 'r'
          ORDER BY name`,
      ),
      functions: await names(
        `SELECT p.proname AS name
           FROM pg_proc p
           JOIN pg_namespace n ON n.oid = p.pronamespace
          WHERE n.nspname = $1
          ORDER BY name`,
      ),
      triggers: await names(
        `SELECT t.tgname AS name
           FROM pg_trigger t
           JOIN pg_class c ON c.oid = t.tgrelid
           JOIN pg_namespace n ON n.oid = c.relnamespace
          WHERE n.nspname = $1 AND NOT t.tgisinternal
          ORDER BY name`,
      ),
    };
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

async function insertNameWithRoles(
  manager: EntityManager,
  villageId: string,
  nameOrdinal: number,
  roles: readonly VillageNameRole[],
): Promise<void> {
  await manager.insert(VillageNameEntity, {
    villageId,
    nameOrdinal,
    nameText: `Synthetic name ${nameOrdinal}`,
    language: 'en',
    script: null,
    temporalContext: null,
  });
  if (roles.length === 0) return;
  await manager.insert(
    VillageNameRoleEntity,
    roles.map((roleCode) => ({ villageId, nameOrdinal, roleCode })),
  );
}
