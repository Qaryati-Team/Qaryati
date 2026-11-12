# Phase 4 — Authorized Environment Setup and Implementation Handoff Plan

- **Prepared:** November 12, 2026
- **Status:** **PREPARED WORK PLAN ONLY — PHASE 4 IMPLEMENTATION NOT AUTHORIZED**
- **Gate source:** [Pre-implementation evidence register](PRE_IMPLEMENTATION_EVIDENCE_REGISTER.md), [M3 final review](PHASE_3_M3_DESIGN_REVIEW.md), [Phase 2 Exit](../analysis/PHASE_2_EXIT_REVIEW.md) and [E12/E13 approvals](PHASE_3_M3_OWNER_TECHNICAL_APPROVAL_E13.md).
- **Approved design direction (E13):** Modular Monolith, NestJS/TypeScript, PostgreSQL/TypeORM, opaque bearer + revocable server-side sessions, typed audit references, append-only citation evidence, API-Dog, k6, future single API + relational database Docker topology.
- **Original schedule:** [Roadmap](PROJECT_ROADMAP.md) proposed M4 on November 5–6, M5 on November 7–16 and final submission **December 1, 2026**. These are **historical unachieved planning dates**, not permission or feasibility guarantees. Actual work plan must be rescheduled after real team/gate decisions.

## 1. Hard Go/No-Go gate before the first code PR

| Required artifact or decision | Verified today | Condition for GO |
|---|---|---|
| E13 direction and three ADRs | **YES — direction only** | Preserve accepted high-level choices; align final detailed design to the human verdict |
| Full Phase 2 Exit | **NO — NOT READY / FAIL** | Human evidence-backed PASS, or do not enter implementation |
| U05 independent review | **User reports human review done; evidence not linked/recorded** | Named reviewer, scope/date, findings and independence evidence or approved governance amendment; do not fabricate |
| U01 grant authority/delegation restrictions | **NOT RECORDED** | Actual appointments/approved scopes and no-grant limitations documented; never issue live S/T_C/G without real evidence |
| U02 15-group field signoff | **FIELD LEVEL PENDING** | Approved field decisions for any actual public exposure, or explicitly authorized lawful no-real-public-data restriction before affected scope |
| U04 source rights | **RIGHTS EVIDENCE / BOUNDED DEFERRAL PENDING** | Reviewed rights and source limitations for any real integration/import, or a legitimate expressly bounded design-only deferral that leaves those activities blocked |
| Detailed M3 signoff | **NO — final M3 NOT ACCEPTED** | Named human findings accepted, exact ERD/API/security scope, final Project Owner M3 verdict |
| Separate Phase 4/5 implementation authorization | **NO** | Written owner authorization specifying allowed scaffold/setup/scripts, branch, scope, named reviewer(s), blocked functions and stop criteria |
| Actual staffing | **UNASSIGNED** | Named package lead/reviewer with confirmed working availability |

**GO means:** all required preconditions evidenced, owner authorizes exact implementation activities and applicable U01/U02/U04 *operational restrictions still remain*. Even with GO for synthetic-only code, it does not automatically approve real source imports, publication or privileged grants. In case of ambiguity, stop and request an explicit scope decision. Merging E13 or a planning PR alone is never a GO.

## 2. Proposed first implementation PR — M4 environment and developer reproducibility

**Proposed branch:** `feature/phase4-backend-environment`. **Do not create the branch or any files under src/ until formally authorized.** The reviewer shall check the branch against the latest approved `main` SHA and the retained E13 baseline.

| Work item | Authorized future deliverable | Acceptance evidence after implementation |
|---|---|---|
| M4-01 | NestJS + TypeScript single-service scaffold with approved version pins and module boundary folders | Build and startup **actually run**, module import boundaries reviewed, framework choice recorded |
| M4-02 | Local reproducible PostgreSQL + TypeORM connection and migrations *only if final ERD/transaction design approved* | Isolated local DB initialized from clean state, non-destructive migration/rollback documented and tested; no production records |
| M4-03 | Single API + relational DB Docker Compose, reproducible commands, health and readiness | Second real contributor repeats clean start; container/DB health results captured; no false test claims |
| M4-04 | Config validation, secrets injection and example environment with dummy placeholders | No tracked credentials/real tokens, documented settings and startup failure on missing required config |
| M4-05 | Application layers/ports, DTO/code ownership and error logging conventions | Architectural boundary lint/static checks where agreed, predictable Problem error skeleton, no live privileged operations |
| M4-06 | Minimal non-sensitive health endpoint, CI build and test runner *after permitted scaffold* | Actual lint/unit/smoke results attached with commit, versions and environment; no data exposure |
| M4-07 | README setup & evidence, team PR review | Exact commands, troubleshooting, named reviewer check, human merge only |

