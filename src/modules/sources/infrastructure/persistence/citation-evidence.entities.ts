import { EntitySchema } from 'typeorm';

interface EventRow {
  eventId: string;
  sourceId: string;
  actorId: string;
  evidenceVersion: string;
  reason: string;
  locator: string | null;
  usageContext: string | null;
  recordedAt: Date;
}
export interface KnowledgeCitationRow extends EventRow {
  claimId: string;
  meaningRevision: string;
  villageId: string;
}
export interface PopulationCitationRow extends EventRow {
  observationId: string;
}
export interface KnowledgeCitationHeadRow {
  claimId: string;
  evidenceVersion: string;
}
export interface PopulationCitationHeadRow {
  observationId: string;
  evidenceVersion: string;
}
const eventColumns = {
  eventId: { name: 'event_id', type: 'text' as const, primary: true },
  sourceId: { name: 'source_id', type: 'text' as const, select: false },
  actorId: { name: 'actor_id', type: 'uuid' as const, select: false },
  evidenceVersion: { name: 'evidence_version', type: 'bigint' as const },
  reason: { type: 'text' as const, select: false },
  locator: { type: 'text' as const, nullable: true, select: false },
  usageContext: {
    name: 'usage_context',
    type: 'text' as const,
    nullable: true,
    select: false,
  },
  recordedAt: {
    name: 'recorded_at',
    type: 'timestamptz' as const,
    default: () => 'clock_timestamp()',
  },
};
export const KnowledgeCitationEntity = new EntitySchema<KnowledgeCitationRow>({
  name: 'KnowledgeCitationEventStorage',
  tableName: 'knowledge_citation_event',
  columns: {
    ...eventColumns,
    claimId: { name: 'claim_id', type: 'text' },
    meaningRevision: { name: 'meaning_revision', type: 'bigint' },
    villageId: { name: 'village_id', type: 'text', select: false },
  },
});
export const PopulationCitationEntity = new EntitySchema<PopulationCitationRow>(
  {
    name: 'PopulationCitationEventStorage',
    tableName: 'population_citation_event',
    columns: {
      ...eventColumns,
      observationId: { name: 'observation_id', type: 'text' },
    },
  },
);
export const KnowledgeCitationHeadEntity =
  new EntitySchema<KnowledgeCitationHeadRow>({
    name: 'KnowledgeCitationHeadStorage',
    tableName: 'knowledge_citation_head',
    columns: {
      claimId: { name: 'claim_id', type: 'text', primary: true },
      evidenceVersion: { name: 'evidence_version', type: 'bigint' },
    },
  });
export const PopulationCitationHeadEntity =
  new EntitySchema<PopulationCitationHeadRow>({
    name: 'PopulationCitationHeadStorage',
    tableName: 'population_citation_head',
    columns: {
      observationId: { name: 'observation_id', type: 'text', primary: true },
      evidenceVersion: { name: 'evidence_version', type: 'bigint' },
    },
  });
/** Explicit opt-in only. Entity schemas are NOT public projections. */
export const CITATION_ENTITIES = Object.freeze([
  KnowledgeCitationEntity,
  PopulationCitationEntity,
  KnowledgeCitationHeadEntity,
  PopulationCitationHeadEntity,
]);
