/** TEST-ONLY / PROPOSED relational prototype. Never register in application configuration.
 * Fixture authority/admission are synthetic doubles, not production permission or adequacy.
 */
import { randomUUID } from 'node:crypto';
import { DataSource, QueryRunner } from 'typeorm';
import {
  KnowledgeClaimId,
  KnowledgeRevision,
  KnowledgeStatement,
} from '../../src/modules/knowledge/domain';

export interface FixtureCommand {
  readonly claimId: KnowledgeClaimId;
  readonly expectedRevision: number;
  readonly statement: KnowledgeStatement;
  readonly villages: readonly string[];
  readonly reason: string;
}
export interface FixtureActor {
  readonly id: string;
  readonly villages: readonly string[];
}
const actors = new WeakSet<object>();
/** Synthetic server-side fixture factory; never an operational authority issuer. */
export function syntheticActor(
  id: string,
  villages: readonly string[],
): FixtureActor {
  nonblank(id);
  villages.forEach(nonblank);
  const actor = Object.freeze({ id, villages: Object.freeze([...villages]) });
  actors.add(actor);
  return actor;
}
function nonblank(value: unknown): asserts value is string {
  if (typeof value !== 'string' || !value.trim()) throw new Error('invalid');
}
export function captureCommand(input: FixtureCommand): FixtureCommand {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw new Error('invalid');
  const fields: Record<string, unknown> = Object.create(null);
  for (const key of Reflect.ownKeys(input)) {
    const descriptor = Object.getOwnPropertyDescriptor(input, key);
    if (
      typeof key !== 'string' ||
      ![
        'claimId',
        'expectedRevision',
        'statement',
        'villages',
        'reason',
      ].includes(key) ||
      !descriptor ||
      !('value' in descriptor)
    )
      throw new Error('invalid');
    fields[key] = descriptor.value;
  }
  const { claimId, expectedRevision, statement, villages, reason } = fields;
  if (
    !KnowledgeClaimId.isFactoryCreated(claimId) ||
    !KnowledgeStatement.isFactoryCreated(statement) ||
    typeof expectedRevision !== 'number' ||
    !Number.isSafeInteger(expectedRevision) ||
    expectedRevision < 0 ||
    expectedRevision >= Number.MAX_SAFE_INTEGER ||
    !Array.isArray(villages) ||
    !villages.length
  )
    throw new Error('invalid');
  const contexts = Array.from(villages, (v) => {
    nonblank(v);
    return v;
  });
  if (new Set(contexts).size !== contexts.length) throw new Error('invalid');
  nonblank(reason);
  return Object.freeze({
    claimId,
    expectedRevision,
    statement,
    villages: Object.freeze(contexts),
    reason,
  });
}

export interface FixtureDependencies {
  authorize?: (actor: FixtureActor) => Promise<boolean>;
  admit?: (revision: KnowledgeRevision) => Promise<boolean>;
  audit?: (
    runner: QueryRunner,
    revision: KnowledgeRevision,
    actor: FixtureActor,
    reason: string,
  ) => Promise<void>;
}
export interface FixtureUnit {
  append(
    command: FixtureCommand,
    actor: FixtureActor,
  ): Promise<KnowledgeRevision>;
  read(
    claimId: KnowledgeClaimId,
    village: string,
    actor: FixtureActor,
  ): Promise<KnowledgeRevision | undefined>;
  readonly runner: QueryRunner;
}

