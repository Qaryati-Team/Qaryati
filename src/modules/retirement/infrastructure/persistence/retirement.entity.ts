import { EntitySchema } from 'typeorm';

export interface KnowledgeRetirementRow {
  claimId: string;
  villageId: string;
  meaningRevision: string;
  retiredBy: string;
  reason: string;
  retiredAt: Date;
}

/** Protected, append-only retirement evidence; never a public projection. */
export const KnowledgeRetirementEntity =
  new EntitySchema<KnowledgeRetirementRow>({
    name: 'KnowledgeRetirementStorage',
    tableName: 'knowledge_retirement',
    columns: {
      claimId: { name: 'claim_id', primary: true, type: 'text' },
      villageId: { name: 'village_id', type: 'text' },
      meaningRevision: { name: 'meaning_revision', type: 'bigint' },
      retiredBy: { name: 'retired_by', type: 'uuid', select: false },
      reason: { type: 'text', select: false },
      retiredAt: {
        name: 'retired_at',
        type: 'timestamptz',
        default: () => 'clock_timestamp()',
        insert: false,
        update: false,
      },
    },
  });
