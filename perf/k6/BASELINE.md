# PERF-01 Village benchmark evidence

Three measured read trials ran against the actual Village HTTP endpoints and PostgreSQL. Write baseline and benchmark Audit evidence await the human operator’s verification of the disposable cluster and exact Contributor session. [Issue #29](https://github.com/Qaryati-Team/Qaryati/issues/29)

## Environment and workload

- Measured 2026-12-02 on Fedora Linux 44 x86-64 with an Intel Core i7-7500U (2 cores, 4 logical CPUs), Node.js 24.18.0, npm 11.16.0, PostgreSQL 18.6 and k6 1.8.1 (`73b044f9f9`).
- Tested harness and API checkout `6da9fd26ecc8a9d62f6d152957b59278d36705b1`, based on approved `main` `54606b453d5a6d37eb24300c929b33ef204d024a`. The merged #133 harness is at `8325737b49ae88c96f2d2fe0b6797640b85f0d5a`.
- API and database used a private namespace with loopback as its sole interface, clean process environments, and `VILLAGE_NOMINATIM_ENABLED=false`. The Nest application module used the test-only Village read fixture and all seven registered migrations. PostgreSQL had a fresh cluster, a dedicated restricted application role and seven synthetic Villages. The readiness query matched the API process’s established socket to `qaryati_perf_read_ec4d3b8a45_test`. Both processes stopped and the temporary cluster was removed after the trials.
- The list and detail calls ran in sequence per iteration, with no query options and one 0.5-second pause per iteration. A 5-second warm-up preceded three 30-second trials with three constant VUs, a 3-second graceful stop, and the same API, database contents and pool settings. Warm-up samples are excluded. Raw k6 operation tags provide per-endpoint latency and success counts. Per-endpoint rates use the elapsed duration reported by k6 for the corresponding trial.

## Read baseline

| Trial | Operation | Average (ms) | p95 (ms) | Requests/s | Error rate | Successful |
| ----- | --------- | -----------: | -------: | ---------: | ---------: | ---------: |
| 1     | List      |       12.992 |   24.422 |      5.694 |         0% |        171 |
| 1     | Detail    |       11.851 |   25.803 |      5.694 |         0% |        171 |
| 1     | Combined  |       12.421 |   25.243 |     11.388 |         0% |        342 |
| 2     | List      |       12.227 |   22.357 |      5.706 |         0% |        174 |
| 2     | Detail    |       11.429 |   23.760 |      5.706 |         0% |        174 |
| 2     | Combined  |       11.828 |   23.144 |     11.412 |         0% |        348 |
| 3     | List      |       13.108 |   21.611 |      5.692 |         0% |        171 |
| 3     | Detail    |       11.682 |   21.857 |      5.692 |         0% |        171 |
| 3     | Combined  |       12.395 |   21.883 |     11.384 |         0% |        342 |

All 1,032 requests passed both HTTP and workload checks. The preflight list returned only `eligible-a` and `eligible-b`, each named `Synthetic Shared Name`. The detail returned the exact `eligible-a` projection. Each trial preserved the SHA-256 of the public-schema data dump. Counts stayed at seven Villages, seven classification decisions, zero principals and zero `VillageCreated` events.

## PostgreSQL plans and resources

`EXPLAIN (ANALYZE, BUFFERS, SETTINGS)` ran separately after the trials with the same fixture and query shapes, inside a read-only repeatable-read transaction. Times are from those EXPLAIN samples.

| Query             | Plan and actual rows                                  | Planning (ms) | Execution (ms) |
| ----------------- | ----------------------------------------------------- | ------------: | -------------: |
| List visibility   | Sequential scan, 7 rows                               |         0.217 |          0.037 |
| List projection   | Hash right semi join and 25 kB in-memory sort, 2 rows |         0.817 |          0.263 |
| Detail visibility | Filtered sequential scan, 1 row                       |         0.039 |          0.015 |
| Detail projection | Nested loop semi join, 1 row                          |         0.281 |          0.088 |

The three runs’ `pg_stat_statements` snapshots recorded shared buffer hits with zero shared-block reads and zero temporary blocks for the read statements. Projection planning averaged 1.28–1.39 ms per list and 1.00–1.18 ms per detail. Each read sent six serial database commands, including two separate `SET TRANSACTION` calls for isolation and read-only mode.

Linux process CPU time for trials 1–3 was 3.19/1.80/1.43 seconds for the API, 0.98/1.03/1.08 seconds across PostgreSQL processes, and 0.96/0.99/1.05 seconds for k6. API end-of-trial RSS was 367–380 MiB, including the test TypeScript loader. Peak k6 RSS was 43.0–43.4 MiB. The shared host, seven-row fixture and paced three-VU load make this a local latency baseline. Database scaling and maximum throughput remain unmeasured.

## Optimization for owner review

A separate 15-second profile on the tested revision captured the six PostgreSQL client calls for each of 174 successful requests (87 list and 87 detail). The API averaged 12.10 ms from HTTP request dispatch to response finish. The client spent 9.72 ms per request awaiting PostgreSQL commands, including 2.15 ms (17.8% of API time) on the two separate `SET TRANSACTION` calls. These timings include local transport and scheduling. Across the three uninstrumented trials, PostgreSQL executed each setting in roughly 0.01–0.02 ms per call, so the application-side delay substantially exceeded SQL execution time.

**Proposed change.** Use TypeORM’s transaction callback and issue `SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY` as its first command. Combining the settings removes one synchronous PostgreSQL round trip per list or detail request, reducing six commands to five. The callback retains TypeORM commit and rollback, the read-only guarantee, and a single repeatable-read snapshot for visibility and projection. After owner approval, validate those properties in PostgreSQL and rerun the snapshot and fail-closed regressions before repeating the business workloads. [PostgreSQL SET TRANSACTION](https://www.postgresql.org/docs/18/sql-set-transaction.html)

## Validation and remaining evidence

- Node harness checks passed 11/11. The full Jest suite passed 1,942/1,942 across 54 suites in the loopback-only namespace. An initial sandboxed attempt was blocked by local socket and child-process permissions.
- The live PostgreSQL Village read regression passed 7/7, including exact same-name identity, disclosure rules, repeatable-read visibility and sanitized failures.
- Typecheck, production build, lint, formatting and Git whitespace checks passed.
- Write trial metrics and per-write `VillageCreated` reconciliation are pending. The operator must independently verify the fresh write cluster and actual test-only session’s exact W scope, synthetic-only data and credentials, disabled Nominatim and both opt-ins.
- A before/after comparison is pending owner approval of the measured optimization and completion of the comparable write baseline.
