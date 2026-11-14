# Member 2 Village and Population Implementation Plan

> **Status:** PROPOSED — NOT AUTHORIZED FOR IMPLEMENTATION
>
> **Owner:** Member 2 (`@Ahmad501-ai`)
>
> **Issue:** [#27 — Village, geography and population](https://github.com/Qaryati-Team/Qaryati/issues/27)
>
> **Baseline:** `origin/main` at `523366061303cca30eedbe34d8f6fbbf7247a3bd`
>
> **Scope:** Design documentation for the remaining Village, Geography and Population work only

This document makes the remaining Member 2 work implementation-ready without
granting implementation authority. The E15 Village Domain Core is already
implemented and must be reused rather than duplicated. Formal Phase 2 Exit
remains **NOT READY / FAIL**, final M3 remains **NOT ACCEPTED / REVIEW
REQUIRED**, and U01/U02/U04/U05 remain unresolved. Every application,
persistence, API and Population element below is therefore **PROPOSED — NOT
AUTHORIZED FOR IMPLEMENTATION** unless explicitly identified as already
merged.

## 1. Authority and source hierarchy

Implementation must follow, in order:

1. [AGENTS.md](../../AGENTS.md) and the narrow
   [E15 authorization](PHASE_4_VIL01_DOMAIN_IMPLEMENTATION_EXCEPTION_E15.md).
2. Adopted [D01–D16 domain policies](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md)
   and [policy acceptance cases](../analysis/domain/STEP_2_3_POLICY_ACCEPTANCE_CASES.md).
3. The [domain model](../analysis/domain/DOMAIN_MODEL.md) and approved conceptual
   refinements; physical decomposition is not implied.
4. Accepted E13 technical directions and the still-pending
   [M3 design review](PHASE_3_M3_DESIGN_REVIEW.md).
5. Proposed detailed contracts: [component architecture](../architecture/COMPONENT_AND_MODULE_ARCHITECTURE.md),
   [ERD](../architecture/DATABASE_ERD_AND_DATA_INTEGRITY.md),
   [REST](../architecture/api/REST_API_CONTRACT.md),
   [security](../architecture/SECURITY_ARCHITECTURE_AND_THREAT_MODEL.md), and
   [contract integrity refinements](../architecture/M3_CONTRACT_INTEGRITY_REFINEMENT.md).

A checked issue box, this plan, or a merged design PR is not authorization to
implement.

## 2. Existing completed functionality

The following framework-independent behavior is merged under E15 in
`src/modules/village/domain` and covered by synthetic tests in
`test/village-domain.spec.ts`:

- opaque, caller-supplied `VillageId` with no selected generation or storage
  format;
- stable identity independent of name text;
- overlapping Current/Common, English, Alternative, Transliterated and
  Historical name roles with optional supplied context;
- same-name Village distinction and explicit resolved/unresolved identity;
- preservation of partial facts for unresolved identity;
- Known, Unknown, Not Applicable and Not Verified geographic knowledge;
- distinct Administrative Affiliation and Geographic Proximity concepts;
- immutable geographic snapshots and runtime rejection of malformed, sparse or
  undefined caller-supplied arrays; and
- Village admission requiring a current/common name and resolved identifying
  context.

Merged delivery evidence is recorded by
[PR #37](https://github.com/Qaryati-Team/Qaryati/pull/37),
[PR #38](https://github.com/Qaryati-Team/Qaryati/pull/38),
[PR #40](https://github.com/Qaryati-Team/Qaryati/pull/40), and
[PR #41](https://github.com/Qaryati-Team/Qaryati/pull/41).

Do not recreate these types in DTOs, services, ORM entities or a second domain
model. Adapters translate at their boundaries.

## 3. Responsibility boundaries

| Area                     | Member 2 owns after authorization                                                                                               | Member 2 does not own                                                                                  |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Village and Geography    | Domain integration, application use cases, persistence mappings, repository adapters, Village API handlers and owned tests      | Authentication, grant issuance, classification policy, source registry or audit persistence            |
| Population               | Observation/revision domain behavior, admission decisions, application orchestration, persistence, API handlers and owned tests | Source identity/citation persistence, verification decisions or audit storage                          |
| Cross-module integration | Consumer-side ports, orchestration and contract tests                                                                           | Imports of another module's ORM entities, repositories, query builders or controllers                  |
| Data                     | Synthetic fixtures after authorization                                                                                          | Real source import, redistribution, provider commitments or public disclosure without U02/U04 evidence |

Village and Population remain separate cohesive capability modules. Population
may depend on a narrow Village context interface; Village must not depend on
Population.

## 4. Proposed layered architecture

**PROPOSED — NOT AUTHORIZED FOR IMPLEMENTATION.**

```text
HTTP / DTO adapters
        |
        v
Application commands and queries
        |---- actor/policy and public-eligibility ports (Member 1)
        |---- source/evidence ports (Member 3)
        |---- audit/transaction ports (Member 4/shared contract)
        v
Village or Population domain
        v
Member 2 repository ports
        v
TypeORM/PostgreSQL adapters
```

- **Domain:** framework-independent invariants and decisions. No NestJS,
  TypeORM, HTTP or cross-module adapters.
- **Application:** authorizes the operation, resolves context, calls domain
  behavior, coordinates repositories/citations/audit and controls the single
  transaction.
- **Interface:** validates transport shape, maps DTOs and HTTP outcomes, and
  never decides D08, D15 or D11 policy.
- **Infrastructure:** maps domain snapshots to accepted tables, applies
  transaction-scoped persistence and performs privacy-safe queries.

Dependency Injection binds application-owned ports to adapters at the future
NestJS composition root. Default NestJS provider scope is appropriate for
stateless services; transaction context must be passed explicitly or through an
approved transaction-scoped abstraction. No custom Singleton or Strategy is
justified by current requirements.

## 5. Village application design

### 5.1 Proposed use cases

| Use case                | Inputs and orchestration                                                                                  | Required outcome                                                                                           |
| ----------------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Create Village          | Trusted actor, proposed names/context/geography, an approved ID source, policy decision and change reason | Admit through the existing Domain Core; atomically persist the aggregate and D11 audit                     |
| Get Village             | Village ID and audience context                                                                           | Return only an eligible record and U02-approved fields                                                     |
| List Villages           | Approved query, sort and opaque cursor                                                                    | Apply record/field eligibility before search, sort, count and pagination                                   |
| Update Village          | Village ID, expected revision, proposed semantic changes and reason                                       | Rebuild/validate the resulting domain snapshot; reject stale revision; persist change and audit atomically |
| Resolve Village Context | Stable ID or explicit candidate context                                                                   | Return an unambiguous context or an explicit ambiguity outcome; never match by name alone                  |

The source of new opaque IDs is not selected by E15. A future accepted design
must decide whether a trusted application ID supplier or an allowed command
field supplies the value. The domain must receive a supplied nonblank ID and
must not silently infer one from a name.

### 5.2 Proposed ports

Names below describe responsibilities, not final TypeScript signatures.

| Port                     | Owner                                | Minimum responsibility                                                                            |
| ------------------------ | ------------------------------------ | ------------------------------------------------------------------------------------------------- |
| `VillageRepository`      | Member 2                             | Find by stable ID; insert/update an aggregate with expected revision; never offer name-only merge |
| `VillageQueryRepository` | Member 2                             | Privacy-aware list/detail projections using an approved eligibility predicate                     |
| `VillageContextLookup`   | Member 2                             | Supply stable identity/context to Population and other modules without exposing ORM types         |
| `VillageIdSource`        | Decision pending                     | Supply an opaque ID if the accepted API does not receive one                                      |
| `ActorAndPolicy`         | Member 1                             | Resolve trusted principal and decide operation/type/village/object scope                          |
| `PublicEligibility`      | Member 1                             | Supply approved record and field predicates/projections before query operations                   |
| `ImportantChangeAudit`   | Member 4                             | Append trusted actor/time/action/target/reason within the caller's transaction                    |
| `TransactionRunner`      | Shared contract; final owner pending | Execute all required writes with one transaction-scoped context and rollback on any failure       |

Command handlers depend on these interfaces, not concrete TypeORM repositories.
Read and write ports are separated because public projection and pagination do
not require loading a mutable aggregate.

### 5.3 Validation and transaction boundaries

1. DTO layer validates JSON shape, size and supported enum strings.
2. Application resolves the trusted actor and exact authorization scope.
3. Domain constructors enforce identity, name and geography invariants.
4. Application starts one transaction only after non-transactional validation
   and remote work are complete.
5. Repository applies expected-revision concurrency control.
6. Required D11 audit is written with the same transaction context.
7. Any repository, citation or audit failure rolls back the complete operation.

Unresolved identity may be represented to support clarification, but the
existing `Village.admit` contract rejects it as an admitted Village. This plan
does not authorize a separate candidate-record workflow.

## 6. Village persistence proposal

**PROPOSED — NOT AUTHORIZED FOR IMPLEMENTATION.** Final table structure,
columns, keys, constraints and migrations require M3/ERD acceptance.

| Domain meaning             | Candidate storage                                                                        | Required integrity                                                                                                           |
| -------------------------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Village identity           | `village`                                                                                | Opaque PK/value; no global name uniqueness; optimistic `revision`; admitted status cannot bypass Domain Core                 |
| Identity facts             | Normalized `village_identity_fact` rows or an explicitly accepted structured alternative | At least one resolved distinguishing fact for an admitted Village; final representation is unresolved in the current ERD     |
| Name use                   | `village_name`                                                                           | Nonblank text; optional language/script/temporal context; many uses per Village                                              |
| Name roles                 | `village_name_role`                                                                      | Supported role code; multiple roles per name; at least one current/common role per admitted Village enforced transactionally |
| Place reference            | `place_reference`                                                                        | Nonblank designation; a place is not automatically a Qaryati Village                                                         |
| Geography state            | Candidate one-to-one Village geography state row                                         | Persist Unknown, Not Applicable and Not Verified explicitly; absence alone must not collapse their meanings                  |
| Administrative affiliation | `village_affiliation`                                                                    | Separate from proximity; optional/multiple contextual relationships                                                          |
| Geographic proximity       | `geographic_relationship`                                                                | Explicit target and context; no inferred inverse, distance or administrative membership                                      |
| Coordinates                | `village_coordinate`, only if separately approved                                        | Optional; CRS, precision, sensitivity and U02 publication decision remain unresolved                                         |

The current ERD's `identity_context TEXT` does not fully settle how the merged
structured identity facts are stored. Human review must accept a normalized,
JSON or other mapping before a migration is authored. Likewise, explicit
geography states need a reviewed representation rather than interpreting an
empty relationship set as Unknown.

### 6.1 Candidate migration sequence

1. Village identity/revision and any accepted state/reference codes.
2. Identity facts, names and name roles with FKs and supported-code checks.
3. Place references and the explicit geography-state representation.
4. Affiliation and proximity relationships; coordinates only if approved.
5. Query indexes after multilingual search/collation and U02 projection review.
6. Population observation and revision tables after separate POP-01 authority.
7. Coordinate Member 3 citation and Member 4 audit-target migrations without
   taking ownership of their tables.

Each migration must be independently reversible under the project's migration
policy. Cross-row admission requirements remain application transaction rules
unless a reviewed database mechanism is chosen; row-local constraints must
still reject blank/unsupported values and invalid Population counts.

## 7. Village REST proposal

**PROPOSED — NOT AUTHORIZED FOR IMPLEMENTATION.** These operations mirror the
current REST proposal and require final API/security acceptance.

| Method and path                      | Proposed responsibility                     | Principal outcomes                                                |
| ------------------------------------ | ------------------------------------------- | ----------------------------------------------------------------- |
| `GET /api/v1/villages`               | Eligible search/list with opaque cursor     | `200`; `400/422` invalid query; privacy-safe failures             |
| `POST /api/v1/villages`              | Scoped creation using Domain Core admission | `201`; `401/403`; `409` conflict; `422` domain rejection          |
| `GET /api/v1/villages/{villageId}`   | Eligible detail projection                  | `200`; privacy-safe `404`                                         |
| `PATCH /api/v1/villages/{villageId}` | Scoped update with `expectedRevision`       | `200`; `401/403/404`; `409` stale revision; `422` invalid meaning |

### 7.1 DTO boundaries

- Create/update DTOs allowlist names, identity facts, explicit geography states,
  optional supplied relationship descriptors, `expectedRevision` where
  applicable, and a change reason.
- They must reject unknown privileged fields such as actor, verification,
  classification, audit timestamp or publication status.
- Domain enum/value mapping occurs explicitly; transport objects never bypass
  domain factories.
- Responses use dedicated public/protected projections. They never serialize
  ORM entities or expose unapproved coordinates, identity metadata, source
  details, audit evidence or evidence heads.
- List cursors are opaque and bound to the accepted query, scope, sort and
  stable tie-breaker. Eligibility is applied before count and pagination.

Errors should use the accepted Problem Details shape with stable safe codes.
Exact `400` versus `422`, `403` versus concealed `404`, fields, limits, sort
keys and multilingual matching remain final API/security decisions.

## 8. Population domain proposal

**PROPOSED — NOT AUTHORIZED FOR IMPLEMENTATION.** POP-01 remains entirely
unimplemented.

### 8.1 Model and invariants

| Concept                     | Proposed responsibility                                                                                                               |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `PopulationObservationId`   | Stable identity for one independently evidenced assertion; not derived from Village/year                                              |
| `PopulationObservation`     | Belongs to exactly one stable Village and owns immutable revisions                                                                    |
| `PopulationRevision`        | Exact asserted count, reference period/precision, evidence context, change reason, revision number and trusted attribution references |
| `PopulationCount`           | Exact integer greater than or equal to zero; zero is valid; negative, fractional, missing or imprecise numeric values reject          |
| `PopulationReferencePeriod` | Discriminated known year/date or explicitly unknown period; never fabricate precision                                                 |
| `PopulationAdmission`       | Accepted complete, accepted incomplete, unchanged retry, distinct/corroborating observation, or rejected with a stable reason         |

REST transports the count as a canonical decimal integer string so JavaScript
number precision is not lost. The final domain representation must preserve
arbitrary supported precision; a `bigint`-backed value object is a candidate,
not an accepted decision. PostgreSQL `NUMERIC` with integer/nonnegative checks
is the current persistence proposal.

### 8.2 D08 admission matrix

Assuming a valid stable Village, exact count and authorized operation:

| Period evidence | Source/context evidence               | Outcome                                                   |
| --------------- | ------------------------------------- | --------------------------------------------------------- |
| Known           | Traceable                             | Accept according to all other guards                      |
| Known           | Unknown source                        | May accept as **incomplete**; preserve the missing source |
| Unknown         | Traceable with sufficient context     | May accept as **incomplete**; preserve unknown precision  |
| Unknown         | Unknown/insufficient                  | Reject                                                    |
| Any             | Missing, negative or fractional count | Reject                                                    |
| Any             | Unidentifiable Village                | Reject                                                    |

A citation is not verification or publication authority. D16 must not be used
to override the bounded D08 Population exceptions.

### 8.3 Duplicate, corroboration and conflict

Equivalence compares Village, reference period and precision, population
definition/coverage, exact value, source/citation context and submission intent:

- an exact retry with unchanged meaning/evidence does not create another
  observation;
- additional evidence for the same assertion may append citation evidence under
  the accepted F02 contract;
- an independent source reporting the same value/period may be retained as
  corroborating evidence or a distinct observation according to the accepted
  evidence contract;
- independently evidenced differing values for the same period are preserved as
  competing observations; no automatic winner is selected; and
- no unique `(village_id, year)` constraint is permitted.

### 8.4 Corrections and concurrency

A correction targets one observation, supplies `expectedRevision`, appends a new
immutable revision and preserves the prior meaning and citations. A stale
content revision or stale evidence head returns a conflict with no partial
write. Material changes do not inherit verification. Correction, required
citations and D11 audit commit atomically.

The final F02 decision must define initial content/evidence head values,
idempotent retry keys, citation-only events and the relationship between
`revision` and `evidenceVersion` before code is written.

## 9. Population application and persistence design

### 9.1 Proposed application operations

- list eligible Population history for a stable Village;
- retrieve one eligible observation and its latest permitted revision view;
- admit a new observation using the D08 matrix and semantic duplicate check;
- append a correction to a specified observation;
- coordinate citation attachment/state with Member 3; and
- return explicit complete/incomplete/conflicting meaning without selecting a
  Village-wide current winner.

### 9.2 Proposed ports

| Port                                   | Owner            | Responsibility                                                                                |
| -------------------------------------- | ---------------- | --------------------------------------------------------------------------------------------- |
| `PopulationObservationRepository`      | Member 2         | Load, insert and append immutable revisions using expected revision                           |
| `PopulationQueryRepository`            | Member 2         | Retrieve all eligible independent history without collapsing same-period values               |
| `VillageContextLookup`                 | Member 2/Village | Confirm stable Village identity; never accept name-only subject matching                      |
| `SourceEvidence`                       | Member 3         | Resolve source identity, citation context and evidence head without exposing source internals |
| `ActorAndPolicy` / `PublicEligibility` | Member 1         | Authorize writes and supply approved public query/projection rules                            |
| `ImportantChangeAudit`                 | Member 4         | Record required trusted evidence in the same transaction                                      |

### 9.3 Candidate tables and constraints

| Table                    | Candidate fields and integrity                                                                                                                                                      |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `population_observation` | Opaque ID, Village FK, creator/time and current revision/evidence heads as finally accepted; no year uniqueness                                                                     |
| `population_revision`    | Observation FK, monotonic revision, exact `NUMERIC` count, discriminated period/precision, completeness status, trusted changer/time/reason; unique `(observation_id, revision_no)` |

Required row-local checks include `count >= 0` and integer equality. Application
rules enforce D08 cross-record evidence sufficiency, semantic retry comparison,
expected revision and atomic audit. Member 3 owns source/citation tables and
Member 4 owns audit tables; Member 2 stores only accepted references/heads
required by the shared contract.

## 10. Population REST proposal

**PROPOSED — NOT AUTHORIZED FOR IMPLEMENTATION.**

| Method and path                                                                       | Proposed responsibility                                           | Principal outcomes                                                        |
| ------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `GET /api/v1/villages/{villageId}/population-observations`                            | Eligible complete history, including conflicts/incomplete context | `200` including empty list; privacy-safe `404` parent                     |
| `POST /api/v1/villages/{villageId}/population-observations`                           | Admit an observation under D08                                    | `201`; `409` semantic/concurrency conflict; `422` rejected evidence/value |
| `GET /api/v1/villages/{villageId}/population-observations/{observationId}`            | Eligible observation detail                                       | `200`; privacy-safe `404`                                                 |
| `POST /api/v1/villages/{villageId}/population-observations/{observationId}/revisions` | Append correction with `expectedRevision`                         | `201`; `409` stale revision; `422` invalid correction                     |
| `POST .../{observationId}/citations`                                                  | Member 3 citation integration under the accepted F02/F05 contract | Candidate `201`; no partial write                                         |
| `GET .../{observationId}/citation-state`                                              | Optional W-scoped recovery helper                                 | Not available unless F05 explicitly accepts it                            |

Write DTOs carry a decimal-string count, discriminated period, optional citation
requests under the Member 3 contract, change reason and concurrency heads.
Public views omit protected evidence heads and unapproved source fields.

## 11. Test and acceptance plan

All fixtures remain synthetic unless real-data rights and use are separately
approved.

| Level                 | Required scenarios                                                                                                                                                                   | Canonical mapping                       |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------- |
| Domain unit           | Existing identity/name/geography cases; exact count including zero; reject negative/fractional/missing; D08 evidence matrix; duplicate/corroboration/conflict; immutable corrections | PA-01–PA-13, PA-24–PA-26, PA-30         |
| Application unit      | Policy denial; ambiguous Village; source resolution failure; stale revision/evidence; audit failure; no repository call after rejected validation                                    | D08/D09/D11/D15 and applicable PA cases |
| Repository/PostgreSQL | FK/check/unique revision constraints; multiple same-year reports; explicit geography states; rollback; latest revision per observation; indexes/query plans on synthetic data        | Proposed ERD and INT cases              |
| HTTP                  | DTO allowlists; decimal-string count; status/error mapping; privacy-safe 403/404; cursor binding; empty history; public projection before pagination                                 | Proposed REST/security ST cases         |
| Concurrency           | Simultaneous corrections; exact retries; independent same-period reports; citation/content head races; audit insertion failure                                                       | PA-11–PA-13, PA-27 and ST-10/ST-11      |
| Contract              | Member 1 policy/projection fixtures; Member 3 source/evidence-head fixtures; Member 4 audit/transaction fixtures                                                                     | M3 F02–F05 after acceptance             |

Existing PA documents remain specifications until the corresponding executable
test runs. A unit test must not be reported as HTTP, PostgreSQL, security or
end-to-end acceptance evidence.

## 12. Dependencies and unresolved contracts

| Dependency                                     | Evidence required before affected implementation                                                                                                | Current state       |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| Member 1 — Identity, Access and Classification | Trusted principal, operation/type/village/object policy, U01 governance, U02-approved projections and privacy-safe error rules                  | Proposed/unresolved |
| Member 3 — Sources and Provenance              | Source reference, revision-specific locator/context, append-only evidence head, retry/concurrency behavior, protected metadata and U04 decision | Proposed/unresolved |
| Member 4 — Verification and Audit              | Transaction-aware audit port, typed target coverage, trusted actor/time/action/target/reason, rollback contract and verification head semantics | Proposed/unresolved |
| Final ERD                                      | Identity-fact and geography-state representation, table/column/FK/check/index/migration decisions                                               | Not accepted        |
| Final REST/OpenAPI                             | DTOs, statuses, errors, cursor semantics, F05 citation-state disposition                                                                        | Not accepted        |
| Security                                       | F04 credential lifecycle plus exact D09/D14/D15 enforcement                                                                                     | Not accepted        |

Test doubles may implement only the published consumer contract. They must not
become production substitutes that bypass authorization, evidence or audit.

## 13. Exact implementation sequence after authorization

1. Record Phase 2 disposition, final M3 contract acceptance and an exact
   implementation authorization.
2. Freeze the Member 1/3/4 consumer contracts and contract fixtures needed by
   the first slice.
3. Add Village application commands/queries and repository ports around the
   existing Domain Core; use in-memory test doubles only in tests.
4. Add the accepted Village TypeORM mappings and migrations, then PostgreSQL
   integration tests.
5. Integrate scoped policy, public projection and same-transaction audit.
6. Add accepted Village HTTP adapters and tests; independently review the
   focused Village PR.
7. Obtain separate explicit POP-01 authorization and accepted F02/F03/F05
   contracts.
8. Implement Population domain values/admission/revisions and unit tests.
9. Add Population repositories/migrations and concurrency/integration tests.
10. Integrate source evidence, audit and accepted Population HTTP adapters.
11. Run full typecheck/build/lint/format/unit/integration/security-contract
    validation and obtain independent human review.

Do not combine all steps into one PR. Each authorized slice must be focused and
must stop after its PR is opened.

## 14. Implementation authorization requirements

Before any proposed code, table, migration or endpoint in this plan starts, the
repository must contain retrievable human decisions for:

- a supported formal Phase 2 Exit disposition or a new explicitly bounded
  exception that names exactly what it overrides;
- final M3 acceptance of the applicable architecture, ERD, REST/OpenAPI,
  security, evidence and audit revisions;
- U01 appointments/evidence before operational privileged grants;
- U02 field-level decisions before public projections or queries;
- U04 source-rights evidence or an explicitly accepted bounded deferral before
  real-source use;
- U05 independent findings/closure evidence;
- F02–F05 decisions applicable to revision/evidence concurrency, audit targets,
  credentials and citation-state recovery;
- an exact owner authorization naming the permitted module/layers/migrations,
  exclusions, branch and review conditions; and
- a qualified independent reviewer who is not reviewing their own work.

## 15. Member 2 delivery checklist

### Already complete

- [x] E15 Village Domain Core and synthetic tests merged.
- [x] Stable identity, typed names, identity ambiguity and geography knowledge
      behavior represented.
- [x] Runtime validation and immutable snapshots hardened.

### Design complete in this proposal, pending acceptance

- [x] Village application responsibilities and consumer ports described.
- [x] Village persistence mapping and migration order proposed.
- [x] Village REST responsibilities and DTO boundaries proposed.
- [x] Population model, D08 matrix, duplicate/conflict and revision behavior
      proposed.
- [x] Population application, persistence and REST responsibilities proposed.
- [x] Test levels, concurrency cases and cross-module fixtures identified.
- [x] Dependencies, unresolved decisions and implementation sequence recorded.

### Not implemented and still gated

- [ ] Village NestJS application services/controllers/DTOs.
- [ ] Village TypeORM entities/repositories/tables/migrations.
- [ ] Runtime authorization, public projections and transactional audit.
- [ ] Population domain/application/persistence/API code.
- [ ] Member 3 citation or Member 4 audit persistence.
- [ ] HTTP/PostgreSQL/concurrency acceptance execution for business modules.
- [ ] Real data, public disclosure, providers, frontend or production delivery.

**Final disposition:** Member 2 design is ready for human review. Coding remains
blocked until the decisions in Section 14 are explicitly recorded and the
specific implementation slice is authorized.
