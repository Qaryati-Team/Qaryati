import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Opt-in after the exact-revision Citation migration. Legacy Audit rows stay intact. */
export class PopulationCorrectionD11Audit1800030000000 implements MigrationInterface {
  readonly name = 'PopulationCorrectionD11Audit1800030000000';

  async up(runner: QueryRunner): Promise<void> {
    if (!runner.isTransactionActive)
      throw new Error(
        'Population correction D11 migration requires a transaction.',
      );

    await runner.query(`
      ALTER TABLE population_citation_event
        ADD CONSTRAINT uq_population_citation_d11_target
        UNIQUE (event_id, observation_id, revision_number, source_id, actor_id);

      ALTER TABLE population_d11_audit_event
        ADD COLUMN revision_number integer,
        ADD COLUMN source_id text,
        DROP CONSTRAINT ck_population_d11_target,
        ADD CONSTRAINT ck_population_d11_target CHECK (
          (action = 'PopulationObservationAdmitted'
            AND observation_id IS NOT NULL AND citation_event_id IS NULL
            AND revision_number IS NULL AND source_id IS NULL)
          OR (action = 'PopulationCitationEvidenceAppended'
            AND observation_id IS NULL AND citation_event_id IS NOT NULL
            AND revision_number IS NULL AND source_id IS NULL)
          OR (action IN ('PopulationCitationEvidenceAppended', 'PopulationRevisionCorrected')
            AND observation_id IS NOT NULL AND citation_event_id IS NOT NULL
            AND revision_number IS NOT NULL AND revision_number > 1 AND source_id IS NOT NULL)
        ),
        ADD CONSTRAINT fk_population_d11_revision
          FOREIGN KEY (observation_id, revision_number)
          REFERENCES population_revision(observation_id, revision_number)
          ON DELETE RESTRICT ON UPDATE RESTRICT,
        ADD CONSTRAINT fk_population_d11_exact_citation
          FOREIGN KEY (citation_event_id, observation_id, revision_number, source_id, actor_id)
          REFERENCES population_citation_event(event_id, observation_id, revision_number, source_id, actor_id)
          ON DELETE RESTRICT ON UPDATE RESTRICT;

      CREATE UNIQUE INDEX uq_population_d11_correction
        ON population_d11_audit_event(observation_id, revision_number)
        WHERE action = 'PopulationRevisionCorrected';
    `);

    // The legacy consumer port has no revision data. Limit its row shape to
    // Revision 1, including when a caller tries to pass a successor event ID.
    await runner.query(`
      CREATE FUNCTION require_population_d11_citation_revision() RETURNS trigger
      LANGUAGE plpgsql AS $$
      BEGIN
        IF NEW.action = 'PopulationCitationEvidenceAppended'
          AND NEW.revision_number IS NULL
          AND EXISTS (
            SELECT 1 FROM population_citation_event
            WHERE event_id = NEW.citation_event_id AND revision_number > 1
          )
        THEN
          RAISE EXCEPTION 'Successor Citation Audit requires exact revision correlation'
            USING ERRCODE = '23514';
        END IF;
        RETURN NEW;
      END
      $$;

      CREATE TRIGGER population_d11_require_citation_revision
        BEFORE INSERT ON population_d11_audit_event
        FOR EACH ROW EXECUTE FUNCTION require_population_d11_citation_revision();
    `);
  }

  async down(): Promise<void> {
    throw new Error(
      'Population correction D11 history requires a reviewed retention migration.',
    );
  }
}
