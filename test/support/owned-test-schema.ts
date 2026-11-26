import { randomUUID } from 'node:crypto';

/**
 * pg (a declared dependency) ships no type declarations in this project and
 * @types/pg is not installed, so only the one class needed here is typed: the
 * DatabaseError pg builds from a server ErrorResponse.
 */
export type PgDatabaseError = Error & {
  readonly code?: unknown;
  readonly severity?: unknown;
};
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DatabaseError } = require('pg') as {
  readonly DatabaseError: new (
    message: string,
    length: number,
    name: string,
  ) => PgDatabaseError;
};

/** The administration connection: only `query` is used. */
export interface SchemaAdministration {
  query(sql: string, parameters?: unknown[]): Promise<unknown>;
}

/**
 * Which disposable schema names a suite may create, and the prefix of the
 * random ownership marker it records as each schema's comment. A schema name
 * is always exactly `schemaPrefix` followed by 32 lowercase hex digits; no
 * free-form pattern is accepted, so no profile can authorize `public` or
 * any other unrestricted schema.
 */
export interface SchemaOwnershipProfile {
  readonly schemaPrefix: string;
  readonly markerPrefix: string;
}

/** POST /api/v1/villages real-PostgreSQL HTTP suite. */
export const VILLAGE_HTTP_TEST_SCHEMA: SchemaOwnershipProfile = Object.freeze({
  schemaPrefix: 'village_http_test_',
  markerPrefix: 'qaryati-village-http-owner:',
});

/** Population admission scoped-authorization real-PostgreSQL suite. */
export const POPULATION_AUTHORIZATION_TEST_SCHEMA: SchemaOwnershipProfile =
  Object.freeze({
    schemaPrefix: 'population_authz_test_',
    markerPrefix: 'qaryati-population-authz-owner:',
  });

/** Real-PostgreSQL tests of this ownership mechanism itself. */
export const OWNERSHIP_PROBE_TEST_SCHEMA: SchemaOwnershipProfile =
  Object.freeze({
    schemaPrefix: 'owned_schema_probe_',
    markerPrefix: 'qaryati-owned-schema-probe-owner:',
  });

/**
 * Ownership of one disposable schema name:
 * - absent: never created by this instance (it already existed, the server
 *   reported duplicate_schema, or creation has not happened), so it is never
 *   dropped;
 * - ambiguous: the outcome of a create or drop is unknown (e.g. a client-side
 *   timeout or lost connection): the schema may or may not exist, so a drop
 *   removes it only if it carries this instance's ownership marker and
 *   treats its absence as success;
 * - created: creation was confirmed; it is dropped only if it still carries
 *   the marker, and a missing schema is reported.
 */
export type SchemaOwnership = 'absent' | 'ambiguous' | 'created';

/** SQLSTATE raised when a schema exists but does not carry our marker. */
export const OWNERSHIP_MISMATCH_SQLSTATE = 'QP001';
/** SQLSTATE raised when a confirmed-created schema has disappeared. */
export const OWNED_SCHEMA_MISSING_SQLSTATE = 'QP002';

/**
 * Leading letter, [a-z0-9_] only, trailing underscore, at most 31 characters,
 * so prefix + 32 hex stays within PostgreSQL's 63-byte identifier limit.
 */
const SAFE_SCHEMA_PREFIX = /^[a-z][a-z0-9_]{0,29}_$/;
const SAFE_MARKER_PREFIX = /^[a-z0-9-]+:$/;
const PROFILE_KEYS = ['markerPrefix', 'schemaPrefix'];

const SQLSTATE = /^[0-9A-Z]{5}$/;

/**
 * The SQLSTATE of a genuine PostgreSQL server ErrorResponse, or undefined.
 * Only pg's DatabaseError (parsed from the server's ErrorResponse, always
 * with a severity) carries a real SQLSTATE. Transport errors (ECONNRESET,
 * ETIMEDOUT, EPIPE, ...) also set `code`, and EPIPE even looks like a SQLSTATE,
 * but they say nothing about whether the statement committed. Accepts a
 * TypeORM QueryFailedError (via `driverError`) or a bare DatabaseError.
 */
export function sqlState(error: unknown): string | undefined {
  const candidate =
    (error as { driverError?: unknown } | undefined)?.driverError ?? error;
  if (!(candidate instanceof DatabaseError)) return undefined;
  const { code, severity } = candidate;
  return typeof code === 'string' &&
    SQLSTATE.test(code) &&
    typeof severity === 'string'
    ? code
    : undefined;
}

/**
 * Validates the whole profile (exact keys, both prefixes) and derives the only
 * schema-name and marker patterns it can authorize. Both prefixes are
 * restricted to characters that are not regex metacharacters.
 */
function profilePatterns(profile: SchemaOwnershipProfile): {
  readonly names: RegExp;
  readonly markers: RegExp;
} {
  const invalid = () =>
    new Error('Refusing to use an invalid schema ownership profile.');
  if (
    typeof profile !== 'object' ||
    profile === null ||
    Object.keys(profile).sort().join(',') !== PROFILE_KEYS.join(',')
  ) {
    throw invalid();
  }
  const { schemaPrefix, markerPrefix } = profile;
  if (
    typeof schemaPrefix !== 'string' ||
    !SAFE_SCHEMA_PREFIX.test(schemaPrefix) ||
    schemaPrefix.startsWith('pg_') ||
    typeof markerPrefix !== 'string' ||
    !SAFE_MARKER_PREFIX.test(markerPrefix)
  ) {
    throw invalid();
  }
  return {
    names: new RegExp(`^${schemaPrefix}[0-9a-f]{32}$`),
    markers: new RegExp(`^${markerPrefix}[0-9a-f]{32}$`),
  };
}

