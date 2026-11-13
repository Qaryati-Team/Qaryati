# E15 — Owner-Authorized Restricted VIL-01 Domain Core Implementation Exception

## Decision metadata

- **Decision ID:** E15
- **Decision date:** November 13, 2026
- **Authority:** Project Owner [@Ahmad501-ai](https://github.com/Ahmad501-ai)
- **Developer:** [@Ahmad501-ai](https://github.com/Ahmad501-ai)
- **Related issue:** [#27 — Village, Geography and Population](https://github.com/Qaryati-Team/Qaryati/issues/27)
- **Status:** **OWNER AUTHORIZED — REPOSITORY EFFECTIVENESS PENDING HUMAN REVIEW AND MERGE**
- **Implementation branch after authorization:** `feature/village-context`

## Purpose

E15 permits a limited first implementation slice for Village Context without waiting for unrelated Phase 2 and M3 work packages. It authorizes only framework-independent domain behavior already supported by the approved canonical policies and acceptance specifications. All unrelated governance, security, privacy, source-rights, audit, data-publication and Git workflow restrictions remain in force.

E15 is effective only after its dedicated governance pull request satisfies the review conditions recorded below and is human-merged. Until then, E12, E13 and E14 remain controlling and no VIL-01 application code is authorized.

## Authorized implementation scope after activation

A separate implementation task may implement only the following Domain Core behavior after E15 becomes effective.

### 1. VillageId

- Provide an opaque domain identifier abstraction independent of `VillageName`.
- Accept an already supplied identifier.
- Do not select a UUID format, generator, external identifier or persistence key.
- Do not decide a public API or database representation.

### 2. VillageName

- Support typed name roles: Current/Common, English, Alternative, Transliterated and Historical.
- Permit roles to overlap.
- Do not fabricate language or script context.
- Keep temporal information optional and evidence-based.
- Require at least one Current/Common name for admission of a new Village.
- Do not reject a Village only because an English name is absent.
- Do not impose global uniqueness on name text.

### 3. Village identity context

- Treat a name as insufficient to establish unique Village identity.
- Keep same-name Villages distinguishable.
- Preserve insufficient or ambiguous identity context as explicitly unresolved.
- Never automatically merge two Villages.
- Do not introduce a matching algorithm or external identity provider.

### 4. Geographic knowledge

- Represent Unknown, Not Applicable and Not Verified as distinct meanings.
- Distinguish Administrative Affiliation from Geographic Proximity.
- Never fabricate coordinates, administrative relationships, measurements or dates.
- Do not select a physical geography schema or persistence structure.

### 5. Domain validation

- Implement only invariants directly supported by the canonical approved domain policies and referenced acceptance specifications.
- Add focused automated unit tests using synthetic fixtures.
- Preserve uncertainty and incomplete information.

The governing references are [D01, D02 and D07](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md), the corresponding [DI-001, DI-002, DI-007 and DI-011 invariants](../analysis/domain/DOMAIN_MODEL.md), and the relevant [PA acceptance cases](../analysis/domain/STEP_2_3_POLICY_ACCEPTANCE_CASES.md). Those records control if a summary in this exception is less precise.

## Architectural requirements

The future implementation must:

- use framework-independent TypeScript domain logic within the approved [Village and Geography capability boundary](../architecture/COMPONENT_AND_MODULE_ARCHITECTURE.md);
- apply SOLID principles, high cohesion and low coupling;
- keep domain rules independent of NestJS and TypeORM;
- introduce clear value objects and domain types only where they solve a concrete domain problem;
- avoid unnecessary abstractions, external dependencies, and Strategy or Singleton patterns without a real requirement; and
- keep Repository Pattern implementation, database adapters and application integration outside this exception.

## Explicit exclusions

E15 does **not** authorize:

- Population Module or POP-01;
- Historical Knowledge or Sources implementation;
- REST controllers, new API endpoints, or request/response DTO contracts;
- TypeORM entities or repositories;
- PostgreSQL domain tables or database migrations;
- authentication, sessions, credential issuance or operational authorization grants;
- transactional audit implementation;
- public disclosure or publication of unclassified information;
- real historical data import or external provider connections;
- frontend Issue [#32](https://github.com/Qaryati-Team/Qaryati/issues/32); or
- production deployment.

## Retained governance status

- [Issue #8](https://github.com/Qaryati-Team/Qaryati/issues/8) and the formal [Phase 2 Exit](../analysis/PHASE_2_EXIT_REVIEW.md) remain **NOT READY / FAIL**.
- [Issue #23](https://github.com/Qaryati-Team/Qaryati/issues/23) and final M3 remain **NOT ACCEPTED / REVIEW REQUIRED**.
- U01, U02, U04 and U05 remain independently tracked and are not resolved by E15.
- E13 technical directions remain accepted only at their documented direction level.
- E15 is neither full M3 acceptance nor a Phase 2 Exit PASS.
- E15 grants no operational permission, source right or data-publication authority.

## E15-A1 — One-time owner review waiver

- **Decision authority:** Project Owner [@Ahmad501-ai](https://github.com/Ahmad501-ai)
- **Decision date:** November 13, 2026
- **Applicable pull request:** [#36](https://github.com/Qaryati-Team/Qaryati/pull/36) only
- **Scope:** only the three documentation files already included in PR #36: `AGENTS.md`, `docs/README.md` and this E15 decision record

The Project Owner explicitly accepts personal responsibility for reviewing the actual PR #36 diff and waives the requirement for a second independent human reviewer for this specific governance-only pull request. **No independent human review has occurred.** This waiver is not an independent review, must not be described as approval by `Abdulrhman-Sawalmeh`, and does not imply that any requested reviewer inspected or accepted the changes.

The Project Owner elects to accept the residual review risk because PR #36 is a narrowly scoped, documentation-only governance change. E15-A1 does not alter the authorized VIL-01 scope, authorize application implementation before merge, or relax the normal independent-review requirement for any future implementation PR or other governance PR.

E15-A1 does not authorize bypassing GitHub branch protection, required approvals, repository rulesets or any other platform-enforced restriction. All remaining Git workflow requirements, including human-only merge, remain mandatory.

## Activation conditions

E15 becomes effective only when all of the following occur:

1. The dedicated E15 pull request is opened.
2. The normal requirement for a qualified human reviewer other than the Project Owner/implementer is satisfied, except that E15-A1 expressly waives that requirement for PR #36 only.
3. For PR #36, the Project Owner reviews the actual diff and accepts responsibility under E15-A1; this is owner review, not independent approval.
4. Any requested corrections are addressed.
5. All GitHub-enforced protection, approval and ruleset requirements are satisfied without bypass.
6. An authorized human merges the pull request.

After that merge, a separate implementation task must verify the merge and create or safely update `feature/village-context` from the latest approved `main`. No application code may be written before these conditions are met.
