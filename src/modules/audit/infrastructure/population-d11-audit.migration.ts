import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Opt-in, forward-only D11 expansion for independent Population admission and
 * Citation events. Run after PopulationObservation and CitationEvidence.
 * Deliberately NOT registered in DATABASE_MIGRATIONS or the AuditModule.
 */
export class PopulationD11Audit1795820000000 implements MigrationInterface {
  readonly name = 'PopulationD11Audit1795820000000';

  async up(runner: QueryRunner): Promise<void> {
    if (!runner.isTransactionActive)
      throw new Error(
        'Population D11 migration requires an explicit transaction.',
      );
    await runner.query(`
      CREATE TABLE population_d11_audit_event (
        id uuid CONSTRAINT pk_population_d11_audit PRIMARY KEY,
        action varchar(64) NOT NULL,
        observation_id text,
        citation_event_id text,
        actor_id uuid NOT NULL,
        reason text NOT NULL,
        occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        CONSTRAINT ck_population_d11_target CHECK (
          (action = 'PopulationObservationAdmitted'
            AND observation_id IS NOT NULL AND citation_event_id IS NULL)
          OR (action = 'PopulationCitationEvidenceAppended'
            AND observation_id IS NULL AND citation_event_id IS NOT NULL)
        ),
        CONSTRAINT ck_population_d11_reason CHECK (btrim(reason) <> ''),
        CONSTRAINT fk_population_d11_observation FOREIGN KEY (observation_id)
          REFERENCES population_observation(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
        CONSTRAINT fk_population_d11_citation FOREIGN KEY (citation_event_id)
          REFERENCES population_citation_event(event_id) ON DELETE RESTRICT ON UPDATE RESTRICT,
        CONSTRAINT fk_population_d11_actor FOREIGN KEY (actor_id)
          REFERENCES iam_principal(id) ON DELETE RESTRICT ON UPDATE RESTRICT
      )
    `);
    await runner.query(`
      CREATE UNIQUE INDEX uq_population_d11_admission
        ON population_d11_audit_event(observation_id)
        WHERE action='PopulationObservationAdmitted'
    `);
    await runner.query(`
      CREATE UNIQUE INDEX uq_population_d11_citation
        ON population_d11_audit_event(citation_event_id)
        WHERE action='PopulationCitationEvidenceAppended'
    `);
    await runner.query(`
      CREATE FUNCTION reject_population_d11_audit_mutation()
      RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        RAISE EXCEPTION 'Protected Population Audit evidence is append-only'
          USING ERRCODE='55000';
      END
      $$
    `);
    await runner.query(`
      CREATE TRIGGER population_d11_no_update_delete
        BEFORE UPDATE OR DELETE ON population_d11_audit_event
        FOR EACH ROW EXECUTE FUNCTION reject_population_d11_audit_mutation()
    `);
    await runner.query(`
      CREATE TRIGGER population_d11_no_truncate
        BEFORE TRUNCATE ON population_d11_audit_event
        FOR EACH STATEMENT EXECUTE FUNCTION reject_population_d11_audit_mutation()
    `);
  }

  async down(): Promise<void> {
    throw new Error(
      'Protected Population D11 history requires separately reviewed retention migration.',
    );
  }
}
