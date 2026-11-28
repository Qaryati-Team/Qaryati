import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Opt-in, additive and forward-only verification storage for test/dev.
 * Requires Identity, Village, Knowledge, Sources and Citation migrations.
 * This is NOT an accepted new D11 action/target or runtime activation.
 */
export class VerificationAssessment1795520000000 implements MigrationInterface {
  readonly name = 'VerificationAssessment1795520000000';

  async up(runner: QueryRunner): Promise<void> {
    if (!runner.isTransactionActive)
      throw new Error('Verification migration requires a transaction.');
    await runner.query(`
      CREATE TABLE verification_assessment (
        id uuid CONSTRAINT pk_verification_assessment PRIMARY KEY,
        claim_id text NOT NULL,
        village_id text NOT NULL,
        meaning_revision bigint NOT NULL
          CHECK (meaning_revision BETWEEN 1 AND 9007199254740991),
        evidence_version bigint NOT NULL
          CHECK (evidence_version BETWEEN 1 AND 9007199254740991),
        verifier_principal_id uuid NOT NULL
          REFERENCES iam_principal(id) ON DELETE RESTRICT,
        reason text NOT NULL CHECK (reason ~ '[^[:space:]]'),
        assessed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        CONSTRAINT fk_verification_claim_revision
          FOREIGN KEY (claim_id, meaning_revision)
          REFERENCES knowledge_revision(claim_id, meaning_revision)
          ON DELETE RESTRICT,
        CONSTRAINT fk_verification_claim_village
          FOREIGN KEY (claim_id, village_id)
          REFERENCES knowledge_claim_village(claim_id, village_id)
          ON DELETE RESTRICT,
        CONSTRAINT fk_verification_citation_head_event
          FOREIGN KEY (claim_id, evidence_version)
          REFERENCES knowledge_citation_event(claim_id, evidence_version)
          ON DELETE RESTRICT
      )
    `);
    await runner.query(
      'CREATE INDEX idx_verification_claim_revision ON verification_assessment (claim_id, meaning_revision, evidence_version)',
    );
    await runner.query(`
      CREATE FUNCTION verification_reject_mutation() RETURNS trigger
      LANGUAGE plpgsql AS $$
      BEGIN
        RAISE EXCEPTION 'Protected verification evidence is immutable.'
          USING ERRCODE = '55000';
      END
      $$
    `);
    await runner.query(`
      CREATE TRIGGER verification_block_update_delete
      BEFORE UPDATE OR DELETE ON verification_assessment
      FOR EACH ROW EXECUTE FUNCTION verification_reject_mutation()
    `);
    await runner.query(`
      CREATE TRIGGER verification_block_truncate
      BEFORE TRUNCATE ON verification_assessment
      FOR EACH STATEMENT EXECUTE FUNCTION verification_reject_mutation()
    `);
  }

  async down(): Promise<void> {
    throw new Error(
      'Protected verification assessments cannot be removed by automatic rollback.',
    );
  }
}
