import { EntitySchema } from 'typeorm';

/** PROPOSED opt-in row, NOT an admitted/current/lifecycle public projection. */
export interface CurrentMeaningRow {
  claimId: string;
  meaningRevision: string;
}
export const KnowledgeCurrentMeaningEntity =
  new EntitySchema<CurrentMeaningRow>({
    name: 'KnowledgeCurrentMeaningStorage',
    tableName: 'knowledge_current_meaning',
    columns: {
      claimId: { name: 'claim_id', type: 'text', primary: true },
      meaningRevision: { name: 'meaning_revision', type: 'bigint' },
    },
  });
