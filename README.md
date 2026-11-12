# Qaryati

Qaryati is a versioned REST backend for knowledge about Palestinian villages. This Phase 4A foundation provides NestJS/TypeScript, PostgreSQL/TypeORM connectivity, local Docker services and development checks under [E14](docs/planning/PHASE_4_SETUP_AUTHORIZATION_E14.md), human-merged in [PR #25](https://github.com/Qaryati-Team/Qaryati/pull/25).

## Start locally

Install Docker Engine with Compose v2 or newer. Copy the sample configuration and replace the password with a locally generated development value.

```bash
cp .env.example .env
# Edit DB_PASSWORD in .env before starting.
docker compose up --build --wait
curl --fail http://127.0.0.1:3000/api/v1/health
```

The response is `{"status":"ok","database":"up"}` only after a successful database query. API and database ports bind to loopback on the host. The API container uses the Compose `db` hostname independently of the host configuration.

```bash
docker compose down
# Restart with the same local database volume.
docker compose up --wait
```

PostgreSQL data persists in the Compose volume. Changing initialization credentials in `.env` after the first start does not change the stored database credentials.

## Develop and test

Use Node.js 24 and npm 11 for host development. The committed lockfile pins resolved dependencies.

```bash
npm ci
npm run typecheck
npm run build
npm run lint
npm run format:check
npm test
# Requires a dedicated, empty development/test database.
docker compose up -d --wait db
npm run test:integration
# Run the API on the host instead of the API container.
npm run start:dev
```

The host application reads `.env`. Stop the API container with `docker compose stop api` before using the same API port on the host. For a compiled host start, run `npm run build` and `npm start`.

## Foundation layout

```text
src/
  app.module.ts
  main.ts
  common/http-exception.filter.ts
  config/configure-app.ts
  config/environment.ts
  database/database-options.ts
  health/health.controller.ts
test/
  environment.spec.ts
  health.spec.ts
  database.integration.ts
```

The seven future capability modules and their four-member ownership proposal are documented in the [team plan](docs/planning/TEAM_IMPLEMENTATION_PLAN.md). Business module files will be added with their authorized features. The application currently exposes only `GET /api/v1/health`.

TypeORM synchronization and migration execution are disabled, and no entities or migrations are registered. Global DTO validation rejects undeclared fields. Errors use `application/problem+json`, and server errors omit exception details. Nest logging reports startup and generic failures without logging request bodies or configuration values.

See the [onboarding guide](docs/development/ONBOARDING.md) for configuration, PostgreSQL checks, module conventions and PR workflow, and the [documentation index](docs/README.md) for requirements, domain policies, proposed ERD/OpenAPI and ADRs.

## Validation status

Local build, lint, formatting, type checks, 15 unit/HTTP tests and two real-PostgreSQL integration tests passed. The compiled API passed readiness and database-outage/recovery checks. Compose 5.7.1 through rootless Podman passed image build, two-service startup, container health, PostgreSQL integration and stop/start checks. Native Docker Engine was unavailable on the validation host. Another member's clean-start verification and GitHub CI results remain pending.

The dependency audit currently reports 29 findings across development and runtime dependencies (28 moderate, one low). The production-only audit reports three moderate findings through TypeORM's glob/minimatch dependency chain. Compatible `npm audit fix` did not clear them. Review upstream fixes before broader use.

## Current boundaries

E14 permits environment preparation and team planning. Business features, domain tables/migrations, identity provisioning, operational grants, real data, unclassified disclosure, live providers and production deployment require their applicable approvals. Formal Phase 2 Exit remains NOT READY / FAIL and final M3 acceptance remains unresolved. [Issue #8](https://github.com/Qaryati-Team/Qaryati/issues/8) and [Issue #23](https://github.com/Qaryati-Team/Qaryati/issues/23) remain open.

Follow [AGENTS.md](AGENTS.md) and [CONTRIBUTING.md](CONTRIBUTING.md). All changes use dedicated branches and reviewed PRs targeting main, with merges performed by authorized humans.