/** A fresh, unguessable marker for one schema lifecycle. */
export function newOwnershipMarker(profile: SchemaOwnershipProfile): string {
  profilePatterns(profile);
  return `${profile.markerPrefix}${randomUUID().replaceAll('-', '')}`;
}

/**
 * The single interpolation guard. Every SQL builder calls it itself, so a
 * direct call can never interpolate an unvalidated value. The name must be the
 * profile's schema prefix plus exactly 32 lowercase hex digits; the marker must
 * be the profile's marker prefix plus 32 lowercase hex digits. No quote,
 * backslash, dollar sign, whitespace or newline can reach the SQL.
 */
export function assertSafeSchemaIdentity(
  profile: SchemaOwnershipProfile,
  name: unknown,
  marker: unknown,
): void {
  const { names, markers } = profilePatterns(profile);
  if (typeof name !== 'string' || !names.test(name)) {
    throw new Error('Refusing to use a non-test schema.');
  }
  if (typeof marker !== 'string' || !markers.test(marker)) {
    throw new Error('Refusing to use an invalid schema ownership marker.');
  }
}

/**
 * Creates the schema and records the marker as its comment in ONE statement,
 * so both commit or neither does: a visible marker proves this lifecycle
 * created the schema. Validates its inputs itself before interpolation.
 */
export function createOwnedSchemaSql(
  profile: SchemaOwnershipProfile,
  name: string,
  marker: string,
): string {
  assertSafeSchemaIdentity(profile, name, marker);
  return `DO $owned$
BEGIN
  EXECUTE format('CREATE SCHEMA %I', '${name}');
  EXECUTE format('COMMENT ON SCHEMA %I IS %L', '${name}', '${marker}');
END
$owned$`;
}

/**
 * Drops the schema only when it carries exactly this marker, in ONE statement.
 * A schema without the marker (another owner, no comment, a different
 * lifecycle) is never dropped; the statement fails with QP001 instead. A
 * missing schema fails with QP002 only when it was confirmed created.
 */
export function dropOwnedSchemaSql(
  profile: SchemaOwnershipProfile,
  name: string,
  marker: string,
  requirePresent: boolean,
): string {
  assertSafeSchemaIdentity(profile, name, marker);
  if (typeof requirePresent !== 'boolean') {
    throw new Error(
      'Refusing to build a drop without an explicit presence rule.',
    );
  }
  return `DO $owned$
DECLARE
  found_marker text;
  is_present boolean := false;
BEGIN
  SELECT true, obj_description(oid, 'pg_namespace')
    INTO is_present, found_marker
    FROM pg_namespace
   WHERE nspname = '${name}';
  IF NOT coalesce(is_present, false) THEN
    IF ${requirePresent ? 'true' : 'false'} THEN
      RAISE EXCEPTION 'Owned schema % is missing.', '${name}'
        USING ERRCODE = '${OWNED_SCHEMA_MISSING_SQLSTATE}';
    END IF;
    RETURN;
  END IF;
  IF found_marker IS DISTINCT FROM '${marker}' THEN
    RAISE EXCEPTION 'Refusing to drop schema %: ownership marker does not match.', '${name}'
      USING ERRCODE = '${OWNERSHIP_MISMATCH_SQLSTATE}';
  END IF;
  EXECUTE format('DROP SCHEMA %I CASCADE', '${name}');
END
$owned$`;
}

/**
 * One disposable integration-test schema whose drop is always
 * ownership-verified by marker. Name and marker are validated before any
 * query, so neither can inject SQL.
 */
export class OwnedTestSchema {
  private state: SchemaOwnership = 'absent';
  readonly marker: string;

  constructor(
    private readonly administration: SchemaAdministration,
    readonly name: string,
    private readonly profile: SchemaOwnershipProfile,
    marker?: string,
  ) {
    this.marker = marker ?? newOwnershipMarker(profile);
    // Fail fast, before any query; the SQL builders re-check independently.
    assertSafeSchemaIdentity(profile, name, this.marker);
  }

  get ownership(): SchemaOwnership {
    return this.state;
  }

  /** Refuses a pre-existing name; the original creation error is rethrown. */
  async create(): Promise<void> {
    if (this.state !== 'absent') {
      throw new Error('Schema creation was already attempted.');
    }
    const [{ present }] = (await this.administration.query(
      'SELECT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = $1) AS present',
      [this.name],
    )) as { present: boolean }[];
    if (present) {
      throw new Error('Refusing to reuse a pre-existing schema.');
    }
    this.state = 'ambiguous';
    try {
      await this.administration.query(
        createOwnedSchemaSql(this.profile, this.name, this.marker),
      );
      this.state = 'created';
    } catch (error) {
      // duplicate_schema: someone else created the name; it is not ours.
      if (sqlState(error) === '42P06') this.state = 'absent';
      throw error;
    }
  }

  /**
   * Marker-verified drop; a no-op when this instance never owned the name.
   * Ownership is released only after the drop statement succeeded, so a
   * failed cleanup is reported and can be retried; retries are idempotent.
   */
  async drop(): Promise<void> {
    if (this.state === 'absent') return;
    try {
      await this.administration.query(
        dropOwnedSchemaSql(
          this.profile,
          this.name,
          this.marker,
          this.state === 'created',
        ),
      );
    } catch (error) {
      // A server ErrorResponse SQLSTATE (QP001, QP002, a cancellation, a lock
      // failure, ...) means the single statement failed and rolled back:
      // ownership is unchanged. Without one (client timeout, lost connection,
      // ECONNRESET/ETIMEDOUT/EPIPE) the DROP may already have committed, so
      // the next attempt must accept absence; it still drops only a schema
      // that carries this marker.
      if (sqlState(error) === undefined) this.state = 'ambiguous';
      throw error;
    }
    this.state = 'absent';
  }
}
