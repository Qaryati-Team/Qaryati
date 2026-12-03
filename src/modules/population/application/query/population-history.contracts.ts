import {
  PopulationIncompletenessReason,
  PopulationReferencePeriod,
  PopulationReferencePeriodQualifier,
  PopulationValueKind,
} from '../../domain';

export interface PopulationObservationReadModel {
  readonly observationId: string;
  readonly villageId: string;
  readonly populationCount: string;
  readonly populationValueKind?: PopulationValueKind;
  readonly referencePeriod: PopulationReferencePeriod;
  readonly referencePeriodQualifier?: PopulationReferencePeriodQualifier;
  readonly definition?: string;
  readonly coverage?: string;
  readonly incompletenessReasons: readonly PopulationIncompletenessReason[];
  readonly recordedAt: string;
}

type PopulationHistoryQueryFailure = Readonly<{
  status: 'invalid-village-id' | 'repository-failure';
}>;

export type ListPopulationHistoryResult =
  | Readonly<{
      status: 'found';
      observations: readonly PopulationObservationReadModel[];
    }>
  | Readonly<{ status: 'village-not-found' }>
  | PopulationHistoryQueryFailure;

export type GetPopulationObservationResult =
  | Readonly<{
      status: 'found';
      observation: PopulationObservationReadModel;
    }>
  | Readonly<{ status: 'invalid-observation-id' | 'observation-not-found' }>
  | PopulationHistoryQueryFailure;
