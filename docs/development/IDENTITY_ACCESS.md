# Identity, sessions and scoped access

SEC-02 implements trusted identity, exact scoped grants and commit-time
authorization for protected backend operations. The foundations landed in
[#54](https://github.com/Qaryati-Team/Qaryati/pull/54),
[#61](https://github.com/Qaryati-Team/Qaryati/pull/61), and
[#86](https://github.com/Qaryati-Team/Qaryati/pull/86).
The [Issue #70 acceptance matrix](SEC02_ACCEPTANCE.md) records the available
integrations and their evidence.

## Runtime boundaries

### Composed CreateVillage integration

`AppModule` imports `VillageIntegrationModule.register([AuditModule])`. The
composition uses the existing `CreateVillageHandler`, `AuthenticationService`,
`CreateVillagePolicy`, `IdentityUnitOfWork` and `TypeOrmVillageRepository`. The
[Member 4 provider merged in PR #75](https://github.com/Qaryati-Team/Qaryati/pull/75)
persists the accepted `VillageCreated` event with a typed Village FK and
database-generated timestamp. See [Audit Foundation](AUDIT_FOUNDATION.md).

`VillageAuditBridge` consumes `IMPORTANT_CHANGE_EVIDENCE.append`: VillageCreated,
typed Village/id, trusted opaque principal, reason and the same transaction.
It validates the active context and trusted actor and marks the transaction
rollback-only on required-append failure even if a consumer catches the error.
`AuthenticationService.actor()` supplies only trusted id/kind, without session
or digest details.

A missing provider fails closed, as do an invalid event target and any required
append failure. The protected `POST /api/v1/villages` adapter uses the trusted
request context and returns only the ID after successful commit. The real
NestJS and PostgreSQL integration exercises the composed handler, Audit and
sanitized Problem Details. [Merged Village REST adapter](https://github.com/Qaryati-Team/Qaryati/pull/85)

- Domain: immutable recognized Principal state; canonical operation/permission
  identifiers; exact type/scope/authority matching. No framework dependencies.
- Application: AuthenticationService/TrustedPrincipalResolver, PolicyDecision,
  CreationScopeResolver, CreateVillagePolicy and PublicEligibility.
- Infrastructure: TypeORM principal/session/authority mappings, IdentityStore,
  explicit migration and IdentityUnitOfWork transaction participation.
- HTTP: default authentication guard, explicit public health exemption and an
  opt-in authorization preflight guard. The existing Problem Details filter
  sanitizes failures. The health route is public and Village creation requires
  authentication.

`IdentityModule` exports explicit injectable providers. Shared opaque identity
and transaction contracts moved to
`src/common/application/security-context.ts`; Member 2's existing port file
re-exports them, preserving consumer signatures. ORM entities stay inside their
owning modules.

## Authentication and session lifecycle

SessionIssuer generates 32 random bytes using Node's cryptographic generator,
returning an opaque `qar_` base64url token only to its authorized internal caller.
Only a SHA-256 digest of that high-entropy token is persisted. No password or
low-entropy credential hashing scheme is introduced.

Issuance is disabled by default. SessionIssuer is not a Nest provider or an
export from IdentityModule; tests explicitly construct it with synthetic
issuance permission. There is no login, enrollment, registration, password-reset,
grant-management or credential/session REST API. F04 actual provisioning,
issuer access controls, lifecycle limits, abuse prevention, transport/client
storage and recovery remain operational decisions. Never enable real issuance
using the test callback.

Authentication parses one bounded Authorization bearer header, loads the digest,
and requires an unrevoked, unexpired session and active principal. Duplicate or
malformed headers fail. Storage failure produces an unavailable outcome, never
an authenticated user. Resolver-issued opaque objects have private WeakMap
provenance: actor/role headers, JSON objects, type assertions, names and supplied
IDs cannot manufacture identity. Resolution rechecks active state; policy checks
it again within the write transaction. Private handles serialize as empty
objects; tokens/digests/session details are not response fields or logged.

The HTTP adapter retains request identity in a private WeakMap. Protected
handlers use `authenticatedRequest(request)` for the trusted execution context.
Authentication alone grants no operation. Unknown routes retain ordinary 404
behavior; health remains public and still queries database readiness.

## Exact authorization and CreateVillage

PolicyDecision requires an active trusted principal and exactly one effective
authority matching operation, permission, information type and scope. It denies
missing, expired, future, revoked, malformed, ambiguous and unavailable state.
Scope variants are exact village, typed object, bounded pre-object creation,
and typed evidence with an explicit field set. There are no wildcard, role-only,
global administrator, scope-union or implicit village-to-object expansions.
Unknown scope constraints fail rather than being ignored.

CreateVillagePolicy implements Member 2's existing `authorizeForCommit` port.
It resolves exactly one active creation scope from trusted state and evaluates
**Create Village Information / W / Village Information**. Command content,
future VillageId, name, geography and affiliation are not authorization inputs.
The opaque creation-scope reference represents an explicitly assigned bounded
scope, not a new Village ID or a grant issued by this implementation. Its exact
operational authority mapping still needs a real decision before live use.

The canonical R/W/V/S/T_C/G/D/N matrix is retained. R eligibility is evaluated
separately through PublicEligibility, not as a write grant. D/N never authorize
a protected standalone action. S/T_C/G remain disabled in the runtime module
even with database rows; unit tests explicitly enable only synthetic privileged
fixtures to test separation and approval predicates. This does not create U01
authority. Verification also requires authoritative original-author/material-editor
evidence from the owning module; the current store returns unevaluable, so V
fails closed until that integration exists.

AuthorizationGuard is an HTTP preflight, not the authoritative check for a
later mutation. A protected write must evaluate policy again using its actual
UnitOfWork and pass that same context to insertion and mandatory audit.

## Transaction consistency and remaining joint decisions

For [SEC-02 #70](https://github.com/Qaryati-Team/Qaryati/issues/70),
`IdentityUnitOfWork` owns one TypeORM-managed PostgreSQL `READ COMMITTED`
transaction. Start it in the host application handler. Pass its opaque
`TransactionContext` to policy, persistence and required audit. Only trusted
infrastructure adapters may resolve it to an EntityManager. Await every
participant inside the callback. Start no nested transaction for that operation
and never retain the context or manager for deferred work. Another UnitOfWork
instance rejects the token even when it uses the same DataSource. The issuing
owner removes the token before TypeORM commits or rolls back.

Run the business operation in one physical transaction with the owning
EntityManager and QueryRunner. When the callback returns, the owner closes
registration, runs required participant and business rechecks, executes
`SET CONSTRAINTS ALL IMMEDIATE`, runs final authorization and commits. The
constraint step also rejects a transaction aborted by a caught SQL error.
Checks run against the same transaction and final authorization is read-only.
Registration attempts after the callback mark the transaction rollback-only.

Required failures must propagate or mark the owning transaction rollback-only
even if an inner caller catches the failure. A receipt is available after commit
acknowledgement. If acknowledgement is lost, return unavailable and treat
persistence as unknown. Automatic replay is unsafe until an idempotency or
reconciliation contract is accepted.

Authorization takes a shared transaction advisory lock `(72619, 26)`; session
insertion/revocation, principal disabling and authority revocation adapters take
its exclusive counterpart. The locks last through physical commit, providing
a serial order between authorized work and those authority changes. No stale
cache is used. Every future authority writer must use the same protocol. Direct
SQL/another adapter that bypasses it is outside the guarantee. The single IAM
coordination lock favors clarity over write concurrency; review contention and
lock ordering before broader use. Callers must not await an exclusive IAM
mutation from inside a transaction already holding its shared lock.

Acquire IAM authorization before protected resource locks. Repeated authorization
inside the same transaction takes the already-held shared IAM lock. Never
upgrade the shared lock to exclusive and avoid external network I/O while locks
are held. The Knowledge claim lock takes IDs in ordinal order and rejects
reverse incremental acquisition. The citation repository authorizes before
locking either the exact claim or observation/Village row, then advances the
evidence head by CAS. The native Population attachment agreement records the
same observation-before-head order. Mixed cross-module locking requires an
agreed order before broader composition. [Population attachment decision](https://github.com/Qaryati-Team/Qaryati/issues/71#issuecomment-7165916562)

Final policy revalidates the original trusted principal, session and exact
grant, including creation-scope uniqueness for CreateVillage. Each check uses a
fresh database clock sample in the final authorization phase. Physical commit
follows this logical expiry boundary, and the IAM lock is held until the
transaction ends. Participating IAM mutations must take the same exclusive lock.
A required Source-use check runs in that final phase using the original opaque
decision and binding (principal, SourceId, target and purpose). The adapter
checks expiry before reading Source identity and samples the clock again after
provider revalidation and lookup. The provider recheck reads trusted state
without registering callbacks. An eventual rights provider must serialize
revocation with protected writes. Operational rights evidence remains under U04.

### Dependent operations

| Owner | Implementation and accepted contract | External dependency |
| --- | --- | --- |
| Member 2 | `PolicyPopulationAuthorization` is the sole Population adapter into `PolicyDecision`. It requires `Add / Correct Population` / `W` / `Population Information` in the exact Village. Malformed and ordinary denials mark the unit rollback-only. Initial denial maps to `not-authorized`. Failed finalization maps to `unavailable`. POP-02 application and persistence are merged in #84. #103 exercises real PostgreSQL IAM with synthetic Audit. | The initial admission host still needs the bounded source/Citation integration, typed Admission and Citation Audit providers, and an authoritative D08 PA-08 assessment. Runtime Population routes remain disabled. |
| Member 3 | Merged #92 composes Knowledge creation, initial Citation evidence and exact Source-use checks under one UnitOfWork. Creation requires Village-scoped Knowledge W. Citation requires independent exact object-scoped Source Attribution W and an exact trusted Source-use binding before protected Source lookup. | The creation composition is unregistered. It requires real D16, Village eligibility, Source rights and typed Audit providers. Material revision and authoritative current meaning remain separate. Native Population attachment #104 and the current-meaning provider #105 were open at this baseline. |
| Member 4 | Real VillageCreated Audit participates in CreateVillage. Verification requires exact claim-scoped V, trusted author and material-editor history, and authoritative current meaning and evidence head. Controlled retirement uses exact claim-scoped T_C and D14 approval. | Verification and retirement boundaries are unregistered. Current-meaning, typed persistence/Audit and the required operational authority remain gated. Runtime S, T_C and G remain disabled. |

The bounded Population IAM, finalization and orchestration decisions record
Member 1 ownership of IAM, Member 2 ownership of admission, Member 3 ownership
of Source/Citation, and Member 4 ownership of typed Audit. Member 4's conditional
Population Audit acceptance covers the one immutable observation target and the
same-transaction append. Broader operational integration still needs its
own provider and joint evidence. [Member 1 decision](https://github.com/Qaryati-Team/Qaryati/issues/71#issuecomment-7167461418) · [Member 2 decision](https://github.com/Qaryati-Team/Qaryati/issues/71#issuecomment-7167666952) · [Member 4 decision](https://github.com/Qaryati-Team/Qaryati/issues/71#issuecomment-7166352579)

F04 provisioning, U01 actual grant administration and U02 field classification
remain deferred. Unknown fields stay non-public. Source rights remain subject
to U04. This work package supplies no formal Phase 2 or M3 acceptance.

## Public eligibility before query execution

PublicEligibility checks every selected, filtered, sorted and aggregated field
against a ClassificationRegistry before invoking the query executor. A protected,
unknown, malformed or unavailable field denies the whole plan, so it cannot
influence search, count or pagination and then be redacted afterward. Plans are
runtime-branded and immutable, with explicit `classification=Public` and
`retired=false` record constraints. Forged plans fail `requirePublicPlan`.

The owning read adapter must apply those predicates and positive field lists
before query operations, pagination and serialization. This module does not
query another module's data. Real query adapters must agree on classification
snapshot/transaction consistency before use; a plan is not indefinite publication
authority. The default runtime registry returns Unknown for everything. Tests
and the isolated coursework composition provide explicit fixture classifications.
U02 field decisions are still pending. Verification and admission confer no
publication rights.

## FINAL-01 on Windows PowerShell

From the repository root, use Node.js 24 and a running Docker Engine with Compose v2.24.4 or later.

```powershell
.\demo\start.ps1
$api = 'http://127.0.0.1:3000/api/v1'
$sessionFile = Join-Path $env:LOCALAPPDATA 'Qaryati\qaryati-coursework\sessions.json'
$sessions = Get-Content -Raw -LiteralPath $sessionFile | ConvertFrom-Json
$headers = @{ Authorization = "Bearer $($sessions.contributor)" }
Invoke-RestMethod "$api/health"
Invoke-RestMethod "$api/villages"
Invoke-RestMethod "$api/villages/final01-demo-orchard"
Invoke-RestMethod "$api/villages/final01-demo-orchard/population-observations" -Headers $headers
Invoke-RestMethod "$api/villages/final01-demo-orchard/knowledge-claims" -Headers $headers
```

The command builds the coursework images, waits for PostgreSQL, applies its explicit migrations, seeds fictional records, and waits for API readiness. Repeating it keeps the named volume and fixture counts and refreshes the one-hour demo sessions. The session file also contains the separate verifier, retirement, and ungranted credentials. Citations appear in the authorized Knowledge responses. Verification and retirement are protected POST operations. Audit persists in PostgreSQL and has no public read endpoint.

The default project is `qaryati-coursework`. The script rejects an occupied loopback port. If the standard Qaryati API already uses port 3000, verify its Compose project and stop its API service only before starting the coursework profile. `-Port 3300` runs beside a standard API when 3300 is free. The coursework database has no host port. To run the write-inclusive smoke once on a fresh project, use a separate project and free port.

```powershell
.\demo\start.ps1 -Project qaryati-coursework-smoke -Port 3300
$smokeSessions = Join-Path $env:LOCALAPPDATA 'Qaryati\qaryati-coursework-smoke\sessions.json'
node demo/smoke.mjs $smokeSessions 3300
```

`-EnableNominatim` enables deliberate one-at-a-time lookups on this profile. Use `POST /api/v1/villages/candidate-lookup` with the contributor bearer and `{"query":"Ramallah","publicPlaceOnly":true}`. Results are unverified, attributed suggestions. The lookup does not create or change any Village. Keep the provider disabled for smoke and load tests and never submit personal or confidential queries. [Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/).

On 6 December 2026, Windows Compose served the 43 existing HTTP smoke cases on port 3000. On the fresh seed, 18 migrations applied and a subsequent run applied zero. Counts stayed at 3 Villages, 2 Population observations, 10 Knowledge claims, and 4 Sources across initialization runs. The smoke added one fictional Village and one fictional Knowledge claim. The authenticated Ramallah lookup returned two attributed, unverified results, with no persisted changes. The separate k6 coursework stack passed 76 list/detail requests (15.61 ms average, 38.08 ms p95, 7.51 requests/s) and 38 writes (55.51 ms average, 100.38 ms p95, 3.59 requests/s). Both runs recorded zero errors. All 38 benchmark writes had matching VillageCreated audits. These measurements use two VUs for ten seconds each and establish this run's performance only.

## FINAL-01 local coursework demo

Use Node 24, OpenSSL, Docker Engine and Compose v2.24.4 or newer. From the
repository root, create a dedicated Compose project with generated local secrets.
The API binds to loopback and the disposable database has no host-published port.
Use fictional data only.

```bash
umask 077
demo_dir="$(mktemp -d)"
demo_project="qaryati-final01-$(openssl rand -hex 4)"
cat > "$demo_dir/compose.env" <<EOF
DB_NAME=qaryati_final01_demo
DB_USER=qaryati_final01_demo
DB_PASSWORD=$(openssl rand -hex 32)
DEMO_DB_ADMIN_PASSWORD=$(openssl rand -hex 32)
PORT=3300
EOF
demo_compose() {
  docker compose --env-file "$demo_dir/compose.env" -p "$demo_project" \
    -f docker-compose.yml -f docker-compose.demo.yml "$@"
}
demo_compose build api db
demo_compose up -d --wait db
demo_compose run --rm -T --no-deps api node -r ts-node/register demo/main.ts migrate
demo_compose run --rm -T --no-deps api node -r ts-node/register demo/main.ts seed \
  > "$demo_dir/sessions.json"
demo_compose up -d --wait api
curl -fsS http://127.0.0.1:3300/api/v1/health
```

Run the end-to-end smoke once on a fresh project before trying state-changing requests manually.

```bash
node demo/smoke.mjs "$demo_dir/sessions.json" 3300
```

The smoke walks through the Village query controls and scoped edits, attributed Population History, Knowledge create/revise/Citation attachment, authorized and denied assessment, controlled retirement and post-retirement disclosure. Its fictional claim and revision IDs come from seed, read, or write receipts.

### Browse the fixtures with curl or API-Dog

Use the API-Dog desktop client or local agent with base URL `http://127.0.0.1:3300/api/v1`. The [implemented OpenAPI](../architecture/api/openapi-coursework.json) gives request examples and receipt shapes. See the [import instructions](../architecture/api/REST_API_CONTRACT.md#import-the-implemented-api-into-api-dog). Store bearer values in private local settings.

```bash
demo_url=http://127.0.0.1:3300/api/v1
demo_session() {
  node -e 'process.stdout.write(require(process.argv[1])[process.argv[2]])' \
    "$demo_dir/sessions.json" "$1"
}
curl -fsS "$demo_url/villages?sort=name&limit=1"
curl -fsS "$demo_url/villages?q=orch&name=Demo%20Orchard"
curl -fsS "$demo_url/villages/final01-demo-orchard"
curl -fsS -H "Authorization: Bearer $(demo_session contributor)" \
  "$demo_url/villages/final01-demo-orchard/population-observations"
curl -fsS -H "Authorization: Bearer $(demo_session contributor)" \
  "$demo_url/villages/final01-demo-orchard/knowledge-claims?limit=20"
```

The seed file contains `contributor`, `verifier`, `retirement`, `ungranted`, `expired`, and `revoked` sessions. It also reports the committed `targets.overview` and `targets.retirement` claims for lifecycle demonstration. The contributor has the existing Village and exact Knowledge/Source Attribution rights. The named verifier and retirement actor have separate, exact lifecycle scopes. The ungranted session authenticates without protected-write authority.

To walk through the mutations manually on a fresh project, send the following requests using the [implementation examples](../architecture/api/openapi-coursework.json).

1. With the contributor session, `POST /villages/final01-demo-orchard/knowledge-claims` with a fictional statement, change reason, and approved origin `fictional:source/1`. Keep the `claimId` returned with revision 1.
2. On that same claim, `POST .../revisions` with `expectedRevision: 1`, a changed statement and its approved Citations, then `POST .../citations` against the new revision and current evidence version. The operations preserve the earlier revision and its evidence.
3. With the verifier session, `POST /assessments` using the seeded `targets.overview` claim, its current meaning revision and evidence version. The contributor session yields 403 on the same action because it authored the claim.
4. Try `POST /retirements` with the ungranted session first. Then use the retirement session for the same seeded `targets.retirement` claim and its current revision. A later GET for that claim yields 404 even though its historical rows remain in PostgreSQL.

Use the following read-only commands in the same temporary Compose project to inspect persisted Audit and the two intentional fictional coordinates.

```bash
demo_compose exec -T db psql -U postgres -d qaryati_final01_demo <<'SQL'
SELECT action, actor_id, count(*) FROM change_audit_event GROUP BY 1, 2 ORDER BY 1, 2;
SELECT action, actor_id, count(*) FROM knowledge_d11_audit_event GROUP BY 1, 2 ORDER BY 1, 2;
SELECT action, actor_id, count(*) FROM verification_d11_audit_event GROUP BY 1, 2 ORDER BY 1, 2;
SELECT action, actor_id, count(*) FROM knowledge_retirement_d11_audit_event GROUP BY 1, 2 ORDER BY 1, 2;
SELECT village_id, latitude, longitude, terrain FROM coursework_village_location ORDER BY village_id;
SQL
```

The contributor can edit `final01-demo-editable`. Editing `final01-demo-orchard` returns 403. Public Village reads show only the Orchard and Ridge fixtures and their current approved display names. Authenticated Knowledge may be eligible for all three fixture Villages, including the Workshop. Created Village records stay outside the public list. Named historical conflicts remain independent claims or observations. Required Audit and lifecycle checks share the owning persistence transaction.

### Configuration, renewal and cleanup

The coursework image requires `NODE_ENV=test`, `QARYATI_COURSEWORK_DEMO=true`, `db:5432`, and the dedicated database and restricted owning role `qaryati_final01_demo`. The API maps to loopback port 3300 via `PORT`. Generate separate database and admin passwords. The coursework configuration disables Nominatim by default and keeps TypeORM synchronization and startup migration disabled. The normal image contains no demo provisioner.

Local sessions expire after one hour and persist as digests. API container logging is disabled and the seed command writes credentials to the private redirected file. Repeat the seed command to renew sessions and keep the existing history and Audit. CORS stays disabled, so use a local client. The API exposes structured `application/problem+json` errors and its protected DTOs reject unsupported inputs.

The candidate endpoint is an optional standard-runtime integration. In the demo explain, rather than call, its authorization, provider boundary, timeout, rate limit, bounded cache and no-retry decision. The recorded live lookup returned an empty candidate list, and unverified results are never persisted as Village data. The historical k6 report shows improved read latency and mixed authenticated write results. [External evidence](../architecture/INT01_LIVE_INTEGRATION_EVIDENCE.md) · [Performance evidence](../../perf/k6/BASELINE.md) · [Architecture and trade-offs](../architecture/COMPONENT_AND_MODULE_ARCHITECTURE.md).

Use the same project variables to clean up only this disposable project.

```bash
demo_compose down --volumes
rm "$demo_dir/sessions.json" "$demo_dir/compose.env"
rmdir "$demo_dir"
```

### FINAL-01 verification

#### Merged-main acceptance

The clean acceptance run on December 4, 2026 used merged `main`
`92e78b83ca76e832d1623cf578b97dbbae46d5a3` after PR #183, with Node
24.18.0, npm 11.16.0, standalone Docker Compose v2.39.4 and disposable
PostgreSQL 18.7. The implementation tree matched the merged PR head.

| Acceptance check | Observed result |
| --- | --- |
| Clean Compose and database readiness | Both images built. PostgreSQL and the coursework API reached healthy status. The loopback health request returned 200 with `{"status":"ok","database":"up"}`. |
| Explicit migrations and provisioning guards | 18 applied on a fresh volume and zero on repeat. Pre-migration seed was rejected without creating the migrations table. Production-mode seed was rejected. |
| `node demo/smoke.mjs` | 43/43 live HTTP scenarios passed. The smoke covered Village queries and edits, attributed Population History, Knowledge and exact-revision Citation, session and scope denials, independent assessment and controlled retirement. |
| Persisted provenance and Audit | PostgreSQL confirmed exact actors and targets. The observed Audit included two Village writes, 11 claim creations, two meaning revisions, 14 Citation events, one assessment and one retirement. Retired history and its Citation remained stored. |
| Session renewal and cleanup | Renewed all six tokens. Claim targets and the checked revision, Citation, location and Audit snapshots matched before and after renewal. The disposable Compose containers, network, volume and local credentials were removed. |
| PostgreSQL general integration | `npm run test:integration` with `IDENTITY_TEST_ALLOW_SCHEMA=true` and `SOURCE_TEST_ALLOW_SCHEMA=true` passed 283 tests across 16 suites. Zero failed and 464 were skipped under this opt-in profile. The run included the coursework tests for required Audit rollback. |
| Restricted Village reads | `npm run test:integration -- --runTestsByPath test/village-read.integration.ts` passed 8/8 against its dedicated database and restricted role with `VILLAGE_READ_TEST_ALLOW_SCHEMA=true`. The separate integration container and credentials were removed. |
| Install, quality and Jest | `npm ci`, typecheck, build, lint, formatting and Git whitespace checks passed. `npm test` passed 2,315 tests across 69 suites with zero failed or skipped. |

The team separately confirmed the manual import of **14/14 endpoints** and
**34/34 schemas** into Apidog project **Qaryati**, module **Qaryati Coursework
API**. The checked-in OpenAPI has the same totals. The workspace check
verified the documentation import. Live API calls inside Apidog remain
unverified. [Import record and source](../architecture/api/REST_API_CONTRACT.md#import-the-implemented-api-into-api-dog).

The scope is the local synthetic coursework runtime. Population write HTTP,
production deployment, operational grant and real-data rights, and instructor
acceptance remain outside this evidence. The performance figures and external
provider results remain tied to their recorded runs. After the acceptance
documentation is human-merged, the team can review this evidence and close
the shared issue. [Runtime limits](../architecture/RUNTIME_IMPLEMENTATION_STATUS.md#8-documentation-and-remaining-acceptance-gaps) · [Issue #178](https://github.com/Qaryati-Team/Qaryati/issues/178).

#### PR #183 implementation evidence

The integrated runtime was tested on December 4, 2026 at
`1ad1cdebff6f65ce7485ffad606479c49f9b1685` with Node 24,
PostgreSQL 18.7 and standalone Docker Compose v2.39.4.

| Command or check | Result |
| --- | --- |
| `npm ci`, `npm run typecheck`, `npm run build`, `npm run lint`, `npm run format:check`, `git diff --check` | Passed. The dependency lockfile matches approved main. |
| `npm test` | 69 suites, 2,315 passed, zero failed or skipped. |
| `npm run test:integration` with `IDENTITY_TEST_ALLOW_SCHEMA=true` and `SOURCE_TEST_ALLOW_SCHEMA=true` | 16 suites passed. 283 tests passed, zero failed, 464 skipped under the configured opt-in profile. |
| Restricted Village read and focused coursework lifecycle PostgreSQL | 8 Village read and 4 coursework HTTP tests passed with zero failures or skips. The coursework suite is included in the general profile. It also verified that a revoked Village grant denies access before the protected claim-slot query. |
| Fresh coursework Compose and `node demo/smoke.mjs` | 18 explicit migrations, zero on repeat, and 43 HTTP scenarios. Provisioning before migration and in production mode was denied. |
| Persisted PostgreSQL evidence | Confirmed the exact actor and target for Village writes, Knowledge creation, revision, Citation, assessment and retirement. Historical revisions and Citations remained after retirement. |
| Mandatory Audit failure | PostgreSQL HTTP tests forced the required assessment and retirement Audit inserts to fail. Both writes returned 503 and the owning transaction rolled back. |
| Repeat seed and cleanup | All six demo sessions renewed. Claim IDs, revisions, Citations, location rows and typed Audit matched the previous persisted snapshot. Disposable containers, volumes and local credentials were removed. |
| Implemented OpenAPI | Validated against the official OpenAPI 3.0 schema. All local references, path parameters and 14 operation IDs across 11 paths resolved. The subsequent workspace import is recorded above. |

An earlier provisional Compose migration invocation exited 1. The isolated
database and restricted role were checked directly before running the fresh
committed build above. The Compose tests used synthetic data throughout.

#### Earlier PR #179 evidence

Local implementation SHA `6d1d32e0bad76a06012317298b1264ea1467a76d` was
tested on December 4, 2026 with Node 24 and disposable PostgreSQL 18.7.

| Command or check | Result |
| --- | --- |
| `npm ci`, `npm run typecheck`, `npm run build`, `npm run lint`, `npm run format:check` | Passed |
| `npm test` | 67 suites, 2,306 passed, zero failed or skipped |
| `npm run test:integration -- --runTestsByPath` against the isolated `_test` database | Six suites covering database readiness, Identity, Village HTTP, Audit, Population authorization, and retirement persistence. 128 passed, zero failed or skipped. |
| Same integration command for `test/village-read.integration.ts` with its restricted role and opt-in | Eight passed, zero failed or skipped |
| Compose build, database and API startup, explicit `migrate`, `seed`, and health | Passed. Seven migrations applied initially and zero on rerun. The production-mode seed attempt was rejected. |
| `node demo/smoke.mjs` | 14 HTTP scenarios passed, covering successful reads/create/update, four session failures, insufficient authority, wrong resource scope, structured validation, and hidden records. |
| Repeat seed and disposable cleanup | Passed. Issued fresh sessions, preserved the revised Village and both trusted Audit rows, and removed the demo volume, test container and local credentials. |

The PostgreSQL Village HTTP suite forced the real required Audit insert to
fail and verified rollback of the Village revision and related rows. The
verification and retirement application suites exercised their existing
independent actor, authority, and mandatory Audit checks. That run covered the earlier Village-only HTTP smoke.

The host had Docker Engine but no installed Compose plugin. Verification used
the checksum-verified standalone Compose v2.39.4 executable. The initial
database bind mount was denied by the host. The checked-in Dockerfile now
copies the init script into the isolated PostgreSQL image and the smoke run
used that image.

## Persistence and explicit migrations

The IAM schema has `iam_principal`, `iam_session`, and `iam_authority`, alongside
the separately owned Village schema registered by the composition above.
Session/authority principal references use RESTRICT FKs; token digests are
format-checked and unique; authority validity intervals and responsibility/
permission values are constrained. Principal lookup indexes support session and
authority queries. No raw tokens, operational seeds or public identities are
committed. The authority JSON representation is a local/test implementation
proposal requiring technical acceptance before integrated operational use.

Entities and the migration are registered, with `synchronize=false` and
`migrationsRun=false`. Starting the API does not create tables. After reviewing
the change against an isolated development database, explicitly run:

```bash
npm run migration:run
```

The CLI reads validated environment configuration. Automatic destructive rollback
is intentionally refused: retaining or removing session/authority evidence needs
an explicit reviewed data/retention migration. No production migration or
credential operation is performed by this PR.

## Executable validation and coverage limits

```bash
npm ci
npm run typecheck
npm run build
npm run lint
npm run format:check
npm test
# Explicit opt-in; point only to a dedicated empty test database.
# Set DB_HOST/DB_PORT/DB_USER/DB_PASSWORD for that isolated instance.
DB_NAME=qaryati_issue26_test IDENTITY_TEST_ALLOW_SCHEMA=true npm run test:integration
git diff --check
```

The PostgreSQL suite refuses to create its schema without explicit opt-in and a
database name ending in `_test`. It creates a randomly named schema, applies the
real migration twice to check replay behavior, uses synthetic rows, and drops
only its own schema. It never resets public or existing application tables.
The foundation smoke test still expects an empty public schema. CI supplies a
dedicated `qaryati_ci_test` database and the explicit opt-in.

CI sets nonsecret database settings and `IDENTITY_TEST_ALLOW_SCHEMA=true` in
the job environment, before Jest discovery (including Village suite selection).
It masks a newly generated password, exports it to later steps with GITHUB_ENV,
and writes only that password to the ignored Compose `.env`. Thus Compose and
the host test process use the same database without depending on `.env` loading
inside a Jest worker. The identity opt-in/name checks and unique-schema cleanup
are unchanged. Never print the environment or generated password.

The separate exact-head SEC-02 CI job verifies its checkout, both isolated
database identities and the restricted role. It runs the Knowledge creation and
Population authorization suites by path and checks the JSON report, including
the new rollback cases and zero skips. The general Compose job continues to
exercise the rest of the backend under its own opt-in profile.

| Evidence level | Tests and traceability |
| --- | --- |
| Pure policy | `identity.spec.ts` and the #94 matrix tests exercise all 56 PM cells plus denial, scope, provenance, and U02 pre-query gating (ST-01 at the policy boundary). Full host-operation acceptance is broader than those rules. |
| Synthetic application | `population-application.spec.ts` covers exact scope and rollback-only malformed denial. `citation-security-integration.spec.ts` covers independent Source Attribution W, exact target binding and protected lookup ordering. Verification and controlled retirement fixtures cover bounded V/T_C checks and separation. |
| Real PostgreSQL with synthetic Audit or rights participants | `population-authorization.integration.ts` exercises PM-06-C, PA-14 and ST-02/ST-15, including an ignored malformed denial after staging changes. `knowledge-creation-integration.integration.ts` exercises PM-07-C/PM-08-C and D11/PA-27, including expiry of either IAM grant or Source-use and rollback of claim, revision, association, events, head and synthetic Audit. |
| Integrated host operation | `village-http.integration.ts` and `audit.integration.ts` exercise PM-04-C, PA-27, applicable ST-03/ST-15 cases, and the atomicity guarantee underlying ST-10 with real VillageCreated Audit. Audit tests cover both revocation lock orderings, failed deferred constraints, foreign or closed capabilities and uncertain commit acknowledgement. |

Issue #26 remains partially complete until shared contract decisions, dependent
business adapters, remaining applicable acceptance evidence and human merge are
actually delivered. Operational provisioning, privileges, field classification,
source rights and deployment retain their separate requirements. Peer review
is optional under effective E17-A2 and recommended for these shared security
contracts; no reviewer acceptance is invented here.

## FINAL-01 dependency audit

On December 4, 2026, the pre-fix dependency baseline reported 28 affected entries in
`npm audit` and four in `npm audit --omit=dev`. Both included one critical
entry for `cross-spawn` on Windows. The compatible lockfile update to
`cross-spawn@7.1.2` cleared both of its advisories.
[Command injection advisory](https://github.com/advisories/GHSA-ghv9-86vm-4v8m),
[argument injection advisory](https://github.com/advisories/GHSA-m6qr-m48x-3xhh).

The final coursework lockfile matches the PR #179 updated lockfile. A fresh final coursework audit also reports 27 moderate entries in `npm audit` and three
moderate entries in `npm audit --omit=dev`. Both return exit 1 and report zero
high or critical findings. The production entries are TypeORM, glob and
minimatch. Glob cancellation and pattern matching can cause extra traversal,
resource use or unexpected matches. The application registers entity and
migration classes explicitly and accepts no external glob patterns. npm
proposed TypeORM 1.1.4 to clear the production chain. That major upgrade
requires compatibility work beyond FINAL-01.
[Glob cancellation advisory](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4),
[minimatch resource-use advisory](https://github.com/advisories/GHSA-g3hv-75wg-m249),
[minimatch escaping advisory](https://github.com/advisories/GHSA-c859-jr93-m5j4).

The full audit also flags the Jest/coverage and ESLint/TypeScript tooling
chains, including the glob ignore-pattern expansion advisory. These tools
process repository-controlled paths and configuration in local and CI
workflows. The reported tooling chains remain on compatible locked versions
pending upstream fixes or a tooling upgrade with independent verification.
[Glob ignore-pattern advisory](https://github.com/advisories/GHSA-qxr8-q827-836c).

The final integration retained the approved lockfile. Rerunning both audit
commands on December 4 reproduced the 27 moderate full and three moderate
production-only findings, with exit 1 for each command.

Implementation references:
[TypeORM transactions](https://typeorm.io/docs/transactions/),
[Nest guards](https://docs.nestjs.com/guards),
[ADR-003](../architecture/adr/ADR-003-AUTHENTICATION-AUTHORIZATION-AND-AUDIT.md),
[Member 1 contract proposal](../planning/MEMBER_1_CREATE_VILLAGE_AUTHORIZATION_CONTRACT_REVIEW.md),
[Member 2 acceptance](../planning/MEMBER_2_CREATE_VILLAGE_CONTRACT_ACCEPTANCE.md),
[Member 4 handoff](../planning/MEMBER_4_AUDIT_FOUNDATION_HANDOFF.md).
