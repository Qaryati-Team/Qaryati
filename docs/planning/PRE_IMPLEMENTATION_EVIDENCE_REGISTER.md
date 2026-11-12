# Pre-Implementation Evidence Register and Formal Gate Packet

- **Prepared:** November 12, 2026
- **Status:** **PREPARED FOR HUMAN COMPLETION — NOT AN APPROVAL, SIGNATURE OR FORMAL EXIT PASS**
- **Verified repository baseline:** `d7be671dff5daefc201dcaa141077b5ab69fd3ed` (human-merged [PR #22](https://github.com/Qaryati-Team/Qaryati/pull/22)). No open PRs were reported in the November 12 check.
- **User-reported fact:** the human M3 review has been completed **outside the evidence currently visible in GitHub**. Its reviewer identity, scope, findings, dated acceptance and evidence URL are **NOT YET RECORDED** in [Issue #23](https://github.com/Qaryati-Team/Qaryati/issues/23) or the canonical M3 ledger. Do not dispute that a meeting/review happened; do not infer signoff from this statement alone.
- **Actual decision already recorded:** [E13 M3-D01–M3-D10 owner-approved technical directions](PHASE_3_M3_OWNER_TECHNICAL_APPROVAL_E13.md), reflected in accepted-direction ADR-001/002/003. Design directions are not the complete M3 signoff.
- **Existing formal status:** [Phase 2 Exit](../analysis/PHASE_2_EXIT_REVIEW.md) = **NOT READY / FAIL**; [M3](PHASE_3_M3_DESIGN_REVIEW.md) = **NOT ACCEPTED / REVIEW REQUIRED**; Phase 4/5 implementation = **NOT AUTHORIZED**. [E12](PHASE_3_DESIGN_AUTHORIZATION.md) permits design documentation only.

## 1. Separate, sequential decisions and real evidence

| Gate | Evidence already present | Evidence still required (human action) | Status as checked |
|---|---|---|---|
| **E13 technical stack direction** | Actual owner instruction, three direction-accepted ADRs, API-Dog/k6 choice | Detailed contract acceptance is separate | **APPROVED — DIRECTIONS ONLY** |
| **U05 review governance and independent evidence** | Assistant technical assessments and this user's report that review occurred | Actual named human reviewer(s), scope, date, findings/dispositions, links and independence statement, or separately authorized governance amendment | **NOT DOCUMENTED** |
| **U01 privileged-grant authority** | D14 approved separation policy; no live grant required to describe design | Actual accountable Grant Approval Authority, delegated Access-Control Maintainer, Security Reviewer, recipient/scope if granting; evidence of approvals/execution where applicable; explicitly record *none issued* when true | **NOT DOCUMENTED** |
| **U02 public field eligibility** | [15-group classification inventory](../analysis/domain/FIELD_CLASSIFICATION_INVENTORY.md) approved **as initial baseline only** | Authorized decision maker/reviewer; effective per-field Public/Protected/non-public/conditional choices, exceptions and dated evidence; see [field worksheet](U02_U04_GOVERNANCE_WORKSHEETS.md) | **FIELD SIGNOFF PENDING** |
| **U04 source/rights** | Provider-choice deferral in E13; synthetic integration and provenance design | Reviewed real sources and use rights **or** independently authorized, fully evidenced bounded rights deferral (with named steward, reviewer, exclusions and checkpoint); see [rights worksheet](U02_U04_GOVERNANCE_WORKSHEETS.md) | **RIGHTS / DEFERRAL EVIDENCE PENDING** |
| **Formal Phase 2 Exit** | Domain D01–D16, 37 PA and 56 PM specifications, AI document consistency audit | Authorized human PASS/FAIL verdict with actual U01/U02/U04/U05 dispositions, date, accepted bounded limitations where allowed and retrievable links | **NOT READY / FAIL** |
| **Detailed M3 design** | [ADR-001/002/003](../architecture/adr/ADR-001-BACKEND-ARCHITECTURE-AND-FRAMEWORK.md), [module plan](../architecture/COMPONENT_AND_MODULE_ARCHITECTURE.md), [ERD](../architecture/DATABASE_ERD_AND_DATA_INTEGRITY.md), [OpenAPI](../architecture/api/openapi-proposal.json), [contract review](../architecture/M3_DETAILED_CONTRACT_REVIEW.md), testing/deployment proposals | Human findings for M3-01…M3-11, F02–F05 details and two optional protected citation-state reads (PR #22), final accepted revision IDs and owner verdict | **REVIEW REQUIRED** |
| **Phase 4/5 implementation permission** | [proposed backlog](PHASE_3_IMPLEMENTATION_BACKLOG.md) and [starter plan](PHASE4_IMPLEMENTATION_STARTER_PLAN.md) | Separate explicitly scoped authorization **after** Phase 2 Exit PASS and final M3 acceptance; personnel, allowed activities, forbidden activities and stop criteria | **NOT AUTHORIZED** |

These gates are **not interchangeable**: a PR merge is not an independent reviewer signature, E13 is not a final M3 PASS, deferred provider selection is not U04 licensing clearance, and a human M3 review alone is not Phase 2 Exit PASS.

## 2. Human M3 review record — complete with actual evidence only

The reviewer should post a **dated signed/identified comment** on [Issue #23](https://github.com/Qaryati-Team/Qaryati/issues/23) or link an externally signed document. The following text is a **blank evidence template**:

| Required field | Human entry |
|---|---|
| Reviewer's real name and/or GitHub handle | **PENDING** |
| Reviewer role and independence statement | **PENDING** |
| Actual review date, format and attendees | **PENDING** |
| Exact main commit and document revisions reviewed | **PENDING** (do not assume current main if older) |
| Areas covered, M3-01…M3-11 | **PENDING**; list each Reviewed / Changes Required / Deferred / Not Reviewed |
| Findings, severity, disposition and resolving PR/evidence | **PENDING** |
| F02 immutable citation events and evidence concurrency | **PENDING** |
| F03 typed audit-target FK completeness and retention | **PENDING** |
| F04 opaque session identity provisioning/security lifecycle | **PENDING** |
| F05 OpenAPI 18 candidate operations, public DTO isolation and optional W-scoped citation-state GETs | **PENDING** |
| F06 deferred external provider and real rights gate | **PENDING** |
| Human technical-review recommendation | **PENDING — ACCEPT / CHANGES REQUIRED / CONDITIONALLY DEFER WITH OWNER + CHECKPOINT** |
| Link to actual dated review evidence | **PENDING** |
| Project Owner's **separate final M3 decision** and date | **PENDING — no outcome inferred from reviewer recommendation** |

**Human review evidence rule:** Record any human-approved scope faithfully. If a reviewer examined only architecture but not security/ERD/API, mark other cells **NOT REVIEWED**, not approved. A single human may review several areas where legitimate; record real conflicts/independence boundaries. This AI-authored packet is **not** the review itself.

## 3. M3 acceptance matrix — remaining detailed signoff

| Control | Evidence the human reviewer should provide | Record now |
|---|---|---|
| M3-01 architecture style/modules | E13 choice, 7 module ports/dependencies, rationale | **PENDING REVIEW RECORD** |
| M3-02 DB/ORM and physical model | PostgreSQL/TypeORM, 22+ candidate tables, typed FK coverage, no village/year uniqueness, indexes/retention | **PENDING** |
| M3-03 atomic transactions | Evidence-head optimistic concurrency, citation + audit rollback, verification snapshots | **PENDING** |
| M3-04 REST/OpenAPI | 14 candidate paths / 18 operations / 31 schemas, public DTOs vs protected writer state, optional W-scoped citation reads, safe cursor and error semantics | **PENDING** |
| M3-05 identity and authorization | E13 opaque revocable sessions, real principal provisioning pending, D09/D14/D15 guards and 56 PM oracles | **PENDING** |
| M3-06 source provenance/knowledge | Revision-specific attribution, D16 important historical origin, no fabricated facts | **PENDING** |
| M3-07 external provider | Named eventual source steward, host/purpose, deferred selection checkpoint without U04 rights waiver | **PENDING** |
| M3-08 correctness testing | Future 37 PA, 56 PM, 17 ST, 8 INT checks; no unexecuted result claimed | **PENDING** |
| M3-09 performance/deployment | E13 k6, API-Dog, Docker API+DB design, clean-start requirements, future measured read/write evidence | **PENDING** |
| M3-10 real team readiness | Human team roster, module owner/reviewer and critical-path plan | **PENDING** |
| M3-11 governance | U01/U02/U04/U05, Phase 2 Exit and separate code authorization recognized | **PENDING** |

Reviewer may record **Changes Required** for a specific contract without reopening the already approved E13 technology direction. A reviewer may not use this packet to silently override adopted D01–D16, create rights, grant privileges or replace the Project Owner's explicit gate verdict.

## 4. U01 appointment and operation evidence record (blank)

| Responsibility / evidence | Human-confirmed entry |
|---|---|
| Real Grant Approval Authority, accountable reviewer | **UNASSIGNED** |
| Delegated Access-Control Maintainer / grant executor (distinct approval responsibility) | **UNASSIGNED** |
| Security Reviewer and review scope | **UNASSIGNED** |
| Actual recipient, principal and requested operation/type/village/evidence/field scope | **NONE RECORDED — do not invent** |
| Approval decision, delegation, effective interval and identity proof | **NONE RECORDED** |
| Actual executed grant evidence, if any | **NONE RECORDED; do not claim zero was verified** |
| Explicit no-live-grants restriction and checkpoint, if applicable | **PENDING HUMAN DECISION** |

D14 requires human approval **distinct from** grant execution. Contributor retirement `T_C` and protected audit inspection `G` remain restricted. Recording proposed people does not appoint them, and one role does not automatically inherit another role's privileges.

## 5. Human gate-decision records — do not pre-sign

### Phase 2 Exit verdict (only after evidence has been examined)

| Field | Actual authorized human entry |
|---|---|
| Decision maker / authority and review date | **PENDING** |
| Evidence links: U05 / U01 / U02 / U04 | **PENDING** |
| Explicit approved exceptions/deferrals with scope, owner, next checkpoint | **PENDING — no presumed waiver** |
| Formal verdict | **NOT READY / FAIL until actual evidence-backed human PASS recorded** |
| Link to reviewed/merged canonical Exit ledger PR | **PENDING** |

### Final M3 verdict (separate from technical direction approval)

| Field | Actual authorized human entry |
|---|---|
| Reviewer(s), scope and dated evidence | **PENDING** |
| Approved architecture/ERD/OpenAPI/security/verification document revisions | **PENDING** |
| Outstanding F02–F05 issues and deferral owner/checkpoint | **PENDING** |
| Project Owner final M3 verdict | **NOT ACCEPTED / REVIEW REQUIRED until explicitly decided** |
| Link to reviewed/merged M3 ledger PR | **PENDING** |

### Phase 4/5 implementation authorization (third separate decision)

| Field | Actual authorized human entry |
|---|---|
| Prerequisites: formal Phase 2 PASS + final M3 acceptance | **NOT YET MET IN REPOSITORY** |
| Actual Project Owner grant, date and authorized branch/work scope | **PENDING** |
| Authorized tech baseline/revision, team owner/reviewer(s) and actual scope limitations | **PENDING** |
| Continued exclusions: unreviewed public data, real providers, U01 operations | **PENDING; never infer removal** |
| Stop conditions, PR review process and evidence URL | **PENDING** |

No PR may mark these signatures, outcomes or gate states as complete solely because a user says "done" without identifying the actual decisions and evidence. When actual evidence arrives, reconcile the canonical ledger via a **new focused reviewed PR**.

## 6. Evidence collection sequence (without another design cycle)

1. The human M3 reviewer posts actual findings and revision scope on [Issue #23](https://github.com/Qaryati-Team/Qaryati/issues/23) or supplies a retrievable link.
2. The Project Owner completes U05 independent review record, U01 real authority and restrictions, U02 15 field-level decisions or precisely permitted exclusion, and U04 rights review or bounded deferral on [Issue #8](https://github.com/Qaryati-Team/Qaryati/issues/8).
3. Resolve any real reviewer findings in targeted design-only PRs; human reviewer confirms disposition. Owner records **formal Phase 2 Exit** and **final M3** decisions separately and accurately.
4. After those PASS decisions and actual team capacity are available, owner may issue a **separate restricted implementation authorization**. Only then create the [Phase 4 first setup PR](PHASE4_IMPLEMENTATION_STARTER_PLAN.md).

**Risk:** [Original roadmap](PROJECT_ROADMAP.md) targets submission on **December 1, 2026**; the original Nov 5–6 M4 setup window is past. Re-baseline calendar and team availability with real human owners, not fabricated estimates. Keep source/provider rights, audit privilege and U02 disclosure gates separate from general code permission.
