import { VillageId } from '../../../village/domain';
import { PopulationObservationId } from '../../domain';
import { PopulationObservationReadModel } from './population-history.contracts';

/** Returns immutable views, with history ordered by recording time and ID. */
export interface PopulationQueryRepository {
  /** Null means a missing Village. An existing Village may have an empty list. */
  listByVillage(
    villageId: VillageId,
  ): Promise<readonly PopulationObservationReadModel[] | null>;

  /** Null means no observation matches both identifiers. */
  findByVillageAndId(
    villageId: VillageId,
    observationId: PopulationObservationId,
  ): Promise<PopulationObservationReadModel | null>;
}
