# Backend developer onboarding

The foundation runs one NestJS API and one PostgreSQL instance. Start with synthetic fixtures and the E14 scope described in the [root README](../../README.md).

## Prerequisites and clone

Use Git, Node.js 24, npm 11, Docker Engine and Docker Compose v2 or newer with `--wait` support. Docker Desktop supplies Engine and Compose on supported desktops. Repository access must be granted to your actual GitHub account.

```bash
git clone https://github.com/Qaryati-Team/Qaryati.git
cd Qaryati
cp .env.example .env
```

Replace `DB_PASSWORD` with a generated local development value. Keep `.env` private and ignored. The sample contains only a conspicuous placeholder. No team credentials or identity tokens are needed for foundation checks.

## Configuration

| Variable | Meaning | Example/default |
|---|---|---|
| `NODE_ENV` | Application mode | `development`; also `test` or `production` |
| `PORT` | Host API port; Compose maps it to internal port 3000 | `3000` |
| `DB_HOST` | Host-run API's PostgreSQL host | Required; `127.0.0.1` in the sample |
| `DB_PORT` | Host database port; Compose maps it to internal port 5432 | `5432` |
| `DB_NAME` | Dedicated local database name | Required; `qaryati_dev` |
| `DB_USER` | Local database username | Required; `qaryati_dev` |
| `DB_PASSWORD` | Local database password | Required; replace the sample placeholder |

The API container receives `DB_HOST=db` and `DB_PORT=5432` explicitly. Host processes use `.env` directly. Names and passwords have no application defaults. Invalid or missing configuration stops startup and reports variable names without their values. This configuration targets local development. Production networking, TLS and deployment need their own review.

PostgreSQL's container initialization creates the local database and its development database account. This account is infrastructure for the isolated development database. Application principals, credentials and privileged application grants are outside this task.

## Docker start and readiness

```bash
docker compose up --build --wait
docker compose ps
curl --fail http://127.0.0.1:3000/api/v1/health
# Verify PostgreSQL directly without putting a password on the command line.
docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "SELECT 1 AS connected"'
```

Compose waits for PostgreSQL readiness before starting the API. The API retries initial connections three times. The health route queries the database with a bounded statement timeout and returns HTTP 200 with `status=ok` and `database=up`. A later database outage returns a generic HTTP 503 Problem response. No database location or credentials appear in the response.

```bash
docker compose logs api
docker compose stop
docker compose start --wait
docker compose down
```

`down` preserves the database volume. Rebuilding after code changes uses `docker compose up --build --wait`. To recover startup failures, check configuration, local port conflicts and container logs. PostgreSQL initializes credentials only on an empty data directory. Retain matching local credentials for an existing volume. Share diagnostic output only after checking it for private data.

## Host development and checks

```bash
npm ci
docker compose up -d --wait db
# If the API container is already running, release its host port.
docker compose stop api
npm run start:dev
```

The development command watches imported TypeScript files. A compiled start uses `npm run build` followed by `npm start`. Ctrl-C closes HTTP and database connections through Nest shutdown hooks.

```bash
npm run typecheck
npm run build
npm run lint
npm run format:check
npm test
# Configure a dedicated empty DB_NAME ending in _test first.
IDENTITY_TEST_ALLOW_SCHEMA=true npm run test:integration
```

Unit/HTTP tests use synthetic fixtures and a mocked database to verify validation, readiness failures, error sanitization and routing. The integration suite starts the real AppModule on an ephemeral HTTP port, connects to the database from `.env`, checks readiness and asserts that the `public` schema has no application tables. Use a dedicated empty database for this foundation smoke test. The suite fails on a missing connection and does not silently skip.

`npm run format` formats foundation code and configuration. Lint checks without rewriting files. CI runs the checks and a real Docker Compose startup on an isolated runner, followed by the PostgreSQL smoke suite. A workflow definition alone supplies no CI success evidence.

## Module and code conventions

The [component design](../architecture/COMPONENT_AND_MODULE_ARCHITECTURE.md) defines seven capabilities. Future code belongs under `src/modules/<capability>/`, using interface/controller+DTO, application/service orchestration, domain rules and infrastructure/entity/repository layers when each is needed. Domain rules keep Nest/ORM dependencies out. ORM entities and repositories remain inside the owning capability. Cross-module calls use reviewed application interfaces and pass the same transaction manager for atomic important writes and audit evidence.

Controllers handle HTTP shape and DTOs. Global validation uses whitelisting and rejects extra fields, with explicit DTO field validators and types. Services coordinate business rules and transactions. Catch known failures at their application boundary, and use meaningful HTTP exceptions. The global exception filter supplies Problem responses and sanitizes 5xx errors. Avoid logging passwords, sessions, headers, source contacts or request bodies. Diagnostic logs are separate from future D11 audit evidence.

The [Identity and Access module](IDENTITY_ACCESS.md) registers ten IAM/Village mappings and both existing explicit migrations. TypeORM retains `synchronize=false` and `migrationsRun=false`: startup creates no tables. `npm run migration:run` explicitly applies reviewed development migrations; no production migration or operational principal is created by onboarding. The identity integration suite requires an isolated database ending in `_test` plus `IDENTITY_TEST_ALLOW_SCHEMA=true`, and creates/removes only its own random schema. Coordinate shared migration ordering and accepted transaction/audit seams with affected module owners.

## Collaboration

Review the [four-member plan](../planning/TEAM_IMPLEMENTATION_PLAN.md) and work-package issue before starting. Actual assignments await the team roster. Feature packages remain blocked by their recorded authorization/design conditions.

```bash
git switch main
git pull --ff-only origin main
git switch -c feature/descriptive-task
# Implement the authorized scope and run relevant checks.
git add <reviewed-files>
git commit -m "feat: describe the change"
git push -u origin feature/descriptive-task
```

Preserve any uncommitted work before switching branches. Open a PR targeting `main` with summary, related requirements/issues, engineering decisions, actual tests/results and limitations. A different member reviews it and an authorized human merges it. Follow [AGENTS.md](../../AGENTS.md), including stopping repository work immediately after PR creation. Avoid force-pushes and direct main changes.

Keep each PR within an owned slice. Agree on shared DTO/interface changes before implementation, avoid importing another module's repositories, and coordinate edits to package/lock files, app wiring, schema and shared configuration. Merge the foundation before dependent feature branches begin. Rebase or other history changes require compliance with the repository's prohibition on rewriting shared history.
