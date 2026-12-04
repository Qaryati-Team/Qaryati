# Runtime implementation status and evidence

**Verified:** 2026-12-04
**Repository:** Qaryati-Team/Qaryati
**Application-code baseline:** `12da2e57c18583d1695eae9570a0dd794363e951` (merge commit for PR #174; this documentation synchronization is subsequent and does not change application code)

This document is the current implementation/runtime checkpoint. Older Phase 3 design records remain useful as decision history, but statements such as “not implemented” or “not authorized under E12” must be read in their dated historical context. Issue #27 is closed for the bounded university coursework delivery; that Project Lead decision does not claim operational readiness, public-disclosure approval, production deployment or an instructor-issued grade.

## 1. Runtime composition

The current NestJS application is a modular monolith. `AppModule` composes configuration and TypeORM infrastructure, `IdentityModule`, and `VillageIntegrationModule.register([AuditModule])`. `HealthController` is registered at the application boundary. The Village integration module registers the create, read, update, and candidate-lookup HTTP controllers.

The opt-in [FINAL-01 coursework Compose project](../development/IDENTITY_ACCESS.md#final-01-local-coursework-demo) adds synthetic session provisioning and exact Village fixture visibility over the same HTTP stack. The route table below describes the standard composition. The demo enables Village list/detail for two fictional records and supports scoped Village creation and editing. The demo implements Village search, exact name filtering, deterministic sorting and bounded pagination over the approved current/common names. The demo also serves authenticated Population History with the two fictional observations and their approved Source title. Knowledge and standalone Sources routes still need integration.

`AppModule` does **not** register a Population HTTP module, Sources, Knowledge, or Verification runtime modules. Their domain/application/persistence code and tests must not be described as operational HTTP capabilities merely because files or migrations exist.

## 2. Registered HTTP surface

| Method and path | Runtime status | Actual behavior / boundary |
|---|---|---|
| `GET /api/v1/health` | Implemented | Database-readiness health response; generic 503 on unavailable database. |
| `GET /api/v1/villages` | Registered, fail-closed | Anonymous route, but production composition has no `VILLAGE_READ_VISIBILITY` provider. `PublicEligibility` uses `UnclassifiedFields`; no record/field allowlist is supplied. The repository therefore fails closed and the controller returns 503. Valid list controls apply only after record and field eligibility. The opt-in synthetic demo supplies that eligibility. |
| `GET /api/v1/villages/{villageId}` | Registered, fail-closed | Same missing visibility adapter and unclassified-field boundary; it does not disclose Village data and returns 503 until an approved visibility composition exists. |
| `POST /api/v1/villages` | Implemented, protected | Requires a valid opaque bearer session and exact Create Village Information / W / Village Information authority with creation scope. Village creation and `VillageCreated` audit commit atomically. No token-issuance endpoint exists. |
| `PATCH /api/v1/villages/{villageId}` | Implemented, protected | Requires an authenticated, exact Village-scoped Edit Village / Geography / Economy W grant. Uses `expectedRevision`; material updates append the next revision and `VillageUpdated` audit in the same transaction. |
| `POST /api/v1/villages/candidate-lookup` | Implemented, protected, provider opt-in | Requires an authenticated principal with the exact Village-creation W authority and `publicPlaceOnly: true`. Nominatim is disabled by default. Results are unverified suggestions and are never persisted as Village data. |

### Read-route fail-closed reason

The Village read controller is registered, but `VillageIntegrationModule` only treats `VILLAGE_READ_VISIBILITY` as an optional injection. `AppModule` does not supply it. In addition, `IdentityModule` constructs `PublicEligibility` with `UnclassifiedFields`, which classifies fields as `Unknown`. This is an intentional fail-closed state, not evidence that public Village reads are ready. The current response must remain unavailable until an approved U02/D15 visibility adapter and applicable U04 rights checks are composed and tested.

### Population runtime boundary

Population domain rules, observation persistence, immutable revisions and the seven-migration application database configuration are present. The standard `AppModule` leaves Population HTTP unregistered. The opt-in coursework demo mounts the authenticated [Population History collection](api/REST_API_CONTRACT.md#25-authenticated-coursework-population-history). It reads the approved immutable revisions via their persisted heads and releases only a verified fictional Source title. The demo explicitly applies the existing protected Source and initial revision migrations. The correction implementation is now merged across PRs #171–#174: host foundation, trusted post-stage recognition, correction-specific Source-use participation, exact-revision Citation and exact-revision D11 correction Audit. These are backend/domain capabilities with isolated test evidence, not live HTTP capabilities. The POP-REV migrations `1800010000000`, `1800020000000` and `1800030000000` remain opt-in/unregistered. Issue #27 was closed on 2026-12-04 for the bounded university coursework scope; do not interpret that closeout as runtime activation or Population History API readiness.

## 3. Authentication, authorization and disclosure

- A global `AuthenticationGuard` validates opaque bearer sessions for protected Village operations.
- Village creation, update and candidate lookup each perform operation-specific authorization; authentication alone is not authorization.
- There is no public login, token issuance, refresh, principal provisioning, or operational grant-administration endpoint.
- Available positive HTTP/integration evidence uses explicitly provisioned synthetic test principals and grants. It does not establish real user provisioning or operational appointments.
- U01 real grant/appointment evidence remains unresolved. U02 field-level public disclosure approval remains unresolved. U04 real-source rights/import/republication clearance remains unresolved.
- The anonymous Village list/detail routes stay fail-closed as described above. Candidate lookup does not persist or publish provider data.

## 4. Persistence and migrations

The runtime uses PostgreSQL with TypeORM. The current entity groups are Identity, Village, Audit, and Population. `DATABASE_MIGRATIONS` registers seven migrations in order:

1. `IdentityAccess1794740000000`
2. `VillagePersistence1794750000000`
3. `VillageNameRoleIntegrity1794760000000`
4. `AuditVillageCreated1794770000000`
5. `PopulationObservationPersistence1794780000000`
6. `VillageRevision1795800000000`
7. `VillageUpdatedAudit1795810000000`

The separate POP-REV correction migration chain (`1800010000000` → `1800020000000` → `1800030000000`) is retained as opt-in/unregistered work and is not part of `DATABASE_MIGRATIONS`. It was exercised only in isolated PostgreSQL acceptance tests; it is not automatically applied by the application.

TypeORM has `synchronize: false` and `migrationsRun: false`; migrations are explicit, not applied automatically at application startup. The full proposed ERD is not the current physical schema: Sources, Knowledge/Citations, and Verification persistence are not registered in this runtime migration/entity set.

## 5. External API integration — Nominatim

The bounded Village candidate-lookup integration uses OpenStreetMap Nominatim. `VILLAGE_NOMINATIM_ENABLED` defaults to `false`; the HTTPS base URL is configurable. When enabled, the provider:

- authorizes the user before making an outbound request and sends no session, principal, internal Village ID, or audit data to the provider;
- accepts deliberate public-place queries only and returns at most five candidates marked `verification: unverified`;
- enforces a three-second timeout, one request start per second, and one in-flight request per process;
- uses a ten-minute in-memory cache capped at 128 successful lookups, including empty results;
- rejects redirects, validates responses up to 64 KiB, honors a valid `Retry-After` for provider 429 responses, and does not retry;
- returns suggestions only; it does not create a Village, save coordinates, attach a Citation, or publish data.

The single approved live INT-01 demonstration on 2026-11-30 returned HTTP 200 from Qaryati and Nominatim in 494 ms for `Burqah, Nablus`, with an empty candidate list. The eight checked Village/Audit tables remained empty before and after. This is accepted course evidence with an explicit limitation: no geographic match or coordinates were returned. It is not evidence of broad geocoding coverage, production activation, or U04 rights for importing/republishing external data. See [INT-01 evidence](INT01_LIVE_INTEGRATION_EVIDENCE.md) and the [external integration design](EXTERNAL_API_INTEGRATION_DESIGN.md).

## 6. PERF-01 k6 evidence

The detailed report is [perf/k6/BASELINE.md](../../perf/k6/BASELINE.md). It records three baseline and three post-change trials for each read and write workload (12 trials total), using local isolated PostgreSQL and synthetic fixtures. All 12 trials passed their k6 correctness thresholds.

| Workload metric | Baseline | Post-change | Observed change |
|---|---:|---:|---:|
| Read average latency | 12.213 ms | 11.568 ms | −5.3% |
| Read p95 latency | 23.314 ms | 21.008 ms | −9.9% |
| Read throughput | 11.395 req/s | 11.352 req/s | −0.4% |
| Read error rate | 0% | 0% | unchanged |
| Write average latency | 54.685 ms | 70.466 ms | +28.9% (worse) |
| Write p95 latency | 110.979 ms | 105.622 ms | −4.8% |
| Write throughput | 5.379 req/s | 5.243 req/s | −2.5% |
| Write error rate | 0% | 0% | unchanged |

The measured optimization combined the two PostgreSQL transaction-setting statements into one, reducing serial database commands per read from six to five. The read averages and p95 improved in the recorded trials. The write path's average latency worsened, p95 improved slightly, and throughput fell; the report says the cause of that write-latency difference is undetermined. Do not describe PERF-01 as an improvement across all workloads.

**Measurement limitation:** these are historical local synthetic measurements against the exact tested commits and fixture documented in `BASELINE.md`, not a benchmark of the application-code baseline reviewed at `12da2e57` or a production deployment. The read workload used a test-only visibility fixture; Nominatim was disabled. Database scaling and maximum throughput were not measured.

## 7. Local deployment and CI

`docker-compose.yml` provides a local API + PostgreSQL 18 topology. Both published host ports bind to loopback; PostgreSQL uses a named volume; the API waits for database health and exposes the health endpoint for its container check. The setup is for local development and CI, not a verified public/production deployment. There is no verified cloud deployment, public hostname, production TLS/edge configuration, or production operations runbook.

The CI workflow defines a quality job (typecheck, build, lint, formatting, Jest) and a PostgreSQL 18 integration job. Test claims must always be tied to the exact PR head/run; this documentation task did not rerun application tests or claim a new current-main CI result.

## 8. Documentation and remaining acceptance gaps

- Issue #27 is closed for the bounded university coursework delivery. The closeout and rubric evidence map are in [ISSUE_27_COURSEWORK_CLOSEOUT.md](../development/ISSUE_27_COURSEWORK_CLOSEOUT.md); the closeout does not waive runtime or governance restrictions.
- The correction path has hosted isolated PostgreSQL evidence: [run #47299108548](https://github.com/Qaryati-Team/Qaryati/actions/runs/47299108548), restricted job [#144926996937](https://github.com/Qaryati-Team/Qaryati/actions/runs/47299108548/job/144926996937), Citation 12/12 and composed D11 16/16 (28/28, zero skips). The test Source-use provider is synthetic.

- ADR-001/002/003 record accepted technical directions, not full M3/Phase 2 acceptance.
- The complete conceptual/physical ERD remains a proposal; only the current Identity/Village/Audit/Population subset is represented in runtime entities and migrations.
- The REST/OpenAPI draft describes proposed future operations as well as current routes. API-Dog was selected as the documentation tool, but an API-Dog import/workspace and full final contract acceptance are not evidenced here.
- The local Docker Compose path is implemented; production deployment remains unverified.
- PERF-01 has measured read and authenticated write evidence, but the write results are mixed and should be presented honestly.
- U01, U02, U04 and U05/formal acceptance gates remain distinct from code/test completion.
- The [FINAL-01 audit](../development/IDENTITY_ACCESS.md#final-01-dependency-audit) records the current lockfile checks and unresolved moderate findings.
- This file should be updated whenever a route is registered, a provider/permission gate changes, a migration is added, or new measured performance evidence is approved.

## References

- [Root README](../../README.md)
- [REST API contract](api/REST_API_CONTRACT.md)
- [OpenAPI draft](api/openapi-proposal.json)
- [Population REST readiness](../development/POPULATION_REST_API_READINESS.md)
- [Identity and Access implementation](../development/IDENTITY_ACCESS.md)
- [Performance plan and evidence](VERIFICATION_AND_PERFORMANCE_PLAN.md)
- [PERF-01 raw summary](../../perf/k6/BASELINE.md)
- [Assignment scope baseline](../requirements/SCOPE_BASELINE.md)
