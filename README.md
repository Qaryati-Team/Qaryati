# Qaryati

Qaryati is a backend-only, versioned REST platform for structured knowledge about Palestinian villages. The integrated coursework runtime verified by the December 4, 2026 merged-main acceptance run is based on application commit `92e78b83ca76e832d1623cf578b97dbbae46d5a3` (PR #183 merge). The documentation baseline for this update is `2acb402abb648d418ae82e378b80754fb0b50f1c` (PR #184 merge); this follow-up is documentation-only. This README describes the code actually composed in the application, not every proposed module or API.

**Current implementation truth:** [Runtime implementation status](docs/architecture/RUNTIME_IMPLEMENTATION_STATUS.md). UI development is outside the mandatory assignment scope; see the [scope baseline](docs/requirements/SCOPE_BASELINE.md).

## Start locally

Use Node.js 24, npm 11, Docker Engine and Docker Compose v2 or newer. Copy the sample configuration and replace the database password with a locally generated development value.

~~~bash
cp .env.example .env
# Edit DB_PASSWORD in .env before starting.
docker compose build api
docker compose up -d --wait db
docker compose run --rm -T --no-deps api npm run migration:run:compiled
docker compose up -d --wait api
curl --fail http://127.0.0.1:3000/api/v1/health
~~~

The health response is `{"status":"ok","database":"up"}` when PostgreSQL is reachable. Both host ports bind to loopback. If port 5432 is occupied, set `DB_PORT=5434` in `.env` when that port is available. The API and migration containers still connect to `db:5432`. PostgreSQL data persists in the named Compose volume. Keep existing database credentials when reusing it.

TypeORM applies migrations explicitly and records them in PostgreSQL. A repeat run reports no pending migrations. Run one migration command at a time against an authorized local development database. For a host-based setup with Node dependencies installed, use the same database settings and run:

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

## Local coursework demonstration

From the checkout in Windows PowerShell, start the isolated coursework profile on port 3000. This profile uses its own database and fictional records.

~~~powershell
.\demo\start.ps1
curl.exe --fail http://127.0.0.1:3000/api/v1/health
~~~

If Qaryati's standard API already owns port 3000, stop its API service or use `-Port 3300` for the coursework profile. The script checks the port and preserves existing volumes. It stores the demo database credentials and renewable bearer sessions under `$env:LOCALAPPDATA\Qaryati\qaryati-coursework`. [PowerShell requests and smoke instructions](docs/development/IDENTITY_ACCESS.md#final-01-on-windows-powershell).

The isolated coursework Compose project adds synthetic bearer sessions, Village search/filter/sort/pagination, authenticated Population History, attributed Knowledge reads and writes, exact-revision Citations, independent verification, and controlled retirement. It reuses the standard Village write operations. Its eligibility, Source-use decisions, and credentials apply to the fictional fixtures only. [Start the demo and run the end-to-end smoke test](docs/development/IDENTITY_ACCESS.md#final-01-local-coursework-demo).

Protected operations use an opaque bearer session and the exact authority required by the operation and resource. The standard runtime leaves Population and Knowledge HTTP and the assessment and retirement routes unregistered. It serves the Village read routes fail-closed while operational publication decisions are unavailable. Real coursework data admission requires verified Village mappings, approved source use, and trusted operational authority. Release also requires field classification and the applicable read authorization.

## External API lookup

The optional candidate-lookup route uses OpenStreetMap Nominatim. Standard Compose reads these settings from `.env`. Enable it for approved, user-triggered lookups of public places. Keep combined application traffic within one request per second, show OpenStreetMap attribution, and exclude personal data, autocomplete, and systematic queries. Follow the [Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/).

~~~dotenv
VILLAGE_NOMINATIM_ENABLED=true
VILLAGE_NOMINATIM_BASE_URL=https://nominatim.openstreetmap.org
~~~

The provider uses a three-second timeout, a one-request-per-second gate, one in-flight request, a bounded ten-minute in-memory cache (up to 128 entries), a five-candidate limit and a 64 KiB response limit. It does not retry; it honors a valid `Retry-After` on 429. Returned candidates are marked unverified and are never persisted automatically. The live course demonstration returned HTTP 200 in 494 ms but no candidates; see [INT-01 evidence](docs/architecture/INT01_LIVE_INTEGRATION_EVIDENCE.md) and the [external API design](docs/architecture/EXTERNAL_API_INTEGRATION_DESIGN.md).

## Database and migrations

The standard runtime uses PostgreSQL and TypeORM with seven explicit migrations. The coursework project also applies the required Source, Knowledge, Citation, assessment, retirement, Audit, initial Population revision, and fictional Village location migrations. Both configurations keep `synchronize` and `migrationsRun` disabled. [Actual schema and migration inventory](docs/architecture/DATABASE_ERD_AND_DATA_INTEGRITY.md#implemented-postgresql-schema).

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
- [REST contract](docs/architecture/api/REST_API_CONTRACT.md), [import-ready coursework OpenAPI](docs/architecture/api/openapi-coursework.json), and [Phase 3 proposal](docs/architecture/api/openapi-proposal.json).
- [ADR-001](docs/architecture/adr/ADR-001-BACKEND-ARCHITECTURE-AND-FRAMEWORK.md), [ADR-002](docs/architecture/adr/ADR-002-PERSISTENCE-AND-TRANSACTIONS.md), [ADR-003](docs/architecture/adr/ADR-003-AUTHENTICATION-AUTHORIZATION-AND-AUDIT.md) — accepted technical directions and their remaining gates.
- [Architecture and module boundaries](docs/architecture/COMPONENT_AND_MODULE_ARCHITECTURE.md), [actual ERD and data integrity](docs/architecture/DATABASE_ERD_AND_DATA_INTEGRITY.md#implemented-postgresql-schema), and [assignment traceability](docs/requirements/REQUIREMENTS_TRACEABILITY.md#final-coursework-coverage).
- [Developer onboarding](docs/development/ONBOARDING.md), [documentation index](docs/README.md), and [Issue #27 coursework closeout](docs/development/ISSUE_27_COURSEWORK_CLOSEOUT.md).

## Dependency security status

The FINAL-01 [dependency audit](docs/development/IDENTITY_ACCESS.md#final-01-dependency-audit) cleared the critical `cross-spawn` finding. The final lockfile reports 27 moderate findings in the full audit and three in the production-only audit.

## Delivery boundary

The demo targets local Docker Compose. The Qaryati team manually verified all 14 endpoints and 34 schemas in Apidog's **Qaryati Coursework API** module. Live endpoint evidence comes from the local Docker smoke and integration tests. Operational grant appointments (U01), field disclosure approval (U02), real Source rights (U04), formal review (U05), and instructor acceptance remain separate. [Apidog evidence](docs/architecture/api/REST_API_CONTRACT.md#import-the-implemented-api-into-api-dog) · [Merged-main acceptance run](docs/development/IDENTITY_ACCESS.md#merged-main-acceptance) · [Issue #178](https://github.com/Qaryati-Team/Qaryati/issues/178).

Follow [AGENTS.md](AGENTS.md) and [CONTRIBUTING.md](CONTRIBUTING.md). Use a dedicated branch and PR for every change; an authorized human admin performs merges.
