import { VillageId } from '../../../village/domain';
import {
  PopulationAdmissionOutcome,
  PopulationContextEvidenceAssessment,
  PopulationCount,
  PopulationCoverage,
  PopulationDefinition,
  PopulationObservation,
  PopulationObservationId,
  PopulationReferencePeriod,
  PopulationReferencePeriodPrecision,
  PopulationReferencePeriodState,
  PopulationSourceContext,
  PopulationSourceState,
} from '../../domain';
import { PopulationObservationRow } from './population-observation.entities';

export class PopulationPersistenceMappingError extends Error {
  constructor() {
    super('Persisted Population observation is invalid.');
    this.name = 'PopulationPersistenceMappingError';
  }
}

export class PopulationObservationMapper {
  static toRow(observation: PopulationObservation): PopulationObservationRow {
    if (!PopulationObservation.isFactoryCreated(observation)) {
      throw new PopulationPersistenceMappingError();
    }
    const period = observation.referencePeriod;
    const source = observation.source;
    return {
      id: observation.id.value,
      villageId: observation.villageId.value,
      populationCount: observation.count.toString(),
      referencePeriodState: period.state,
      referencePeriodValue: period.isKnown ? (period.value as string) : null,
      referencePeriodPrecision: period.isKnown
        ? (period.precision as string)
        : null,
      sourceState: source.state,
      sourceReference: source.isTraceable
        ? (source.sourceReference as string)
        : null,
      citationContext: source.isTraceable
        ? (source.citationContext as string)
        : null,
      contextualEvidence: observation.contextualEvidence,
      definition: observation.definition?.value ?? null,
      coverage: observation.coverage?.value ?? null,
    };
  }

  /** Reconstructs only through D08 admission; any invalid row is rejected. */
  static toDomain(row: PopulationObservationRow): PopulationObservation {
    try {
      const decision = PopulationObservation.admit({
        id: PopulationObservationId.from(row.id),
        villageId: VillageId.from(row.villageId),
        count: PopulationCount.from(row.populationCount),
        referencePeriod: periodFrom(row),
        source: sourceFrom(row),
        contextualEvidence:
          row.contextualEvidence as PopulationContextEvidenceAssessment,
        definition:
          row.definition === null
            ? undefined
            : PopulationDefinition.from(row.definition),
        coverage:
          row.coverage === null
            ? undefined
            : PopulationCoverage.from(row.coverage),
      });
      if (decision.outcome === PopulationAdmissionOutcome.Rejected) {
        throw new PopulationPersistenceMappingError();
      }
      return decision.observation;
    } catch {
      throw new PopulationPersistenceMappingError();
    }
  }
}

function periodFrom(row: PopulationObservationRow): PopulationReferencePeriod {
  if (row.referencePeriodState === PopulationReferencePeriodState.Known) {
    return PopulationReferencePeriod.known({
      value: row.referencePeriodValue as string,
      precision:
        row.referencePeriodPrecision as PopulationReferencePeriodPrecision,
    });
  }
  if (
    row.referencePeriodState === PopulationReferencePeriodState.Unknown &&
    row.referencePeriodValue === null &&
    row.referencePeriodPrecision === null
  ) {
    return PopulationReferencePeriod.unknown();
  }
  throw new PopulationPersistenceMappingError();
}

function sourceFrom(row: PopulationObservationRow): PopulationSourceContext {
  if (row.sourceState === PopulationSourceState.Traceable) {
    return PopulationSourceContext.traceable({
      sourceReference: row.sourceReference as string,
      citationContext: row.citationContext as string,
    });
  }
  if (
    row.sourceState === PopulationSourceState.Unknown &&
    row.sourceReference === null &&
    row.citationContext === null
  ) {
    return PopulationSourceContext.unknown();
  }
  throw new PopulationPersistenceMappingError();
}
