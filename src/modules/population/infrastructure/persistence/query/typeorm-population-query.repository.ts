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
  r.population_count::text AS population_count,
  r.reference_period_state AS period_state,
  r.reference_period_value AS period_value,
  r.reference_period_precision AS period_precision,
  r.source_state,
  r.definition,
  r.coverage,
  to_char(r.recorded_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS recorded_at
`;

// Retain an observation with a broken pointer so mapping fails closed.
export const populationCurrentRevisionJoins = `
  LEFT JOIN population_revision_head h ON h.observation_id = p.id
  LEFT JOIN population_revision r
    ON (r.observation_id, r.revision_number) = (h.observation_id, h.revision_number)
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
      ${populationCurrentRevisionJoins}
      WHERE v.id = $1
      ORDER BY r.recorded_at ASC, p.id ASC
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
      ${populationCurrentRevisionJoins}
      WHERE p.village_id = $1 AND p.id = $2
      `,
      [villageId.value, observationId.value],
    );
    return row ? mapPopulationHistoryRow(row) : null;
  }
}
