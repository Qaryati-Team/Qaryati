# E15 — Restricted Full-Stack Course Project Development Authorization

- **Decision ID:** E15
- **Decision date:** November 13, 2026
- **Decision source:** Project Owner statement in project conversation: **"بدي تعطي أعضاء التيم صلاحيات كاملة"** ("I want to give the team members full permissions"), following the owner's request to unblock the four existing backend and four frontend feature packages.
- **Interpretation for human review:** **Full contributor freedom to implement the assigned Qaryati course-project frontend and backend features**, within the existing approved design/policy and source-rights boundaries. This is **not** a delegation of GitHub Admin, live application grant authority, or the right to expose protected data. The human reviewing this PR must confirm that this bounded interpretation reflects the owner's intended development scope; do not assume a more expansive operational approval.
- **Status:** **OWNER DIRECTION PROPOSED FOR REPOSITORY ADOPTION — EFFECTIVE ONLY AFTER HUMAN REVIEW AND HUMAN MERGE OF THIS PR.** Existing E12/E13/E14 restrictions remain in force until then.
- **Baseline:** verified approved main `4435a498d4a4d13dc5a44d88cc5755f03a9804e1`. E14 foundation has been human-merged through [PR #25](https://github.com/Qaryati-Team/Qaryati/pull/25); foundation code through [PR #30](https://github.com/Qaryati-Team/Qaryati/pull/30).
- **Unchanged:** formal [Phase 2 Exit](../analysis/PHASE_2_EXIT_REVIEW.md) **NOT READY / FAIL**, full [M3 acceptance](PHASE_3_M3_DESIGN_REVIEW.md) **REVIEW REQUIRED / NOT ACCEPTED**, [Issue #8](https://github.com/Qaryati-Team/Qaryati/issues/8) and [Issue #23](https://github.com/Qaryati-Team/Qaryati/issues/23) **OPEN**. E15 is an explicit limited *implementation sequencing exception*, not a claim that those reviews are complete.

## 1. Why E15 exists

Qaryati is an academic software engineering team project with four contributors and an already merged NestJS/PostgreSQL environment. Eight scoped [GitHub implementation work packages](TEAM_IMPLEMENTATION_PLAN.md) exist but their issue bodies say **planning only** because E14 allowed setup rather than feature implementation. The owner now requests full permissions for team members to move into implementation without repeatedly reopening the original setup decision.

This document deliberately distinguishes:

1. **Project implementation authorization:** E15 may enable the four members to code their assigned synthetic-data full-stack vertical slices, after this PR is **manually merged**.
2. **GitHub repository permissions:** a separate GitHub organization/repository permission administered by a human. A code-authorizing record cannot turn Read into Write or grant Admin. **Write** is sufficient for developer feature branches/PRs; no general Admin elevation is required.
3. **Operational rights and protected data:** neither developer access nor E15 creates live principal credentials, grants, licensing or publication approval.

## 2. Authorized development work — after E15 merge

The four named work packages may proceed as **course-project implementation with synthetic fixtures only**, using focused feature branches and reviewed PRs:

| Proposed member / GitHub account | Backend scope | Frontend companion | Boundaries |
|---|---|---|---|
| Member 1 — `alaa452` | [#26](https://github.com/Qaryati-Team/Qaryati/issues/26): Identity/Access and integration coordination | [#31](https://github.com/Qaryati-Team/Qaryati/issues/31): shared shell, Sign In UI concept, contributor layout | Local/test-only identity and sessions behind explicit guards; no live operational grant issuance |
| Member 2 — `Ahmad501-ai` | [#27](https://github.com/Qaryati-Team/Qaryati/issues/27): Village, Geography and Population | [#32](https://github.com/Qaryati-Team/Qaryati/issues/32): Home, Directory, Details and Population History | Synthetic villages and observations; preserve missing/conflicting data; no public unclassified field |
| Member 3 — `AmeerSawafta` | [#28](https://github.com/Qaryati-Team/Qaryati/issues/28): Knowledge, Sources and Citations | [#33](https://github.com/Qaryati-Team/Qaryati/issues/33): History, Sources and Add/Edit UI | Synthetic source records and traceable evidence only; no real source imports absent rights |
| Member 4 — `Abdulrhman-Sawalmeh` | [#29](https://github.com/Qaryati-Team/Qaryati/issues/29): Verification, Audit and integrated quality | [#34](https://github.com/Qaryati-Team/Qaryati/issues/34): Verification UI, UI quality and mobile states | Version-bound independent verification, protected test-only audit; no public audit browsing or privileged retirement |

Within those bounds, team contributors may implement:
- Accepted NestJS/TypeScript API, service and domain behavior, scoped authorization guards, synthetic-only local identity fixtures, TypeORM entities, **reviewed** local migrations, valid DTOs and database transactions.
- React/TypeScript/Tailwind frontend with English LTR layout, Figma/Stitch Palestinian Heritage Modern shared design, accessible/responsive layouts, forms and typed API adapters. Final Figma link is not yet in the issues; add it when available. Do not imply all draft design screens have live backend support.
- Tests, seeded *synthetic* fixtures, API documentation, quality checks, local Docker integration, security regression tests and later k6/API-Dog contract tooling within the approved development environment.
- Cross-module contracts and integration code coordinated against the canonical [seven logical modules](../architecture/COMPONENT_AND_MODULE_ARCHITECTURE.md), [D01–D16 policy](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md) and reviewed design documentation.

**Work organization:** Each member may work on their own assigned backend/frontend issues; the real assignee and a distinct human PR reviewer should be recorded where available. Assignments are team work planning, **not** operational security roles or classification authority. The Project Owner may approve modest task rebalancing without recreating governance decisions for every UI component.

## 3. Hard exclusions retained (do not interpret "full" as unrestricted operational access)

- **Real people/source data:** no import, bulk replication, redistribution or publication of real village or personal data absent actual U04 rights/source clearance and U02 field-by-field publication decisions. Synthetic/demo content must be labeled.
- **Privileged operations:** no issuing real credentials, real scoped grants, protected audit evidence inspection, operational `S`, `T_C` or `G` actions without actual U01 appointments, approval/delegation and independent evidence. Guards and test-only scenarios may be implemented, but production-sensitive operations must remain disabled.
- **Unclassified/protected information:** D15 default deny; don't leak data via list/search/filter/sort/count/page or link protected source metadata to public routes. Verification assessment is not automatic publication.
- **External integrations:** no live API provider calls or source-specific redistribution without source-rights review; mock provider success/error/timeout conditions locally instead.
- **Deployment/security:** no production deployment, production accounts/tokens/secrets, destructive database operations, bypassing required reviews, or direct/automatic merging to `main`.
- **Governance claims:** no closing Issues #8/#23 or rewriting Phase 2 Exit/M3 as PASS merely because code is allowed; outstanding contract uncertainties should be scoped in feature PRs and resolved before affected real/public behavior.

A feature with an unresolved dangerous dependency may still be developed and demonstrated with synthetic data and a disabled real-data/privilege path. The exception is designed to enable practical course-project work, **not** to silently expose restricted capabilities.

## 4. Implementation workflow and acceptance

1. **Human-review and manually merge this E15 governance PR**. Do not begin business-feature code under this proposed exception before merge.
2. Update the eight planning issue descriptions or add dated activation notes after merge, referencing E15 and distinguishing safe synthetic implementation from real-data/privileged restrictions.
3. Confirm each developer has GitHub **Write** (not necessarily Admin) access. Human repository administrators must adjust account permissions in Settings if needed.
4. Choose a single React/Tailwind frontend workspace and shared design tokens; coordinate source ownership. Link the actual final Figma file once team provides it.
5. Implement small, reviewable PRs from latest approved `main`: shared types/DB contracts first, then independent vertical slices. Every developer owns their feature tests; Member 4 coordinates cross-feature verification rather than taking all tests.
6. For every PR: evidence of actual build/lint/tests, schema migration safety when relevant, synthetic-only fixtures, no leaked protected fields, and a human reviewer/merge. After PR creation, stop further repository work under that task.

**Status after this governance PR is created:** **E15 NOT YET EFFECTIVE / NO CODE AUTHORIZED UNDER E15 UNTIL HUMAN MERGE**.
