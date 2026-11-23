import { MigrationInterface, QueryRunner } from 'typeorm';

/** PROPOSED additive exact-target schema, unregistered. No trigger/ALTER on any
 * Knowledge/Population/Identity/Audit parent. Requires actual parent migrations.
 */
export class CitationEvidence1795340000000 implements MigrationInterface {
  async up(r: QueryRunner): Promise<void> {
    if (!r.isTransactionActive)
      throw new Error('Citation migration requires a transaction.');
    await r.query(
      `CREATE FUNCTION citation_reject_mutation() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'immutable citation history'; END $$`,
    );
    for (const kind of ['knowledge', 'population']) {
      const key = kind === 'knowledge' ? 'claim_id' : 'observation_id';
      const parent =
        kind === 'knowledge' ? 'knowledge_claim' : 'population_observation';
      await r.query(`CREATE TABLE ${kind}_citation_head (
        ${key} text PRIMARY KEY REFERENCES ${parent}(id) ON DELETE RESTRICT,
        evidence_version bigint NOT NULL CHECK(evidence_version BETWEEN 0 AND 9007199254740991)
      )`);
      await r.query(`CREATE TABLE ${kind}_citation_event (
        event_id text PRIMARY KEY CHECK(btrim(event_id)<>''),
        ${key} text NOT NULL REFERENCES ${kind}_citation_head(${key}) ON DELETE RESTRICT,
        ${
          kind === 'knowledge'
            ? `meaning_revision bigint NOT NULL CHECK(meaning_revision BETWEEN 1 AND 9007199254740991),
        village_id text NOT NULL,
        FOREIGN KEY(claim_id,meaning_revision) REFERENCES knowledge_revision(claim_id,meaning_revision) ON DELETE RESTRICT,
        FOREIGN KEY(claim_id,village_id) REFERENCES knowledge_claim_village(claim_id,village_id) ON DELETE RESTRICT,`
            : 'FOREIGN KEY(observation_id) REFERENCES population_observation(id) ON DELETE RESTRICT,'
        }
        source_id text NOT NULL REFERENCES information_source(id) ON DELETE RESTRICT,
        actor_id uuid NOT NULL REFERENCES iam_principal(id) ON DELETE RESTRICT,
        evidence_version bigint NOT NULL CHECK(evidence_version BETWEEN 1 AND 9007199254740991),
        reason text NOT NULL CHECK(btrim(reason)<>''),
        locator text CHECK(locator IS NULL OR btrim(locator)<>''),
        usage_context text CHECK(usage_context IS NULL OR btrim(usage_context)<>''),
        recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        UNIQUE(${key},evidence_version)
      )`);
      await r.query(`CREATE TRIGGER immutable_rows BEFORE UPDATE OR DELETE ON ${kind}_citation_event FOR EACH ROW EXECUTE FUNCTION citation_reject_mutation();
        CREATE TRIGGER immutable_truncate BEFORE TRUNCATE ON ${kind}_citation_event FOR EACH STATEMENT EXECUTE FUNCTION citation_reject_mutation();
        CREATE TRIGGER immutable_head_delete BEFORE DELETE ON ${kind}_citation_head FOR EACH ROW EXECUTE FUNCTION citation_reject_mutation();
        CREATE TRIGGER immutable_head_truncate BEFORE TRUNCATE ON ${kind}_citation_head FOR EACH STATEMENT EXECUTE FUNCTION citation_reject_mutation();
        CREATE FUNCTION ${kind}_citation_guard_head() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
          IF TG_OP='INSERT' THEN
            IF NEW.evidence_version<>0 THEN RAISE EXCEPTION 'head starts empty'; END IF;
          ELSE
            IF NEW.${key} IS DISTINCT FROM OLD.${key} OR NEW.evidence_version<>OLD.evidence_version+1 THEN RAISE EXCEPTION 'invalid head transition'; END IF;
          END IF;
          RETURN NEW;
        END $$;
        CREATE TRIGGER guard_head BEFORE INSERT OR UPDATE ON ${kind}_citation_head FOR EACH ROW EXECUTE FUNCTION ${kind}_citation_guard_head();
        CREATE FUNCTION ${kind}_citation_check_stream() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
          IF EXISTS(SELECT 1 FROM ${kind}_citation_head h WHERE h.evidence_version<>(SELECT count(*) FROM ${kind}_citation_event e WHERE e.${key}=h.${key})
            OR h.evidence_version<>COALESCE((SELECT max(evidence_version) FROM ${kind}_citation_event e WHERE e.${key}=h.${key}),0))
          THEN RAISE EXCEPTION 'inconsistent citation stream'; END IF;
          RETURN NULL;
        END $$;
        CREATE CONSTRAINT TRIGGER head_stream AFTER INSERT OR UPDATE ON ${kind}_citation_head DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION ${kind}_citation_check_stream();
        CREATE CONSTRAINT TRIGGER event_stream AFTER INSERT ON ${kind}_citation_event DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION ${kind}_citation_check_stream()`);
    }
  }
  async down(r: QueryRunner): Promise<void> {
    if (!r.isTransactionActive)
      throw new Error('Citation migration requires a transaction.');
    await r.query(
      'LOCK TABLE knowledge_citation_head, population_citation_head, knowledge_citation_event, population_citation_event IN ACCESS EXCLUSIVE MODE',
    );
    const rows: { populated: boolean }[] = await r.query(
      'SELECT EXISTS(SELECT 1 FROM knowledge_citation_head) OR EXISTS(SELECT 1 FROM population_citation_head) OR EXISTS(SELECT 1 FROM knowledge_citation_event) OR EXISTS(SELECT 1 FROM population_citation_event) AS populated',
    );
    if (rows[0]?.populated !== false)
      throw new Error('Refusing populated citation rollback.');
    for (const kind of ['knowledge', 'population'])
      await r.query(
        `DROP TABLE ${kind}_citation_event; DROP TABLE ${kind}_citation_head; DROP FUNCTION ${kind}_citation_guard_head(); DROP FUNCTION ${kind}_citation_check_stream()`,
      );
    await r.query('DROP FUNCTION citation_reject_mutation()');
  }
}
