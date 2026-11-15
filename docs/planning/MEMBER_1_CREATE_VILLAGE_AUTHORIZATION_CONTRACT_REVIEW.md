# Member 1 — CreateVillage Authorization Contract Review

- **Status: PROPOSED — CONTRACT REVIEW ONLY; NOT ACCEPTED OR IMPLEMENTED.**
- Prepared: November 15, 2026 (Asia/Gaza), with AI assistance. This is not a
  human reviewer signature or a decision issued on another member's behalf.
- Related work: [Member 1 #26](https://github.com/Qaryati-Team/Qaryati/issues/26),
  [Member 2 #27](https://github.com/Qaryati-Team/Qaryati/issues/27), and
  [Member 4 #29](https://github.com/Qaryati-Team/Qaryati/issues/29).
- Reviewed main: `ddba3dada3e9a46e1c7a2c849ac91ce163714a15`,
  [PR #42](https://github.com/Qaryati-Team/Qaryati/pull/42), human-merged by
  `alaa452` on November 15, 2026 at `08:00:53Z`.
- **E16 remains PROPOSED — NOT EFFECTIVE.** Every new interface, representation,
  consistency rule and integration choice below is **PROPOSED**. Only explicitly
  identified existing policies, technical directions and Member 2 contracts
  carry their previously recorded acceptance.

## 1. Purpose and scope

Answer [Member 2's seven-clause authorization request in #26](https://github.com/Qaryati-Team/Qaryati/issues/26#issuecomment-6883915733)
with a precise application contract for creating Village Information before a
VillageId exists. Recommend a creation-scope representation and an exact policy
decision boundary for human acceptance; do not implement identity, policy,
transactions or another member's module.

The [canonical policies](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md),
[ADR-003](../architecture/adr/ADR-003-AUTHENTICATION-AUTHORIZATION-AND-AUDIT.md)
and [E16](PHASE_4_VIL01_CREATE_APPLICATION_EXCEPTION_E16.md) control over this
proposal. Acceptance of this document would accept only the explicitly agreed
contract clauses, not activate implementation or resolve unrelated gates.

## 2. Existing approved requirements

| Existing authority                                                             | Binding requirement and acceptance limit                                                                                                                                                                                                                                                                                |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D09 and canonical matrix, row 4                                                | **Create Village Information**, permission **W**, requires authenticated Contributor responsibility and explicit operation/type/scope authority. Consumer, V-only and Maintainer-only profiles have D. No role inheritance or global grant is inferred.                                                                 |
| D13                                                                            | Resolve actor exclusively from trusted authentication/delegation context. Submitted usernames, actor IDs and source authors are not authoritative principals.                                                                                                                                                           |
| D11                                                                            | Important identity/geography admission requires trustworthy actor, time, action, typed target and sufficient explanation. Audit evidence is separately protected.                                                                                                                                                       |
| D14                                                                            | Grant approval and delegated assignment execution are separate. Member 1 ownership or a Maintainer label does not appoint operational grant authority. T_C/G/S are not creation authority.                                                                                                                              |
| D15                                                                            | W admission does not classify or publish data. Unknown/unclassified fields and protected evidence stay non-public; retirement independently excludes ordinary public display.                                                                                                                                           |
| E13 / ADR-003                                                                  | **ACCEPTED — TECHNICAL DIRECTION ONLY:** trusted principal adapter, opaque bearer with revocable server-side sessions, scoped default-deny policy and atomic important-change audit. Detailed signatures, provisioning and concurrency remain unaccepted.                                                               |
| [Member 2 acceptance / PR #46](MEMBER_2_CREATE_VILLAGE_CONTRACT_ACCEPTANCE.md) | Exactly M2-CV-01–09 accepted: command content, no authoritative caller context, ID-only result, opaque ID supplier, insert-only repository, ID-conflict outcome, four failure outcomes, Domain Core reuse, and no lookup/merge/upsert/update. Member 1/4/shared contracts are explicitly excluded from that acceptance. |

No new permission-matrix row, product role, universal target entity, credential
mechanism or privileged grant is introduced. The TypeScript spellings below are
proposed application encodings of existing meanings, not an accepted identifier
catalog or HTTP/JSON contract.

## 3. Authorization and governance status

The initial checkout was clean on `feature/phase4-backend-foundation` at
`03b2be7`; cached main was `d299252`. Read-only inspection and remote fetch
established that this branch is an ancestor of current main. Its commits remain
preserved. This task uses a new documentation branch from the verified main
above; no local main branch is created or changed.

| Evidence reviewed                                                                                                                                                                             | Verified disposition at this review                                                                                                                                                                                                                     |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E13, E14 and E15                                                                                                                                                                              | E13 accepts technical directions; E14 permits restricted foundation/planning; effective E15 permits Village Domain Core only. They do not authorize Member 1 authentication/authorization implementation.                                               |
| PRs #36, #37, #38, #40, #41 and #48                                                                                                                                                           | Merged E15 authorization and Domain Core maintenance. Reuse the supplied opaque VillageId, immutable names/context/geography and `Village.admit()`; merge or CI does not establish independent human signoff. E15-A1 applies to governance PR #36 only. |
| PR #44                                                                                                                                                                                        | Merged Member 2 implementation **proposal**, not authorization.                                                                                                                                                                                         |
| [PR #45](https://github.com/Qaryati-Team/Qaryati/pull/45)                                                                                                                                     | Merged E16 **proposal** at `1813c83ac0c82e52ecc67bd04bc3042acd9d5b39`. Its activation conditions remain binding. GitHub returned no submitted reviews and no inline review comments; its conversation contains a request for review, not acceptance.    |
| [PR #46](https://github.com/Qaryati-Team/Qaryati/pull/46)                                                                                                                                     | Explicit Member 2-only acceptance merged at `98a4c9097753035f92d563fe9e295768cf537273`; does not accept identity, creation scope, transactions or audit.                                                                                                |
| PR #42 and [Member 4 handoff](MEMBER_4_AUDIT_FOUNDATION_HANDOFF.md)                                                                                                                           | Now merged design-only audit proposal; action, target and transaction choices remain subject to explicit owner acceptance.                                                                                                                              |
| Issues #26, #27 and #29                                                                                                                                                                       | Open dependency requests, including creation-scope clarification, audit acceptance and UnitOfWork ownership. Assignment is not contract acceptance.                                                                                                     |
| [Issue #8 closure](https://github.com/Qaryati-Team/Qaryati/issues/8#issuecomment-6850316173) / [Issue #23 closure](https://github.com/Qaryati-Team/Qaryati/issues/23#issuecomment-6850313418) | Closed as not planned for administrative reasons. Phase 2 Exit remains **NOT READY / FAIL** and final M3 **NOT ACCEPTED / REVIEW REQUIRED**. Earlier checked tasks and stale “issues open” prose are not gate evidence.                                 |
| [Frontend #31](https://github.com/Qaryati-Team/Qaryati/issues/31)                                                                                                                             | Open planning/handoff package; no frontend implementation authority and no accepted sign-in endpoint.                                                                                                                                                   |

**E16 activation assessment:** condition 3 has Member 2's explicit acceptance.
Condition 2 has a human merge but lacks the required recorded independent review.
Conditions 4–5 lack Member 1 and Member 4/shared transaction acceptance.
Conditions 1 and 6–8 have no complete activation evidence in the reviewed record:
exact owner adoption, shared locations/dependency directions, named independent
implementation reviewer and satisfied applicable protection requirements must be
retrievably confirmed. Do not infer any of them from the merge. This document
does not record an ACCEPTED reply to #26 or approve E16 on a human's behalf.

U01 appointments/use-specific authority, U02 effective field decisions, U04
source rights or an expressly accepted bounded deferral, and U05 human review
remain unresolved at their recorded scope. No operational authority follows
from a synthetic example or a GitHub assignment.

## 4. Minimum dependencies for Members 2–4

| Contract                                    | Consumer need                                                                                                                     | Current acceptance and boundary                                                                                                                                                    |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TrustedPrincipalResolver / TrustedPrincipal | Members 2–4 need stable trusted identity and authenticated provenance; audit attribution must use the same identity as policy.    | Direction accepted in ADR-003; exact shapes below **PROPOSED**. No caller actor or raw credential in command data.                                                                 |
| PolicyDecision / AuthorizationScope         | Members 2–3 need exact operation/type/target decisions; Member 4 needs separately scoped verification/retirement/audit decisions. | D09 semantics approved; exact port and creation variant **PROPOSED**. This review specializes only CreateVillage W.                                                                |
| UnitOfWork / TransactionContext             | Members 2–3 need important writes and Member 4 evidence to share one commit; Member 1 policy must participate.                    | Direction accepted in ADR-002/003; ownership, signatures and concurrency **PROPOSED / UNACCEPTED**.                                                                                |
| PublicEligibility                           | Future reads in Members 2–3 need eligible records and approved fields before filtering, sorting, counts and pagination.           | D15 obligation approved; detailed port and actual U02 decisions remain pending. No new PublicEligibility signature or public projection is needed for this ID-only create receipt. |

Existing-village scope identifies an already established VillageId; object scope
identifies an existing typed object and its applicable village context. Neither
can substitute for authority over a new object. Their future exact variants are
outside this specialization and must preserve canonical type/operation matching.
Members 3–4 must not reuse the creation variant for citation, assessment, G or
T_C operations. CreateVillage has **no Source/Citation dependency** and accepts
none of Member 3's proposed contracts through this review.

## 5. New-object creation scope — PROPOSED decision

| Representation considered                                                            | Assessment                                                                                                                                                                                       |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Future VillageId or sentinel VillageId                                               | Reject. An ID supplied/generated before admission identifies no previously authorized target. A sentinel can accidentally behave as a wildcard. ID generation never creates permission.          |
| Name, geography, affiliation or caller tenant/organization                           | Reject as authority. These are submitted facts, can be unknown or ambiguous, and have no accepted policy mapping to creation rights.                                                             |
| Unqualified collection/global `create-village` scope                                 | Reject as a default. Operation/type alone loses explicit assigned scope and silently grants archive-wide creation. No such global grant is approved.                                             |
| Tagged creation scope with opaque reference to explicitly bounded creation authority | **Recommend, subject to acceptance.** It represents the pre-existing assigned scope applicable to this exact operation/type, without requiring the future object's ID or exposing grant storage. |

Recommend `CreationScope = { kind: 'creation', authorityScope: CreationAuthorityScopeRef }`.
The reference denotes the exact bounded authorization scope applicable to
creating Village Information, resolved from trusted policy state for this
principal and execution. It is a scope reference, not a VillageId, grant-row ID,
bearer capability, organization label or global permission. Possession of the
reference is never sufficient for allow.

This is a **representation proposal**, not a new authority model. D09 approves
explicit operation/type/object-or-village assignment but does not approve a
concrete pre-object creation-scope identifier or mapping. An authorized human
must identify the existing bounded assignment semantics that the reference
would denote, its applicability to new Village objects and trustworthy evidence.
If no such mapping is approved, resolution denies; do not mint a scope or
convert an edit grant into creation rights to make the flow usable. If the
intended mapping would broaden authority, it needs a separate explicit policy
decision rather than being hidden in this encoding.

The server-side resolver receives only trusted authorization context, never the
command, name, affiliation, geography or generated ID. It returns one
unambiguous applicable scope. Missing/invalid authority, multiple unresolved
candidate scopes or an unavailable mapping deny; no arbitrary first-match,
union or “all villages” fallback. Supporting an explicit choice between several
legitimate scopes would need a separately accepted trusted selection contract.

**Synthetic example — NOT EXECUTED:** trusted policy state for principal P
contains an explicitly approved bounded creation assignment represented by S.
Resolving S allows evaluation of `(P, Create Village Information, W, Village
Information, creation(S))`. An edit-only assignment on existing Village V or a
submitted affiliation cannot produce S. If no approved S exists, creation is
denied even when P has Contributor responsibility.

## 6. Framework-independent interfaces — PROPOSED

Illustrative TypeScript declarations for review only; no source file is added.
Opaque symbols stand for application-owned types exported through agreed
contract locations. TypeScript branding is not runtime authentication; trusted
adapters must establish and validate provenance. None of these values may be
constructed from deserialized command properties or accepted by type assertion.

```typescript
declare const principalIdBrand: unique symbol;
declare const principalBrand: unique symbol;
declare const identityContextBrand: unique symbol;
declare const creationScopeBrand: unique symbol;
declare const transactionBrand: unique symbol;
declare const authorizationBrand: unique symbol;

type PrincipalId = string & { readonly [principalIdBrand]: true };
type CreationAuthorityScopeRef = string & {
  readonly [creationScopeBrand]: true;
};

interface TrustedIdentityContext {
  readonly [identityContextBrand]: true;
}

interface TrustedPrincipal {
  readonly id: PrincipalId;
  readonly kind: 'human' | 'client';
  readonly [principalBrand]: true;
}

type PrincipalResolution =
  | { readonly status: 'resolved'; readonly principal: TrustedPrincipal }
  | { readonly status: 'not-authenticated' }
  | { readonly status: 'unavailable' };

interface TrustedPrincipalResolver {
  resolve(context: TrustedIdentityContext): Promise<PrincipalResolution>;
}

interface TransactionContext {
  readonly [transactionBrand]: true;
}

interface AuthorizationContext {
  readonly principal: TrustedPrincipal;
  readonly transaction: TransactionContext;
}

// Narrow encodings of canonical meanings, not a new operation/type catalog.
type Operation = 'Create Village Information';
type InformationType = 'Village Information';

interface CreationScope {
  readonly kind: 'creation';
  readonly authorityScope: CreationAuthorityScopeRef;
}

type AuthorizationScope = CreationScope; // This slice only.

type DenialReason =
  | 'untrusted-or-inactive-principal'
  | 'no-exact-authority'
  | 'invalid-or-ambiguous-scope'
  | 'permission-state-unevaluable'
  | 'transaction-consistency-unavailable';

type CreationScopeResolution =
  | { readonly effect: 'resolved'; readonly scope: CreationScope }
  | { readonly effect: 'deny'; readonly reason: DenialReason };

interface CreationScopeResolver {
  resolve(context: AuthorizationContext): Promise<CreationScopeResolution>;
}

interface PolicyRequest {
  readonly operation: Operation;
  readonly permission: 'W';
  readonly informationType: InformationType;
  readonly scope: AuthorizationScope;
}

interface AuthorizedCreateVillage {
  readonly [authorizationBrand]: true;
}

type PolicyResult =
  | {
      readonly effect: 'allow';
      readonly authorization: AuthorizedCreateVillage;
    }
  | { readonly effect: 'deny'; readonly reason: DenialReason };

interface PolicyDecision {
  evaluate(
    request: PolicyRequest,
    context: AuthorizationContext,
  ): Promise<PolicyResult>;
}

interface UnitOfWork {
  run<T>(work: (transaction: TransactionContext) => Promise<T>): Promise<T>;
}
```

`TrustedIdentityContext` is an opaque handle supplied only by the authenticated
server boundary; its concrete proof/delegation representation stays inside the
identity adapter. `TrustedPrincipal` is not a snapshot of grants and has no
role-based allow flag. Its resolver-issued provenance binds it to the
authenticated execution, allowing policy to revalidate the relevant live trust
state without exposing a session, token digest or persistence identifier.
Human/client kind is descriptive, not an eligibility grant or an approved
delegation mechanism.

`TransactionContext` is valid only during one UnitOfWork invocation. The
coordinator supplies it; callers cannot select it. Every participating adapter
must reject an invented, foreign, closed or reused context. No interface exposes
NestJS request/guard types, TypeORM managers, repositories, database sessions,
grant tables, locks or physical transaction IDs. Final shared file locations
and module exports remain a human/team decision; this review creates no shared
source package or additional generic infrastructure.

## 7. Policy decision and failure semantics — PROPOSED

An allow requires all of the following, evaluated against authoritative state
within the supplied transaction:

1. Authentic resolver provenance, the same authenticated execution, an active
   recognized principal and still-valid authentication/delegation context.
2. Explicit Contributor responsibility and exact **Create Village Information
   / W / Village Information** authority; none can be inferred from another
   role, operation, type or existing-object grant.
3. The exact resolved creation-scope mapping is approved, active, applicable to
   this principal, unambiguous and within its effective bounds.
4. Required authority is neither expired nor revoked, and its authoritative
   state can be evaluated. Any additional restrictions in that assignment must
   be enforceable by the accepted contract; otherwise deny rather than ignore
   them or derive authority from command content.
5. The transaction can enforce the commit-consistency obligation below.

Only `effect: 'allow'` permits the handler to proceed. Missing results, unknown
discriminants, malformed runtime requests, unsupported operation/type/scope,
exceptions, timeouts, unresolved state and lost consistency guarantees never
become allow. A denied or rejected evaluation must abort the callback before
insertion/audit; if work already occurred it must roll back. No cached boolean,
preflight decision or TypeScript type is authoritative.

An allow also **registers a mandatory authorization validity condition with
this UnitOfWork before returning**. `AuthorizedCreateVillage` is an opaque
execution-local acknowledgement bound to principal, operation, type, scope and
transaction; it is not transferable authority or a reusable token. Dropping or
retaining it cannot unregister the commit condition. The registration mechanism
and commit enforcement require shared-owner acceptance; a plain returned permit
with no enforcing transaction participant is insufficient.

Denial details are internal bounded categories, never returned as grant, actor,
session or scope evidence. All explicit denial results, including unevaluable
permission state, map to Member 2's existing `not-authorized` outcome. Identity
resolution `unavailable` and failed infrastructure/commit dependencies may map
to existing `unavailable`, with no reported success; they do not grant authority. Unexpected
policy exceptions abort and produce a sanitized `unavailable`. The team must
accept these proposed mappings; no new application outcome or HTTP status is
introduced. No deny response exposes whether a particular grant exists.

## 8. Transaction and audit consistency — PROPOSED

`UnitOfWork.run()` resolves only after successful commit, never merely after a
successful callback. A callback rejection, registered authorization failure,
insertion conflict, target-validation failure, audit failure or known commit rejection
prevents success and rolls back every write in that transaction. A normal return
containing a failure value is not a rollback signal: failures after any write
must abort, with conversion to Member 2's outcome outside the UnitOfWork.

The authoritative policy decision, Village insertion and required D11 audit
append participate in **one physical transaction**, using the same opaque
context. Policy must revalidate principal/session/delegation and effective
authority, not just compare an ID resolved earlier. Required audit uses the
same trusted principal; actor substitution is prohibited.

**Required consistency guarantee:** authority changes and creation have an
agreed serial order. If revocation, disabling, scope removal or another relevant
authority change takes effect before creation's commit authorization point,
creation cannot commit. If creation commits first, a later revocation does not
retroactively invalidate that committed event. The exact ordering point,
including credential/grant expiry at the trusted commit-time boundary, must be
accepted and demonstrable. No promise of instantaneous cross-system revocation
is made without an enforceable protocol.

**Recommended mechanism for joint review:** transaction-scoped coordination of
all authority state on which the decision depends, with conflict protection
against authority-changing transactions through commit, plus commit-critical
revalidation of trust, effective bounds and expiry. The future infrastructure
review must identify the protected authority set, concurrent-change protocol,
absent-row/phantom handling, trusted clock boundary and lock/conflict ordering.
Every relevant revocation/disable/assignment writer must participate. A final
application check followed by an unprotected commit gap is not sufficient;
neither are an old snapshot, cached role, version number without atomic
validation, or “serializable” isolation named without proving the required
ordering. Time expiry also needs an explicit accepted boundary; locks alone
cannot stop time advancing.

An atomically validated authority-version mechanism is a viable alternative if
it supplies the same guarantee. Choosing locks, versions, isolation, timeout or
expiry protocol is **not finalized here**. If the actual authority/session
store cannot participate in the agreed commit protocol, fail closed; do not
claim same-transaction consistency from unrelated sequential reads. No
infrastructure adapter or database mechanism is authorized by this review.

Audit requirements to agree with Member 4 are the existing proposed
`VillageCreated` action, typed `Village` target with supplied stable VillageId,
target existence/type validated after insertion and before commit, trusted
server time, the validated nonblank command reason, and atomic append. Member 4
owns event/target semantics; this document accepts none on their behalf. The
merged handoff's “existing typed target” can describe the newly inserted Village
inside the same uncommitted transaction; Member 4 must explicitly confirm this
initial-admission interpretation and identify any F03 amendment.

Required audit must never use a second commit, best-effort logging or a
post-commit-only append. Rollback must leave no Village or required audit event.
After successful commit only, return the ID-only result. Lost commit
acknowledgement is an infrastructure uncertainty, not permission to return
success or retry creation automatically; no idempotency/reconciliation contract
is invented. E16 excludes automatic retries until separately accepted.

## 9. Member 2 integration contract — PROPOSED

The handler consumes the accepted M2-CV-01–09 boundary plus these ports only
after explicit shared acceptance and E16 activation. Proposed orchestration:

1. Receive content-only CreateVillageCommand and a separate trusted execution
   context. Resolve principal through TrustedPrincipalResolver. Missing/invalid
   authentication returns `not-authorized`; unavailable identity infrastructure
   returns `unavailable`. Neither starts a successful write.
2. Start UnitOfWork. Construct AuthorizationContext from the resolver-produced
   principal and this transaction. Resolve the creation scope from trusted
   state; abort on any denial.
3. Construct the exact constant operation/type/W request and evaluate
   PolicyDecision in that context. Continue only on explicit allow with its
   registered commit obligation. An optional earlier preflight can reject but
   cannot supply the authoritative allow.
4. Obtain `VillageIdSupplier.next()`, construct values using the existing Domain
   Core and call `Village.admit()`. The ID is an admission identifier, never an
   authorization input. Preserve Member 2's domain-error and ID-conflict mapping.
5. Call `VillageRepository.insert(village, transaction)` once; append mandatory
   D11 evidence through Member 4's subsequently accepted port with the **same**
   context, trusted actor and validated reason. Do not import audit storage.
6. Let UnitOfWork enforce registered authorization validity, audit and commit.
   Only after run resolves successfully, return `{ villageId }`.

This ordering is a proposal within E16's recommended choreography, not a change
to Member 2's accepted command/repository/result semantics. No command accepts
actorId, roles, permission, scope reference, principal handle, authorization
result, audit time or authoritative VillageId. Forged extra input cannot enter
the trusted context. Names, identity facts and geography go only through domain
admission; they cannot select or expand creation authority.

The ID-only application result needs no PublicEligibility projection: it contains
only the accepted application VillageId, with no public record/field projection.
A future transport encoding or public GET still needs separate API/D15/U02
decisions. Creation never marks any field public, verified or source-cleared.

## 10. Member 4 dependencies and required acceptance

| Required decision                         | Responsible acceptance and unresolved boundary                                                                                                                                                                                                                                                                                              |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UnitOfWork / TransactionContext ownership | Project Owner/team must name the authorized shared contract owner. [Member 2's recommendation in #27](https://github.com/Qaryati-Team/Qaryati/issues/27#issuecomment-6883923333) names Member 1 as coordinator/owner, but remains a proposal. Member 4's handoff mentioning Member 1 transaction conventions is not that formal assignment. |
| Commit-consistent policy participation    | Member 1 plus the authorized transaction owner, with Member 4 integration review, must accept condition registration, revalidation, authority-change ordering, expiry boundary and failure mapping.                                                                                                                                         |
| Physical atomicity / rollback             | Shared transaction owner and Members 2/4 must accept same-context participation, successful-commit-only return, mandatory abort behavior and adapter conformance evidence.                                                                                                                                                                  |
| D11 creation event                        | Member 4 must respond to the [audit request in #29](https://github.com/Qaryati-Team/Qaryati/issues/29#issuecomment-6883919788): action, initial Village target, actor/time, reason, target validation and append/rollback.                                                                                                                  |
| Retry, cancellation and uncertain commit  | Shared owner and affected members must accept abort/cleanup and diagnostic behavior. No automatic retry or fabricated definitive rollback after unknown commit outcome.                                                                                                                                                                     |
| Shared contract locations                 | Affected owners must accept public application exports and dependency direction before source files are created. No cross-module ORM imports or universal shared domain model.                                                                                                                                                              |

Member 4's audit acceptance cannot appoint an operational Grant Approval
Authority, approve Member 1 identity/session internals or activate E16 alone.
Member 1 cannot approve Member 4's event storage or detailed FK design.

## 11. Security test matrix — PROPOSED / NOT EXECUTED

Every row is a synthetic future scenario, **NOT EXECUTED**. No test code, runtime
assertion, database experiment or passing application test is delivered by this
documentation task. These cases specialize D09/D11/D13 and ADR-003; they do not
replace the canonical 37 PA / 56 PM or M3 AUTH-01–07 specifications.

| ID       | Synthetic setup/action                                                                              | Required future observation                                                                                                                       | Status       |
| -------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| M1-CV-01 | No authenticated trusted context                                                                    | No resolved principal; not-authorized; no insert or audit.                                                                                        | NOT EXECUTED |
| M1-CV-02 | Unknown, disabled, malformed or forged principal handle                                             | Resolver/policy rejects; type branding or caller ID cannot create trust.                                                                          | NOT EXECUTED |
| M1-CV-03 | Expired/revoked session before resolution or before commit                                          | No allow/commit from stale principal provenance; no partial write.                                                                                | NOT EXECUTED |
| M1-CV-04 | Contributor label but no exact active assignment                                                    | Deny; no W inferred. V/S/G/T_C alone also cannot authorize creation.                                                                              | NOT EXECUTED |
| M1-CV-05 | Edit Village or another operation substituted                                                       | Deny; wrong-operation runtime data cannot match Create Village Information.                                                                       | NOT EXECUTED |
| M1-CV-06 | Exact create operation paired with Population/Knowledge information                                 | Deny; exact Village Information required.                                                                                                         | NOT EXECUTED |
| M1-CV-07 | Foreign creation scope, existing-Village scope, sentinel, missing or ambiguous scope                | Deny; no wildcard, union or future-ID fallback.                                                                                                   | NOT EXECUTED |
| M1-CV-08 | Expired/revoked assignment, invalid permission state, lookup timeout or unavailable mapping         | Fail closed with agreed sanitized not-authorized/unavailable outcome; never insert on uncertain authority.                                        | NOT EXECUTED |
| M1-CV-09 | Revocation/disable/scope removal becomes effective before creation's agreed commit point            | Abort all writes; prove ordering with controlled concurrent execution, not a preflight-only mock.                                                 | NOT EXECUTED |
| M1-CV-10 | Creation commits before authority change; or session/grant expires across final check/commit        | First case retains its valid event; expiry case follows the accepted commit-time boundary and cannot use an unprotected gap.                      | NOT EXECUTED |
| M1-CV-11 | Valid allow followed by domain, insert, audit-target, audit-append or known commit failure          | Abort/rollback all transaction writes; no ID-only success or detached audit. Stable-ID conflict maps to village-id-conflict.                      | NOT EXECUTED |
| M1-CV-12 | Payload/header supplies another actor, role, grant, scope, authorization result or audit time       | Cannot alter trusted principal/request/scope/time; reject or exclude forged fields at the accepted boundary. Audit actor equals authorized actor. | NOT EXECUTED |
| M1-CV-13 | Reuse allow acknowledgement with another principal/context, after rollback, or in a new transaction | Reject; decision and context cannot be replayed as authority.                                                                                     | NOT EXECUTED |
| M1-CV-14 | Valid principal, exact bounded creation authority and successful required operations                | Same context throughout; mandatory validity condition enforced; only committed ID returned; no public-field classification.                       | NOT EXECUTED |
| M1-CV-15 | Permission adapter throws, returns unknown/malformed result, or fails to register commit condition  | Abort; no truthiness-based allow or success after callback alone.                                                                                 | NOT EXECUTED |
| M1-CV-16 | Commit acknowledgement lost or callback cancelled; client attempts automatic retry                  | No false success or assumed rollback of an unknown commit; no automatic replay without an accepted contract.                                      | NOT EXECUTED |

Future application doubles can verify context propagation, denial and handler
ordering. They cannot prove transaction isolation, revocation ordering, clock
boundaries or physical rollback. Those require separately authorized adapter
and database/concurrency verification coordinated with Member 4, truthful
evidence and a distinct human reviewer.

## 12. Explicit exclusions

No authentication/bearer issuance, session persistence, provisioning, grants,
authorization guard/policy implementation, production authority, TypeORM entity,
repository adapter, database session, domain table/migration, REST controller or
endpoint, OpenAPI change, public-field projection/publication, frontend #31,
Population, Source/Citation, verification, audit persistence, real data, provider,
Docker or deployment work is authorized or delivered. No new policy decision
supersedes D09/D11/D13/D14/D15, and no application/security tests are executed.

## 13. Open questions and required human decisions

| Question / decision                                                                                                                | Required owner and evidence before dependent implementation                                                                                                                                                                                          |
| ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What exact existing bounded assignment can authorize pre-object Village creation, and what does its opaque scope reference denote? | Authorized identity/access owner and policy authority must accept the mapping, bounds, applicability and traceable evidence. Otherwise deny. No global scope or inferred geography mapping.                                                          |
| Accept these resolver, principal, scope and policy signatures and failure mappings, or request amendments?                         | Member 1 / authorized identity/access owner, with Member 2 consumer review, must explicitly identify accepted revision/clauses. AI drafting or assignment is not acceptance.                                                                         |
| Who owns UnitOfWork/TransactionContext and where are contracts exported?                                                           | Formal Project Owner/team ownership decision, then affected-owner acceptance. The recommendation in #27 remains unapproved.                                                                                                                          |
| How is active authority maintained through commit, including revocation ordering and time expiry?                                  | Member 1, authorized transaction owner and Member 4 must select and justify an enforceable protocol and future test oracles. A mere final recheck is insufficient.                                                                                   |
| Does VillageCreated on the just-inserted typed Village satisfy initial-admission audit?                                            | Member 4 must accept action/target/time/reason/rollback and identify any F03 or handoff changes. No audit approval is inferred here.                                                                                                                 |
| Are all E16 activation conditions evidenced at the exact intended revision?                                                        | Project Owner and qualified independent humans must provide adoption, shared acceptances, independent governance review, implementation reviewer and applicable protections evidence. Then a separate authorized activation record/task is required. |

For each acceptance, record actual human identity/authority, date, exact artifact
revision, scope, ACCEPTED or CHANGES REQUESTED, evidence link, findings and any
independence limitation. Leave unresolved entries pending. Any change to canonical
authority semantics must use its own explicit decision; no inferred waiver of
U01/U02/U04/U05 or formal gates.

## 14. Acceptance checklist and evidence references

The following are **pending human acceptance**, not completed approvals:

- [ ] Member 1 accepts trusted resolution/provenance and commit-time trust checks.
- [ ] Member 1 accepts exact canonical operation/W/type and the proposed request/result.
- [ ] Authorized humans accept the creation-scope mapping without widening grants.
- [ ] Member 2 accepts consumption and failure mapping without modifying M2-CV-01–09.
- [ ] Project Owner/team appoints the shared transaction-contract owner.
- [ ] Shared owner and Members 1/4 accept enforceable commit consistency and expiry.
- [ ] Member 4 accepts initial Village audit target, action, actor/time/reason and rollback.
- [ ] Affected owners accept contract exports, opacity and dependency direction.
- [ ] Required independent review and remaining E16 activation evidence are recorded.
- [ ] Implementation, if later authorized, starts as a separate task after activation.

Original evidence, retained rather than duplicated or promoted in status:

- [Member 1 request: #26](https://github.com/Qaryati-Team/Qaryati/issues/26#issuecomment-6883915733),
  [shared ownership request: #27](https://github.com/Qaryati-Team/Qaryati/issues/27#issuecomment-6883923333),
  [audit request: #29](https://github.com/Qaryati-Team/Qaryati/issues/29#issuecomment-6883919788).
- [E13](PHASE_3_M3_OWNER_TECHNICAL_APPROVAL_E13.md),
  [E14](PHASE_4_SETUP_AUTHORIZATION_E14.md),
  [E15](PHASE_4_VIL01_DOMAIN_IMPLEMENTATION_EXCEPTION_E15.md),
  [E16 and its activation conditions](PHASE_4_VIL01_CREATE_APPLICATION_EXCEPTION_E16.md#13-activation-conditions),
  [Member 2 acceptance](MEMBER_2_CREATE_VILLAGE_CONTRACT_ACCEPTANCE.md).
- [Canonical D09/D11/D13/D14/D15 and matrix](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md),
  [PA/PM specifications](../analysis/domain/STEP_2_3_POLICY_ACCEPTANCE_CASES.md),
  [domain model](../analysis/domain/DOMAIN_MODEL.md),
  [field inventory](../analysis/domain/FIELD_CLASSIFICATION_INVENTORY.md).
- [ADR-003](../architecture/adr/ADR-003-AUTHENTICATION-AUTHORIZATION-AND-AUDIT.md),
  [ADR-002](../architecture/adr/ADR-002-PERSISTENCE-AND-TRANSACTIONS.md),
  [M3 detailed review](../architecture/M3_DETAILED_CONTRACT_REVIEW.md),
  [contract integrity](../architecture/M3_CONTRACT_INTEGRITY_REFINEMENT.md),
  [component contracts](../architecture/COMPONENT_AND_MODULE_ARCHITECTURE.md).
- [REST proposal](../architecture/api/REST_API_CONTRACT.md),
  [OpenAPI proposal](../architecture/api/openapi-proposal.json),
  [four-member plan](TEAM_IMPLEMENTATION_PLAN.md),
  [Member 2 implementation proposal](MEMBER_2_VILLAGE_POPULATION_IMPLEMENTATION_PLAN.md),
  [Member 3 proposal](MEMBER_3_SOURCE_CITATION_CONTRACT_REVIEW.md),
  [Member 4 handoff](MEMBER_4_AUDIT_FOUNDATION_HANDOFF.md).
- [Formal Exit](../analysis/PHASE_2_EXIT_REVIEW.md),
  [M3 review](PHASE_3_M3_DESIGN_REVIEW.md),
  [AGENTS.md](../../AGENTS.md), [CONTRIBUTING.md](../../CONTRIBUTING.md).

**Delivery boundary:** documentation proposal only. E16 implementation has not
been activated by this review or its publication PR.
