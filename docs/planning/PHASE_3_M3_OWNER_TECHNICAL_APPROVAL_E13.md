# E13 — Project Owner Approval of M3 Technical Design Directions

- **Decision ID:** E13
- **Decision date:** November 8, 2026
- **Decision authority:** Project Owner, through explicit project-conversation instruction; **not** an independent human technical reviewer.
- **Status:** **APPROVED — TECHNICAL DIRECTIONS M3-D01–M3-D10 ONLY**.
- **Publication:** Repository decision record becomes effective after this dedicated PR is human-reviewed and **human-merged**. The owner instruction itself has been given; publication requires manual merge.
- **Supersedes:** Pending *owner decision* status for technical directions only in the [M3 decision slate](PHASE_3_M3_OWNER_DECISION_SLATE.md); not E12's design-only limits, adopted D01–D16, full M3 review or formal Phase 2 Exit.
- **References:** [M3 review](PHASE_3_M3_DESIGN_REVIEW.md), [engineering findings](PHASE_3_M3_ENGINEERING_ASSESSMENT.md), [focused design corrections](../architecture/M3_CONTRACT_INTEGRITY_REFINEMENT.md), [Phase 2 Exit ledger](../analysis/PHASE_2_EXIT_REVIEW.md), [Issue #8](https://github.com/Qaryati-Team/Qaryati/issues/8).

## 1. Owner instruction — verbatim

> I approve Qaryati M3-D01–M3-D10 recommended technical design directions, including NestJS, TypeScript, PostgreSQL, TypeORM, opaque bearer sessions, typed audit references, append-only citation evidence, API-Dog and k6. The external provider remains deferred pending rights review. This is not approval of Phase 2 Exit PASS or backend implementation. Please record the technical decision in GitHub and update the relevant ADRs.

This is an **actual owner technical-direction approval**, not a substitute for independent human review, operational appointment, rights clearance, tested implementation, final M3 signoff or authorization to code.

## 2. Decision-by-decision disposition

| ID | Actual approved direction | Not approved / still required |
|---|---|---|
| **M3-D01** | **Modular Monolith**, with layered business-capability modules and initially one API deployment | Final module API/ownership details and code not yet approved; [ADR-001](../architecture/adr/ADR-001-BACKEND-ARCHITECTURE-AND-FRAMEWORK.md) |
| **M3-D02** | **NestJS + TypeScript** backend | Pinned versions, environment, scaffolding and implementation not authorized |
| **M3-D03** | **PostgreSQL + TypeORM**, relational persistence and application-owned transaction boundaries | Exact versions, migrations, final ERD/schema and constraints still need technical review; [ADR-002](../architecture/adr/ADR-002-PERSISTENCE-AND-TRANSACTIONS.md) |
| **M3-D04** | Trusted principal adapter, **opaque bearer credentials + revocable server-side sessions**, scoped default-deny policy | Provisioning, issuance, revocation implementation, actual authentication/session and operational grants not issued; [ADR-003](../architecture/adr/ADR-003-AUTHENTICATION-AUTHORIZATION-AND-AUDIT.md) |
| **M3-D05** | **Append-only, auditable citation evidence events** bound to exact immutable meaning/revisions and evidence-head controls | ORM mapping, concurrent evidence/verification edge cases and executable checks not signed off |
| **M3-D06** | **Typed audit-target references** with FKs where applicable; no misleading polymorphic FK claim | Complete subject type coverage, retention and final physical schema not signed off; no universal InformationTarget table mandated |
| **M3-D07** | **API-Dog** documentation tooling and **k6** load testing | Actual OpenAPI import, scripts, thresholds, measured improvement and results not performed |
| **M3-D08** | **Defer external provider selection** pending source rights/terms and an actually useful integration host | **Not** U04 source-rights approval or an evidenced deferral of U04; no real provider access, imports or publication |
| **M3-D09** | Future **Docker topology: single API plus relational DB**, no mandatory public cloud host | No Docker/Compose/infrastructure, migrations or deployment authorized |
| **M3-D10** | **Focused** REST/OpenAPI correction and reconciliation, no repeated requirements phase | The 12 path templates, 16 operations and 28 proposed schemas still need final security, rights, contract and API-Dog review |

**ADR handling:** Label ADR-001/002/003 **ACCEPTED — TECHNICAL DIRECTION ONLY (E13)**. Their underlying choices are now selected at design level; *detailed* interfaces, schema, security/credential lifecycle, API and runtime tests are not thereby approved or completed. The [M3 contract refinement](../architecture/M3_CONTRACT_INTEGRITY_REFINEMENT.md) becomes an **accepted direction for F02–F05**, with specific details still requiring review.

## 3. Unchanged gates and decision separation

| Blocker | Unresolved real evidence |
|---|---|
| **U01** | Actual independent grant approval authority, delegated executor, reviewer, recipient, scope and trustworthy approvals. No operational S, T_C or G |
| **U02** | Human-authorized per-field classification/public disclosure decisions for 15 groups. No candidate public field becomes publishable |
| **U04** | Source provenance/rights evidence or **separately** approved, fully evidenced bounded deferral. **M3-D08 does not satisfy U04** |
| **U05** | Named independent human review or a valid separately authorized governance change. Assistant engineering review is advisory, not a human signature |
| **Formal Phase 2 Exit** | **NOT READY / FAIL**; requires evidence-backed actual PASS |
| **Final M3 signoff** | **REVIEW REQUIRED**, not a blanket PASS; F02–F05 detailed contract and reviewer closure remain |
| **Team ownership** | Actual package leads/reviewers still **UNASSIGNED** |
| **Phase 4/5 code/infrastructure** | **NOT AUTHORIZED**. E12/E13 permit design documentation only until separate formal authorization after required gates |

## 4. Next actions

Human-review and merge this E13 PR. Then reconcile final detailed contracts, obtain actual named reviewers, U01/U02/U04/U05 evidence, formal Phase 2 Exit PASS and final M3 acceptance. Issue a **separate scoped implementation authorization** before coding, migrations, test scripts, Docker or real provider integration. Every future repository change must follow AGENTS.md: branch from verified approved main, focused commits, PR, **stop after PR**, human-only merge.
