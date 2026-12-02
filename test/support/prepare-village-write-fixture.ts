import 'reflect-metadata';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { lstat, readFile, writeFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { ConfigService } from '@nestjs/config';
import { DataSource, DataSourceOptions } from 'typeorm';
import { validateEnvironment } from '../../src/config/environment';
import { databaseOptions } from '../../src/database/database-options';
import { AuthenticationService } from '../../src/modules/identity/application/authentication';
import {
  CreationScopeResolver,
  CreateVillagePolicy,
  PolicyDecision,
} from '../../src/modules/identity/application/policy';
import { IdentityStore } from '../../src/modules/identity/infrastructure/identity-store';
import { IdentityUnitOfWork } from '../../src/modules/identity/infrastructure/unit-of-work';
import { CREATE_VILLAGE_AUTHORIZATION_REQUEST } from '../../src/modules/village/application/create-village.ports';
import {
  issueVillageHttpContributorFixture,
  VILLAGE_HTTP_CREATION_SCOPE,
} from './village-http-contributor-fixture';

async function prepare(): Promise<void> {
  const env = process.env;
  const [action, tokenFile, ...extra] = process.argv.slice(2);
  assert(
    ['seed', 'verify'].includes(action) &&
      tokenFile &&
      extra.length === 0 &&
      env.NODE_ENV === 'test' &&
      env.DB_HOST === '127.0.0.1' &&
      env.DB_USER === 'qaryati_perf_app' &&
      /^qaryati_perf_write_[a-z0-9_]+_test$/.test(env.DB_NAME ?? '') &&
      env.PERF_DB_NAME === env.DB_NAME &&
      env.PERF_RUN_OPT_IN === 'yes' &&
      env.PERF_SYNTHETIC_ONLY === 'yes' &&
      env.VILLAGE_NOMINATIM_ENABLED === 'false' &&
      !existsSync('.env') &&
      !Object.values(networkInterfaces()).some((addresses) =>
        addresses?.some(({ internal }) => !internal),
      ),
  );
  const source = new DataSource(
    databaseOptions(
      new ConfigService(validateEnvironment(env)),
    ) as DataSourceOptions,
  );
  await source.initialize();
  try {
    const [identity] = await source.query<
      { database: string; oid: number; role: string; isolated: boolean }[]
    >(`
      SELECT datname AS database, pg_database.oid, current_user AS role,
        (inet_server_addr() = '127.0.0.1'::inet
          AND inet_client_addr() = '127.0.0.1'::inet
          AND NOT (rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls)
          AND NOT EXISTS (SELECT 1 FROM village)
          AND NOT EXISTS (SELECT 1 FROM change_audit_event)) AS isolated
      FROM pg_database CROSS JOIN pg_roles
      WHERE datname = current_database() AND rolname = current_user
    `);
    assert(
      identity.database === env.DB_NAME &&
        identity.role === env.DB_USER &&
        identity.isolated === true,
    );
    const [counts] = await source.query<
      { principals: number; sessions: number; grants: number }[]
    >(`
      SELECT (SELECT count(*)::int FROM iam_principal) AS principals,
             (SELECT count(*)::int FROM iam_session) AS sessions,
             (SELECT count(*)::int FROM iam_authority) AS grants
    `);
    if (action === 'seed') {
      assert.deepEqual(counts, { principals: 0, sessions: 0, grants: 0 });
      const { token } = await issueVillageHttpContributorFixture(
        source,
        2 * 60 * 60 * 1000,
      );
      await writeFile(tokenFile, token, { mode: 0o600, flag: 'wx' });
      return;
    }

    assert.deepEqual(counts, { principals: 1, sessions: 1, grants: 1 });
    const file = await lstat(tokenFile);
    assert(
      file.isFile() &&
        file.uid === process.getuid?.() &&
        (file.mode & 0o077) === 0,
    );
    const token = await readFile(tokenFile, 'utf8');
    const work = new IdentityUnitOfWork(source);
    const store = new IdentityStore(source, work);
    const authentication = new AuthenticationService(store);
    const auth = await authentication.authenticate(`Bearer ${token}`);
    assert(auth.status === 'authenticated');
    const actor = authentication.actor(auth.principal);
    assert(actor?.kind === 'human');
    const scopes = new CreationScopeResolver(authentication, store, work);
    const policy = new CreateVillagePolicy(
      scopes,
      new PolicyDecision(authentication, store, work),
      work,
    );
    const result = await work.run((transaction) =>
      policy.authorizeForCommit(
        CREATE_VILLAGE_AUTHORIZATION_REQUEST,
        auth.principal,
        transaction,
      ),
    );
    assert.equal(result.effect, 'allow');
    const [authorization] = await source.query<
      { scope: unknown; sessionId: string }[]
    >(
      `
      SELECT a.id AS "authorityId", a.responsibility, a.operation, a.permission,
             a."informationType", a.scope, a."expiresAt" AS "authorityExpiresAt",
             s.id AS "sessionId", s."expiresAt" AS "sessionExpiresAt"
      FROM iam_authority a JOIN iam_session s USING ("principalId")
      WHERE a."principalId" = $1 AND a."validFrom" <= clock_timestamp()
        AND a."expiresAt" > clock_timestamp() AND NOT a.revoked
        AND s."expiresAt" > clock_timestamp() AND s."revokedAt" IS NULL
    `,
      [actor.id],
    );
    assert.deepEqual(authorization.scope, VILLAGE_HTTP_CREATION_SCOPE);
    assert.equal(
      authorization.sessionId,
      authentication.identity(auth.principal)?.sessionId,
    );
    process.stdout.write(
      JSON.stringify({ ...identity, ...authorization, principalId: actor.id }) +
        '\n',
    );
  } finally {
    await source.destroy();
  }
}

void prepare().catch(() => {
  process.stderr.write(
    'PERF-01 write fixture preparation or verification failed.\n',
  );
  process.exitCode = 1;
});
