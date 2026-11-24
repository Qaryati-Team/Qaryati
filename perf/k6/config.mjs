/**
 * PERF-01 fail-closed local-only harness configuration.
 * Pure ES module: usable by k6 and Node's built-in test runner.
 * The DB name is an operator assertion, NOT verification of server config.
 */
const LOCAL_TARGET = /^http:\/\/(127\.0\.0\.1|localhost):([1-9][0-9]{1,4})$/;
const TEST_DATABASE = /^[a-z][a-z0-9_]*_test$/;
const RUN_ID = /^[a-zA-Z0-9_-]{6,24}$/;
const READ_VILLAGE_ID = new RegExp('^[a-zA-Z0-9:._/-]{1,120}$');

function reject() {
  // Never include environment values here: a bearer token may be present.
  throw new Error('PERF-01 guard rejected configuration. See perf/k6/README.md.');
}

function boundedInteger(raw, defaultValue, min, max) {
  const value = raw === undefined ? String(defaultValue) : raw;
  if (
    typeof value !== 'string' ||
    !/^(0|[1-9][0-9]*)$/.test(value) ||
    !Number.isSafeInteger(Number(value)) ||
    Number(value) < min ||
    Number(value) > max
  ) {
    reject();
  }
  return Number(value);
}

export function validatePerformanceEnv(env) {
  if (!env || typeof env !== 'object') reject();
  if (
    env.PERF_RUN_OPT_IN !== 'yes' ||
    env.PERF_SYNTHETIC_ONLY !== 'yes' ||
    !['smoke', 'read', 'write'].includes(env.PERF_MODE)
  ) {
    reject();
  }

  const match =
    typeof env.PERF_BASE_URL === 'string'
      ? LOCAL_TARGET.exec(env.PERF_BASE_URL)
      : null;
  if (!match || Number(match[2]) > 65535) reject();
  if (!TEST_DATABASE.test(env.PERF_DB_NAME ?? '')) reject();
  if (!RUN_ID.test(env.PERF_RUN_ID ?? '')) reject();

  const mode = env.PERF_MODE;
  const config = {
    mode,
    baseUrl: env.PERF_BASE_URL,
    dbNameAssertion: env.PERF_DB_NAME,
    runId: env.PERF_RUN_ID,
    vus: boundedInteger(env.PERF_VUS, 1, 1, 3),
    seconds: boundedInteger(env.PERF_SECONDS, 10, 5, 30),
  };

  if (mode === 'read') {
    if (
      env.PERF_PUBLIC_READ_APPROVED !== 'yes' ||
      env.PERF_READ_ROUTES_IMPLEMENTED !== 'yes' ||
      typeof env.PERF_READ_VILLAGE_ID !== 'string' ||
      !READ_VILLAGE_ID.test(env.PERF_READ_VILLAGE_ID)
    ) {
      reject();
    }
    return Object.freeze({
      ...config,
      villageId: env.PERF_READ_VILLAGE_ID,
    });
  }

  if (mode === 'write') {
    if (
      env.PERF_WRITES_APPROVED !== 'yes' ||
      env.PERF_UNDERSTAND_MUTATIONS !== 'yes' ||
      typeof env.PERF_WRITE_BEARER !== 'string' ||
      !/^[^\s\r\n]{16,4096}$/.test(env.PERF_WRITE_BEARER)
    ) {
      reject();
    }
    return Object.freeze({
      ...config,
      token: env.PERF_WRITE_BEARER,
    });
  }

  return Object.freeze(config);
}

export function syntheticVillagePayload(runId, vu, iteration) {
  if (
    typeof runId !== 'string' ||
    !RUN_ID.test(runId) ||
    !Number.isSafeInteger(vu) ||
    vu < 1 ||
    vu > 3 ||
    !Number.isSafeInteger(iteration) ||
    iteration < 0
  ) {
    reject();
  }
  return {
    names: [
      {
        text: `Synthetic PERF ${runId} VU${vu} iteration${iteration}`,
        roles: ['current-common'],
      },
    ],
    identityContext: {
      status: 'resolved',
      facts: [
        {
          kind: 'place',
          description: 'Synthetic local performance test context',
        },
      ],
    },
    geography: {
      administrativeAffiliation: { state: 'unknown' },
      proximity: { state: 'unknown' },
    },
    changeReason: 'Synthetic PERF-01 authorized local write',
  };
}
);

