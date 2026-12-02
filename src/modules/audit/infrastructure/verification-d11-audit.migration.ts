import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Explicit opt-in, forward-only Verification D11 foundation.
 * Depends on VerificationAssessment and Identity; never auto-registered.
 * KnowledgeAssessmentRecorded remains subject to separate semantic approval.
 */
export class VerificationD11Audit1795840000000 implements MigrationInterface {
  readonly name = 'VerificationD11Audit1795840000000';

  async up(runner: QueryRunner): Promise<void> {
    if (!runner.isTransactionActive)
      throw new Error('Verification D11 migration needs a transaction.');
    await runner.query(`
      CREATE TABLE verification_d11_audit_event (
        id uuid PRIMARY KEY,
        action varchar(64) NOT NULL
          CONSTRAINT ck_verification_d11_action
          CHECK (action = 'KnowledgeAssessmentRecorded'),
        assessment_id uuid NOT NULL
          REFERENCES verification_assessment(id)
          ON DELETE RESTRICT ON UPDATE RESTRICT,
        actor_id uuid NOT NULL
          REFERENCES iam_principal(id)
          ON DELETE RESTRICT ON UPDATE RESTRICT,
        reason text NOT NULL CHECK (reason ~ '[^[:space:]]'),
        occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        CONSTRAINT uq_verification_d11_assessment UNIQUE (assessment_id)
      )
    `);
    // The FK alone does not bind the Audit actor to the actual verifier.
    // Enforce exact provenance even for callers bypassing the application.
    await runner.query(`
      CREATE FUNCTION verification_d11_check_target()
      RETURNS trigger LANGUAGE plpgsql AS $verification_d11$
      BEGIN
        IF NEW.reason ~ '[^[:space:]]' AND NOT EXISTS (
          SELECT 1 FROM verification_assessment a
          WHERE a.id = NEW.assessment_id
            AND a.verifier_principal_id = NEW.actor_id
            AND a.reason = NEW.reason
        ) THEN
          RAISE EXCEPTION 'Verification D11 assessment/verifier/reason mismatch'
            USING ERRCODE = '23503';
        END IF;
        RETURN NEW;
      END $verification_d11$
    `);
    await runner.query(`
      CREATE TRIGGER verification_d11_target_guard
      BEFORE INSERT ON verification_d11_audit_event
      FOR EACH ROW EXECUTE FUNCTION verification_d11_check_target()
    `);
    await runner.query(`
      CREATE FUNCTION verification_d11_reject_mutation()
      RETURNS trigger LANGUAGE plpgsql AS $verification_d11$
      BEGIN
        RAISE EXCEPTION 'Verification D11 history is immutable'
          USING ERRCODE = '55000';
      END $verification_d11$
    `);
    await runner.query(`
      CREATE TRIGGER verification_d11_immutable_rows
      BEFORE UPDATE OR DELETE ON verification_d11_audit_event
      FOR EACH ROW EXECUTE FUNCTION verification_d11_reject_mutation()
    `);
    await runner.query(`
      CREATE TRIGGER verification_d11_immutable_truncate
      BEFORE TRUNCATE ON verification_d11_audit_event
      FOR EACH STATEMENT EXECUTE FUNCTION verification_d11_reject_mutation()
    `);
  }

  async down(): Promise<void> {
    throw new Error(
      'Protected Verification D11 evidence needs a reviewed retention migration.',
    );
  }
}
