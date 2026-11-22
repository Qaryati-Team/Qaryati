import { EntitySchema } from 'typeorm';

/** Internal storage rows; NOT public projections or admitted Domain aggregates. */
export interface KnowledgeClaimRow {
  id: string;
  authorPrincipalId: string;
}
export interface KnowledgeRevisionRow {
  claimId: string;
  meaningRevision: string;
  statement: string;
  editorPrincipalId: string;
  reason: string;
  recordedAt: Date;
}
export interface KnowledgeVillageRow {
  claimId: string;
  villageId: string;
}
export const KnowledgeClaimEntity = new EntitySchema<KnowledgeClaimRow>({
  name: 'KnowledgeClaimStorage',
  tableName: 'knowledge_claim',
  columns: {
    id: { type: 'text', primary: true },
    authorPrincipalId: {
      name: 'author_principal_id',
      type: 'uuid',
      select: false,
    },
  },
});
export const KnowledgeRevisionEntity = new EntitySchema<KnowledgeRevisionRow>({
  name: 'KnowledgeRevisionStorage',
  tableName: 'knowledge_revision',
  columns: {
    claimId: { name: 'claim_id', type: 'text', primary: true },
    meaningRevision: {
      name: 'meaning_revision',
      type: 'bigint',
      primary: true,
    },
    statement: { type: 'text', select: false },
    editorPrincipalId: {
      name: 'editor_principal_id',
      type: 'uuid',
      select: false,
    },
    reason: { type: 'text', select: false },
    recordedAt: {
      name: 'recorded_at',
      type: 'timestamptz',
      default: () => 'clock_timestamp()',
    },
  },
});
export const KnowledgeVillageEntity = new EntitySchema<KnowledgeVillageRow>({
  name: 'KnowledgeVillageStorage',
  tableName: 'knowledge_claim_village',
  columns: {
    claimId: { name: 'claim_id', type: 'text', primary: true },
    villageId: { name: 'village_id', type: 'text', primary: true },
  },
});
/** Explicit opt-in only; intentionally absent from central database options. */
export const KNOWLEDGE_ENTITIES = Object.freeze([
  KnowledgeClaimEntity,
  KnowledgeRevisionEntity,
  KnowledgeVillageEntity,
]);
