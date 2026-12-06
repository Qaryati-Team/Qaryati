import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { inspect } from 'node:util';
import { syntheticVillagePayload, validatePerformanceEnv } from './config.mjs';
import { matchesVillageDetail, matchesVillageList } from './read-response.mjs';

const base = () => ({
  PERF_RUN_OPT_IN: 'yes',
  PERF_SYNTHETIC_ONLY: 'yes',
  PERF_MODE: 'smoke',
  PERF_BASE_URL: 'http://127.0.0.1:3000',
  PERF_DB_NAME: 'qaryati_ci_test',
  PERF_RUN_ID: 'local2026',
});

const rejects = (env) => {
  assert.throws(
    () => validatePerformanceEnv(env),
    (error) =>
      error.message ===
      'PERF-01 guard rejected configuration. See perf/k6/README.md.',
  );
};

test('fail-closed without any explicit opt-in or local database marker', () => {
  rejects({});
  rejects({ ...base(), PERF_RUN_OPT_IN: undefined });
  rejects({ ...base(), PERF_SYNTHETIC_ONLY: undefined });
  rejects({ ...base(), PERF_DB_NAME: 'qaryati_production' });
  const coursework = { ...base(), PERF_DB_NAME: 'qaryati_final01_demo' };
  rejects(coursework);
  assert.equal(
    validatePerformanceEnv({ ...coursework, PERF_COURSEWORK_COMPOSE: 'yes' })
      .dbNameAssertion,
    coursework.PERF_DB_NAME,
  );
  rejects({
    ...base(),
    PERF_COURSEWORK_COMPOSE: 'yes',
    PERF_DB_NAME: 'qaryati_dev',
  });
  rejects({
    ...coursework,
    PERF_MODE: 'write',
    PERF_COURSEWORK_COMPOSE: 'yes',
  });
  for (const key of [
    'HTTP_PROXY',
    'HTTPS_PROXY',
    'ALL_PROXY',
    'http_proxy',
    'https_proxy',
    'all_proxy',
  ]) {
    rejects({ ...base(), [key]: 'http://external.example:8080' });
  }
});

test('valid smoke has bounded immutable configuration and no bearer', () => {
  const config = validatePerformanceEnv(base());
  assert.equal(config.mode, 'smoke');
  assert.equal(config.vus, 1);
  assert.equal(config.seconds, 10);
  assert.equal(config.token, undefined);
  assert.ok(Object.isFrozen(config));
});

test('rejects remote hosts, credentials, paths and hidden redirects', () => {
  for (const url of [
    'https://example.com',
    'http://10.0.0.1:3000',
    'http://localhost:3000/anything',
    'http://localhost:3000/',
    'http://127.0.0.1:3000@evil.test',
    'http://evil.test@127.0.0.1:3000',
    'http://localhost:99999',
    'https://localhost:3000',
    'http://[::1]:3000',
  ]) {
    rejects({ ...base(), PERF_BASE_URL: url });
  }
});

test('3xx redirect cannot be followed by any k6 mode (static no-network regression)', () => {
  const runSource = readFileSync(new URL('./run.js', import.meta.url), 'utf8');
  // k6 must reject following a 302 to any Location, even on authenticated writes.
  // The rejected 3xx cannot satisfy either the read/health 200 or write 201 checks.
  assert.match(runSource, /maxRedirects:\s*0/);
  assert.equal((runSource.match(/redirects:\s*0/g) ?? []).length, 4);
  assert.match(runSource, /r\.status === 200/);
  assert.match(runSource, /r\.status !== 201/);
  assert.notEqual(302, 200);
  assert.notEqual(302, 201);
});

test('bounds concurrency, duration, run labels and port', () => {
  for (const [field, value] of [
    ['PERF_VUS', '4'],
    ['PERF_VUS', '1.5'],
    ['PERF_VUS', '-1'],
    ['PERF_SECONDS', '31'],
    ['PERF_SECONDS', '0'],
    ['PERF_RUN_ID', '../wrong'],
    ['PERF_RUN_ID', 'x'],
    ['PERF_BASE_URL', 'http://localhost:0'],
  ]) {
    rejects({ ...base(), [field]: value });
  }
  assert.deepEqual(
    {
      vus: validatePerformanceEnv({
        ...base(),
        PERF_VUS: '3',
      }).vus,
      seconds: validatePerformanceEnv({
        ...base(),
        PERF_SECONDS: '30',
      }).seconds,
    },
    { vus: 3, seconds: 30 },
  );
});

test('read requires explicit classification/route approvals and synthetic Village', () => {
  const configured = {
    ...base(),
    PERF_MODE: 'read',
    PERF_READ_VILLAGE_ID: 'village::synthetic-one',
    PERF_READ_VILLAGE_DISPLAY_NAME: 'Synthetic Shared Name',
  };
  rejects(configured);
  rejects({ ...configured, PERF_PUBLIC_READ_APPROVED: 'yes' });
  const authorized = {
    ...configured,
    PERF_PUBLIC_READ_APPROVED: 'yes',
    PERF_READ_ROUTES_IMPLEMENTED: 'yes',
  };
  assert.equal(
    validatePerformanceEnv(authorized).villageId,
    configured.PERF_READ_VILLAGE_ID,
  );
  assert.equal(
    validatePerformanceEnv(authorized).villageDisplayName,
    configured.PERF_READ_VILLAGE_DISPLAY_NAME,
  );
  rejects({ ...authorized, PERF_PUBLIC_READ_APPROVED: undefined });
  rejects({ ...authorized, PERF_READ_VILLAGE_DISPLAY_NAME: undefined });
  rejects({ ...authorized, PERF_READ_VILLAGE_DISPLAY_NAME: '  ' });
  rejects({ ...authorized, PERF_READ_VILLAGE_ID: '..' });
  rejects({ ...authorized, PERF_READ_VILLAGE_ID: '../secret?token=x' });
});

