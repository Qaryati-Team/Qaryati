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

Local build, lint, formatting, type checks, 15 unit/HTTP tests and two real-PostgreSQL integration tests passed. The compiled API passed readiness and database-outage/recovery checks. Compose 5.7.1 through rootless Podman passed image build, two-service startup, container health, PostgreSQL integration and stop/start checks. [GitHub CI on foundation commit 7f67220](https://github.com/Qaryati-Team/Qaryati/actions/runs/43218073383) also passed the native Docker Compose build/start, health and PostgreSQL smoke tests. Another member's clean-start verification remains pending.

The November 12 dependency review reproduced 29 audit findings (28 moderate, one low), including three moderate production findings. These counts include affected parent packages and trace to three underlying advisories. Current compatible releases do not clear them. The production chain is TypeORM 0.3.31 → glob 10.5.0 → minimatch 9.0.9.

- **glob** can continue filesystem traversal after cancellation. The first patched release is 14.0.2, outside the installed glob 10/13 ranges. [Upstream advisory](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4).
- **minimatch** can amplify attacker-controlled patterns into excessive CPU/memory work. The first patched release is 11.0.1, outside the installed minimatch 9/10 ranges. [Upstream advisory](https://github.com/advisories/GHSA-g3hv-75wg-m249).
- **deepmerge 4.3.1**, used by Jest configuration, can poison the prototype of a merged result from malicious source objects. No patched release is published. It is a development dependency. [Upstream advisory](https://github.com/advisories/GHSA-gcqx-w48m-w2h4).

The current API accepts no glob patterns and only queries database readiness. Entity/migration directory lists are empty, so TypeORM's directory loader performs no glob traversal. Lint/Jest use repository-controlled configuration and file patterns. No HTTP exploit path was identified in this foundation review. Reassess the dependencies before adding file discovery or accepting external patterns/configuration. A forced TypeORM major upgrade or transitive override needs separate compatibility verification. These findings remain open.

## Current boundaries

**E17-A2 amendment — pending authorized human merge:** [equal-admin standing implementation and optional peer review](docs/planning/PHASE_4_STANDING_FEATURE_IMPLEMENTATION_POLICY_E17.md). The repository administrator explicitly decided that the four GitHub admins need **no independent peer reviewer or per-feature permission** for covered local/test/synthetic backend/frontend work after this amendment is merged by an authorized human. PR #50/#51 missing reviews remain historical facts, not invented approvals. Dedicated branches, PRs, actual validation, GitHub protection rules and human-only merge remain mandatory, as do application access, grants, source rights, secrets and production safeguards.



E14 permits environment preparation and team planning. Business features, domain tables/migrations, identity provisioning, operational grants, real data, unclassified disclosure, live providers and production deployment require their applicable approvals. Formal Phase 2 Exit remains NOT READY / FAIL and final M3 acceptance remains unresolved. [Issue #8](https://github.com/Qaryati-Team/Qaryati/issues/8) and [Issue #23](https://github.com/Qaryati-Team/Qaryati/issues/23) remain open.

Follow [AGENTS.md](AGENTS.md) and [CONTRIBUTING.md](CONTRIBUTING.md). All changes use dedicated branches and PRs with executed checks and author diff review. An independent peer review is optional after E17-A2 activates; merges remain performed only by authorized humans, subject to GitHub-enforced protections.
