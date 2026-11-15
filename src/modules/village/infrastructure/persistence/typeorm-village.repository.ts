import { EntityManager, QueryFailedError } from 'typeorm';
import {
  TransactionContext,
  VillageIdConflictError,
  VillageRepository,
} from '../../application';
import { Village } from '../../domain';
import {
  VillageAdministrativeAffiliationEntity,
  VillageEntity,
  VillageGeographicProximityEntity,
  VillageIdentityFactEntity,
  VillageNameEntity,
  VillageNameRoleEntity,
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

export class TypeOrmVillageRepository implements VillageRepository {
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