function reject() {
  // Never include environment values here: a bearer token may be present.
  throw new Error('PERF-01 guard rejected configuration. See perf/k6/README.md.');
}

function boundedInteger(raw, defaultValue, min, max) {
  const value = raw === undefined ? String(defaultValue) : raw;
  if (
    typeof value !== 'string' ||
    !/^(0|[1-9][0-9]*)$/.test(value) ||
    !Number.isSafeInteger(Number(value)) ||
    Number(value) < min ||
    Number(value) > max
  ) {
    reject();
  }
  return Number(value);
}

export function validatePerformanceEnv(env) {
  if (!env || typeof env !== 'object') reject();
  if (
    env.PERF_RUN_OPT_IN !== 'yes' ||
    env.PERF_SYNTHETIC_ONLY !== 'yes' ||
    !['smoke', 'read', 'write'].includes(env.PERF_MODE)
  ) {
    reject();
  }

  const match =
    typeof env.PERF_BASE_URL === 'string'
      ? LOCAL_TARGET.exec(env.PERF_BASE_URL)
      : null;
  if (!match || Number(match[2]) > 65535) reject();
  if (!TEST_DATABASE.test(env.PERF_DB_NAME ?? '')) reject();
  if (!RUN_ID.test(env.PERF_RUN_ID ?? '')) reject();

  const mode = env.PERF_MODE;
  const config = {
    mode,
    baseUrl: env.PERF_BASE_URL,
    dbNameAssertion: env.PERF_DB_NAME,
    runId: env.PERF_RUN_ID,
    vus: boundedInteger(env.PERF_VUS, 1, 1, 3),
    seconds: boundedInteger(env.PERF_SECONDS, 10, 5, 30),
  };

  if (mode === 'read') {
    if (
      env.PERF_PUBLIC_READ_APPROVED !== 'yes' ||
      env.PERF_READ_ROUTES_IMPLEMENTED !== 'yes' ||
      typeof env.PERF_READ_VILLAGE_ID !== 'string' ||
      !READ_VILLAGE_ID.test(env.PERF_READ_VILLAGE_ID)
    ) {
      reject();
    }
    return Object.freeze({
      ...config,
      villageId: env.PERF_READ_VILLAGE_ID,
    });
  }

  if (mode === 'write') {
    if (
      env.PERF_WRITES_APPROVED !== 'yes' ||
      env.PERF_UNDERSTAND_MUTATIONS !== 'yes' ||
      typeof env.PERF_WRITE_BEARER !== 'string' ||
      !/^[^\s\r\n]{16,4096}$/.test(env.PERF_WRITE_BEARER)
    ) {
      reject();
    }
    return Object.freeze({
      ...config,
      token: env.PERF_WRITE_BEARER,
    });
  }

  return Object.freeze(config);
}

export function syntheticVillagePayload(runId, vu, iteration) {
  if (
    typeof runId !== 'string' ||
    !RUN_ID.test(runId) ||
    !Number.isSafeInteger(vu) ||
    vu < 1 ||
    vu > 3 ||
    !Number.isSafeInteger(iteration) ||
    iteration < 0
  ) {
    reject();
  }
  return {
    names: [
      {
        text: `Synthetic PERF ${runId} VU${vu} iteration${iteration}`,
        roles: ['current-common'],
      },
    ],
    identityContext: {
      status: 'resolved',
      facts: [
        {
          kind: 'place',
          description: 'Synthetic local performance test context',
        },
      ],
    },
    geography: {
      administrativeAffiliation: { state: 'unknown' },
      proximity: { state: 'unknown' },
    },
    changeReason: 'Synthetic PERF-01 authorized local write',
  };
}
