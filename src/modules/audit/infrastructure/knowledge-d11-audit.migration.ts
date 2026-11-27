import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Opt-in Knowledge D11 evidence. Requires KnowledgeStorage and CitationEvidence.
 * No runtime registration, auto-run or public reader. Append-only history.
 */
export class KnowledgeD11Audit1795830000000 implements MigrationInterface {
  readonly name = 'KnowledgeD11Audit1795830000000';

  async up(runner: QueryRunner): Promise<void> {
    if (!runner.isTransactionActive)
      throw new Error(
        'Knowledge D11 requires an owning migration transaction.',
      );
    await runner.query(`
      CREATE TABLE knowledge_d11_audit_event (
        id uuid PRIMARY KEY,
        action varchar(64) NOT NULL,
        claim_id text NOT NULL,
        meaning_revision bigint NOT NULL,
        village_id text NOT NULL,
        citation_event_id text,
        actor_id uuid NOT NULL REFERENCES iam_principal(id)
          ON DELETE RESTRICT ON UPDATE RESTRICT,
        reason text NOT NULL CHECK (btrim(reason) <> ''),
        occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        CONSTRAINT ck_knowledge_d11_action_target CHECK (
          (action = 'KnowledgeClaimCreated'
            AND meaning_revision = 1 AND citation_event_id IS NULL)
          OR (action = 'KnowledgeMeaningRevised'
            AND meaning_revision > 1 AND citation_event_id IS NULL)
          OR (action = 'KnowledgeCitationEvidenceAppended'
            AND citation_event_id IS NOT NULL)
        ),
        CONSTRAINT fk_knowledge_d11_revision
          FOREIGN KEY (claim_id, meaning_revision)
          REFERENCES knowledge_revision(claim_id, meaning_revision)
          ON DELETE RESTRICT ON UPDATE RESTRICT,
        CONSTRAINT fk_knowledge_d11_village
          FOREIGN KEY (claim_id, village_id)
          REFERENCES knowledge_claim_village(claim_id, village_id)
          ON DELETE RESTRICT ON UPDATE RESTRICT,
        CONSTRAINT fk_knowledge_d11_citation
          FOREIGN KEY (citation_event_id)
          REFERENCES knowledge_citation_event(event_id)
          ON DELETE RESTRICT ON UPDATE RESTRICT
      )
    `);
    await runner.query(`
      CREATE UNIQUE INDEX uq_knowledge_d11_revision_action
        ON knowledge_d11_audit_event(claim_id,meaning_revision,action)
        WHERE action IN ('KnowledgeClaimCreated','KnowledgeMeaningRevised')
    `);
    await runner.query(`
      CREATE UNIQUE INDEX uq_knowledge_d11_citation
        ON knowledge_d11_audit_event(citation_event_id)
        WHERE action='KnowledgeCitationEvidenceAppended'
    `);
    await runner.query(`
      CREATE FUNCTION knowledge_d11_reject_mutation()
      RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        RAISE EXCEPTION 'Protected Knowledge D11 evidence is immutable'
          USING ERRCODE='55000';
      END $$
    `);
    // The event_id FK and independent claim/revision/Village/actor FKs do
    // not prove they identify the SAME immutable Citation event. Validate
    // the entire tuple even for direct SQL callers bypassing this provider.
    await runner.query(`
      CREATE FUNCTION knowledge_d11_verify_citation_target()
      RETURNS trigger LANGUAGE plpgsql AS $knowledge_d11$
      BEGIN
        IF NEW.action = 'KnowledgeCitationEvidenceAppended' AND NOT EXISTS (
          SELECT 1 FROM knowledge_citation_event e
          WHERE e.event_id = NEW.citation_event_id
            AND e.claim_id = NEW.claim_id
            AND e.meaning_revision = NEW.meaning_revision
            AND e.village_id = NEW.village_id
            AND e.actor_id = NEW.actor_id
        ) THEN
          RAISE EXCEPTION 'Knowledge D11 Citation target mismatch'
            USING ERRCODE = '23503';
        END IF;
        RETURN NEW;
      END $knowledge_d11$
    `);
    await runner.query(`
      CREATE TRIGGER knowledge_d11_match_citation_target
        BEFORE INSERT ON knowledge_d11_audit_event
        FOR EACH ROW EXECUTE FUNCTION knowledge_d11_verify_citation_target()
    `);
    await runner.query(`
      CREATE TRIGGER knowledge_d11_no_update_delete
        BEFORE UPDATE OR DELETE ON knowledge_d11_audit_event
        FOR EACH ROW EXECUTE FUNCTION knowledge_d11_reject_mutation()
    `);
    await runner.query(`
      CREATE TRIGGER knowledge_d11_no_truncate
        BEFORE TRUNCATE ON knowledge_d11_audit_event
        FOR EACH STATEMENT EXECUTE FUNCTION knowledge_d11_reject_mutation()
    `);
  }

  async down(): Promise<void> {
    throw new Error(
      'Knowledge D11 historical evidence needs an independently reviewed retention migration.',
    );
  }
}
