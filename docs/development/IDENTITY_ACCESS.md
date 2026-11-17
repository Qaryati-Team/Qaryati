# Identity, sessions and scoped access

Issue [#26](https://github.com/Qaryati-Team/Qaryati/issues/26) now has executable
development infrastructure under `src/modules/identity`. Development authority
is effective E17-A2, human-merged in
[PR #52](https://github.com/Qaryati-Team/Qaryati/pull/52) at
`f31b307c8e19bbbd7fb9ad2e3adcbb99f536149a`. The original implementation included
Member 2's real CreateVillage application core from PR #53. This continuation
starts from approved main `8c4fc732f8c338fe2a66dbf0d72e32c3eeb1f17a`, the human
merge of PR #54. This is development code with
synthetic test evidence, not production provisioning, operational authority,
public classification or final Phase 2/M3 approval.

## Runtime boundaries

### Composed CreateVillage integration (November 17 continuation)

`VillageIntegrationModule.register()` now exports the existing CreateVillageHandler
composed with AuthenticationService, CreateVillagePolicy, IdentityUnitOfWork and
the real TypeOrmVillageRepository. AppModule imports this composition. Ten
IAM/Village mappings and both existing migrations are now registered, with
automatic synchronization/migration execution still disabled. No new route,
credential, grant or public classification is activated.

`VillageAuditBridge` consumes `IMPORTANT_CHANGE_EVIDENCE.append`: VillageCreated,
typed Village/id, trusted opaque principal, reason and the same transaction.
It validates the active context and trusted actor and marks the transaction
rollback-only on required-append failure even if a consumer catches the error.
`AuthenticationService.actor()` supplies only trusted id/kind, without session
or digest details.

The real Member 4 AUD-01 service is **absent**. Missing dependency refuses
success; there is no fallback audit, clock, storage or independent commit.
A future service module can export this token and be supplied through
`VillageIntegrationModule.register([AuditModule])`. That service must validate
the typed target, generate trusted time and persist within the shared physical
transaction. This is a tested consumer proposal, not Member 4 acceptance or an
audit persistence decision. Synthetic evidence providers exist only in tests.

New test-only HTTP routes exercise the actual composed handler: anonymous and
role spoofing, 403 for absent authority, trusted attribution, 503 for absent or
failed audit/expiry, and an ID-only success receipt. PostgreSQL composition tests
use both real migrations and the real Village repository for success, missing
audit, audit FK failure, revoked authority, expiry during audit and concurrent
revocation followed by denied replay. Existing advisory-lock tests remain.
These assertions support D09/D11/D13, PA-27 and AUTH-01/03/04/06 for CreateVillage
development integration, not full PM/PA/ST or production AUD-01 acceptance.

No supported production public read adapter exists in main: Village persistence
is insert-only, Population has Domain Core only. PublicEligibility remains
Unknown/fail-closed; actual owner query adapters and U02 decisions remain needed.
No dummy read service is introduced. Joint transaction ownership and precise
boundary adoption remain unaccepted team decisions, not manufactured signoffs.
CI now also runs on feature pushes so exact-head validation can finish before
PR creation; PR checks, database safeguards and read-only permissions remain.

- Domain: immutable recognized Principal state; canonical operation/permission
  identifiers; exact type/scope/authority matching. No framework dependencies.
- Application: AuthenticationService/TrustedPrincipalResolver, PolicyDecision,
  CreationScopeResolver, CreateVillagePolicy and PublicEligibility.
- Infrastructure: TypeORM principal/session/authority mappings, IdentityStore,
  explicit migration and IdentityUnitOfWork transaction participation.
- HTTP: default authentication guard, explicit public health exemption and an
  opt-in authorization preflight guard. The existing Problem Details filter
  sanitizes failures. Only the existing health route is exposed by the app;
  test-only protected routes are not application endpoints.

`IdentityModule` exports explicit injectable providers. Shared opaque identity
and transaction contracts moved to
`src/common/application/security-context.ts`; Member 2's existing port file
re-exports them, preserving consumer signatures. There are no direct imports of
another module's ORM entities, and no changes to the Village Domain Core or
CreateVillage orchestration. Member 4's audit persistence is not implemented here.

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

IdentityUnitOfWork invokes the callback in one TypeORM-managed READ COMMITTED PostgreSQL
transaction and returns only after commit. Contexts are invocation-local and
rejected after closure or by another UnitOfWork instance. An allow registers a
mandatory final check; denial poisons the transaction even if a consumer catches
the failure or returns normally. Callback, check, SQL, audit or commit rejection
aborts the transaction. Unknown commit acknowledgement must not be presented as
definitive rollback or successful automatic retry.

Authorization takes a shared transaction advisory lock `(72619, 26)`; session
insertion/revocation, principal disabling and authority revocation adapters take
its exclusive counterpart. The locks last through physical commit, providing
a serial order between authorized work and those authority changes. No stale
cache is used. Every future authority writer must use the same protocol. Direct
SQL/another adapter that bypasses it is outside the guarantee. The single IAM
coordination lock favors clarity over write concurrency; review contention and
lock ordering before broader use. Callers must not await an exclusive IAM
mutation from inside a transaction already holding its shared lock.

Expiry is evaluated against a fresh database timestamp at each evaluation,
including the final precommit check. Session and authority predicates use the
same timestamp. **This is a logical precommit authorization boundary, not a
promise that a credential stays unexpired until a later physical WAL commit.**
Expiration during the callback causes rollback; expiry after the final logical
boundary does not retrospectively change that decision. Precise acceptance of
this boundary is joint identity/transaction/audit integration work, not an
already accepted shared contract.

The adapter implements the existing UnitOfWork shape as a proposed shared
implementation; it does not appoint its formal owner or approve Member 4's
event/target contract. Consumers receive an opaque context. Only infrastructure
adapters use `IdentityUnitOfWork.manager(context)` to participate physically;
application ports never expose an EntityManager. Integration tests use the real
Member 2 handler and synthetic SQL content/audit adapters to demonstrate common
context, trusted actor, commit and audit-FK-failure rollback. Those test tables
are not Village/Audit production persistence or acceptance of its schema.

After integrating approved main through PR #55 (Village persistence) and PR #59
(Population Domain Core), the same isolated suite also applies both real
migrations and uses TypeOrmVillageRepository with IdentityUnitOfWork. It verifies
successful creation and complete seven-table Village rollback on synthetic
typed-audit failure. This continuation also registers the existing Village
mappings and migration in the application; schema synchronization and automatic
migration execution remain disabled. The audit fixtures remain synthetic.

Deferred Village completeness constraints run at database commit, after the
application's final authorization check. Their failure still rolls back the
whole transaction; successful final authorization alone is never a commit
receipt. Advisory locks remain held during this deferred-constraint phase.
The expiry-to-physical-commit gap and shared/exclusive lock contention remain
limitations; perform no external I/O or nested exclusive IAM mutation while
holding the shared lock. Existing statement timeouts bound database statements,
not an arbitrary application callback's total duration. Direct SQL writers that
bypass the IAM protocol remain outside its guarantees.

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
authority. The runtime registry returns Unknown for everything. Only tests
supply Public/Protected fixtures. No U02 field decision or actual public read
route is enabled, and verification/admission never implies publication.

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

- `identity.spec.ts`: trusted provenance, token generation/digest, expiry/replay,
  denial/ambiguity, operation/type/village/object/evidence scopes, privileged
  separation, independent verification and pre-query classification.
- It reads all 56 PM specifications from the canonical Markdown and checks
  their mappings and foundation-level allow/deny predicates with synthetic
  authority. **This is not full host-operation or end-to-end acceptance of all
  56 cells.** Population/history/verification/retirement business behavior and
  real governance evidence remain outside these assertions. Canonical PA/ST
  records are not relabeled PASSED.
- `identity-http.spec.ts`: real Nest guards and Problem Details on test-only
  routes; actor/role spoofing, replay, denial and unavailable state.
- `identity.integration.ts`: real migration/constraints/digest persistence,
  revocation/disable, CreateVillage consumer integration, atomic audit failure,
  expiry rollback and observed PostgreSQL advisory-lock contention in both
  revocation orderings. No fake concurrency pass based only on a timer.

Issue #26 remains partially complete until shared contract decisions, dependent
business adapters, remaining applicable acceptance evidence and human merge are
actually delivered. Operational provisioning, privileges, field classification,
source rights and deployment retain their separate requirements. Peer review
is optional under effective E17-A2 and recommended for these shared security
contracts; no reviewer acceptance is invented here.

Current production dependency audit (`npm audit --omit=dev`, November 17, 2026)
reports three moderate affected package entries: TypeORM and its glob/minimatch
chain; no high or critical findings. The audit exits 1. These existing findings
remain unresolved. This change uses explicit entity/migration classes rather
than filesystem globs, and accepts no external patterns. The suggested TypeORM
major upgrade requires separate compatibility work; no forced dependency update
or claim of production readiness is made.

Implementation references:
[TypeORM transactions](https://typeorm.io/docs/transactions/),
[Nest guards](https://docs.nestjs.com/guards),
[ADR-003](../architecture/adr/ADR-003-AUTHENTICATION-AUTHORIZATION-AND-AUDIT.md),
[Member 1 contract proposal](../planning/MEMBER_1_CREATE_VILLAGE_AUTHORIZATION_CONTRACT_REVIEW.md),
[Member 2 acceptance](../planning/MEMBER_2_CREATE_VILLAGE_CONTRACT_ACCEPTANCE.md),
[Member 4 handoff](../planning/MEMBER_4_AUDIT_FOUNDATION_HANDOFF.md).
