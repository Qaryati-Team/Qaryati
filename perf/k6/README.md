# PERF-01 — local, synthetic-only k6 harness

**Implementation status:** scripts and non-network configuration tests only. **No actual k6 measurements or performance optimization are claimed.** This is a bounded implementation of the E13-selected k6 evaluation tool for NFR-016 / CON-009 / [Member 4 Issue #29](https://github.com/Qaryati-Team/Qaryati/issues/29).

## Available modes and safe target

- `smoke`: current implemented `GET /api/v1/health`. Useful for validating k6 wiring; **not** a substitute for the required read-heavy workload.
- `read`: future `GET /api/v1/villages?limit=10` and `GET /api/v1/villages/{villageId}/population-observations`. **The current Village list route exists but rejects query controls such as `limit=10` and fails closed without approved public authority; Population history is not exposed.** This mode requires explicit acknowledgement that both routes, an eligible synthetic Village and U02-approved public field projections actually exist. Without both approved workload routes and the required authority it must not run. The present fail-closed GET route is not a usable read benchmark.
- `write`: implemented `POST /api/v1/villages`, with a synthetically scoped Contributor bearer obtained out of band from an authorized *test-only* session. Makes persistent synthetic rows and the required `VillageCreated` audit rows. **Never use live/production credentials.** The script cannot issue authorization or create a valid grant itself.

All modes require `PERF_RUN_OPT_IN=yes`, `PERF_SYNTHETIC_ONLY=yes`, `PERF_RUN_ID`, `PERF_BASE_URL` (strict loopback HTTP host `localhost` or `127.0.0.1`, no path), and `PERF_DB_NAME` matching a `*_test` suffix. A script-side DB name is merely an **operator assertion**: separately prove the targeted application actually uses that isolated `_test` database before running. The harness limits execution to **1–3 VUs** and **5–30 seconds**, with a half-second think time. It does not target third-party APIs. **Redirects are disabled globally and explicitly per request**: 3xx responses are failed checks rather than followed, including authenticated writes. Standard HTTP(S)/ALL_PROXY variables (upper/lowercase) must be absent or empty because proxy routing can defeat loopback-only assumptions; use an isolated no-proxy k6 process. These guards do not replace firewall/network isolation.

### Reproducible local smoke example (PowerShell, repository root)

Install k6 from [Grafana's documented installation methods](https://grafana.com/docs/k6/latest/set-up/install-k6/) on the machine running the isolated application, and confirm `k6 version`. In a PowerShell terminal in the **Qaryati repository root**:

```powershell
$env:PERF_RUN_OPT_IN = 'yes'
$env:PERF_SYNTHETIC_ONLY = 'yes'
$env:PERF_MODE = 'smoke'
$env:PERF_BASE_URL = 'http://127.0.0.1:3000'
$env:PERF_DB_NAME = 'qaryati_ci_test'
$env:PERF_RUN_ID = 'baseline01'
$env:PERF_VUS = '1'
$env:PERF_SECONDS = '10'
k6 run --summary-export=perf-before.json perf/k6/run.js
```

This is an **illustrative command**, not evidence of execution. The database name is the operator's actual preverified local setup, not a hardcoded guarantee. k6's summary-export JSON should stay out of Git (may include environment or test information).

Keep the **read** mode disabled on the current baseline. For the deferred **read** mode, supply `PERF_MODE=read`, `PERF_READ_VILLAGE_ID`, `PERF_PUBLIC_READ_APPROVED=yes` and `PERF_READ_ROUTES_IMPLEMENTED=yes` only once the actual route implementation and U02 classification/rights decisions have been verified. Until then, leave read mode disabled.

For **write** mode, also set `PERF_WRITES_APPROVED=yes`, `PERF_UNDERSTAND_MUTATIONS=yes`, and `PERF_WRITE_BEARER` in a private process environment **without writing it to source files, CLI command arguments or captured logs**. Use a genuine test-scoped synthetic grant; this suite cannot generate one. Confirm the disposable test DB was freshly seeded and is cleaned/recreated before comparing later baseline runs.

## What to capture in an eventual performance report

Record the exact tested commit, k6 and Node/runtime versions, OS/CPU/RAM/container limits, application and PostgreSQL versions, dataset/seed and Village count, actual VUs and duration, same read/write requests, warm/cold cache and run order, approved U01/U02/U04 scope, sampled query plans, DB timings and CPU/memory. Use at least three comparable baseline runs and retests, with the **same environment/fixture and correct application behavior**.

k6 reports request mean and p95 via `http_req_duration` and `perf_operation_ms{operation:...}`, RPS via `http_reqs`, successfully completed operations via `perf_successful_operations`, and errors via `http_req_failed`, `checks` and `perf_unexpected_error`. Correctness-only thresholds reject check failures; **no performance SLA/p95 ceiling has been approved or silently added**.

Follow the approved M7 protocol: baseline, identify bottleneck using actual traces/`EXPLAIN`/resource evidence, make one reviewed optimization, and rerun identical workload plus correctness/security regressions. Do not mark PERF-01 fully complete from smoke tests, fabricated throughput/latencies or unavailable read routes.

Documentation: [k6 metrics](https://grafana.com/docs/k6/latest/using-k6/metrics/reference/), [thresholds](https://grafana.com/docs/k6/latest/using-k6/thresholds/), [constant VUs](https://grafana.com/docs/k6/latest/using-k6/scenarios/executors/constant-vus/).

## Safety/non-claims

- Testing guardrails are in `config.mjs`; failure throws **before any network request** without logging secrets.
- The local DB-name marker is solely an operator assertion and does **not** check the running server's actual DB or test-schema isolation. Verify the application's runtime DB connection/host and allowed disposable dataset out of band before execution; no database is created or modified by installing this suite.
- `run.js` is not invoked by Jest or CI. Node's `--test` validates pure guards, and `--check` validates syntax. Both are fully offline and are **not** k6 executions. The redirect regression is a source/configuration guard, not a live server 302 integration measurement.
- Read behavior requires real U02-classified/approved public projection. No production bearer, real historical fact, personal data, externally sourced records, public endpoint or data publication is authorized by these scripts.
