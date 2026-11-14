# E15 — Owner-Authorized Restricted VIL-01 Domain Core Implementation Exception

## Decision metadata

- **Decision ID:** E15
- **Decision date:** November 13, 2026
- **Authority:** Project Owner [@Ahmad501-ai](https://github.com/Ahmad501-ai)
- **Developer:** [@Ahmad501-ai](https://github.com/Ahmad501-ai)
- **Related issue:** [#27 — Village, Geography and Population](https://github.com/Qaryati-Team/Qaryati/issues/27)
- **Status:** **EFFECTIVE — AUTHORIZED DOMAIN CORE DELIVERED; ISSUE #27 PARTIALLY COMPLETE**
- **Implementation branch after authorization:** `feature/village-context`

## Purpose

E15 permits a limited first implementation slice for Village Context without waiting for unrelated Phase 2 and M3 work packages. It authorizes only framework-independent domain behavior already supported by the approved canonical policies and acceptance specifications. All unrelated governance, security, privacy, source-rights, audit, data-publication and Git workflow restrictions remain in force.

E15 became effective when its dedicated governance PR [#36](https://github.com/Qaryati-Team/Qaryati/pull/36) was human-merged on November 13, 2026. The owner-only waiver E15-A1 applied to PR #36 only. The authorized implementation evidence is recorded below. All exclusions and retained governance restrictions remain in force.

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

## Implementation evidence and current status (verified November 14, 2026)

E15 became effective and its narrow Village Context Domain Core was delivered through the following verified, human-merged pull requests. Merge commits are recorded separately from source-branch head commits.

| Pull request | Verified delivery | Merged at (UTC) | Merge commit | Automated evidence |
|---|---|---|---|---|
| [#36 — E15 authorization](https://github.com/Qaryati-Team/Qaryati/pull/36) | Activated the restricted implementation exception; E15-A1 applies only here | 2026-11-13 10:20:18 | `0dc1c3eef546e64bf4e3ceb69bd0d01a3ce8e8e4` | [Actions run #5 passed](https://github.com/Qaryati-Team/Qaryati/actions/runs/43408049465) |
| [#37 — Village Context Domain Core](https://github.com/Qaryati-Team/Qaryati/pull/37) | Supplied opaque IDs, typed names, stable/contextual identity, explicit ambiguity, geographic knowledge states and synthetic domain tests | 2026-11-13 18:48:25 | `fbefc65d9d15c5004d13d5ddc1b44f7e46877cf9` | [Actions run #6 passed](https://github.com/Qaryati-Team/Qaryati/actions/runs/43411110933) |
| [#38 — Unresolved identity facts](https://github.com/Qaryati-Team/Qaryati/pull/38) | Preserved validated partial identity facts while keeping identity explicitly unresolved | 2026-11-13 19:07:27 | `3624404e6ea373c64de20e6efa4393106222bbb4` | [Actions run #7 passed](https://github.com/Qaryati-Team/Qaryati/actions/runs/43487582536) |
| [#40 — Immutable geographic knowledge](https://github.com/Qaryati-Team/Qaryati/pull/40) | Added immutable snapshots and rejected unsupported mutable/accessor-backed geographic values | 2026-11-13 19:27:04 | `705e2ef4109fba56efd1480d645d02e85536519e` | [Actions run #9 passed](https://github.com/Qaryati-Team/Qaryati/actions/runs/43491580289) |
| [#41 — Runtime domain validation](https://github.com/Qaryati-Team/Qaryati/pull/41) | Added runtime role, identity-fact, place, geography and Village-name collection validation, including sparse-array regressions | 2026-11-14 16:13:44 | `7afd33b687683c7a88d7517f22e71bb514da041f` | [Actions run #13 passed](https://github.com/Qaryati-Team/Qaryati/actions/runs/43503415242) |

PR #41's source-branch head was `e7e026915fca64a55dfb0f6ff512b58965109add`; its distinct merge commit is recorded above. Its five changed files were the four Village domain files for geography, identity context, names and admission plus `test/village-domain.spec.ts`. The verified workflow passed TypeScript typecheck, build, ESLint, Prettier, **3 Jest suites / 40 tests**, Docker Compose health (`status=ok`, `database=up`) and **1 PostgreSQL integration suite / 2 tests**.

**Independent review evidence:** as of November 14, 2026, GitHub records no submitted review approvals or inline review threads for PRs #37, #38, #40 or #41. Their successful GitHub Actions runs are automated evidence, not independent human review. E15-A1 waives a second independent reviewer only for governance PR #36; it does not cover implementation PRs or documentation PR #39. A retrospective independent technical review remains outstanding and must not be backdated or attributed to `@alaa452`, `@AmeerSawafta`, `@Abdulrhman-Sawalmeh` or any other person without actual evidence.

**Scope completion:** the E15-authorized framework-independent Village Domain Core slice is complete. [Issue #27](https://github.com/Qaryati-Team/Qaryati/issues/27) remains **OPEN / PARTIALLY COMPLETE** because Population/POP-01 and the broader application work are not delivered. E15 still does not authorize NestJS integration, REST/API DTOs or endpoints, TypeORM repositories/entities, PostgreSQL domain tables/migrations, authentication/sessions/grants, transactional audit, real data, live providers, frontend #32, unclassified disclosure or deployment.

**Governance still pending:** Phase 2 Exit remains **NOT READY / FAIL**; final M3 remains **NOT ACCEPTED / REVIEW REQUIRED**; U01, U02, U04 and U05 remain unresolved. No checklist, merge or successful CI run substitutes for those decisions. The next safe step is independent review and governance reconciliation, not additional business implementation without separate explicit authorization.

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