**M4 scope exclusions until separately cleared:** real dataset import, licensed-provider calls, public data releases, actual identity enrollment/grants, retirement/audit inspection privileged execution, production secrets, external deployment commitments and declaring PA/PM or k6 results passing. Synthetic fixture **code and runtime tests also require** explicit implementation permission; E12/E13 do not permit them today.

## 3. Recommended subsequent vertical order — after M4 and required approvals

Reuse the [20-package implementation backlog](PHASE_3_IMPLEMENTATION_BACKLOG.md) rather than opening one speculative issue per class. One PR should deliver a reviewable vertical concern with real tests once authorized.

| Sequence | Proposed packages | Explicit safety/dependency conditions |
|---|---|---|
| A. Foundation | CORE-01, DATA-01 | M4 clean start, accepted detailed physical schema, transaction boundary, recorded execution evidence |
| B. Identity & audit substrate | IAM-01, AUD-01 | Trusted principal/session storage, D09 default deny, D11 atomic important writes; U01 controls remain disabled until true appointments |
| C. Stable geography & sources | VIL-01, SRC-01 | D01/D02/D07 no fabricated geography, source identity/citations with synthetic evidence only while U04 open |
| D. Core village knowledge | POP-01, HIS-01 | D08 count/period exceptions, independent same-year observations, D16 actual source for important history, audit+policy guards |
| E. Assessment & constrained governance | VER-01, GOV-01 | D09 independent version-based review; GOV operational privileged activity **BLOCKED by U01** |
| F. API/provenance & integration | API-01, INT-01 | Proposed 14 paths/18 operations/31 schemas still require final M3 API review; **real provider + rights U04** must pass before runtime integration |
| G. Quality, performance and delivery | TEST-01, PERF-01, DEP-01, DOC-01 | Actually execute 37 PA/56 PM and applicable 17 ST/8 INT checks, k6 read/write + measured before/after improvement, clean deployment, API-Dog actual import |

A module's documentation can be reviewed before an external source is cleared; this is **not permission to implement that module** absent global implementation authorization. All future PRs must be approved under actual scope and module-level gate dependencies.

## 4. Future acceptance evidence template for M4

For the future authorized M4 PR, collect **actual** evidence rather than copied examples:

| Record | Required actual value |
|---|---|
| Repository base SHA and PR head SHA | **PENDING** |
| Authorization decision identifier, date and scope | **PENDING** |
| Assigned author / independent reviewer | **PENDING** |
| Selected Node/NestJS/TypeScript/PostgreSQL/TypeORM versions | **PENDING — do not guess/pin now** |
| Clean-start OS/runtime and step-by-step commands | **PENDING** |
| Docker/DB health output and second-person reproduction | **PENDING** |
| Build/lint/unit/CI result, test environment and commit | **PENDING — NO TESTS EXECUTED** |
| Tracked-secret scan and migration data safety check | **PENDING** |
| Remaining U01/U02/U04 restrictions and exact disabled functionality | **PENDING — continue fail-closed** |
| Human reviewer verdict and merge evidence | **PENDING** |

A PR merge confirms publication only; it does not replace recorded performance results, licensing or an operational privilege decision.

## 5. Narrow readiness-to-start checklist for the Project Owner

1. Review [Phase 2 Exit coordination Issue #8](https://github.com/Qaryati-Team/Qaryati/issues/8): real U01/U02/U04/U05 evidence and **separate formal Exit PASS** only if justified.
2. Review [M3 human findings Issue #23](https://github.com/Qaryati-Team/Qaryati/issues/23): identify actual human reviewer, accepted document revision, disposition of citation-state GET proposal, detailed ERD/credential/API findings and **separate final M3 verdict**.
3. Provide actual team member handles and assign a lead and distinct reviewer for environment and security-sensitive work.
4. Record **a new explicit scoped implementation authorization**. It must identify whether M4-01…07 are allowed, whether synthetic data/tests/Docker are in scope, allowed branches, forbidden live-data/privilege actions, dates and stop conditions.
5. Only *after* human merge of decision records and GO authorization, create the environment PR under the mandatory [repository workflow](../../AGENTS.md): branch from verified approved main, focused commits, checks and human PR review; **stop immediately after opening the PR**.

## 6. Schedule risk and submission re-baseline

The original timetable anticipated M4 beginning November 5. As of **November 12**, actual M4 startup has **not** been approved or performed. The roadmap's submission deadline is **December 1, 2026**, but no updated team capacity, scope cut, test-runtime environment or submission-channel details have been supplied. Treat the remaining time as a **delivery risk**. The Project Owner/team should set new dates only after assigning people and confirming the official deadline/channel/timezone; do not trade away U01/U02/U04 or security verification merely to match old calendar rows. Identify must-have demonstrable features, independent-review time and fallback if the release gate cannot safely pass.

**This document is a ready-to-use implementation handoff PLAN, not a request to start coding today.**
