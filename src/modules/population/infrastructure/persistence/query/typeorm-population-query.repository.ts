import { DataSource } from 'typeorm';
import { VillageId } from '../../../../village/domain';
import { PopulationObservationReadModel } from '../../../application/query/population-history.contracts';
import { PopulationQueryRepository } from '../../../application/query/population-query.repository';
import { PopulationObservationId } from '../../../domain';
import {
  mapPopulationHistoryRow,
  PopulationHistoryRow,
} from './population-history.mapper';

const observationColumns = `
  p.id AS observation_id,
  p.population_count::text AS population_count,
  p.reference_period_state AS period_state,
  p.reference_period_value AS period_value,
  p.reference_period_precision AS period_precision,
  p.source_state,
  p.definition,
  p.coverage,
  to_char(p.recorded_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS recorded_at
`;

export class TypeOrmPopulationQueryRepository implements PopulationQueryRepository {
  constructor(private readonly source: Pick<DataSource, 'query'>) {}

  async listByVillage(
    villageId: VillageId,
  ): Promise<readonly PopulationObservationReadModel[] | null> {
    const rows = await this.source.query<PopulationHistoryRow[]>(
      `
      SELECT v.id AS village_id, ${observationColumns}
      FROM village v
      LEFT JOIN population_observation p ON p.village_id = v.id
      WHERE v.id = $1
      ORDER BY p.recorded_at ASC, p.id ASC
      `,
      [villageId.value],
    );
    if (rows.length === 0) return null;
    // A null observation primary key marks an existing Village with no rows.
    if (rows.length === 1 && rows[0].observation_id === null) {
      return Object.freeze([]);
    }
    return Object.freeze(rows.map(mapPopulationHistoryRow));
  }

  async findByVillageAndId(
    villageId: VillageId,
    observationId: PopulationObservationId,
  ): Promise<PopulationObservationReadModel | null> {
    const [row] = await this.source.query<PopulationHistoryRow[]>(
      `
      SELECT p.village_id, ${observationColumns}
      FROM population_observation p
      WHERE p.village_id = $1 AND p.id = $2
      `,
      [villageId.value, observationId.value],
    );
    return row ? mapPopulationHistoryRow(row) : null;
  }
}
