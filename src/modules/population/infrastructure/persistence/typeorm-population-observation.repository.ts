import { EntityManager, QueryFailedError } from 'typeorm';
import { VillageId } from '../../../village/domain';
import {
  PopulationObservationIdConflictError,
  PopulationObservationRepository,
  PopulationVillageNotFoundError,
  TransactionContext,
} from '../../application';
import { PopulationObservation, PopulationObservationId } from '../../domain';
import { PopulationObservationEntity } from './population-observation.entities';
import { PopulationObservationMapper } from './population-observation.mapper';

/**
 * Bridge to the shared UnitOfWork (IdentityUnitOfWork satisfies it) without
 * exposing TypeORM through the application port.
 */
export interface PopulationTransactionManager {
  manager(transaction: TransactionContext): EntityManager;
}

export class TypeOrmPopulationObservationRepository implements PopulationObservationRepository {
  constructor(private readonly transactions: PopulationTransactionManager) {}

  async insert(
    observation: PopulationObservation,
    transaction: TransactionContext,
  ): Promise<void> {
    const manager = this.transactions.manager(transaction);
    const row = PopulationObservationMapper.toRow(observation);
    try {
      await manager.insert(PopulationObservationEntity, row);
    } catch (error) {
      const violated = constraintViolation(error);
      if (violated === '23505:pk_population_observation') {
        throw new PopulationObservationIdConflictError();
      }
      if (violated === '23503:fk_population_observation_village') {
        throw new PopulationVillageNotFoundError();
      }
      throw error;
    }
  }

  async findInVillage(
    id: PopulationObservationId,
    villageId: VillageId,
    transaction: TransactionContext,
  ): Promise<PopulationObservation | undefined> {
    const manager = this.transactions.manager(transaction);
    const row = await manager.findOneBy(PopulationObservationEntity, {
      id: id.value,
      villageId: villageId.value,
    });
    return row ? PopulationObservationMapper.toDomain(row) : undefined;
  }
}

function constraintViolation(error: unknown): string | undefined {
  if (!(error instanceof QueryFailedError)) return undefined;
  const driverError = error.driverError as {
    readonly code?: string;
    readonly constraint?: string;
  };
  return `${driverError.code}:${driverError.constraint}`;
}
