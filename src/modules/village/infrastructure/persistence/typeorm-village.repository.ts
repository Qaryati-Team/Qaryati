import { EntityManager, MoreThanOrEqual, QueryFailedError } from 'typeorm';
import {
  TransactionContext,
  VillageIdConflictError,
  VillageRepository,
} from '../../application';
import type {
  VersionedVillage,
  VillageChangedSections,
  VillageUpdateRepository,
} from '../../application/update-village';
import { Village, VillageId } from '../../domain';
import {
  VillageAdministrativeAffiliationEntity,
  VillageEntity,
  VillageGeographicProximityEntity,
  VillageIdentityFactEntity,
  VillageNameEntity,
  VillageNameRoleEntity,
  VillageNameRoleRow,
  VillageProximityPlaceEntity,
} from './village.entities';
import { VillagePersistenceMapper } from './village.mapper';

/**
 * Isolated bridge to the shared UnitOfWork. PR #54's proposed UnitOfWork can
 * satisfy this shape without exposing TypeORM through the application port.
 */
export interface VillageTransactionManager {
  manager(transaction: TransactionContext): EntityManager;
}

export class TypeOrmVillageRepository
  implements VillageRepository, VillageUpdateRepository
{
  constructor(private readonly transactions: VillageTransactionManager) {}

  async insert(
    village: Village,
    transaction: TransactionContext,
  ): Promise<void> {
    const manager = this.transactions.manager(transaction);
    const snapshot = VillagePersistenceMapper.toSnapshot(village);

    try {
      await manager.insert(VillageEntity, snapshot.village);
      await manager.insert(VillageNameEntity, [...snapshot.names]);
      await manager.insert(VillageNameRoleEntity, [...snapshot.nameRoles]);
      await manager.insert(VillageIdentityFactEntity, [
        ...snapshot.identityFacts,
      ]);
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
    } catch (error) {
      if (isVillageIdConflict(error)) {
        throw new VillageIdConflictError();
      }
      throw error;
    }
  }

  async findForUpdate(
    id: VillageId,
    transaction: TransactionContext,
  ): Promise<VersionedVillage | undefined> {
    const manager = this.transactions.manager(transaction);
    const village = await manager.findOne(VillageEntity, {
      where: { id: id.value },
      lock: { mode: 'pessimistic_write' },
    });
    if (!village) return undefined;
    const key = { villageId: id.value };
    const names = await manager.findBy(VillageNameEntity, key);
    const nameRoles = await manager.findBy(VillageNameRoleEntity, key);
    const identityFacts = await manager.findBy(VillageIdentityFactEntity, key);
    const administrativeAffiliation = await manager.findOneByOrFail(
      VillageAdministrativeAffiliationEntity,
      key,
    );
    const geographicProximity = await manager.findOneByOrFail(
      VillageGeographicProximityEntity,
      key,
    );
    const proximityPlaces = await manager.findBy(
      VillageProximityPlaceEntity,
      key,
    );
    return VillagePersistenceMapper.toVersionedDomain({
      village,
      names,
      nameRoles,
      identityFacts,
      administrativeAffiliation,
      geographicProximity,
      proximityPlaces,
    });
  }

  async update(
    village: Village,
    expectedRevision: number,
    changed: VillageChangedSections,
    transaction: TransactionContext,
  ): Promise<boolean> {
    const manager = this.transactions.manager(transaction);
    const key = { villageId: village.id.value };
    const advanced = await manager.update(
      VillageEntity,
      { id: village.id.value, revision: expectedRevision },
      { revision: expectedRevision + 1 },
    );
    if (advanced.affected !== 1) return false;

    const snapshot = VillagePersistenceMapper.toSnapshot(village);
    if (changed.names) {
      await this.#updateNames(manager, snapshot);
    }
    if (changed.identityContext) {
      await manager.upsert(
        VillageIdentityFactEntity,
        [...snapshot.identityFacts],
        {
          conflictPaths: ['villageId', 'factOrdinal'],
          skipUpdateIfNoValuesChanged: true,
        },
      );
      await manager.delete(VillageIdentityFactEntity, {
        ...key,
        factOrdinal: MoreThanOrEqual(snapshot.identityFacts.length),
      });
    }
    if (changed.affiliation) {
      const { knowledgeState, placeDesignation, placeKind } =
        snapshot.administrativeAffiliation;
      const updated = await manager.update(
        VillageAdministrativeAffiliationEntity,
        key,
        {
          knowledgeState,
          placeDesignation,
          placeKind,
        },
      );
      if (updated.affected !== 1)
        throw new Error('Missing Village affiliation.');
    }
    if (changed.proximity) {
      const updated = await manager.update(
        VillageGeographicProximityEntity,
        key,
        {
          knowledgeState: snapshot.geographicProximity.knowledgeState,
        },
      );
      if (updated.affected !== 1) throw new Error('Missing Village proximity.');
      if (snapshot.proximityPlaces.length) {
        await manager.upsert(
          VillageProximityPlaceEntity,
          [...snapshot.proximityPlaces],
          {
            conflictPaths: ['villageId', 'placeOrdinal'],
            skipUpdateIfNoValuesChanged: true,
          },
        );
      }
      await manager.delete(VillageProximityPlaceEntity, {
        ...key,
        placeOrdinal: MoreThanOrEqual(snapshot.proximityPlaces.length),
      });
    }
    return true;
  }

  async #updateNames(
    manager: EntityManager,
    snapshot: ReturnType<typeof VillagePersistenceMapper.toSnapshot>,
  ): Promise<void> {
    const key = { villageId: snapshot.village.id };
    const roleKey = ({ nameOrdinal, roleCode }: VillageNameRoleRow) =>
      `${nameOrdinal}:${roleCode}`;
    const previous = await manager.findBy(VillageNameRoleEntity, key);
    const nextKeys = new Set(snapshot.nameRoles.map(roleKey));
    const previousKeys = new Set(previous.map(roleKey));
    const removed = previous.filter((role) => !nextKeys.has(roleKey(role)));
    const added = snapshot.nameRoles.filter(
      (role) => !previousKeys.has(roleKey(role)),
    );
    await manager.upsert(VillageNameEntity, [...snapshot.names], {
      conflictPaths: ['villageId', 'nameOrdinal'],
      skipUpdateIfNoValuesChanged: true,
    });
    if (removed.length) await manager.delete(VillageNameRoleEntity, removed);
    if (added.length) await manager.insert(VillageNameRoleEntity, added);
    await manager.delete(VillageNameEntity, {
      ...key,
      nameOrdinal: MoreThanOrEqual(snapshot.names.length),
    });
  }
}

function isVillageIdConflict(error: unknown): boolean {
  if (!(error instanceof QueryFailedError)) return false;
  const driverError = error.driverError as {
    readonly code?: string;
    readonly constraint?: string;
  };
  return (
    driverError.code === '23505' && driverError.constraint === 'pk_village'
  );
}
