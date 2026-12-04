# PERF-01 Village benchmark evidence

Three baseline and three post-change trials for each of the approved read and write workloads ran against the actual Village HTTP endpoints and PostgreSQL. All 12 trials passed the k6 correctness thresholds. [Issue #29](https://github.com/Qaryati-Team/Qaryati/issues/29)

**Interpretation limit:** this is a historical local synthetic benchmark for the exact code commits and fixture listed below, not a measurement of current `main` (`ed2a74436859e98cf55d91f480b3c34090f8fc09`) or a production deployment. The read workload used a test-only visibility fixture; Nominatim was disabled. Preserve the mixed write results and do not claim every workload improved.

## Environment and workload

- Measured 2026-12-02 on Fedora Linux 44 x86-64 with an Intel Core i7-7500U (2 cores, 4 logical CPUs), Node.js 24.18.0, npm 11.16.0, PostgreSQL 18.6 and k6 1.8.1 (`73b044f9f9`).
- Tested harness and API checkout `6da9fd26ecc8a9d62f6d152957b59278d36705b1` for the baseline and `5800ae9e2598ad5b9d11521f724a856a93cc9a79` after the change, based on approved `main` `54606b453d5a6d37eb24300c929b33ef204d024a`. The merged #133 harness is at `8325737b49ae88c96f2d2fe0b6797640b85f0d5a`.
- API and database used a private namespace with loopback as its sole interface, clean process environments, and `VILLAGE_NOMINATIM_ENABLED=false`. The Nest application module used the test-only Village read fixture and all seven registered migrations. PostgreSQL had a fresh cluster, a dedicated restricted application role and seven synthetic Villages. The readiness query matched the API process’s established socket to `qaryati_perf_read_ec4d3b8a45_test`. Both processes stopped and the temporary cluster was removed after the trials.
- Each cluster used UTF-8 with no locale, PostgreSQL’s local default settings plus `pg_stat_statements.track_planning=on`, and the application’s five-connection pool and 3-second statement timeout.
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

## Approved optimization

A separate 15-second profile on the tested revision captured the six PostgreSQL client calls for each of 174 successful requests (87 list and 87 detail). The API averaged 12.10 ms from HTTP request dispatch to response finish. The client spent 9.72 ms per request awaiting PostgreSQL commands, including 2.15 ms (17.8% of API time) on the two separate `SET TRANSACTION` calls. These timings include local transport and scheduling. Across the three uninstrumented trials, PostgreSQL executed each setting in roughly 0.01–0.02 ms per call, so the application-side delay substantially exceeded SQL execution time.

On December 2, the owner approved combining the isolation and access modes into `SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY` as the first command in TypeORM’s transaction callback. PostgreSQL recorded one combined statement per request and five serial commands per read, down from six. The callback retains TypeORM commit and rollback and one read-only repeatable-read snapshot for visibility and projection. [PostgreSQL SET TRANSACTION](https://www.postgresql.org/docs/18/sql-set-transaction.html)

## Post-change reads

The three post-change trials used the original warm-up, VUs, durations and settings in a fresh local cluster with the same fixture. The API readiness query matched its socket to `qaryati_perf_read_7673a02d6b_test`.

| Trial | Operation | Average (ms) | p95 (ms) | Requests/s | Error rate | Successful |
| ----- | --------- | -----------: | -------: | ---------: | ---------: | ---------: |
| 1     | List      |       12.591 |   23.338 |      5.648 |         0% |        172 |
| 1     | Detail    |       11.713 |   24.106 |      5.648 |         0% |        172 |
| 1     | Combined  |       12.152 |   23.756 |     11.296 |         0% |        344 |
| 2     | List      |       10.849 |   19.642 |      5.724 |         0% |        174 |
| 2     | Detail    |       10.402 |   18.547 |      5.724 |         0% |        174 |
| 2     | Combined  |       10.626 |   19.348 |     11.448 |         0% |        348 |
| 3     | List      |       11.856 |   19.655 |      5.656 |         0% |        172 |
| 3     | Detail    |       12.021 |   19.415 |      5.656 |         0% |        172 |
| 3     | Combined  |       11.938 |   19.863 |     11.312 |         0% |        344 |

| Pooled metric         |  Baseline | Post-change |     Observed change |
| --------------------- | --------: | ----------: | ------------------: |
| Average latency       | 12.213 ms |   11.568 ms |               −5.3% |
| p95 latency           | 23.314 ms |   21.008 ms |               −9.9% |
| Requests/s            |    11.395 |      11.352 |               −0.4% |
| Error rate            |        0% |          0% | 0 percentage points |
| Successful operations |     1,032 |       1,036 |                  +4 |

The pooled p95 uses the individual tagged latency samples. Pooled throughput divides requests by the sum of the three elapsed k6 durations in each phase. Throughput stayed near the three-VU workload’s pacing limit. Shared-host timing and sequential phases limit causal attribution of the latency difference. The reduction in database commands is directly measured.

Post-change, the list used a hash right semi join with a 25 kB in-memory sort (0.452 ms execution in the sampled plan). Detail used a nested loop semi join (0.064 ms). Both visibility queries used sequential scans over seven rows. No shared-block reads or temp blocks were reported for measured queries. API CPU seconds for trials 1–3 were 3.78/1.87/2.30, PostgreSQL 0.95/1.00/1.02, and k6 1.30/1.23/1.23. API end-of-trial RSS was 373–387 MiB and peak k6 RSS 41.5–43.0 MiB. All 1,036 checks passed, database fingerprints and counts matched their starting values after every trial, and the API and disposable cluster shut down and were removed.

## Write environment and trial settings

The operator confirmed the six databases in loopback-only PostgreSQL cluster `7714619793878493082` and authorized both write opt-ins after preflight. The databases `qaryati_perf_write_c4f0c34162_{before1,before2,before3,after1,after2,after3}_test` (OIDs 16712, 16721, 16730, 16739, 16748 and 16757, respectively) were cloned from one freshly migrated synthetic fixture. Each started with zero Villages and Audit rows and exactly one synthetic principal, session and authority.

On each database, the verifier used the persisted test-only session with the actual authentication and Create Village policy. It verified Contributor / Create Village Information / W / Village Information, creation scope `synthetic-http-scope`, and live session and authority expiration. The API’s socket matched its PostgreSQL readiness session before every trial. Nominatim was disabled. The bearer was read from a private file into the k6 process environment. Both existing write opt-ins were enabled for the six approved trials.

Each trial started the compiled application on the matching revision and used one fresh database, three constant VUs, 30 seconds, a 3-second graceful stop, one POST per iteration and a 0.5-second pause. The health probe and socket verification preceded each run. Each trial used its own run ID. The first three trials used the baseline revision, and the next three used the optimized revision.

| Phase       | Trial | Average (ms) | p95 (ms) | Requests/s | Error rate | Successful |
| ----------- | ----- | -----------: | -------: | ---------: | ---------: | ---------: |
| Baseline    | 1     |       57.356 |  128.044 |      5.358 |         0% |        162 |
| Baseline    | 2     |       36.529 |   83.393 |      5.542 |         0% |        169 |
| Baseline    | 3     |       71.263 |  117.695 |      5.236 |         0% |        159 |
| Post-change | 1     |       63.759 |   95.423 |      5.306 |         0% |        162 |
| Post-change | 2     |       73.870 |  112.876 |      5.212 |         0% |        159 |
| Post-change | 3     |       73.897 |   99.575 |      5.212 |         0% |        159 |

| Pooled write metric   |   Baseline | Post-change |     Observed change |
| --------------------- | ---------: | ----------: | ------------------: |
| Average latency       |  54.685 ms |   70.466 ms |              +28.9% |
| p95 latency           | 110.979 ms |  105.622 ms |               −4.8% |
| Requests/s            |      5.379 |       5.243 |               −2.5% |
| Error rate            |         0% |          0% | 0 percentage points |
| Successful operations |        490 |         480 |                 −10 |

All 970 accepted POSTs matched their exact k6 run, VU and iteration names, and 970 distinct Village IDs. Every Village had the expected revision, name role, identity context and geography and exactly one `VillageCreated` event. Each event referenced the same Village, named the verified principal as actor, carried the expected reason, and had a database timestamp inside that trial’s window. Counts confirmed zero missing or extra Villages or events. The principal, authority and session fingerprints matched before and after every trial. Teardown verified that the API and PostgreSQL stopped and the temporary cluster and test credential were removed.

PostgreSQL recorded 24 application SQL calls per accepted write in every trial, with zero shared-block reads and zero temporary blocks. `SET CONSTRAINTS ALL IMMEDIATE` had the largest execution time, averaging 3.15–5.73 ms per baseline call and 5.52–6.44 ms per post-change call. Post-trial `EXPLAIN (ANALYZE, BUFFERS, SETTINGS)` showed sequential scans for the one-row authority lookup and the sampled Village target lookup. The sampled Audit lookup used the Village-time index in two trials and a sequential scan in four, taking 0.026–0.068 ms.

API CPU rose from 3.12–4.16 seconds per baseline trial to 3.89–4.44 seconds per post-change trial. PostgreSQL CPU rose from 1.63–2.95 to 2.74–3.21 seconds. API end-of-trial RSS stayed at 160–162 MiB and peak k6 RSS at 39–41 MiB. The POST handler and its SQL sequence are identical in both revisions. These sequential runs on one shared host show a higher write mean alongside a lower write p95. The cause of the write latency difference remains undetermined.

## Validation

- Node harness checks passed 11/11. The full Jest suite passed 1,942/1,942 across 54 suites in the loopback-only namespace. An initial sandboxed attempt was blocked by local socket and child-process permissions.
- The live PostgreSQL Village read and protected HTTP suites passed 35/35 on `3c60b80baff0f75ed43bd23c6d96de7a01637e38`, including actual transaction mode checks, concurrent visibility, and atomic `VillageCreated` persistence.
- Typecheck, production build, lint, formatting and Git whitespace checks passed.

## FINAL-01 coursework read check

On December 4, 2026, k6 1.8.1 measured the isolated Docker coursework runtime
at `44a43eebbceaa225ef57c7cf1cd6b1c8559ccce0` on Linux x86-64 with
Node 24 and PostgreSQL 18.7. Two constant VUs ran one 15-second trial after a
five-second warm-up. Each iteration requested
`GET /api/v1/villages?q=orch&name=Demo%20Orchard&sort=-name&limit=1` and
`GET /api/v1/villages/final01-demo-orchard`, in that order, then slept for
0.5 seconds. The existing `read-response.mjs` checks verified the eligible
Village and exact projected fields in both responses. Redirects and Nominatim
were disabled. Persisted domain and Audit snapshots matched before and after.

| Requests and checks | Average latency | p95 latency | Requests/s | Error rate |
| ---: | ---: | ---: | ---: | ---: |
| 120/120 | 7.46 ms | 13.19 ms | 7.73 | 0% |

The two eligible fixtures and pacing limit what this short trial can show.
The historical unfiltered read workload measured a reduction from six to five
database commands per request after combining transaction settings. The short
FINAL-01 query trial uses different data, query parameters and concurrency,
so its latency cannot establish a before/after improvement. This integration
leaves the Village create handler and its Audit write path intact. The
historical authenticated write measurements and their mixed results above
remain the write evidence. No capacity claim follows from either workload.
