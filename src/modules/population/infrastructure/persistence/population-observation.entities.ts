import { EntitySchema } from 'typeorm';

/**
 * `population_count` is PostgreSQL `numeric`, read and written as a decimal
 * string so no JavaScript number conversion can lose precision. The database
 * default `recorded_at` is trusted server time and is never caller-supplied.
 */
export interface PopulationObservationRow {
  id: string;
  villageId: string;
  populationCount: string;
  referencePeriodState: string;
  referencePeriodValue: string | null;
  referencePeriodPrecision: string | null;
  sourceState: string;
  sourceReference: string | null;
  citationContext: string | null;
  contextualEvidence: string;
  definition: string | null;
  coverage: string | null;
}

export const PopulationObservationEntity =
  new EntitySchema<PopulationObservationRow>({
    name: 'PopulationObservationRow',
    tableName: 'population_observation',
    columns: {
      id: { type: String, primary: true },
      villageId: { name: 'village_id', type: String },
      populationCount: { name: 'population_count', type: 'numeric' },
      referencePeriodState: { name: 'reference_period_state', type: String },
      referencePeriodValue: {
        name: 'reference_period_value',
        type: String,
        nullable: true,
      },
      referencePeriodPrecision: {
        name: 'reference_period_precision',
        type: String,
        nullable: true,
      },
      sourceState: { name: 'source_state', type: String },
      sourceReference: {
        name: 'source_reference',
        type: String,
        nullable: true,
      },
      citationContext: {
        name: 'citation_context',
        type: String,
        nullable: true,
      },
      contextualEvidence: { name: 'contextual_evidence', type: String },
      definition: { type: String, nullable: true },
      coverage: { type: String, nullable: true },
    },
  });

export const POPULATION_ENTITIES = Object.freeze([PopulationObservationEntity]);
