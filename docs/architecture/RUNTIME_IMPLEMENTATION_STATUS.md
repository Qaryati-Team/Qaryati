# Runtime implementation status and evidence

**Verified:** 2026-12-07
**Repository:** Qaryati-Team/Qaryati
**Verified `main` HEAD:** `d2ddf52c7def562901b8b44d01cee4161dd69099` (PR #188 merge).
**Application runtime baseline:** `92e78b83ca76e832d1623cf578b97dbbae46d5a3` (PR #183 merge). PRs #187 and #188 add offline staging validation and bounded data authorization only; they do not change the runtime composition.
**PR #186:** closed without merge. Its `demo/start.ps1` launcher and Compose changes are not present on `main`.
See the [local verification record](../development/IDENTITY_ACCESS.md#final-01-verification) for the December 4 runtime acceptance evidence.

## 0. Current repository and real-data status — 2026-12-07

- **PR #187** (merge commit `31c1fb88ea1ea407682fada531c31e47af277fc3`) adds five-locality research/staging evidence and an offline validator. The only supported action is `npm run real-villages -- validate <local-manifest.json>`; its result is `staging-only`, it performs zero database writes, and it is not an importer.
- **PR #188** (merge commit `d2ddf52c7def562901b8b44d01cee4161dd69099`) records the Project Owner's bounded REAL-DATA-02 approval for five localities, six eligible population observations, 29 pinned OpenStreetMap contextual features and selected UNESCO heritage facts, for an isolated loopback coursework runtime. The approval does not cover excluded research facts or production/public deployment.
- The PR #188 approval authorizes a separate opt-in loader and read composition, but those implementation changes have not yet been delivered. **The current main application has admitted zero real Village, Population, Knowledge, Source, Citation or Audit records from this inventory.**
- **PR #186 is closed and not merged.** Its Windows launcher and Compose modifications are branch-only. A successful local run from `fix/standard-runtime-compose` does not establish that the same launcher is present on `main`.
- Accordingly, the runtime tables below describe the actual PR #183 application baseline on `main`: the standard Village reads remain fail-closed and Population/Knowledge routes remain available only in the separate synthetic coursework composition.

## 1. Runtime composition

The NestJS modular monolith shares the health, Identity, Village and Audit base through `ApplicationRuntimeModule`. The standard `AppModule` uses the base database configuration.

The opt-in [FINAL-01 coursework Compose project](../development/IDENTITY_ACCESS.md#final-01-local-coursework-demo) composes the existing Population History, Knowledge create/read/revise and Citation adapters, then adds the assessment and retirement controllers backed by the existing application and PostgreSQL participants. It uses the same trusted session, exact scoped policy, and transaction ownership across modules. Synthetic eligibility, grants and Source-use decisions live in the coursework composition and operate only on its fictional data.

## 2. Registered HTTP surface

| Method and path | Runtime status | Actual behavior / boundary |
|---|---|---|
| `GET /api/v1/health` | Implemented | Database-readiness health response; generic 503 on unavailable database. |
| `GET /api/v1/villages` | Registered, fail-closed | Anonymous route, but production composition has no `VILLAGE_READ_VISIBILITY` provider. `PublicEligibility` uses `UnclassifiedFields`; no record/field allowlist is supplied. The repository therefore fails closed and the controller returns 503. Valid list controls apply only after record and field eligibility. The opt-in synthetic demo supplies that eligibility. |
| `GET /api/v1/villages/{villageId}` | Registered, fail-closed | Same missing visibility adapter and unclassified-field boundary; it does not disclose Village data and returns 503 until an approved visibility composition exists. |
| `POST /api/v1/villages` | Implemented, protected | Requires a valid opaque bearer session and exact Create Village Information / W / Village Information authority with creation scope. Village creation and `VillageCreated` audit commit atomically. No token-issuance endpoint exists. |
| `PATCH /api/v1/villages/{villageId}` | Implemented, protected | Requires an authenticated, exact Village-scoped Edit Village / Geography / Economy W grant. Uses `expectedRevision`; material updates append the next revision and `VillageUpdated` audit in the same transaction. |
| `POST /api/v1/villages/candidate-lookup` | Implemented, protected, provider opt-in | Requires an authenticated principal with the exact Village-creation W authority and `publicPlaceOnly: true`. Nominatim is disabled by default. Results are unverified suggestions and are never persisted as Village data. |

### Coursework routes and Village visibility

| Method and path | Demonstrated composition |
|---|---|
| `GET /api/v1/villages` and `GET /api/v1/villages/{villageId}` | Two eligible fictional records by exact ID and current/common name. List supports substring search, exact name filter, deterministic ordering and bounded pagination. The normal app keeps the route fail-closed. |
| `GET /api/v1/villages/{villageId}/population-observations` | Authenticated Population History with exact counts, reference periods and approved Source titles where applicable. |
| `GET /api/v1/villages/{villageId}/knowledge-claims` and `GET .../knowledge-claims/{claimId}` | Authenticated eligible current claims, with approved Source projection. Retired claims are excluded before paging and from detail. |
| `POST /api/v1/villages/{villageId}/knowledge-claims`, `POST .../{claimId}/revisions` and `POST .../{claimId}/citations` | Protected creation, immutable successor revision and exact-revision Citation attachment with required Audit. |
| `POST /api/v1/assessments` and `POST /api/v1/retirements` | Protected independent assessment and controlled retirement of the authorized fixture claims, with current-revision checks and typed Audit. |

The standard Village read composition omits `VILLAGE_READ_VISIBILITY` and supplies `UnclassifiedFields`. Required eligibility is unavailable and causes a sanitized 503. The coursework host provides allowlisted ID and name pairs. Coordinates, affiliation, historical names, protected Source details, and private Audit are outside the public Village projection.

The Population correction chain merged in PRs #171–#174 has isolated application and PostgreSQL evidence. Population write, correction, detail, and standalone Source CRUD endpoints remain outside the registered routes. [Implemented REST/OpenAPI](api/REST_API_CONTRACT.md#26-coursework-knowledge-exact-revision-citation-and-lifecycle) · [Population correction evidence](../development/ISSUE_27_COURSEWORK_CLOSEOUT.md).

## 3. Authentication, authorization and disclosure

The global guard authenticates opaque server-side sessions. Protected writers use exact operation, information type and resource scope inside the transaction. Distinct synthetic actors demonstrate contributor rights, independent verification and controlled retirement. The demo uses a private local seed command, short-lived digested sessions and restricted transactions. Its UI-independent API exposes neither credential issuance nor Audit inspection. Verification requires a different actor from the original author and material editors. Missing eligibility or Source-use evidence prevents disclosure or admission.

The bounded REAL-DATA-02 decision authorizes only its fixed local coursework inventory and loopback audience; it does not resolve general operational appointments (U01), classifications (U02), source rights outside that inventory (U04), formal review (U05), or production access. [IAM and demo guide](../development/IDENTITY_ACCESS.md#final-01-local-coursework-demo) · [REAL-DATA-02 decision](../planning/REAL_DATA_02_COURSEWORK_AUTHORIZATION.md).

## 4. Persistence and migrations

The standard runtime explicitly applies seven Identity, Village, Population observation and Audit migrations. The coursework configuration adds the protected Source, Knowledge, Citation, assessment, retirement, current meaning, typed Audit and initial Population revision migrations, plus an isolated synthetic Village location table. TypeORM uses `synchronize: false` and `migrationsRun: false`. Migration, seed, and serve commands all select the same coursework configuration and verify database identity. [Actual ERD and ordered migration inventory](DATABASE_ERD_AND_DATA_INTEGRITY.md#implemented-postgresql-schema).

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

**Measurement limitation:** the exact historical commits, test-only read visibility and workload are recorded in the benchmark report. The FINAL-01 read check exercised the query controls and Village detail against the actual coursework stack. It passed all 120 requests at 7.46 ms average, 13.19 ms p95, and 7.73 requests/s. Its fixture, query and concurrency differ from the historical workload. Historical write metrics cover the earlier authenticated Village creation workload. Nominatim was disabled and database capacity remains unevaluated. [FINAL-01 read check](../../perf/k6/BASELINE.md#final-01-coursework-read-check).

## 7. Local deployment and CI

`docker-compose.yml` provides a local API + PostgreSQL 18 topology. Both published host ports bind to loopback; PostgreSQL uses a named volume; the API waits for database health and exposes the health endpoint for its container check. The setup is for local development and CI, not a verified public/production deployment. There is no verified cloud deployment, public hostname, production TLS/edge configuration, or production operations runbook.

CI exercises quality checks and PostgreSQL integration. The coursework project has no published database port, exposes its API on loopback, and uses its own restricted database role and disposable volume. [Local commands and actual verification](../development/IDENTITY_ACCESS.md#final-01-verification).

## 8. Documentation and remaining acceptance gaps

- Issue #27 is closed for the bounded university coursework delivery. The closeout and rubric evidence map are in [ISSUE_27_COURSEWORK_CLOSEOUT.md](../development/ISSUE_27_COURSEWORK_CLOSEOUT.md); the closeout does not waive runtime or governance restrictions.
- The correction path has hosted isolated PostgreSQL evidence: [run #47299108548](https://github.com/Qaryati-Team/Qaryati/actions/runs/47299108548), restricted job [#144926996937](https://github.com/Qaryati-Team/Qaryati/actions/runs/47299108548/job/144926996937), Citation 12/12 and composed D11 16/16 (28/28, zero skips). The test Source-use provider is synthetic.

- ADR-001/002/003 record accepted technical directions, not full M3/Phase 2 acceptance.
- The [implemented ERD](DATABASE_ERD_AND_DATA_INTEGRITY.md#implemented-postgresql-schema) covers the actual standard and coursework schema. Later sections of that document preserve the Phase 3 design proposal.
- The team manually verified the [implemented OpenAPI](api/openapi-coursework.json) import into project **Qaryati**, module **Qaryati Coursework API**, with 14/14 endpoints and 34/34 schemas. This establishes documentation import. The merged-main Docker run supplies live API evidence, and live requests in Apidog remain unverified. [Apidog import record](api/REST_API_CONTRACT.md#import-the-implemented-api-into-api-dog) · [Acceptance run](../development/IDENTITY_ACCESS.md#merged-main-acceptance).
- The local Docker Compose path is implemented; production deployment remains unverified.
- PERF-01 has measured read and authenticated write evidence, but the write results are mixed and should be presented honestly.
- U01, U02, U04 and U05/formal acceptance gates remain distinct from code/test completion.
- The [FINAL-01 audit](../development/IDENTITY_ACCESS.md#final-01-dependency-audit) records the current lockfile checks and unresolved moderate findings.
- This file should be updated whenever a route is registered, a provider/permission gate changes, a migration is added, or new measured performance evidence is approved.

## References

- [Root README](../../README.md)
- [REST API contract](api/REST_API_CONTRACT.md)
- [Implemented OpenAPI](api/openapi-coursework.json) and [historical proposal](api/openapi-proposal.json)
- [Population REST readiness](../development/POPULATION_REST_API_READINESS.md)
- [Identity and Access implementation](../development/IDENTITY_ACCESS.md)
- [Performance plan and evidence](VERIFICATION_AND_PERFORMANCE_PLAN.md)
- [PERF-01 raw summary](../../perf/k6/BASELINE.md)
- [Assignment scope baseline](../requirements/SCOPE_BASELINE.md)
