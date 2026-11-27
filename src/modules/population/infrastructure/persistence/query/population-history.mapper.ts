import { VillageId } from '../../../../village/domain';
import { PopulationObservationReadModel } from '../../../application/query/population-history.contracts';
import {
  PopulationIncompletenessReason,
  PopulationCount,
  PopulationCoverage,
  PopulationDefinition,
  PopulationObservationId,
  PopulationReferencePeriod,
  PopulationReferencePeriodPrecision,
  PopulationReferencePeriodState,
  PopulationSourceState,
} from '../../../domain';

export interface PopulationHistoryRow {
  readonly observation_id: string | null;
  readonly village_id: string;
  readonly population_count: string | null;
  readonly period_state: string | null;
  readonly period_value: string | null;
  readonly period_precision: PopulationReferencePeriodPrecision | null;
  readonly source_state: string | null;
  readonly definition: string | null;
  readonly coverage: string | null;
  readonly recorded_at: string | null;
}

export function mapPopulationHistoryRow(
  row: PopulationHistoryRow,
): PopulationObservationReadModel {
  if (row.observation_id === null || typeof row.population_count !== 'string') {
    throw invalidRow();
  }

  const referencePeriod = mapReferencePeriod(row);
  const incompletenessReasons: PopulationIncompletenessReason[] = [];
  if (
    row.source_state === PopulationSourceState.Unknown &&
    referencePeriod.isKnown
  ) {
    incompletenessReasons.push(PopulationIncompletenessReason.UnknownSource);
  } else if (row.source_state !== PopulationSourceState.Traceable) {
    throw invalidRow();
  }
  if (!referencePeriod.isKnown) {
    incompletenessReasons.push(
      PopulationIncompletenessReason.UnknownReferencePeriod,
    );
  }

  return Object.freeze({
    observationId: PopulationObservationId.from(row.observation_id).value,
    villageId: VillageId.from(row.village_id).value,
    populationCount: PopulationCount.from(row.population_count).toString(),
    referencePeriod,
    ...(row.definition === null
      ? {}
      : { definition: PopulationDefinition.from(row.definition).value }),
    ...(row.coverage === null
      ? {}
      : { coverage: PopulationCoverage.from(row.coverage).value }),
    incompletenessReasons: Object.freeze(incompletenessReasons),
    recordedAt: mapRecordedAt(row.recorded_at),
  });
}

function mapReferencePeriod(
  row: PopulationHistoryRow,
): PopulationReferencePeriod {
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
  throw invalidRow();
}

function mapRecordedAt(value: string | null): string {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/.test(value)
  ) {
    throw invalidRow();
  }
  // Validate the UTC calendar value while preserving PostgreSQL microseconds.
  const milliseconds = value.slice(0, 23) + 'Z';
  const date = new Date(milliseconds);
  if (!Number.isFinite(date.getTime()) || date.toISOString() !== milliseconds) {
    throw invalidRow();
  }
  return value;
}

function invalidRow(): Error {
  return new Error('Persisted Population history row is invalid.');
}
