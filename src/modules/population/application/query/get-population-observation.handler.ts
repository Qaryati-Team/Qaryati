import { VillageId } from '../../../village/domain';
import { PopulationObservationId } from '../../domain';
import { GetPopulationObservationResult } from './population-history.contracts';
import { PopulationQueryRepository } from './population-query.repository';

export class GetPopulationObservationHandler {
  constructor(private readonly repository: PopulationQueryRepository) {}

  async execute(
    villageIdInput: string,
    observationIdInput: string,
  ): Promise<GetPopulationObservationResult> {
    let villageId: VillageId;
    try {
      villageId = VillageId.from(villageIdInput);
    } catch {
      return Object.freeze({ status: 'invalid-village-id' });
    }
    // PostgreSQL text cannot store a NUL character.
    if (villageId.value.includes('\0')) {
      return Object.freeze({ status: 'invalid-village-id' });
    }

    let observationId: PopulationObservationId;
    try {
      observationId = PopulationObservationId.from(observationIdInput);
    } catch {
      return Object.freeze({ status: 'invalid-observation-id' });
    }
    if (observationId.value.includes('\0')) {
      return Object.freeze({ status: 'invalid-observation-id' });
    }

    try {
      const observation = await this.repository.findByVillageAndId(
        villageId,
        observationId,
      );
      if (observation === null) {
        return Object.freeze({ status: 'observation-not-found' });
      }
      return Object.freeze({ status: 'found', observation });
    } catch {
      return Object.freeze({ status: 'repository-failure' });
    }
  }
}
