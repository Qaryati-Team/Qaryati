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
          (action IN ('KnowledgeClaimCreated', 'KnowledgeMeaningRevised')
            AND citation_event_id IS NULL)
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
