# E16 — Restricted CreateVillage Application Core Authorization

## Decision metadata

- **Decision ID:** E16
- **Status:** **PROPOSED — NOT EFFECTIVE**
- **Proposed authority:** Project Owner
  [@Ahmad501-ai](https://github.com/Ahmad501-ai)
- **Proposed developer:** [@Ahmad501-ai](https://github.com/Ahmad501-ai)
- **Related backend issue:**
  [#27 — Village, Geography and Population](https://github.com/Qaryati-Team/Qaryati/issues/27)
- **Related frontend issue:**
  [#32 — Home, Village Explorer and Population History](https://github.com/Qaryati-Team/Qaryati/issues/32)
- **Prepared baseline:** `5c941518fe8fd3682115a51c025e272294651b8a`,
  the human merge of [PR #44](https://github.com/Qaryati-Team/Qaryati/pull/44)

This record proposes a narrowly bounded exception for the first
framework-independent Village Application Core slice. It is not an owner
approval, implementation permission, Phase 2 Exit PASS, final M3 acceptance or
acceptance of another member's contract. It becomes effective only if every
activation condition in [Section 13](#13-activation-conditions) is satisfied.

## 1. Purpose and retained authority

The effective [E15 decision](PHASE_4_VIL01_DOMAIN_IMPLEMENTATION_EXCEPTION_E15.md)
authorized and delivered the framework-independent Village Domain Core. The
merged [Member 2 plan](MEMBER_2_VILLAGE_POPULATION_IMPLEMENTATION_PLAN.md) is a
design proposal and does not authorize its application, persistence or API
work. E16 proposes the next smaller slice: orchestration of one new Village
admission through framework-independent application ports and synthetic unit
tests.

E16 would narrowly supersede E15's application-code prohibition only for the
scope below. It would not change the formal Phase 2 **NOT READY / FAIL** or
final M3 **NOT ACCEPTED / REVIEW REQUIRED** verdicts. The administrative closure
of Issues #8 and #23 and checked issue tasks do not supply missing approvals,
contracts, appointments or review evidence. U01, U02, U04 and U05 retain their
recorded status and continue to govern any affected operational use.

Canonical authority remains with the [Phase 2 Exit Review](../analysis/PHASE_2_EXIT_REVIEW.md),
[M3 Design Review](PHASE_3_M3_DESIGN_REVIEW.md), adopted
[domain policies](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md) and
[acceptance specifications](../analysis/domain/STEP_2_3_POLICY_ACCEPTANCE_CASES.md).
The [component architecture](../architecture/COMPONENT_AND_MODULE_ARCHITECTURE.md),
[transaction direction](../architecture/adr/ADR-002-PERSISTENCE-AND-TRANSACTIONS.md),
[security/audit direction](../architecture/adr/ADR-003-AUTHENTICATION-AUTHORIZATION-AND-AUDIT.md)
and [M3 contract refinement](../architecture/M3_CONTRACT_INTEGRITY_REFINEMENT.md)
remain direction or proposal at their recorded approval level; E16 does not
promote them to final accepted implementation contracts.

## 2. Exact proposed implementation scope

After activation, a separate implementation task may add only:

- a framework-independent `CreateVillageCommand`;
- a framework-independent `CreateVillageResult`;
- a `CreateVillageHandler` that coordinates existing domain behavior;
- a minimal insert-only `VillageRepository` consumer port;
- a minimal `VillageIdSupplier` consumer port;
- stable framework-independent application failure outcomes;
- consumer ports for authorization, transaction and audit only after their
  authorized owners accept the applicable shared contracts; and
- focused synthetic application-unit tests using test doubles.

Member 2 owns the command, result, handler and Village-facing consumer
requirements. Member 2 must not silently finalize trusted identity, creation
scope, transaction infrastructure or audit semantics owned by shared or other
capability boundaries.

## 3. Required Domain Core reuse

The handler must reuse the merged Domain Core under
`src/modules/village/domain/`, including:

- `VillageId`, `VillageName` and `VillageNameRole`;
- `VillageIdentityContext`, `IdentityContextFact` and `IdentityContextKind`;
- `PlaceReference`, `AdministrativeAffiliation`, `GeographicProximity` and
  `VillageGeography`; and
- `Village`, `Village.admit()` and `VillageDomainError`.

Application code maps supplied command data through existing domain factories
and delegates admission invariants to `Village.admit()`. It must not duplicate
domain validation, infer identity from a name, merge Villages by name similarity
or collapse explicit geographic knowledge states.

## 4. Member 2 application contracts — proposed

### 4.1 CreateVillageCommand

The command contains only creation intent:

- Village name values, roles and optional supported context;
- identity facts or explicit unresolved identity ambiguity;
- administrative-affiliation knowledge;
- geographic-proximity knowledge; and
- a nonblank change reason for required D11 evidence.

It must not accept an authoritative caller-supplied Village ID, actor identity,
role, grant, authorization result, audit timestamp, verification state or
publication decision. Trusted execution context is supplied separately by the
application boundary and is never derived from command fields.

### 4.2 CreateVillageResult

The proposed successful result is `{ villageId }`, using the opaque `VillageId`
inside the application core. It does not promise a database revision, audit ID,
HTTP link, persistence key or transport encoding.

### 4.3 VillageIdSupplier

The proposed semantic contract is:

`VillageIdSupplier.next(): VillageId`

The identifier is stable, opaque and generated outside the Domain Core. E16
does not mandate UUID or any adapter technology. A duplicate supplied ID is a
repository conflict; it must never trigger name-based identity substitution.

### 4.4 VillageRepository

The proposed insert-only responsibility is:

`VillageRepository.insert(village, transactionContext)`

It inserts one admitted aggregate using the supplied transaction context and
reports a distinguishable stable-ID conflict. It performs no lookup by name,
merge, update or upsert and exposes no TypeORM entity, repository, query builder
or database exception. The exact TypeScript failure representation requires
acceptance before implementation.

### 4.5 Application outcomes

The proposed stable outcomes are:

- `invalid-village` — domain construction or admission rejected the input;
- `not-authorized` — the accepted policy contract denied creation;
- `village-id-conflict` — insertion found a stable-ID collision; and
- `unavailable` — an ID, transaction, repository or mandatory audit dependency
  failed.

No HTTP status mapping belongs to E16. The exact discriminated result or error
representation is a Member 2 proposal requiring technical acceptance before
coding.

## 5. Trusted authorization and creation scope — shared decision required

Create Village is the canonical D09 `W` operation for an authenticated,
explicitly authorized Contributor. A Contributor label alone grants nothing.
The accepted shared contract must define:

1. the trusted-principal representation;
2. the exact Create Village operation identifier and modified information type;
3. a creation-scope type and trusted derivation for an object that does not yet
   exist;
4. active grant evaluation and default-deny behavior;
5. denial semantics; and
6. how the decision remains valid through commit.

The command cannot create authority by supplying a future Village ID. No global
or administrative creation scope is assumed approved. The authorized
identity/access owner and transaction owner must accept either an in-transaction
commit-critical policy recheck or another equally strong consistency mechanism.
Member 2 may declare the consumer need but may not invent the adapter or final
scope semantics.

## 6. Unit of Work and transaction context — shared decision required

The proposed application-owned abstraction is conceptually:

`UnitOfWork.run(work(transactionContext))`

The context is opaque outside infrastructure. The same physical transaction
must contain Village insertion and the required D11 audit append. Both succeed
before commit; audit or target-validation failure rolls back Village creation.
Domain objects never receive a TypeORM transaction manager. Automatic retries
are excluded until an idempotency contract is accepted.

The recommended orchestration is:

1. resolve trusted principal and proposed creation scope;
2. evaluate the accepted Create Village policy;
3. obtain an opaque Village ID;
4. construct domain values and call `Village.admit()`;
5. enter the Unit of Work and perform the accepted commit-critical policy check;
6. insert the Village and append D11 evidence with the same context; and
7. commit, then return only the Village ID.

The exact authorization/transaction consistency mechanism and interface
signatures require acceptance by their authorized owners. ADR-002 supplies an
accepted technical direction, not a final executable contract.

## 7. D11 audit action, target and rollback — shared decision required

The proposed creation event is:

- **action:** `VillageCreated`, or an accepted canonical equivalent;
- **primary target:** the new `Village`;
- **target identifier:** its stable `VillageId`;
- **actor:** trusted principal context, never command input;
- **reason:** the validated command reason;
- **time:** trusted server infrastructure, never command input; and
- **transaction:** the same context used for insertion.

Required audit failure aborts the whole write. No content-only success,
independent audit commit or best-effort asynchronous audit is permitted.

[PR #42](https://github.com/Qaryati-Team/Qaryati/pull/42) is supporting Member 4
design evidence only. Its proposed `ImportantChangeEvidence` port, initial
admission target and rollback semantics are not accepted merely because the PR
exists or is later merged. Member 4 or another authorized audit-contract owner
must explicitly accept the applicable action, typed target, trusted actor/time,
event fields and rollback behavior.

## 8. Contract ownership and current status

| Contract                                        | Proposed responsibility           | Acceptance required from                          |
| ----------------------------------------------- | --------------------------------- | ------------------------------------------------- |
| Command, result and handler orchestration       | Member 2 proposal                 | Member 2 plus independent technical review        |
| ID supplier and insert-only repository port     | Member 2 proposal                 | Member 2 plus independent technical review        |
| Application failure representation              | Member 2 proposal                 | Member 2 plus independent technical review        |
| Trusted principal, operation and creation scope | Consumer need only in this record | Member 1 or authorized identity/access owner      |
| Commit-consistent authorization                 | Shared consumer need              | Authorized identity/access and transaction owners |
| Unit of Work and opaque transaction context     | Shared consumer need              | Authorized transaction-contract owner             |
| D11 action, target, actor/time and rollback     | Shared consumer need              | Member 4 or authorized audit-contract owner       |

[PR #43](https://github.com/Qaryati-Team/Qaryati/pull/43) remains a proposed
Source/Citation review. CreateVillage in this slice has no Source or Citation
dependency; E16 neither accepts nor duplicates Member 3's work.

## 9. Proposed synthetic unit-test acceptance criteria

Future tests, all synthetic, must demonstrate:

1. valid Village creation returns only the supplied new `VillageId`;
2. an optional English name may be absent;
3. same-name Villages remain distinct and no name lookup or merge occurs;
4. a missing Current/Common name is rejected;
5. invalid name roles, identity facts or geography are rejected by Domain Core
   behavior;
6. unresolved Village identity is not admitted;
7. authorization denial performs no insert or audit append;
8. a duplicate stable ID produces `village-id-conflict`;
9. repository and audit receive the same transaction context;
10. audit failure causes transaction rollback;
11. caller data cannot forge trusted actor or server time;
12. ID-supplier failure causes no write;
13. no update, upsert or automatic merge is invoked; and
14. success exposes no revision, audit ID or persistence detail.

These are proposed acceptance criteria, not executed test evidence. They do not
authorize PostgreSQL, HTTP, security or end-to-end test infrastructure.

## 10. Explicit exclusions

E16 does not authorize:

- `GetVillage`, `ListVillages`, `UpdateVillage` or `ResolveVillageContext`;
- NestJS modules, services, controllers, guards, DTOs or providers;
- REST endpoints, OpenAPI changes or HTTP error mapping;
- TypeORM entities, repositories or transaction adapters;
- PostgreSQL tables, constraints, migrations or seed data;
- Population/POP-01;
- Source, Citation or Historical Knowledge implementation;
- authentication, session, credential or operational grant implementation;
- Member 4 audit persistence;
- frontend Issue #32 work;
- real Village data, external providers or public disclosure of unclassified
  information; or
- Docker, deployment or production configuration.

No application code may be written under this proposed decision before it is
effective.

## 11. Engineering boundaries

The authorized future slice remains framework independent and follows the
approved modular-monolith dependency direction. Application logic depends on
narrow consumer ports; domain types depend on no framework; infrastructure
adapters would remain outside E16. Consumers must not import another module's
ORM entities or repositories. Use simple explicit orchestration; no Singleton,
Strategy, service locator or speculative generic abstraction is justified by
this slice.

## 12. Review and delivery conditions

The E16 governance PR requires independent human review and human-only merge.
The Project Owner/implementer cannot provide independent review of their own
work. A review request is not an approval, and no reviewer is appointed by this
record. E15-A1's one-time owner waiver applied only to PR #36 and cannot be
reused.

If E16 becomes effective, its separate implementation task must create a
dedicated branch from the then-current verified approved `origin/main`, run all
applicable checks, open a focused PR targeting `main`, identify an independent
human reviewer, and stop with the PR unmerged. Branch protections, rulesets and
required approvals must never be bypassed.

## 13. Activation conditions

E16 remains **PROPOSED — NOT EFFECTIVE** until all of the following are
retrievably recorded:

1. The Project Owner explicitly adopts this exact scope and exclusions.
2. This governance PR receives the required independent human review, resolves
   findings and is merged by an authorized human.
3. Member 2's command/result, ID supplier, insert-only repository and failure
   contracts are explicitly accepted.
4. Member 1 or the authorized identity/access owner accepts the trusted
   principal, exact operation, information type, creation scope, denial and
   commit-consistency contract.
5. Member 4 or the authorized audit/transaction owner accepts the Unit of Work,
   transaction context, D11 action/target, trusted actor/time and rollback
   contract.
6. Shared contract locations and dependency directions are accepted without
   direct cross-module infrastructure imports.
7. A qualified independent reviewer is identified for the future
   implementation PR.
8. All applicable repository protection and approval requirements are
   satisfied without waiver or bypass.

A merged proposal alone is insufficient while any stated contract condition is
unmet. Open PRs, issue assignment, checked checklists, informal agreement and
successful CI do not substitute for these acceptances.

## 14. Proposed decision outcome

If every activation condition is satisfied, E16 authorizes only the
framework-independent CreateVillage Application Core described here in a
separate task. Until then:

**CreateVillage application implementation remains blocked.**
