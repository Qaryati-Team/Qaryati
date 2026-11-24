import { EntitySchema } from 'typeorm';

/**
 * Member 4 protected storage only. Not part of runtime DATABASE_MIGRATIONS.
 * A row retains the exact Knowledge meaning, Village and citation event head.
 */
export interface VerificationAssessmentRow {
  id: string;
  claimId: string;
  villageId: string;
  meaningRevision: string;
  evidenceVersion: string;
  verifierPrincipalId: string;
  reason: string;
  assessedAt: Date;
}

export const VerificationAssessmentEntity =
  new EntitySchema<VerificationAssessmentRow>({
    name: 'VerificationAssessmentStorage',
    tableName: 'verification_assessment',
    columns: {
      id: { type: 'uuid', primary: true },
      claimId: { name: 'claim_id', type: 'text' },
      villageId: { name: 'village_id', type: 'text' },
      meaningRevision: { name: 'meaning_revision', type: 'bigint' },
      evidenceVersion: { name: 'evidence_version', type: 'bigint' },
      verifierPrincipalId: { name: 'verifier_principal_id', type: 'uuid' },
      reason: { type: 'text' },
      assessedAt: {
        name: 'assessed_at',
        type: 'timestamptz',
        default: () => 'clock_timestamp()',
        insert: false,
        update: false,
      },
    },
  });