const expectedVillage = {
  id: 'eligible-a',
  displayName: 'Synthetic Shared Name',
};
const sameNameVillage = { ...expectedVillage, id: 'eligible-b' };
const readFixture = {
  villageId: expectedVillage.id,
  villageDisplayName: expectedVillage.displayName,
};
const response = (body, status = 200) => ({
  status,
  body: JSON.stringify(body),
});

test('Village list requires one exact match and the public list envelope', () => {
  const page = { hasMore: false, nextCursor: null };
  const matches = (items) =>
    matchesVillageList(response({ items, page }), readFixture);
  assert.equal(matches([expectedVillage, sameNameVillage]), true);
  assert.equal(matches([sameNameVillage]), false);
  assert.equal(matches([{ ...expectedVillage, displayName: 'Wrong' }]), false);
  assert.equal(matches([expectedVillage, expectedVillage]), false);
  assert.equal(matches([{ ...expectedVillage, privateFact: 'hidden' }]), false);
  assert.equal(
    matchesVillageList(
      response({ items: [expectedVillage], page: { ...page, hasMore: true } }),
      readFixture,
    ),
    false,
  );
  assert.equal(
    matchesVillageList({ status: 200, body: '{' }, readFixture),
    false,
  );
});

test('Village detail requires the exact ID, name and public projection', () => {
  assert.equal(
    matchesVillageDetail(response(expectedVillage), readFixture),
    true,
  );
  for (const invalidResponse of [
    response(sameNameVillage),
    response({ ...expectedVillage, displayName: 'Wrong' }),
    response({ ...expectedVillage, privateFact: 'hidden' }),
    response(expectedVillage, 302),
    { status: 200, body: '{' },
  ]) {
    assert.equal(matchesVillageDetail(invalidResponse, readFixture), false);
  }
});

test('write requires both opt-in assertions and a well-formed bearer string', () => {
  const token = 'synthetic-secret-bearer-token-not-for-logs';
  const partial = {
    ...base(),
    PERF_MODE: 'write',
    PERF_WRITE_BEARER: token,
  };
  rejects(partial);
  rejects({ ...partial, PERF_WRITES_APPROVED: 'yes' });
  rejects({
    ...partial,
    PERF_WRITES_APPROVED: 'yes',
    PERF_UNDERSTAND_MUTATIONS: 'yes',
    PERF_WRITE_BEARER: 'bad token with spaces',
  });
  const enabled = validatePerformanceEnv({
    ...partial,
    PERF_WRITES_APPROVED: 'yes',
    PERF_UNDERSTAND_MUTATIONS: 'yes',
  });
  assert.equal(enabled.token, token);
});

test('rejected configuration errors omit the bearer and other sensitive environment values', () => {
  const bearer = 'fixture-sensitive-bearer-value';
  const dbPassword = 'fixture-sensitive-db-password';
  const proxyPassword = 'fixture-sensitive-proxy-password';
  const urlPassword = 'fixture-sensitive-target-password';
  const write = {
    ...base(),
    PERF_MODE: 'write',
    PERF_WRITES_APPROVED: 'yes',
    PERF_UNDERSTAND_MUTATIONS: 'yes',
    PERF_WRITE_BEARER: bearer,
    DB_PASSWORD: dbPassword,
  };
  for (const overrides of [
    { PERF_UNDERSTAND_MUTATIONS: undefined },
    { PERF_WRITE_BEARER: `${bearer} invalid` },
    { HTTP_PROXY: `http://fixture:${proxyPassword}@127.0.0.1:8080` },
    { PERF_BASE_URL: `http://fixture:${urlPassword}@127.0.0.1:3000` },
  ]) {
    assert.throws(
      () => validatePerformanceEnv({ ...write, ...overrides }),
      (error) => {
        assert.ok(error instanceof Error);
        const details = inspect(error, { showHidden: true, depth: null });
        for (const value of [bearer, dbPassword, proxyPassword, urlPassword]) {
          assert.equal(
            details.includes(value),
            false,
            'rejection exposed a sensitive environment value',
          );
        }
        return (
          error.message ===
          'PERF-01 guard rejected configuration. See perf/k6/README.md.'
        );
      },
    );
  }
});

test('write payload is synthetic, unique per VU/iteration and contains no actor or source data', () => {
  const first = syntheticVillagePayload('local2026', 1, 0);
  const other = syntheticVillagePayload('local2026', 1, 1);
  assert.notEqual(first.names[0].text, other.names[0].text);
  assert.deepEqual(first.names[0].roles, ['current-common']);
  assert.equal(first.identityContext.status, 'resolved');
  assert.equal(first.geography.proximity.state, 'unknown');
  assert.equal(first.geography.administrativeAffiliation.state, 'unknown');
  assert.equal(first.actorId, undefined);
  assert.equal(first.principalId, undefined);
  assert.equal(first.sourceId, undefined);
  assert.throws(() => syntheticVillagePayload('../secret', 1, 0));
  assert.throws(() => syntheticVillagePayload('local2026', 4, 0));
});
