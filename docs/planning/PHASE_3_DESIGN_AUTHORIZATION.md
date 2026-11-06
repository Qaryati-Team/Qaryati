# E12 — Project Owner Restricted Phase 3 Design Authorization

**Recorded date:** November 6, 2026 (Asia/Hebron)
**Decision maker:** Project Owner, identified by their own statement in the project discussion; no legal name or account identity is inferred.
**Status:** APPROVED OWNER DIRECTION, **PENDING HUMAN MERGE** of this documentation PR for repository effectiveness.
**Scope:** Restricted **Phase 3 architecture/design documentation only**. This is an explicit owner-authorized **exception to the previous internal Phase 2 Exit prerequisite for that limited scope**. It is not a claim of full Phase 2 Exit PASS.

## Exact owner statement

> i approve next to pahse 3

**Context:** This follows the owner's express acceptance of the assistant's engineering review (E11), and a specific proposal for a *restricted* approach: the Project Owner remains accountable, while privileged grants, unreviewed field publication and real-data import stay prohibited pending their own approvals. The owner requested transition rather than another general analysis cycle.

## Authorization decision and justification

The Project Owner authorizes beginning **Phase 3 design activities only** after this authorization record and its corresponding scoped repository-instructions change are **human-reviewed and human-merged**.

This owner decision deliberately **modifies the project's internal sequencing gate** to permit design documentation with synthetic examples even though the formal Phase 2 Exit readiness ledger still says **NOT READY / FAIL**. No source is misrepresented as approved. The existing gate continues to restrict implementation, migration execution, operational privileges, public data release and real source handling.

**Reason:** The owner accepted a documented static engineering audit of the requirements and conceptual policies, including 26 FR, 17 NFR, 14 BR, 19 CON, 15 UCs, 14 DC, 16 DR, 13 DI, 37 PA scenarios and 56 permission-matrix matches, and wants to avoid redundant analysis before architecture design. This technical assessment is advisory; it is not an independent human sign-off or real-data rights review.

## Allowed Phase 3 work

- Evaluate and propose the architecture, module boundaries and dependency direction; prepare **ADR-001** with trade-offs comparing allowed approaches.
- Evaluate NestJS/TypeScript, PostgreSQL, TypeORM and any justified alternatives; **no stack approval is presumed**. Record explicit ADR/team approval separately before treating a stack as final.
- Develop a reviewed logical model and **proposed** physical ERD, candidate keys/foreign keys/constraints/indexes, transaction and revision patterns using **synthetic** fixtures only.
- Draft versioned REST `/api/v1` API/DTO/error contracts; include field-level disclosure guards and scoped authorization assumptions, marking unapproved fields/projections as blocked.
- Specify D08 population, D09 independence, D11 audit, D14 grants, D15 classification and D16 historical evidence enforcement plans, plus external-provider abstraction, testing, performance and deployment plans.
- Prepare at least three ADRs; document unresolved design options and assigned implementation dependencies; prepare a proposed work-package and review backlog. **No actual backend implementation in this authorization.**

## Retained restrictions and decision checkpoints

| Area | State on authorization | Restricted design-only treatment / next checkpoint |
|---|---|---|
| Phase 2 full Exit | **NOT READY / FAIL**; formal PASS remains missing | Owner's E12 is a **limited gate exception**, not a retroactive PASS. Full Exit closure remains tracked in Issue #8 before Phase 4/5 implementation. |
| U05 independent human review | **Not supplied** | Owner accepts the assistant engineering audit as advisory **for limited design progression**. Does not invent independent human reviewers or signed findings. The full Exit review procedure must be completed or explicitly amended with its own documented evidence before full PASS. |
| U01 grant appointments | **Not supplied** | Design authorization models and tests only; no real privileged grants, delegation, `T_C` retirement or `G` audit inspection. Name real approval authority, executor, Security Reviewer, recipients and granted scopes before operational use and implementation dependent on them. |
| U02 field decisions | **Initial 15-group inventory only** | Classification candidates are **not** field-level approvals. Draft public projections may be reviewed but no unapproved fields are actually disclosed; unclassified fields remain non-public. Obtain authorized field-level sign-off before affected implementation/publication. |
| U04 real content and rights | **No reviewed source/rights evidence and no original fully accepted bounded deferral** | For **synthetic design only**, the owner permits postponement of source-specific choices. This is **not** source-rights clearance and **not** a fully evidenced original U04 bounded deferral: no named content steward/rights reviewer has been provided. Name responsible parties, document missing rights evidence, prohibit dependent activities and record review checkpoints **before any source-specific commitment and any real import**. |
| Technology | **Candidates** | Modular monolith, NestJS, TypeScript, PostgreSQL and TypeORM remain **proposed** until the team/owner review and ADR acceptance. |
| Code and infrastructure | **Not authorized** | No application code, scaffolding, DB migrations, Docker infrastructure, live API, data import or backend feature PRs. Separate written authorization after M3 design approval and requisite operational/Phase 2 closures. |
| Publication / tests | **Not authorized** | No public release of real records, protected metadata, rights-restricted excerpts or actual grant activity. Synthetic test cases are allowed in design documentation; no application tests are claimed. |

## Expected Phase 3 design deliverables / review gate (M3)

1. Architecture overview, module boundaries, component and dependency diagrams.
2. **ADR-001** architecture/backend language/framework choice; **ADR-002** persistence/ORM/versioning/transaction choices; **ADR-003** security, authorization, audit/disclosure strategy. Additional ADRs as needed.
3. Reviewed logical and physical ERD proposal with source/claim revisions, observed population multiplicity, geography, verification and audit boundaries.
4. Versioned REST/OpenAPI contract proposal, including write guards, read projection rules, errors, pagination, safe concurrency and source attribution.
5. Integration/provider interface and failure policy; security configuration, threat considerations and testing plan.
6. Team-ready implementation backlog with scope, dependencies, ownership placeholders and acceptance tests.

**M3 acceptance:** The owner/team reviews the design and records its actual acceptance. Future work that operates grants, discloses fields, imports source content or implements the backend remains blocked until those specific approvals and a separate implementation authorization exist.

## Repository workflow

E12 becomes the recorded **design-only** Phase 3 authorization once the dedicated documentation PR is human-reviewed and merged, together with the matching `AGENTS.md` scope exception. The previous unconditional sequencing prohibition is revised only for this scope. No automatic merge; no interpretation of this record as formal Phase 2 Exit PASS.

**Evidence:** [Phase 2 Exit Review](../analysis/PHASE_2_EXIT_REVIEW.md), [owner acceptance E11](../analysis/PHASE_2_OWNER_REVIEW_ACCEPTANCE.md), [Phase 2 Exit Issue #8](https://github.com/Qaryati-Team/Qaryati/issues/8), [Project roadmap](PROJECT_ROADMAP.md), and the owner's exact statement quoted above.
