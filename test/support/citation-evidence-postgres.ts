/** TEST-ONLY typed relational prototype. No production entities/migrations or
 * imports from open PRs #76/#67/#75. Fixture IDs do not establish real targets,
 * rights, grants, admission or production contract acceptance.
 */
import type { DataSource } from 'typeorm';
import type {
  TransactionContext,
  TrustedPrincipal,
} from '../../src/common/application/security-context';
import { IdentityUnitOfWork } from '../../src/modules/identity/infrastructure/unit-of-work';
import type { EvidenceEvent } from '../../src/modules/sources/domain';
import type {
  CitationEvidenceAudit,
  EvidenceHead,
  EvidenceHeadRead,
  KnowledgeEvidenceHost,
  PopulationEvidenceHost,
} from '../../src/modules/sources/application/citation-evidence.ports';

export type FixtureKind = 'knowledge' | 'population';
const MAX_VERSION = '9007199254740991';
export class CitationEvidencePostgresFixture {
  private readonly permits = new WeakMap<TransactionContext, Set<string>>();
  readonly work: IdentityUnitOfWork;
  readonly knowledge: KnowledgeEvidenceHost;
  readonly population: PopulationEvidenceHost;
  readonly audit: CitationEvidenceAudit;
  failAudit = false;
  failAfterInsert = false;
  afterAudit?: () => void;
  beforeCompare?: () => Promise<void>;

  constructor(
    readonly source: DataSource,
    private readonly actor: TrustedPrincipal,
  ) {
    this.work = new IdentityUnitOfWork(source);
    this.knowledge = {
      current: (target, tx) =>
        this.current(
          'knowledge',
          target.claimId.value,
          target.villageId.value,
          tx,
        ),
      append: (target, head, event, tx) =>
        this.append(
          'knowledge',
          target.claimId.value,
          target.villageId.value,
          head,
          event,
          tx,
        ),
    };
    this.population = {
      current: (target, tx) =>
        this.current(
          'population',
          target.observationId.value,
          target.villageId.value,
          tx,
        ),
      append: (target, head, event, tx) =>
        this.append(
          'population',
          target.observationId.value,
          target.villageId.value,
          head,
          event,
          tx,
        ),
    };
    this.audit = {
      appendKnowledge: (target, event, actor, tx) =>
        this.appendAudit('knowledge', target.claimId.value, event, actor, tx),
      appendPopulation: (target, event, actor, tx) =>
        this.appendAudit(
          'population',
          target.observationId.value,
          event,
          actor,
          tx,
        ),
    };
  }

  /** Synthetic trusted-policy bridge only; not caller-provided read authority. */
  permit(
    kind: FixtureKind,
    id: string,
    village: string,
    tx: TransactionContext,
  ): void {
    this.work.manager(tx);
    const values = this.permits.get(tx) ?? new Set<string>();
    values.add(JSON.stringify([kind, id, village]));
    this.permits.set(tx, values);
  }
  private permitted(
    kind: FixtureKind,
    id: string,
    village: string,
    tx: TransactionContext,
  ): boolean {
    return (
      this.permits.get(tx)?.has(JSON.stringify([kind, id, village])) === true
    );
  }

