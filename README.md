# Qaryati

Qaryati is a backend-only, versioned REST platform for structured knowledge about Palestinian villages. The application-code baseline verified for this documentation update is `main` at `12da2e57c18583d1695eae9570a0dd794363e951` (2026-12-04, PR #174 merge); this follow-up is documentation-only. This README describes the code actually composed in the application, not every proposed module or API.

**Current implementation truth:** [Runtime implementation status](docs/architecture/RUNTIME_IMPLEMENTATION_STATUS.md). UI development is outside the mandatory assignment scope; see the [scope baseline](docs/requirements/SCOPE_BASELINE.md).

## Start locally

Use Node.js 24, npm 11, Docker Engine and Docker Compose v2 or newer. Copy the sample configuration and replace the database password with a locally generated development value.

~~~bash
cp .env.example .env
# Edit DB_PASSWORD in .env before starting.
docker compose up --build --wait
curl --fail http://127.0.0.1:3000/api/v1/health
~~~

The health response confirms that the API can query PostgreSQL. Both host ports bind to loopback. The API container connects to the Compose database using `db:5432`. PostgreSQL data persists in the named Compose volume; changing initialization credentials after the first start does not rewrite credentials in an existing volume.

TypeORM does not synchronize the schema or run migrations automatically. Review the target database before running `npm run migration:run`; use only an authorized local development database. Never point migration or integration commands at a production or personal-data database.

~~~bash
npm run migration:run
~~~

## Current HTTP surface

All routes use the `/api/v1` prefix.

| Method | Route | Status |
|---|---|---|
| GET | `/health` | Implemented database-readiness endpoint. |
| GET | `/villages` | Registered but fail-closed; no production visibility provider is composed, so it returns 503. |
| GET | `/villages/{villageId}` | Registered but fail-closed for the same U02/D15 visibility reason. |
| POST | `/villages` | Protected Village creation with scoped authorization and atomic `VillageCreated` audit. |
| PATCH | `/villages/{villageId}` | Protected revision-safe update with atomic `VillageUpdated` audit. |
| POST | `/villages/candidate-lookup` | Protected, bounded public-place candidate lookup; Nominatim is opt-in and disabled by default. |

Population History HTTP, Knowledge, Sources/Citations, and Verification routes are **not registered in `AppModule`**. Population domain and persistence code include immutable revisions and the bounded correction flow. PR #171 established the correction-host foundation; PR #172 added trusted post-stage recognition; PR #173 added correction-specific Source-use participation and exact-revision Citation; PR #174 added exact-revision D11 correction Audit. These implementations are merged, but the correction path and its migrations remain opt-in/unregistered; they are not live HTTP capabilities.

**Issue #27 coursework closeout:** the Project Lead closed Issue #27 on 2026-12-04 as complete for the bounded university assignment scope. The composed correction evidence is 28/28 on isolated PostgreSQL 18 (Citation 12/12; D11 16/16), using a synthetic Source-use decision provider. This is not an instructor-issued grade or operational-readiness claim; U02/U04 remain restricted. See the [coursework closeout record](docs/development/ISSUE_27_COURSEWORK_CLOSEOUT.md).

## Authentication and data disclosure

Protected Village operations require a valid opaque bearer session and the exact operation/type/object scope. The repository does not provide public login, token issuance, principal provisioning, or real operational grant provisioning. Existing positive integration evidence uses explicitly provisioned synthetic test principals/grants.

The standard runtime keeps Village list/detail fail-closed. The [FINAL-01 local demo](docs/development/IDENTITY_ACCESS.md#final-01-local-coursework-demo) uses a separate Docker Compose project with synthetic opaque sessions, scoped Village creation and editing, and a two-record disclosure allowlist. The demo supports Village search, exact name filtering, deterministic sorting and pagination. See the [Village list controls](docs/architecture/api/REST_API_CONTRACT.md#4-listfiltersortpagination-contract). Operational publication requires verified U02/D15 eligibility and applicable U04 rights.

## External API lookup

The optional candidate-lookup route uses OpenStreetMap Nominatim. Enable it only in an environment approved for this bounded user-triggered use:

~~~dotenv
VILLAGE_NOMINATIM_ENABLED=true
VILLAGE_NOMINATIM_BASE_URL=https://nominatim.openstreetmap.org
~~~

The provider uses a three-second timeout, a one-request-per-second gate, one in-flight request, a bounded ten-minute in-memory cache (up to 128 entries), a five-candidate limit and a 64 KiB response limit. It does not retry; it honors a valid `Retry-After` on 429. Returned candidates are marked unverified and are never persisted automatically. The live course demonstration returned HTTP 200 in 494 ms but no candidates; see [INT-01 evidence](docs/architecture/INT01_LIVE_INTEGRATION_EVIDENCE.md) and the [external API design](docs/architecture/EXTERNAL_API_INTEGRATION_DESIGN.md).

## Database and migrations

The runtime uses PostgreSQL and TypeORM with seven explicitly registered migrations covering Identity, Village, Audit, Population observations and Village revisions/audit. `synchronize` and `migrationsRun` are both disabled. The complete proposed ERD includes future Sources, Knowledge/Citations and Verification areas that are not part of the current runtime schema.

## Develop and test

~~~bash
npm ci
npm run typecheck
npm run build
npm run lint
npm run format:check
npm test
~~~

PostgreSQL integration tests require a dedicated, empty database whose name ends in `_test`. Set the integration schema gate only for that isolated test database:

~~~bash
# Configure DB_HOST, DB_PORT, DB_USER, DB_PASSWORD and DB_NAME for a disposable *_test database first.
IDENTITY_TEST_ALLOW_SCHEMA=true npm run test:integration
~~~

The CI workflow runs quality checks and PostgreSQL 18 integration. Report results against the exact commit/PR head; skipped suites are not passes.

## Performance evidence

PERF-01 has a retained local synthetic k6 report with three baseline and three post-change trials for both read and authenticated write workloads. All 12 trials passed correctness thresholds. Read average latency improved 5.3% and read p95 9.9%; write average latency worsened 28.9%, write p95 improved 4.8%, and write throughput decreased 2.5%. The evidence is historical and tied to the tested commits, not current `main` or production. See [PERF-01 results](perf/k6/BASELINE.md) and the [verification/performance plan](docs/architecture/VERIFICATION_AND_PERFORMANCE_PLAN.md).

## Engineering documentation

- [Runtime implementation status](docs/architecture/RUNTIME_IMPLEMENTATION_STATUS.md) — authoritative current route, persistence, security, provider and performance checkpoint.
- [REST API contract](docs/architecture/api/REST_API_CONTRACT.md) and [OpenAPI draft](docs/architecture/api/openapi-proposal.json) — implemented boundaries versus proposals.
- [ADR-001](docs/architecture/adr/ADR-001-BACKEND-ARCHITECTURE-AND-FRAMEWORK.md), [ADR-002](docs/architecture/adr/ADR-002-PERSISTENCE-AND-TRANSACTIONS.md), [ADR-003](docs/architecture/adr/ADR-003-AUTHENTICATION-AUTHORIZATION-AND-AUDIT.md) — accepted technical directions and their remaining gates.
- [ERD and data integrity](docs/architecture/DATABASE_ERD_AND_DATA_INTEGRITY.md) — full design proposal, with current migration coverage called out.
- [Developer onboarding](docs/development/ONBOARDING.md), [documentation index](docs/README.md), and [Issue #27 coursework closeout](docs/development/ISSUE_27_COURSEWORK_CLOSEOUT.md).

## Dependency security status

The FINAL-01 [dependency audit](docs/development/IDENTITY_ACCESS.md#final-01-dependency-audit) cleared the critical `cross-spawn` finding. The final lockfile reports 27 moderate findings in the full audit and three in the production-only audit.

## Delivery boundary

Local Docker Compose and CI infrastructure are implemented; a production/cloud deployment has not been verified. API-Dog was selected, but a completed API-Dog import/workspace is not evidenced. Issue #27 is closed only for the bounded university coursework delivery; this does not clear U01 real grant appointments, U02 field-level publication approval, U04 source rights, U05 or operational deployment. It is not an instructor-issued grade or a production-readiness claim.

Follow [AGENTS.md](AGENTS.md) and [CONTRIBUTING.md](CONTRIBUTING.md). Use a dedicated branch and PR for every change; an authorized human admin performs merges.
