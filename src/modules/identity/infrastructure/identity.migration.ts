import { MigrationInterface, QueryRunner } from 'typeorm';

export class IdentityAccess1794740000000 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`CREATE TABLE iam_principal (
      id uuid PRIMARY KEY, kind varchar NOT NULL CHECK (kind IN ('human','client')),
      disabled boolean NOT NULL DEFAULT false)`);
    await runner.query(`CREATE TABLE iam_session (
      id uuid PRIMARY KEY, "principalId" uuid NOT NULL REFERENCES iam_principal(id) ON DELETE RESTRICT,
      digest varchar(64) NOT NULL UNIQUE CHECK (digest ~ '^[0-9a-f]{64}$'),
      "expiresAt" timestamptz NOT NULL, "revokedAt" timestamptz NULL)`);
    await runner.query(
      'CREATE INDEX iam_session_principal_idx ON iam_session ("principalId")',
    );
    await runner.query(`CREATE TABLE iam_authority (
      id uuid PRIMARY KEY, "principalId" uuid NOT NULL REFERENCES iam_principal(id) ON DELETE RESTRICT,
      responsibility varchar NOT NULL CHECK (responsibility IN ('Contributor','Verifier','Access Maintainer')),
      operation varchar NOT NULL, permission varchar NOT NULL CHECK (permission IN ('W','V','S','T_C','G')),
      "informationType" varchar NOT NULL, scope jsonb NOT NULL CHECK (jsonb_typeof(scope) = 'object'),
      "validFrom" timestamptz NOT NULL, "expiresAt" timestamptz NOT NULL,
      revoked boolean NOT NULL DEFAULT false, approval jsonb NULL,
      CHECK ("expiresAt" > "validFrom"))`);
    await runner.query(
      'CREATE INDEX iam_authority_principal_idx ON iam_authority ("principalId")',
    );
  }
  async down(): Promise<void> {
    // Session/authority evidence must not be silently destroyed by an automatic rollback.
    throw new Error(
      'Identity rollback requires an explicit reviewed retention/data migration.',
    );
  }
}