  async install(): Promise<void> {
    await this.source.transaction(async (manager) => {
      // Key-only source fixture, NOT a copy of protected Source persistence #76.
      await manager.query(
        'CREATE TABLE ce_source_fixture (id text PRIMARY KEY)',
      );
      await manager.query(
        "INSERT INTO ce_source_fixture VALUES ('synthetic::source/a'), ('synthetic::source/b')",
      );
      for (const kind of ['knowledge', 'population'] as const) {
        await manager.query(`CREATE TABLE ce_${kind}_subject (
          id text PRIMARY KEY, village_id text NOT NULL,
          meaning_revision bigint NOT NULL CHECK (meaning_revision BETWEEN 1 AND ${MAX_VERSION}),
          evidence_version bigint NOT NULL DEFAULT 0 CHECK (evidence_version BETWEEN 0 AND ${MAX_VERSION})
        )`);
        await manager.query(`CREATE TABLE ce_${kind}_revision (
          subject_id text NOT NULL REFERENCES ce_${kind}_subject(id) ON DELETE RESTRICT,
          meaning_revision bigint NOT NULL CHECK (meaning_revision BETWEEN 1 AND ${MAX_VERSION}),
          PRIMARY KEY(subject_id, meaning_revision)
        )`);
        await manager.query(`ALTER TABLE ce_${kind}_subject ADD CONSTRAINT ce_${kind}_current_revision_fk
          FOREIGN KEY (id, meaning_revision) REFERENCES ce_${kind}_revision(subject_id, meaning_revision)
          DEFERRABLE INITIALLY DEFERRED`);
        await manager.query(`CREATE TABLE ce_${kind}_evidence (
          event_id text PRIMARY KEY CHECK (length(btrim(event_id)) > 0),
          subject_id text NOT NULL, meaning_revision bigint NOT NULL,
          evidence_version bigint NOT NULL CHECK (evidence_version BETWEEN 1 AND ${MAX_VERSION}),
          source_id text NOT NULL REFERENCES ce_source_fixture(id) ON DELETE RESTRICT,
          locator text CHECK (locator IS NULL OR length(btrim(locator)) > 0),
          usage_context text CHECK (usage_context IS NULL OR length(btrim(usage_context)) > 0),
          actor_ref text NOT NULL CHECK (length(btrim(actor_ref)) > 0),
          recorded_at timestamptz NOT NULL, reason text NOT NULL CHECK (length(btrim(reason)) > 0),
          CONSTRAINT ce_${kind}_exact_revision_fk FOREIGN KEY (subject_id, meaning_revision)
            REFERENCES ce_${kind}_revision(subject_id, meaning_revision) ON DELETE RESTRICT,
          UNIQUE(subject_id, evidence_version), UNIQUE(event_id, subject_id, meaning_revision)
        )`);
        await manager.query(`CREATE TABLE ce_${kind}_audit (
          event_id text PRIMARY KEY, subject_id text NOT NULL, meaning_revision bigint NOT NULL,
          actor_ref text NOT NULL, reason text NOT NULL,
          recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
          FOREIGN KEY(event_id, subject_id, meaning_revision)
            REFERENCES ce_${kind}_evidence(event_id, subject_id, meaning_revision) ON DELETE RESTRICT
        )`);
        // Deferred consistency is verified against the final transaction state.
        // Separate typed heads: no generic target table, no missing FK shortcut.
        await manager.query(`CREATE FUNCTION ce_${kind}_assert_head() RETURNS trigger AS $$
          DECLARE subject text; head bigint; maximum bigint; event_count bigint;
          BEGIN
            IF TG_TABLE_NAME = 'ce_${kind}_subject' THEN subject := NEW.id;
            ELSE subject := NEW.subject_id; END IF;
            SELECT evidence_version INTO head FROM ce_${kind}_subject WHERE id=subject FOR UPDATE;
            SELECT COALESCE(MAX(evidence_version),0), COUNT(*) INTO maximum, event_count
              FROM ce_${kind}_evidence WHERE subject_id=subject;
            IF head <> maximum OR head <> event_count THEN
              RAISE EXCEPTION 'Synthetic evidence head inconsistent.' USING ERRCODE='23514';
            END IF;
            RETURN NULL;
          END; $$ LANGUAGE plpgsql`);
        await manager.query(`CREATE CONSTRAINT TRIGGER ce_${kind}_head_guard AFTER INSERT OR UPDATE ON ce_${kind}_subject
          DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION ce_${kind}_assert_head()`);
        await manager.query(`CREATE CONSTRAINT TRIGGER ce_${kind}_event_head_guard AFTER INSERT ON ce_${kind}_evidence
          DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION ce_${kind}_assert_head()`);
        await manager.query(`CREATE FUNCTION ce_${kind}_reject_mutation() RETURNS trigger AS $$
          BEGIN RAISE EXCEPTION 'Synthetic evidence/audit is append-only.' USING ERRCODE='0A000'; END;
          $$ LANGUAGE plpgsql`);
        for (const suffix of ['evidence', 'audit']) {
          await manager.query(`CREATE TRIGGER ce_${kind}_${suffix}_immutable BEFORE UPDATE OR DELETE ON ce_${kind}_${suffix}
            FOR EACH ROW EXECUTE FUNCTION ce_${kind}_reject_mutation()`);
          await manager.query(`CREATE TRIGGER ce_${kind}_${suffix}_no_truncate BEFORE TRUNCATE ON ce_${kind}_${suffix}
            FOR EACH STATEMENT EXECUTE FUNCTION ce_${kind}_reject_mutation()`);
        }
      }
    });
  }