export function integrationEnabled(env: NodeJS.ProcessEnv): boolean {
  if (env.KNOWLEDGE_TEST_ALLOW_SCHEMA !== 'true') return false;
  if (!env.CITATION_TEST_DB_USER || !env.CITATION_TEST_DB_PASSWORD)
    return false;
  if (env.CITATION_TEST_DB_USER !== 'qaryati_test_user')
    throw new Error('Unauthorized test role.');
  return true;
}
export function testDataSource(env: NodeJS.ProcessEnv): DataSource {
  if (!integrationEnabled(env))
    throw new Error('Test database opt-in/credentials unavailable.');
  return new DataSource({
    type: 'postgres',
    host: '127.0.0.1',
    port: 5432,
    database: 'qaryati_src02_test',
    username: env.CITATION_TEST_DB_USER,
    password: env.CITATION_TEST_DB_PASSWORD,
    synchronize: false,
    migrationsRun: false,
    logging: false,
    connectTimeoutMS: 3000,
    extra: { max: 5, statement_timeout: 5000 },
  });
}

/** Disposable schema owned by this instance only. No production migration/entity. */
export class KnowledgePostgresFixture {
  readonly schema = `knowledge_test_${randomUUID().replaceAll('-', '')}`;
  private created = false;
  constructor(readonly source: DataSource) {
    const options = source.options;
    if (
      options.type !== 'postgres' ||
      options.host !== '127.0.0.1' ||
      options.port !== 5432 ||
      options.database !== 'qaryati_src02_test' ||
      options.username !== 'qaryati_test_user' ||
      options.synchronize !== false ||
      options.migrationsRun !== false
    )
      throw new Error('Unsafe test connection.');
  }
  private identifier(): string {
    if (!/^knowledge_test_[a-f0-9]{32}$/.test(this.schema))
      throw new Error('Unsafe schema.');
    return `"${this.schema}"`;
  }
  async setup(): Promise<void> {
    const name = this.identifier();
    await this.source.query(`CREATE SCHEMA ${name}`);
    this.created = true;
    await this.transaction({}, async ({ runner }) => {
      await runner.query(`
        CREATE TABLE fixture_principal (id text PRIMARY KEY CHECK (btrim(id) <> ''));
        CREATE TABLE fixture_village (id text PRIMARY KEY CHECK (btrim(id) <> ''));
        CREATE TABLE fixture_claim (
          id text PRIMARY KEY CHECK (btrim(id) <> ''),
          author_id text NOT NULL REFERENCES fixture_principal(id) ON DELETE RESTRICT,
          head bigint NOT NULL CHECK (head BETWEEN 1 AND 9007199254740991)
        );
        CREATE TABLE fixture_revision (
          claim_id text NOT NULL REFERENCES fixture_claim(id) ON DELETE RESTRICT,
          meaning_revision bigint NOT NULL CHECK (meaning_revision BETWEEN 1 AND 9007199254740991),
          statement text NOT NULL CHECK (btrim(statement) <> ''),
          editor_id text NOT NULL REFERENCES fixture_principal(id) ON DELETE RESTRICT,
          reason text NOT NULL CHECK (btrim(reason) <> ''),
          recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
          PRIMARY KEY (claim_id, meaning_revision)
        );
        ALTER TABLE fixture_claim ADD CONSTRAINT exact_current_revision FOREIGN KEY (id, head)
          REFERENCES fixture_revision(claim_id, meaning_revision) DEFERRABLE INITIALLY DEFERRED;
        CREATE TABLE fixture_association (
          claim_id text NOT NULL REFERENCES fixture_claim(id) ON DELETE RESTRICT,
          village_id text NOT NULL REFERENCES fixture_village(id) ON DELETE RESTRICT,
          PRIMARY KEY(claim_id, village_id)
        );
        CREATE TABLE fixture_reference (
          id text PRIMARY KEY,
          claim_id text NOT NULL,
          meaning_revision bigint NOT NULL,
          FOREIGN KEY(claim_id, meaning_revision) REFERENCES fixture_revision(claim_id, meaning_revision) ON DELETE RESTRICT
        );
        CREATE TABLE fixture_audit (
          id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
          claim_id text NOT NULL,
          meaning_revision bigint NOT NULL,
          actor_id text NOT NULL REFERENCES fixture_principal(id) ON DELETE RESTRICT,
          reason text NOT NULL CHECK(btrim(reason) <> ''),
          recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
          FOREIGN KEY(claim_id, meaning_revision) REFERENCES fixture_revision(claim_id, meaning_revision) ON DELETE RESTRICT,
          UNIQUE(claim_id, meaning_revision)
        );
        CREATE FUNCTION reject_mutation() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'immutable fixture history'; END $$;
        CREATE FUNCTION guard_claim() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
          IF NEW.id IS DISTINCT FROM OLD.id OR NEW.author_id IS DISTINCT FROM OLD.author_id OR NEW.head <> OLD.head + 1 THEN RAISE EXCEPTION 'invalid fixture head change'; END IF;
          RETURN NEW;
        END $$;
        CREATE TRIGGER claim_guard BEFORE UPDATE ON fixture_claim FOR EACH ROW EXECUTE FUNCTION guard_claim();
        CREATE FUNCTION check_stream() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
          IF EXISTS (SELECT 1 FROM fixture_claim c WHERE c.head <> (SELECT count(*) FROM fixture_revision r WHERE r.claim_id=c.id)
            OR c.head <> (SELECT max(meaning_revision) FROM fixture_revision r WHERE r.claim_id=c.id)
            OR NOT EXISTS(SELECT 1 FROM fixture_association a WHERE a.claim_id=c.id)
            OR EXISTS(SELECT 1 FROM fixture_revision r WHERE r.claim_id=c.id AND NOT EXISTS
              (SELECT 1 FROM fixture_audit a WHERE a.claim_id=r.claim_id AND a.meaning_revision=r.meaning_revision)))
          THEN RAISE EXCEPTION 'inconsistent fixture stream'; END IF;
          RETURN NULL;
        END $$;
        CREATE CONSTRAINT TRIGGER claim_stream AFTER INSERT OR UPDATE ON fixture_claim DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_stream();
        CREATE CONSTRAINT TRIGGER revision_stream AFTER INSERT ON fixture_revision DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_stream();
      `);
      for (const table of [
        'fixture_revision',
        'fixture_association',
        'fixture_reference',
        'fixture_audit',
      ]) {
        await runner.query(
          `CREATE TRIGGER immutable_rows BEFORE UPDATE OR DELETE ON ${table} FOR EACH ROW EXECUTE FUNCTION reject_mutation(); CREATE TRIGGER immutable_truncate BEFORE TRUNCATE ON ${table} FOR EACH STATEMENT EXECUTE FUNCTION reject_mutation()`,
        );
      }
      await runner.query(
        `CREATE TRIGGER immutable_claim_delete BEFORE DELETE ON fixture_claim FOR EACH ROW EXECUTE FUNCTION reject_mutation(); CREATE TRIGGER immutable_claim_truncate BEFORE TRUNCATE ON fixture_claim FOR EACH STATEMENT EXECUTE FUNCTION reject_mutation()`,
      );
    });
  }
  async cleanup(): Promise<void> {
    if (this.created) {
      await this.source.query(`DROP SCHEMA ${this.identifier()} CASCADE`);
      this.created = false;
    }
  }
  async transaction<T>(
    dependencies: FixtureDependencies,
    work: (unit: FixtureUnit) => Promise<T>,
  ): Promise<T> {
    const runner = this.source.createQueryRunner();
    let denied = false;
    const checks: (() => Promise<void>)[] = [];
    const authority = async (actor: FixtureActor) => {
      if (
        !actor ||
        !actors.has(actor) ||
        !dependencies.authorize ||
        (await dependencies.authorize(actor)) !== true
      )
        throw new Error('denied');
    };
    try {
      await runner.connect();
      await runner.startTransaction('READ COMMITTED');
      await runner.query(`SET LOCAL search_path TO ${this.identifier()}`);
      const result = await work({
        runner,
        append: async (input, actor) => {
          try {
            const command = captureCommand(input);
            if (!dependencies.audit || !dependencies.admit)
              throw new Error('unavailable');
            await authority(actor);
            const { claimId, expectedRevision, statement, villages, reason } =
              command;
            const revision = KnowledgeRevision.create({
              claimId,
              meaningRevision: expectedRevision + 1,
              statement,
            });
            if (villages.some((v) => !actor.villages.includes(v)))
              throw new Error('denied');
            const admit = async () => {
              await authority(actor);
              if ((await dependencies.admit!(revision)) !== true)
                throw new Error('admission denied');
            };
            await admit();
            checks.push(admit);
            if (expectedRevision === 0) {
              await runner.query(
                'INSERT INTO fixture_claim(id,author_id,head) VALUES($1,$2,1)',
                [claimId.value, actor.id],
              );
              for (const village of villages)
                await runner.query(
                  'INSERT INTO fixture_association VALUES($1,$2)',
                  [claimId.value, village],
                );
            } else {
              const associations: { village_id: string }[] = await runner.query(
                'SELECT village_id FROM fixture_association WHERE claim_id=$1 ORDER BY village_id',
                [claimId.value],
              );
              if (
                associations.length !== villages.length ||
                associations.some(
                  (a) =>
                    !villages.includes(a.village_id) ||
                    !actor.villages.includes(a.village_id),
                )
              )
                throw new Error('denied');
              const changed: [{ id: string }[], number] = await runner.query(
                'UPDATE fixture_claim SET head=$1 WHERE id=$2 AND head=$3 RETURNING id',
                [revision.meaningRevision, claimId.value, expectedRevision],
              );
              // TypeORM query runner returns [rows, affected] for UPDATE.
              if (!Array.isArray(changed[0]) || changed[0].length !== 1)
                throw new Error('conflict');
            }
            await runner.query(
              'INSERT INTO fixture_revision(claim_id,meaning_revision,statement,editor_id,reason) VALUES($1,$2,$3,$4,$5)',
              [
                claimId.value,
                revision.meaningRevision,
                statement.text,
                actor.id,
                reason,
              ],
            );
            await dependencies.audit(runner, revision, actor, reason);
            return revision;
          } catch {
            denied = true;
            throw new Error('Knowledge fixture write rejected.');
          }
        },
        read: async (claimId, village, actor) => {
          try {
            await authority(actor);
            if (
              !KnowledgeClaimId.isFactoryCreated(claimId) ||
              !actor.villages.includes(village)
            )
              throw new Error('denied');
            const rows: { meaning_revision: string; statement: string }[] =
              await runner.query(
                'SELECT r.meaning_revision,r.statement FROM fixture_claim c JOIN fixture_revision r ON r.claim_id=c.id AND r.meaning_revision=c.head JOIN fixture_association a ON a.claim_id=c.id WHERE c.id=$1 AND a.village_id=$2',
                [claimId.value, village],
              );
            await authority(actor);
            checks.push(() => authority(actor));
            return rows.length
              ? KnowledgeRevision.create({
                  claimId,
                  meaningRevision: Number(rows[0].meaning_revision),
                  statement: KnowledgeStatement.from(rows[0].statement),
                })
              : undefined;
          } catch {
            denied = true;
            throw new Error('Knowledge fixture read rejected.');
          }
        },
      });
      if (denied) throw new Error('Rejected fixture unit.');
      for (const check of checks) await check();
      await runner.commitTransaction();
      return result;
    } catch {
      if (runner.isTransactionActive) await runner.rollbackTransaction();
      throw new Error('Knowledge fixture transaction rejected.');
    } finally {
      await runner.release();
    }
  }
}

/** Explicit synthetic Audit double: actual typed revision FK, same runner. */
export const syntheticAudit: NonNullable<FixtureDependencies['audit']> = async (
  runner,
  revision,
  actor,
  reason,
) => {
  await runner.query(
    'INSERT INTO fixture_audit(claim_id,meaning_revision,actor_id,reason) VALUES($1,$2,$3,$4)',
    [revision.claimId.value, revision.meaningRevision, actor.id, reason],
  );
};
