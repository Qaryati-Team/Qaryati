import { VillageId } from '../../../village/domain';
import { ListPopulationHistoryResult } from './population-history.contracts';
import { PopulationQueryRepository } from './population-query.repository';

export class ListPopulationHistoryHandler {
  constructor(private readonly repository: PopulationQueryRepository) {}

  async execute(villageIdInput: string): Promise<ListPopulationHistoryResult> {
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

    try {
      const observations = await this.repository.listByVillage(villageId);
      if (observations === null) {
        return Object.freeze({ status: 'village-not-found' });
      }
      return Object.freeze({ status: 'found', observations });
    } catch {
      return Object.freeze({ status: 'repository-failure' });
    }
  }
}