  async seed(
    kind: FixtureKind,
    id: string,
    village: string,
    revision = 2,
  ): Promise<void> {
    await this.source.transaction(async (manager) => {
      await manager.query(
        `INSERT INTO ce_${kind}_subject(id,village_id,meaning_revision) VALUES ($1,$2,$3)`,
        [id, village, revision],
      );
      await manager.query(`INSERT INTO ce_${kind}_revision VALUES ($1,$2)`, [
        id,
        revision,
      ]);
    });
  }
  async advanceMeaning(
    kind: FixtureKind,
    id: string,
    revision: number,
  ): Promise<void> {
    await this.source.transaction(async (manager) => {
      await manager.query(`INSERT INTO ce_${kind}_revision VALUES ($1,$2)`, [
        id,
        revision,
      ]);
      await manager.query(
        `UPDATE ce_${kind}_subject SET meaning_revision=$2 WHERE id=$1`,
        [id, revision],
      );
    });
  }
  async counts(kind: FixtureKind, id: string) {
    const [row] = await this.source.query(
      `SELECT s.meaning_revision, s.evidence_version,
      (SELECT count(*) FROM ce_${kind}_evidence e WHERE e.subject_id=s.id) AS events,
      (SELECT count(*) FROM ce_${kind}_audit a WHERE a.subject_id=s.id) AS audits
      FROM ce_${kind}_subject s WHERE s.id=$1`,
      [id],
    );
    return Object.fromEntries(
      Object.entries(row as Record<string, string>).map(([key, value]) => [
        key,
        Number(value),
      ]),
    );
  }
  private async current(
    kind: FixtureKind,
    id: string,
    village: string,
    tx: TransactionContext,
  ): Promise<EvidenceHeadRead> {
    if (!this.permitted(kind, id, village, tx)) return { status: 'denied' };
    const [row] = await this.work
      .manager(tx)
      .query(
        `SELECT meaning_revision, evidence_version FROM ce_${kind}_subject WHERE id=$1 AND village_id=$2`,
        [id, village],
      );
    return row
      ? {
          status: 'found',
          head: {
            meaningRevision: Number(row.meaning_revision),
            evidenceVersion: Number(row.evidence_version),
          },
        }
      : { status: 'missing' };
  }
  private async append(
    kind: FixtureKind,
    id: string,
    village: string,
    expected: EvidenceHead,
    event: EvidenceEvent,
    tx: TransactionContext,
  ): Promise<boolean> {
    if (!this.permitted(kind, id, village, tx))
      throw new Error('Synthetic scope denied.');
    if (this.beforeCompare) await this.beforeCompare();
    const actualKind =
      kind === 'knowledge' ? 'knowledge-claim' : 'population-observation';
    if (
      event.citation.target.kind !== actualKind ||
      event.citation.target.subjectId !== id ||
      event.meaningRevision !== expected.meaningRevision ||
      event.evidenceVersion !== expected.evidenceVersion + 1
    )
      throw new Error('Synthetic typed target mismatch.');
    const manager = this.work.manager(tx);
    const changed = await manager.query(
      `UPDATE ce_${kind}_subject SET evidence_version=$5
      WHERE id=$1 AND village_id=$2 AND meaning_revision=$3 AND evidence_version=$4 RETURNING id`,
      [
        id,
        village,
        expected.meaningRevision,
        expected.evidenceVersion,
        event.evidenceVersion,
      ],
    );
    // pg UPDATE returns [rows, affectedCount] through TypeORM's raw query API.
    if (changed[1] !== 1) return false;
    await manager.query(
      `INSERT INTO ce_${kind}_evidence(event_id,subject_id,meaning_revision,evidence_version,source_id,locator,usage_context,actor_ref,recorded_at,reason)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [
        event.eventId,
        id,
        event.meaningRevision,
        event.evidenceVersion,
        event.citation.sourceId.value,
        event.citation.locator ?? null,
        event.citation.usageContext ?? null,
        event.actorRef,
        event.recordedAt,
        event.reason,
      ],
    );
    if (this.failAfterInsert) throw new Error('Synthetic post-insert failure.');
    return true;
  }
  private async appendAudit(
    kind: FixtureKind,
    id: string,
    event: EvidenceEvent,
    actor: TrustedPrincipal,
    tx: TransactionContext,
  ): Promise<void> {
    if (
      this.failAudit ||
      actor !== this.actor ||
      event.actorRef !== 'synthetic::actor'
    )
      throw new Error('Synthetic mandatory audit failure.');
    await this.work
      .manager(tx)
      .query(
        `INSERT INTO ce_${kind}_audit(event_id,subject_id,meaning_revision,actor_ref,reason) VALUES ($1,$2,$3,$4,$5)`,
        [
          event.eventId,
          id,
          event.meaningRevision,
          event.actorRef,
          event.reason,
        ],
      );
    this.afterAudit?.();
  }
}
