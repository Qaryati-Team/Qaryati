import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';
import { syntheticVillagePayload, validatePerformanceEnv } from './config.mjs';

// A missing guard aborts during k6 init before any HTTP request is sent.
const cfg = validatePerformanceEnv(__ENV);

const operationDuration = new Trend('perf_operation_ms', true);
const successfulOperations = new Counter('perf_successful_operations');
const unexpectedErrors = new Rate('perf_unexpected_error');

export const options = {
  scenarios: {
    approved_local_synthetic: {
      executor: 'constant-vus',
      vus: cfg.vus,
      duration: `${cfg.seconds}s`,
      gracefulStop: '3s',
    },
  },
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'max'],
  // Correctness-only guardrails. No unapproved latency/throughput SLO.
  thresholds: {
    checks: ['rate>0.999'],
    perf_unexpected_error: ['rate<0.001'],
  },
  // Defense in depth: no k6 redirect may escape the loopback allowlist.
  maxRedirects: 0,
  discardResponseBodies: false,
};

function record(response, operation, accepted, label) {
  const safeResponse = response || { status: 0, timings: {} };
  const ok = accepted(safeResponse);
  check(safeResponse, {
    [label]: () => ok,
  });
  if (safeResponse.timings && Number.isFinite(safeResponse.timings.duration)) {
    operationDuration.add(safeResponse.timings.duration, { operation });
  }
  unexpectedErrors.add(!ok, { operation });
  if (ok) successfulOperations.add(1, { operation });
  return ok;
}

function checkHealth() {
  const response = http.get(`${cfg.baseUrl}/api/v1/health`, {
    tags: { name: 'GET /api/v1/health', operation: 'health' },
    timeout: '3s',
    redirects: 0,
  });
  record(
    response,
    'health',
    (r) => r.status === 200,
    'health returns HTTP 200',
  );
}

function checkRead() {
  // Future workload: the current Village list rejects query controls and
  // Population history is not exposed. Keep read disabled until both are
  // implemented with approved synthetic public projections.
  const search = http.get(`${cfg.baseUrl}/api/v1/villages?limit=10`, {
    tags: { name: 'GET /api/v1/villages', operation: 'read_search' },
    timeout: '3s',
    redirects: 0,
  });
  record(
    search,
    'read_search',
    (r) => r.status === 200,
    'approved village discovery returns HTTP 200',
  );

  const history = http.get(
    `${cfg.baseUrl}/api/v1/villages/${encodeURIComponent(cfg.villageId)}/population-observations`,
    {
      tags: {
        name: 'GET /api/v1/villages/:id/population-observations',
        operation: 'read_population',
      },
      timeout: '3s',
      redirects: 0,
    },
  );
  record(
    history,
    'read_population',
    (r) => r.status === 200,
    'approved population history returns HTTP 200',
  );
}

function checkWrite() {
  // The harness checks opt-in assertions and bearer string format only.
  // Operators must independently verify credential identity, scope, validity,
  // and test-only authorization before enabling writes.
  const payload = syntheticVillagePayload(cfg.runId, __VU, __ITER);
  const response = http.post(
    `${cfg.baseUrl}/api/v1/villages`,
    JSON.stringify(payload),
    {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.token}`,
      },
      tags: {
        name: 'POST /api/v1/villages',
        operation: 'write_village',
      },
      timeout: '5s',
      redirects: 0,
    },
  );
  record(
    response,
    'write_village',
    (r) => {
      if (r.status !== 201) return false;
      try {
        const receipt = JSON.parse(r.body);
        return (
          receipt &&
          typeof receipt.villageId === 'string' &&
          receipt.villageId.length > 0
        );
      } catch {
        return false;
      }
    },
    'approved synthetic village write returns a receipt',
  );
}

export default function () {
  if (cfg.mode === 'smoke') checkHealth();
  if (cfg.mode === 'read') checkRead();
  if (cfg.mode === 'write') checkWrite();
  sleep(0.5);
}
