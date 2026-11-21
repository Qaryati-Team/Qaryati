import { randomUUID } from 'node:crypto';

/** The administration connection: only `query` is used. */
export interface SchemaAdministration {
  query(sql: string, parameters?: unknown[]): Promise<unknown>;
}

/**
 * Ownership of one disposable schema name:
 * - absent: never created by this instance (it already existed, the server
 *   reported duplicate_schema, or creation has not happened), so it is never
 *   dropped;
 * - ambiguous: creation failed after the name was verified absent; the server
 *   may still have created it (e.g. a client-side timeout), so it is dropped
 *   only if it carries this instance's ownership marker;
 * - created: creation was confirmed; it is dropped only if it still carries
 *   the marker, and a missing schema is reported.
 */
export type SchemaOwnership = 'absent' | 'ambiguous' | 'created';

export const OWNED_SCHEMA_NAME = /^population_persistence_[a-z_]+_\d+_\d+$/;
export const OWNERSHIP_MARKER = /^qaryati-pop02-owner:[0-9a-f]{32}$/;

/** SQLSTATE raised when a schema exists but does not carry our marker. */
export const OWNERSHIP_MISMATCH_SQLSTATE = 'QP001';
/** SQLSTATE raised when a confirmed-created schema has disappeared. */
export const OWNED_SCHEMA_MISSING_SQLSTATE = 'QP002';

/** The SQLSTATE of a TypeORM/pg query failure, if the server reported one. */
export const sqlState = (error: unknown): string | undefined =>
  (error as { driverError?: { code?: unknown } } | undefined)?.driverError
    ?.code as string | undefined;

/** A fresh, unguessable marker for one schema lifecycle. */
export const newOwnershipMarker = (): string =>
  `qaryati-pop02-owner:${randomUUID().replaceAll('-', '')}`;

/**
 * The single interpolation guard. Every SQL builder calls it itself, so a
 * direct call can never interpolate an unvalidated value. Both patterns are
 * anchored (no multiline flag) and admit only [a-z0-9_:-] characters, so no
 * quote, backslash, dollar sign, whitespace or newline can reach the SQL.
 */
export function assertSafeSchemaIdentity(name: unknown, marker: unknown): void {
  if (typeof name !== 'string' || !OWNED_SCHEMA_NAME.test(name)) {
    throw new Error('Refusing to use a non-test schema.');
  }
  if (typeof marker !== 'string' || !OWNERSHIP_MARKER.test(marker)) {
    throw new Error('Refusing to use an invalid schema ownership marker.');
  }
}

/**
 * Creates the schema and records the marker as its comment in ONE statement,
 * so both commit or neither does: a visible marker proves this instance
 * created the schema. Validates both values itself before interpolation.
 */
export function createOwnedSchemaSql(name: string, marker: string): string {
  assertSafeSchemaIdentity(name, marker);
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
 * lifecycle) is never dropped; the statement fails instead. A missing schema
 * fails only when it was confirmed created. Validates all inputs itself before
 * interpolation.
 */
export function dropOwnedSchemaSql(
  name: string,
  marker: string,
  requirePresent: boolean,
): string {
  assertSafeSchemaIdentity(name, marker);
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
 * One disposable schema whose drop is always ownership-verified by marker.
 * Name and marker are validated before any query, so neither can inject SQL.
 */
export class OwnedSchema {
  private state: SchemaOwnership = 'absent';

  constructor(
    private readonly administration: SchemaAdministration,
    readonly name: string,
    readonly marker: string = newOwnershipMarker(),
  ) {
    // Fail fast, before any query; the SQL builders re-check independently.
    assertSafeSchemaIdentity(name, marker);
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
        createOwnedSchemaSql(this.name, this.marker),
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
   * failed cleanup is reported and can be retried.
   */
  async drop(): Promise<void> {
    if (this.state === 'absent') return;
    await this.administration.query(
      dropOwnedSchemaSql(this.name, this.marker, this.state === 'created'),
    );
    this.state = 'absent';
  }
}
