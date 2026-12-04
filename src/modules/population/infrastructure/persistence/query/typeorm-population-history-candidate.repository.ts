import type { DataSource } from 'typeorm';
import type { SourceId } from '../../../../sources/domain';
import type { VillageId } from '../../../../village/domain';
import type { PopulationHistoryCandidateRepository } from '../../../application/query/list-eligible-population-history.handler';
import {
  PopulationCount,
  PopulationObservationId,
  PopulationReferencePeriod,
  PopulationReferencePeriodPrecision,
  PopulationReferencePeriodState,
} from '../../../domain';

import { populationCurrentRevisionJoins } from './typeorm-population-query.repository';

interface ApprovedRevisionDisclosure {
  readonly revisionNumber: number;
  readonly sourceId: SourceId;
  readonly title: string;
}

interface CandidateFields {
  readonly population_count: string;
  readonly period_state: PopulationReferencePeriodState;
  readonly period_value: string | null;
  readonly period_precision: PopulationReferencePeriodPrecision | null;
  readonly source_title?: string;
}

export class TypeOrmPopulationHistoryCandidateRepository implements PopulationHistoryCandidateRepository {
  constructor(
    private readonly source: Pick<DataSource, 'query'>,
    private readonly disclosure?: ApprovedRevisionDisclosure,
  ) {}

  async listCandidateIds(villageId: VillageId) {
    const rows = await this.source.query<{ observation_id: string | null }[]>(
      `SELECT p.id AS observation_id
         FROM village v
         LEFT JOIN population_observation p ON p.village_id = v.id
        WHERE v.id = $1`,
      [villageId.value],
    );
    if (rows.length === 0) return null;
    if (rows.length === 1 && rows[0].observation_id === null) return [];
    return rows.map(({ observation_id }) => {
      if (observation_id === null)
        throw new Error('Invalid Population identity.');
      return PopulationObservationId.from(observation_id);
    });
  }

  async readEligible(
    villageId: VillageId,
    ids: readonly PopulationObservationId[],
  ) {
    const params = [villageId.value, ids.map(({ value }) => value)];
    const approval = this.disclosure;
    const rows = approval
      ? await this.source.query<CandidateFields[]>(
          // Only return an explicitly approved persisted revision and its
          // matching Source title, never a raw source reference or citation context.
          `SELECT r.population_count::text AS population_count,
                  r.reference_period_state AS period_state,
                  r.reference_period_value AS period_value,
                  r.reference_period_precision AS period_precision,
                  s.title AS source_title
             FROM population_observation p
             ${populationCurrentRevisionJoins}
             JOIN information_source s ON s.id = r.source_reference
            WHERE p.village_id = $1 AND p.id = ANY($2::text[])
              AND r.village_id = p.village_id AND r.revision_number = $3
              AND r.source_state = 'traceable' AND s.id = $4 AND s.title = $5
            ORDER BY r.reference_period_value COLLATE "C", p.id COLLATE "C"`,
          [
            ...params,
            approval.revisionNumber,
            approval.sourceId.value,
            approval.title,
          ],
        )
      : await this.source.query<CandidateFields[]>(
          `SELECT population_count::text AS population_count,
                  reference_period_state AS period_state,
                  reference_period_value AS period_value,
                  reference_period_precision AS period_precision
             FROM population_observation
            WHERE village_id = $1 AND id = ANY($2::text[])`,
          params,
        );
    return rows.map((row) => {
      if (typeof row.population_count !== 'string') {
        throw new Error('Invalid Population count.');
      }
      return {
        populationCount: PopulationCount.from(row.population_count).toString(),
        referencePeriod: readPeriod(row),
        ...(approval && row.source_title === approval.title
          ? { sourceAttribution: { title: approval.title } }
          : {}),
      };
    });
  }
}

function readPeriod(row: CandidateFields): PopulationReferencePeriod {
  if (
    row.period_state === PopulationReferencePeriodState.Known &&
    row.period_value !== null &&
    row.period_precision !== null
  ) {
    return PopulationReferencePeriod.known({
      value: row.period_value,
      precision: row.period_precision,
    });
  }
  if (
    row.period_state === PopulationReferencePeriodState.Unknown &&
    row.period_value === null &&
    row.period_precision === null
  ) {
    return PopulationReferencePeriod.unknown();
  }
  throw new Error('Invalid Population reference period.');
}
