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
append failure. Test-only HTTP routes exercise the composed handler and generic
Problem Details responses. The Village REST adapter is tracked separately in
[PR #85](https://github.com/Qaryati-Team/Qaryati/pull/85).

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

Register business checks and policy decisions during the callback. Denial and
required audit errors mark the transaction rollback-only. After the callback,
the owner runs the registered business checks, forces PostgreSQL deferred
constraints with `SET CONSTRAINTS ALL IMMEDIATE`, and runs final authorization
checks. The SQL step also rejects a transaction already aborted by a caught
statement failure. Authorization checks read state; they cannot register more
checks, change data or defer constraints. A receipt is available only after
commit acknowledgement. On lost acknowledgement, return an unavailable outcome
and treat persistence as unknown. Replay requires an accepted idempotency or
reconciliation contract.

Authorization takes a shared transaction advisory lock `(72619, 26)`; session
insertion/revocation, principal disabling and authority revocation adapters take
its exclusive counterpart. The locks last through physical commit, providing
a serial order between authorized work and those authority changes. No stale
cache is used. Every future authority writer must use the same protocol. Direct
SQL/another adapter that bypasses it is outside the guarantee. The single IAM
coordination lock favors clarity over write concurrency; review contention and
lock ordering before broader use. Callers must not await an exclusive IAM
mutation from inside a transaction already holding its shared lock.

The final policy check uses a fresh database clock sample after prerequisite
reads. It revalidates the same trusted principal, session and exact grant that
authorized the operation. CreateVillage also rechecks that exactly one active
creation grant still determines the intended scope. A different grant becoming
active cannot replace the original authority in flight. The clock sample is the
logical expiry boundary. Physical commit acknowledgement follows it, and the
IAM lock stays held through commit. Keep transactions short and avoid external
I/O while holding that lock. Member 2 and Member 4 review of the shared
ownership and precise precommit contract remains tracked in #70. The
[existing Member 4 agreement](https://github.com/Qaryati-Team/Qaryati/issues/29#issuecomment-6959573154)
covers the VillageCreated event and its atomic participation.

### Dependent operations

| Owner | Expected integration | Availability |
| --- | --- | --- |
| Member 2 | Initial Population admission uses `Add / Correct Population` / `W` / `Population Information` for the Village resolved inside the transaction. | `PopulationAdmissionPolicy` is available for review. Production wiring awaits the Population host in [#71](https://github.com/Qaryati-Team/Qaryati/issues/71) and accepted source/evidence and audit contracts. Corrections need their own target contract. |
| Member 3 | The Knowledge adapter proposes `Maintain Historical Knowledge` / `W` / `Historical Knowledge` for the creation Village or exact material revision claim. Source registration and citation use need separate `Maintain Source Attribution` / `W` scope decisions. Registration needs trusted actor and exact source/purpose scope. Citation append needs its exact typed target, current revision/evidence head and existing-source-use scope. | The merged Knowledge persistence remains unregistered. Source and citation contracts in [#72](https://github.com/Qaryati-Team/Qaryati/issues/72) still need accepted production operation/type/scope mappings and audit adapters. |
| Member 4 | Verification requires `Verify Information` / `V` for the exact typed object and authoritative editor independence in the same transaction. Retirement, audit inspection and access assignment have distinct `T_C`, `G` and `S` rules. | Verification remains unavailable in the runtime store pending editor/head, persistence and audit integration. The runtime grants no `T_C`, `G` or `S` authority. |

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
  expiry rollback and PostgreSQL advisory-lock contention.
- `audit.integration.ts`: real `VillageCreated` evidence and Village rows,
  both observed PostgreSQL lock orderings, logical session/grant expiry,
  creation-scope ambiguity and grant replacement, deferred constraints, caught
  failure rollback, foreign/closed contexts and simulated acknowledgement loss
  after a real commit.
- CreateVillage host evidence maps to PM-04-C and PA-27, and supports the
  authentication, attribution and expiry parts of ST-03 and ST-15. The exact
  scope predicate and prepared Population adapter support PA-14 and ST-02 at
  the policy level. Village audit rollback exercises the D11 guarantee behind
  ST-10. Integrated Population and Knowledge update cases remain pending.
  Unknown-field suppression is covered at the policy boundary for ST-01.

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
