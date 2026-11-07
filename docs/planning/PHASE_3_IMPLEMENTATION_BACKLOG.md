# Phase 3.7 — Team Implementation Backlog and Dependency Plan

- **Status: PROPOSED / PLANNING ONLY** — not an implementation authorization, a completed assignment, or a code task in progress.
- **Prepared:** November 6, 2026
- **Authority:** [E12 restricted Phase 3 design authorization](PHASE_3_DESIGN_AUTHORIZATION.md); [M3 design-review checklist](PHASE_3_M3_DESIGN_REVIEW.md).
- **Canonical behavior:** [Domain D01–D16 and 56-cell permissions](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md), [37 PA/56 PM test specifications](../analysis/domain/STEP_2_3_POLICY_ACCEPTANCE_CASES.md), [15 use cases](../analysis/USE_CASES.md).
- **Design inputs:** [ADR-001](../architecture/adr/ADR-001-BACKEND-ARCHITECTURE-AND-FRAMEWORK.md), [modules](../architecture/COMPONENT_AND_MODULE_ARCHITECTURE.md), [ADR-002](../architecture/adr/ADR-002-PERSISTENCE-AND-TRANSACTIONS.md), [ERD](../architecture/DATABASE_ERD_AND_DATA_INTEGRITY.md), [API](../architecture/api/REST_API_CONTRACT.md), [ADR-003](../architecture/adr/ADR-003-AUTHENTICATION-AUTHORIZATION-AND-AUDIT.md), [external provider](../architecture/EXTERNAL_API_INTEGRATION_DESIGN.md), [verification](../architecture/VERIFICATION_AND_PERFORMANCE_PLAN.md), [deployment](../architecture/DEPLOYMENT_CONFIGURATION_DESIGN.md).
- **Governance:** Formal [Phase 2 Exit](../analysis/PHASE_2_EXIT_REVIEW.md) remains **NOT READY / FAIL**, with U01/U02/U04/U05 outstanding in [Issue #8](https://github.com/Qaryati-Team/Qaryati/issues/8). Code/scaffolding/migrations/Docker deployment remain blocked until formal closure, M3 acceptance, separate implementation authorization and actual applicable operational approvals.

## 1. Backlog conventions and ownership

This is a **team-ready proposal**, not a set of assigned GitHub Issues or an authorization to write files under src/. No team roster or GitHub usernames were provided; therefore every named lead/reviewer remains **UNASSIGNED**. A work-package lead is responsible for its implementation and tests **after authorization**; a distinct reviewer should verify contracts and security-sensitive changes. The Project Owner alone records the project-level gate decisions with actual evidence.

- **P0** = approval or interface dependency; **P1** = first integration slice of mandatory requirements; **P2** = mandatory completion/evidence after the foundation; **P3** = conditional/enhancement or scope that should not block mandatory outcomes.
- **Estimate:** use **S/M/L relative complexity**, not person-days. Actual capacity and calendar must be estimated after real team assignment. Roadmap's original Nov 1–4 M3 dates are historical/planned and already superseded by today's design work; do **not** claim milestones were completed on their earlier target dates.
- **Acceptance** describes future executable evidence. “Ready for design” and a merged document are not a passing test or a decision to adopt a framework.
- **Definition of Ready (DoR):** dependency artifacts accepted, designated assignee and independent reviewer, approved stack and exact relevant U01/U02/U04 decision, test oracle and scope, and Phase 4/5 implementation authority.
- **Definition of Done (DoD):** human-reviewed focused PR, no tracked secrets, tests passed with recorded commit/environment, agreed domain invariants preserved, OpenAPI/README reconciled to behavior, and no unapproved real data or public field disclosure.

## 2. Proposed backlog: decisions and foundation

| ID | Pri. / Size | Work package — planned owner | Dependencies | Future acceptance / observable artifact |
|---|---|---|---|---|
| **GATE-01** | P0 / M | Close human Phase 2 Exit; accountable **Project Owner**, responsible human reviewers **UNASSIGNED** | U01 actual grant approval authority/delegated executor/reviewer, U02 15 field decisions, U04 rights evidence or valid bounded deferral, U05 independent review disposition | Formal, evidence-linked Exit PASS only if criteria met; no fabricated signatures/approvals; Issue #8 resolved truthfully |
| **DEC-01** | P0 / M | Approve M3 technology/contracts; **Project Owner / human architecture reviewers UNASSIGNED** | [M3 review](PHASE_3_M3_DESIGN_REVIEW.md) and all ADR proposals | Actual accepted/deferred decisions for ADR-001/002/003, module boundaries/ERD, REST/OpenAPI, integration/test/deployment choices, with names/date/rationale |
| **AUTH-01** | P0 / S | Record **separate implementation authorization**; **Project Owner** | GATE-01 **PASS**, DEC-01 **PASS**, restrictions recorded | Exact Phase 4/5 permitted scope, conditions, responsible persons, stop criteria and GitHub evidence; never inferred from PR merge |
| **ENV-01** | P1 / M | Authorized foundation / reproducible app+DB environment; lead **UNASSIGNED** | AUTH-01, accepted stack/ADR-001/002/003 | Reviewed Docker/Compose, secrets-free sample config, pinned dependencies, basic /api/v1 startup and clean-start check by another team member (DEP-01–03); **no infrastructure now** |
| **CORE-01** | P1 / M | Shared technical API/application contracts and transaction abstraction; lead **UNASSIGNED** | ENV-01, DEC-01 | Strict import boundaries; safe validation, Problem errors, trusted clock/ID adapters, transactional unit of work; domain code independent of ORM and framework (NFR-006/007/009/015/017) |
| **DATA-01** | P1 / L | Approved relational migrations, indexes and repository ports; lead **UNASSIGNED** | ENV-01, accepted ADR-002 and ERD, CORE-01 | Typed FK/integrity constraints, exact decimal count, no village/year uniqueness, append-only revisions, scoped transaction manager and justified native SQL; migration/integration evidence (CON-002/003) |

**Decision ordering:** GATE-01 and DEC-01 can be *reviewed and prepared in parallel* but AUTH-01 requires both actual PASS dispositions. No work package is currently marked in progress or assigned. E12 supports documenting this backlog, not starting ENV-01.

## 3. Proposed backlog: seven capability modules and integration

| ID | Pri. / Size | Owning capability; proposed implementing lead | Dependencies after AUTH-01 | Future acceptance and traceability |
|---|---|---|---|---|
| **VIL-01** | P1 / L | **Village & Geography** — UNASSIGNED | CORE-01, DATA-01, approved public projection rules before public read | Stable village identity; contextual create/resolve, names with multiple roles/optional dates, affiliation vs proximity, uncertainty without fabricated coordinates; FR-001–009, UC-001/002/004/005, D01/D02/D07, PA-01–03/24–26/30 |
| **SRC-01** | P1 / M | **Sources & Provenance** — UNASSIGNED | CORE-01, DATA-01; U04 before any real source use | Reusable source reference and *revision-specific* citation locator, multiple sources, protected contacts, no source-is-truth assumption; FR-019, UC-008, D04/D10, PA-19/32; synthetic fixtures only until U04 |
| **POP-01** | P1 / L | **Population** — UNASSIGNED | VIL-01 context interface, SRC-01, DATA-01, IAM-01 protected write interface, AUD-01 for important writes | Exact nonnegative integer count (0 accepted), faithful period precision, bounded incomplete D08, multiple same-year independent observations, exact retry vs corroboration, optimistic revisions and atomic audit; FR-010–012/024/025, UC-003/006/012, PA-04–13 |
| **HIS-01** | P1 / L | **Historical & Community Knowledge** — UNASSIGNED | VIL-01, SRC-01, DATA-01, IAM-01, AUD-01 | Overview/events/name-origin/heritage/economy/facilities where applicable, D16 adequate origin for important new/material changes, multi-village relevance and revision evidence; FR-013–019, UC-007/008, PA-19/20/36/37 |
| **IAM-01** | P1 / L | **Identity, Access & Classification** — UNASSIGNED | CORE-01, DATA-01, accepted ADR-003, actual U01/U02 evidence for affected live scopes/fields | Trusted principal resolution (no client actor IDs), deny-by-default operation/type/village scopes, approved field-level D15 predicates **before** search/filter/sort/count/page, permission-matrix contract. No operational T_C/G/S without U01; FR-021/022, D09/D13/D14/D15, 56 PM |
| **AUD-01** | P1 / M | **Verification & Audit — audit foundation** — UNASSIGNED | CORE-01, DATA-01, IAM-01 contract, approved target/reference strategy | Trusted actor/time/action/target/context protected evidence, same DB transaction as important mutations; failures rollback entire change; no log-as-audit or destructive cascades (D11, FR-023) |
| **VER-01** | P2 / M | **Verification & Audit — independent assessment** — UNASSIGNED | IAM-01, AUD-01, POP-01/HIS-01 target revision interface | Version-bound V assessment; reject same-principal author/material editor, do not inherit previous verification; no truth/publication guarantee; D09, UC-011, PA-17/18/20/31 |
| **GOV-01** | P2 / M | **Identity, Access & Audit — privileged operations** — UNASSIGNED | IAM-01, AUD-01, **actual** U01 approved authority/executor/recipient/scope evidence | S only executes human-approved exact grant; T_C retirement retains evidence, G reads only approved audit fields; no auto grant, role inheritance or permanent deletion; UC-013–015, PA-21–23/28/33/34. **BLOCKED until U01** |
| **INT-01** | P2 / M | **External Integration** — UNASSIGNED | VIL-01, SRC-01, IAM-01 guarded host (if write), provider selection/contract/rights U04 | One genuine useful provider, normalized candidate and provenance, controlled timeout/429/retry/cache, no auto admission or ambiguous village merge, eight INT scenarios; FR-020, UC-009, NFR-001–005. **BLOCKED for real data/provider until U04** |
| **API-01** | P2 / M | **REST contracts and documentation reconciliation** — UNASSIGNED | Core+capability APIs, approved REST contract/OpenAPI, IAM-01 | Implement only accepted /api/v1 endpoints; DTO validation, structured errors, non-leaking cursor pagination; API-Dog **or agreed equivalent** with actual coverage; FR-006/025/026, CON-004/008, NFR-015/017 |
| **TEST-01** | P2 / L | **Cross-module test integration and release correctness** — UNASSIGNED | Feature slices, test plan, QA reviewer **UNASSIGNED** | 37 PA + 56 PM traced; 17 ST/security and 8 INT provider checks, atomicity/concurrency and API status negative tests; no “pass” without executed evidence |
| **PERF-01** | P2 / M | **Performance and optimization evidence** — UNASSIGNED | TEST-01 stable approved build, fixed synthetic dataset, k6 selection | Read-heavy + authenticated write workload, mean/p95/throughput/error/bottlenecks, measured justified before/after optimization on same environment and regressions (NFR-016) |
| **DEP-01** | P2 / M | **Deployment/readiness documentation and reproducible setup** — UNASSIGNED | ENV-01, approved config/secrets/DB/tool choices, TEST-01 | Ten deployment checks, safe migrations/backup, API/DB health, secret redaction and clean start by a different member; actual host requirements confirmed (CON-006/013/015/016) |
| **DOC-01** | P2 / M | **Final review, API docs and submission evidence** — UNASSIGNED | API-01, PERF-01, DEP-01, real team contributions and approvals | Accurate ADR statuses, ERD/architecture/REST/security/integration/deployment docs and real measured results; final walkthrough; no invented acceptance/ownership |

**Milestone note:** This is a proposed implementation breakdown, not a declaration that every listed feature needs one independent person or PR. Split large packages only after team capacity is known. Prefer vertical slices that pair a capability with its permission, provenance and audit checks; never bypass shared safety gates to parallelize faster.

## 4. Dependency graph and workstream parallelism

~~~mermaid
flowchart TD
    Gate["GATE-01: formal Exit PASS"]
    Decisions["DEC-01: M3 acceptance"]
    Permit["AUTH-01: separate implementation approval"]
    Env["ENV-01 + CORE-01"]
    Data["DATA-01 persistence"]
    Identity["IAM-01 security / classification"]
    Audit["AUD-01 atomic audit"]
    Village["VIL-01 village"]
    Sources["SRC-01 provenance"]
    Population["POP-01 population"]
    History["HIS-01 knowledge"]
    Verify["VER-01 assessment + GOV-01 restricted grants"]
    Integration["INT-01 provider (U04 gated)"]
    Contracts["API-01 / TEST-01"]
    Performance["PERF-01 / DEP-01 / DOC-01"]
    Gate --> Permit
    Decisions --> Permit
    Permit --> Env
    Env --> Data
    Env --> Identity
    Data --> Village
    Data --> Sources
    Identity --> Audit
    Village --> Population
    Village --> History
    Sources --> Population
    Sources --> History
    Audit --> Population
    Audit --> History
    Population --> Verify
    History --> Verify
    Village --> Integration
    Sources --> Integration
    Population --> Contracts
    History --> Contracts
    Verify --> Contracts
    Integration --> Contracts
    Contracts --> Performance
~~~

The graph is a **coarse critical path**; not every interface/export is a hard completion-to-start dependency. Once accepted, contract-first design and **synthetic tests** can be planned in parallel. Actual coding remains blocked today. INT-01 and GOV-01 have additional U04 and U01 blockers respectively beyond graph edges.

Recommended **parallel tracks after authorization**, dependent on actual roster/capacity:
- Track A — Foundation, identity/policy and audit ownership (IAM-01, AUD-01, CORE-01, DATA-01).
- Track B — Village/geography and public-safe reads (VIL-01 plus relevant API/read tests).
- Track C — Source attribution, population and evidence-rich knowledge (SRC-01, POP-01, HIS-01).
- Track D — Review/evidence, integration provider, k6 and release quality (VER-01, INT-01, TEST-01, PERF-01, DEP-01).

These tracks are **not assignments**. One person may own more than one track, but a contributor should not be the only reviewer of their own security-sensitive deliverable.

## 5. Mandatory cross-team contracts and merge discipline

For every package, the PR template should link: implementation authorization and approved ADR/contract version, FR/UC/PA/PM trace, module-owned public interface, exact policy/field/scope impact, migration and audit consistency notes, synthetic fixture/tests, proof of tests, and known limitations.

- **Module interfaces:** Village identity/context, SourceRegistry claim-attribution, PolicyDecision, PublicEligibility, UnitOfWork/ImportantChangeEvidence, revision/assessment boundary and ExternalVillageInformation. A consumer must not import another module's ORM repository/entities.
- **DB:** Do not create a global village-year population unique constraint; preserve independent reports and immutable revisions. Implement one transactional audit for important admitted changes.
- **Security:** IAM must not issue operational grants while U01 is missing or publish public-field candidates while U02 is unsigned. A protected write requires operation, type, object/village scope and trustworthy principal.
- **Content rights:** U04 blocks any real source fetch/import/redistribution/production external-provider commitment; synthetic fixtures do not grant rights.
- **Integration:** provider calls should not hold DB locks. Error handling, caching/no-cache and rate limits must follow an approved provider contract.
- **PR workflow:** focused feature branch from latest approved main, human independent review as required by actual policy and human merge only, no secrets or unapproved protected content in PR diffs. Do not automatically claim tests passed.

## 6. Proposed vertical milestones and acceptance

| Milestone / future sequence | Required exit evidence |
|---|---|
| **M3 architecture review** | M3 checklist actually approved, ADR statuses/decisions recorded, outstanding blockers and risk owner/next checkpoint linked |
| **M4 environment** | Docker/DB clean start with a second contributor and no tracked secrets; appropriate identity/config design |
| **M5 mandatory backend slices** | Village/geography, population, history/heritage/economy/facilities as applicable, source attribution, scoped auth, verification/audit, safe REST and approved provider behavior |
| **M6 acceptance** | Unit/DB/HTTP/security/adapter tests executed against PA/PM/INT/ST cases with recorded actual outputs and defects closed |
| **M7 performance** | Required k6 metrics + one measured before/after optimization and post-change correctness checks |
| **M8 final delivery** | Reproducible deployment, accurate API/ERD/security/ADR docs, real contribution attribution and instructor submission evidence |

**Schedule:** historical roadmap milestones are not proof of completion. Re-plan dates after Gate + M3 + team capacity decisions and record actual release feasibility against the assignment deadline. Do not promise that the planned November windows are still attainable.

## 7. Decisions needed to assign work in GitHub

- Team roster / real GitHub handles, availability and preferred capability area.
- One accountable owner and a different reviewer for each implementation package; explicit interface reviews where packages cross modules.
- Genuine approval of the design/technology decisions in the [M3 review](PHASE_3_M3_DESIGN_REVIEW.md).
- Real U01/U02/U04/U05 evidence and documented formal Phase 2 Exit outcome.
- Separate Phase 4/5 implementation authority identifying permitted work, conditions and stop criteria.

**Until those approvals:** this is a **prepared backlog**, not an active sprint. No GitHub issue assignments, invented names or code work are authorized by merging this planning file.
