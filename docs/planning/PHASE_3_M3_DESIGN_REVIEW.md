# M3 — Phase 3 Architecture and Design Acceptance Review

- **Review packet status:** PREPARED / **M3 APPROVAL NOT YET RECORDED**. No team/owner acceptance, reviewer name or approval date is invented.
- **Prepared:** November 6, 2026
- **Authorization:** [E12 — restricted Phase 3 design documentation](PHASE_3_DESIGN_AUTHORIZATION.md), already human-merged in [PR #10](https://github.com/Qaryati-Team/Qaryati/pull/10).
- **Formal Phase 2 Exit:** [NOT READY / FAIL](../analysis/PHASE_2_EXIT_REVIEW.md); remaining U01/U02/U04/U05 tracked by [Issue #8](https://github.com/Qaryati-Team/Qaryati/issues/8).
- **Planning output:** [Team implementation backlog](PHASE_3_IMPLEMENTATION_BACKLOG.md) (**proposed; all package leads/reviewers unassigned**).
- **Decision owner:** Project Owner (actual decision must be explicitly given and recorded); actual independent technical reviewers are **UNASSIGNED**. An AI document audit cannot be characterized as human signoff.

**November 7 technical assessment:** The assistant independently evaluated the merged Phase 3 *design documents* in the [M3 engineering assessment](PHASE_3_M3_ENGINEERING_ASSESSMENT.md), with a [precise owner decision slate](PHASE_3_M3_OWNER_DECISION_SLATE.md). Static design coverage is substantial, but F02 citation-evidence immutability, F03 audit-target integrity, F04 authentication selection and F05 REST details still require explicit decisions/changes. **This does not mark any formal M3 review item PASS** or fulfill U05 independent human signoff; M3 remains **NOT ACCEPTED / REVIEW REQUIRED**.

**Focused follow-up (November 7, PROPOSED):** The [M3 contract-integrity refinement](../architecture/M3_CONTRACT_INTEGRITY_REFINEMENT.md) and its proposed ERD/ADR-002/REST/OpenAPI/ADR-003 amendments address the *design description* of F02–F05. They do **not** resolve those findings as ACCEPTED: citation evidence lifecycle, typed audit FK coverage, actual auth/provisioning selection, and final route semantics still require a real team/owner decision and relevant contract review. Final M3 is **NOT ACCEPTED / REVIEW REQUIRED**; Phase 2 formal Exit remains **NOT READY / FAIL** and E12 remains design-only.

## 1. Purpose and interpretation

M3 is an **architecture design acceptance**, not simply the presence of documents in the Git repository. Pull requests #11–#16 merged proposed Phase 3 materials, but ADR-001/002/003 and the component/ERD/API/security/integration/testing/deployment artifacts still say **PROPOSED**. A human merge of a proposal does **not** automatically make its design decision ACCEPTED.

The owner has authorized design work under E12 **despite incomplete formal Phase 2 Exit**, but has **not** approved any specific final stack or wider implementation. Therefore:

1. This document gathers existing design decisions and open review questions into **one M3 review**.
2. Every technical acceptance needs the real owner/team decision, considered alternatives, selected option, reviewer(s), date and recorded evidence.
3. Full Phase 2 Exit and a **separate Phase 4/5 implementation authorization** are mandatory before any code, migrations, Docker infrastructure, test scripts, real-data import or operational grant execution.
4. U01/U02/U04/U05 cannot be closed by merely accepting an architecture. Any bounded deferral must have its own explicit authorization and scope, if permitted.

## 2. Design packet inventory

| Design reference | Current recorded status | M3 reviewer must verify |
|---|---|---|
| [ADR-001 — Backend Architecture & Framework](../architecture/adr/ADR-001-BACKEND-ARCHITECTURE-AND-FRAMEWORK.md) | **PROPOSED** | Choose among allowed backend options; evaluate modular monolith vs alternatives for maintainability/security/testability/scalability/development efficiency; record NestJS/TypeScript choice only if accepted |
| [Module and Component Architecture](../architecture/COMPONENT_AND_MODULE_ARCHITECTURE.md) | **PROPOSED** | Seven candidate capability boundaries, dependency direction, application ports, data/transaction ownership, no direct cross-module repositories |
| [ADR-002 — Persistence, ORM & Transactions](../architecture/adr/ADR-002-PERSISTENCE-AND-TRANSACTIONS.md) | **PROPOSED** | Decide relational DB and ORM (PostgreSQL + TypeORM are candidates), raw SQL, append-only revisions, transaction-scoped manager, migration policy |
| [ERD & Data Integrity Design](../architecture/DATABASE_ERD_AND_DATA_INTEGRITY.md) | **PROPOSED** | Candidate 22-table physical decomposition, 3 ERDs, village/name cardinality, independent population observations, claim-level citations, exact counts, audit references |
| [REST API Contract](../architecture/api/REST_API_CONTRACT.md) and [OpenAPI draft](../architecture/api/openapi-proposal.json) | **PROPOSED** | Evaluate 12 path templates/16 operations/27 schemas, /api/v1, request validation/error model, U02-safe read DTOs, expected revision, cursor and authentication placeholder |
| [ADR-003 — Authentication, RBAC & Protected Audit](../architecture/adr/ADR-003-AUTHENTICATION-AUTHORIZATION-AND-AUDIT.md) | **PROPOSED** | Actually choose auth method/provisioning and validate D09/D14 default-deny scoped grants, D15 projection, D11 audit |
| [Threat Model & Security Test Design](../architecture/SECURITY_ARCHITECTURE_AND_THREAT_MODEL.md) | **PROPOSED** | Review 15 qualitative threats and 17 planned tests; all 56 PM outcomes; U01/U02/U04 restrictions and safe logs |
| [External API Integration](../architecture/EXTERNAL_API_INTEGRATION_DESIGN.md) | **PROPOSED** | Select one genuinely useful provider and host, licensing/rights before real use, timeout/rate/retry/cache/no-cache, safe candidate normalization |
| [Verification & Performance Plan](../architecture/VERIFICATION_AND_PERFORMANCE_PLAN.md) | **PROPOSED** | Define unit/integration/HTTP/security/provider synthetic tests, 37 PA and 56 PM oracles, k6 or approved equivalent, mandatory read/write workloads and measured optimization |
| [Docker, Configuration & Deployment](../architecture/DEPLOYMENT_CONFIGURATION_DESIGN.md) | **PROPOSED** | Future Docker clean start, secrets, safe migration/health/backup/logging, no invented deployment host |
| [Team Backlog and Dependencies](PHASE_3_IMPLEMENTATION_BACKLOG.md) | **PROPOSED** | Work package sequencing, acceptance, owners/reviewers, blocked dependencies and realistic schedule after gate |

**Traceability note:** The design documents were created/reviewed as Markdown and JSON, not runtime artifacts. The security test matrix, k6 plan, Docker steps and provider examples are **NOT EXECUTED**. Actual endpoint/tooling/version choices are not approved just because they appear in a proposed OpenAPI or ADR.

## 3. Review findings and verification checklist

For each item record **PASS / CHANGES NEEDED / NOT REVIEWED** and link human reviewer evidence. All are presently **NOT REVIEWED for formal M3 acceptance**:

| Gate | Explicit acceptance criteria | Current decision |
|---|---|---|
| M3-01 Architecture | Justified allowed framework and style, module cohesion/independence, clear port ownership, bounded domain and no unintended municipal workflows | NOT REVIEWED |
| M3-02 Database | Relational choice + ORM + justified native SQL; revision and citation FK representation; app/DB responsibility separation; index plans, no village/year unique constraint | NOT REVIEWED |
| M3-03 Transactions | Atomic important change + source links + audit; safe optimistic revision/concurrency; audit-reference integrity and typed-vs-polymorphic target choice | NOT REVIEWED |
| M3-04 REST/OpenAPI | Versioned resources, DTO validation, structured Problem errors, accurate D08 incomplete/duplicate outcomes, deterministic pagination and full future documentation via API-Dog or agreed equivalent | NOT REVIEWED |
| M3-05 Security | Trustworthy principal, exact W/V/S/T_C/G scope, same-principal independence, all 56 PM cells and D15 query-time field/record visibility | NOT REVIEWED |
| M3-06 Provenance and history | D04 citation-to-revision, D16 suitable origin on important history, no automatic verification/publication/source-rights assumption | NOT REVIEWED |
| M3-07 Integration | Provider/host/benefit chosen or explicitly **deferred design choice** with checkpoint; failure, rate, retry/no-retry and cache/no-cache rationale | NOT REVIEWED |
| M3-08 Reliability and tests | Complete 37 PA, 56 PM, 17 ST, 8 INT scenario ownership/fixtures; transaction tests; no made-up coverage or passing results | NOT REVIEWED |
| M3-09 Performance and deployment | k6 read-heavy + authenticated create/update, mean/p95/throughput/error/bottlenecks and before/after improvement plan; Docker/secrets/health proposal | NOT REVIEWED |
| M3-10 Team readiness | Actual roster with package lead and independent reviewer, defined API/DB interface ownership, coherent dependencies and milestone replan | NOT REVIEWED |
| M3-11 Governance boundaries | Full Phase 2 Exit and operational U01/U02/U04/U05 status truthfully recognized; actual authorizations/deferrals recorded before affected implementation | NOT REVIEWED |

**M3 current disposition:** **NOT ACCEPTED / REVIEW REQUIRED** (no actual review signatures, ADR selections or final decision). This is not a negative technical finding; it is a factual statement of unrecorded review and approvals.

## 4. Technical choices still requiring actual selection

| Topic | Proposed candidate/default | Open review question and acceptable evidence |
|---|---|---|
| Architecture | Modular monolith with layered business modules | Does the owner/team explicitly choose this over microservices/minimal-framework options? ADR-001 decision record |
| Backend | NestJS + TypeScript | Does the team accept onboarding and governance of imports, testing framework/version? ADR-001 |
| DB and ORM | PostgreSQL + TypeORM | Does the team choose this combination instead of Prisma/another relational option, plus revision and transaction strategy? ADR-002 |
| Identity/authentication | Opaque short-lived bearer + server-side session; managed OIDC alternative | Who owns credentials? Selected client model, provisioning, revocation, issuer/session configuration and safe storage? ADR-003 |
| Audit-target integrity | Open typed-FK vs validated immutable polymorphic context | Must demonstrate reference integrity rather than assuming a universal InformationTarget table |
| Public projections | U02's 15 field groups are initial candidates | Who is actual authorized classification decision authority/reviewer? Exact field-level signoff is needed before publication |
| Source/provider | Candidate geography lookup; no provider chosen | Which provider and legal/rights/attribution/quotas, and does the host actually improve village information? U04 and integration review |
| Documentation tool | API-Dog or explicitly agreed equivalent | Actual tool agreement and import check to satisfy CON-008 |
| Load-test tool | k6 recommended; equivalent needs approval | Owner/team selection, actual workload, data sizes, numeric target/thresholds and evidence capture |
| Deployment | One API + relational DB Docker setup candidate | How will instructor review it, and which host/network (if any) is required? CON-006/016 |
| Schedule/team | Backlog workstreams, no assigned contributors | Actual GitHub roster/availability and critical-path replan; cannot assume earlier Nov 1–4 target was met |

A reviewer may request changes or **explicitly bounded technical deferrals** without inventing acceptance. A deferred choice must state its owner, work blocked, next checkpoint and why the current permitted design activities remain safe. Any implementation dependent on that choice stays blocked.

## 5. Formal blocker register and separation of decisions

| ID | Decision/evidence not yet supplied | Effect today | How to close legitimately |
|---|---|---|---|
| **B-01 / U05** | Real independent human findings/review procedure change and exact evidence | AI engineering audit remains advisory, not human signature; full Phase 2 gate unpassed | Actual named independent reviews or explicit authorized governance amendment with bounded scope and records |
| **B-02 / U01** | Human Grant Approval Authority, separately delegated Maintainer/executor, security reviewer, real recipient/scope and trustworthy evidence | No T_C retirement, G evidence access, or operational S/grants | Actual human appointments, approvals/delegation and evidence review; no synthetic fixtures counted |
| **B-03 / U02** | Actual field-by-field public/protected decisions across 15 groups and authorized decision maker/reviewer | No real public field/data exposure; proposed R DTO is not permission | Signed/recorded field decisions, rights/sensitivity exceptions and safe projection review |
| **B-04 / U04** | Real source ownership, provenance and rights evidence or owner-accepted fully bounded deferral | No real provider data import, republication or source-specific commitments | Actual inventory/rights validation or strictly scoped approved deferral with steward, reviewer, missing evidence, exclusions and checkpoint |
| **B-05 / Phase 2 Exit** | Evidence-backed formal PASS record | No broad progression to Phase 4/5 implementation | Owner reviews B-01–04 dispositions and records formal Exit PASS with evidence, or retains FAIL |
| **B-06 / M3 design approval** | Signed choice/acceptance of ADRs, interface, ERD/API/security/integration/test/deployment decisions | Documents are present but still PROPOSED | Complete M3 review and human decision record, update ADR status explicitly |
| **B-07 / Implementation authority** | Separate scoped Phase 4/5 written approval | No code, migrations, Docker, real test runners or runtime integrations | After B-05 and B-06 PASS, owner authorizes exact implementation scope and restrictions |
| **B-08 / Team allocation** | Actual team usernames/availability and independent reviewers | Work packages remain UNASSIGNED; cannot assign issues responsibly | Team/owner supplies roster and records package ownership |

The **E12 permission remains effective for design documentation**, even while these full Exit and M3 decisions remain pending. It is not a full gate PASS.

## 6. Proposed M3 signoff record template (DO NOT FILL WITHOUT HUMAN DECISION)

The following is a review template, **not an approval**:

| Field | Required actual entry |
|---|---|
| Decision date | **PENDING — actual recorded date** |
| Decision authority | **PENDING — Project Owner identity/evidence** |
| Independent technical reviewers | **UNASSIGNED — actual names/handles and findings** |
| ADR-001 architecture/framework | **PROPOSED — ACCEPT / REQUEST CHANGES / REJECT** |
| ADR-002 DB/ORM/transaction strategy | **PROPOSED — ACCEPT / REQUEST CHANGES / REJECT** |
| ADR-003 auth/authorization/audit | **PROPOSED — ACCEPT / REQUEST CHANGES / REJECT** |
| Component, ERD and API review outcome | **NOT REVIEWED — cite final revisions** |
| Integration, verification, Docker and backlog review outcome | **NOT REVIEWED — cite final revisions** |
| Accepted limitations and named checkpoint owners | **PENDING — exact bounded conditions** |
| M3 outcome | **NOT ACCEPTED / REVIEW REQUIRED** |
| Implementation authorization | **NOT GRANTED under E12** |

**Proposed signoff procedure:** Human reviewers check the packet, record issue-linked findings and resolutions, and the Project Owner separately accepts the exact technical choices and M3 outcome. Then update each selected ADR status to ACCEPTED in a **separate human-reviewed PR** with decision date and evidence, and record a separately scoped implementation authorization **only after the full Phase 2 Exit**. Do not retroactively backdate acceptance to a documentation merge.

## 7. Prioritized next actions after this documentation PR

1. Owner/team conducts **one consolidated M3 review** of the packet rather than another requirements-analysis cycle. Decide ADR-001/002/003, review component/API/ERD/security and record comments/approvals with evidence.
2. Identify actual developer GitHub handles and availability. Assign backlog package owners and distinct reviewers; prioritize gates, foundation, identity, provenance, village and audit dependencies.
3. Complete [Phase 2 Issue #8](https://github.com/Qaryati-Team/Qaryati/issues/8) U01/U02/U04/U05 evidence or separately approved bounded changes where permitted; record formal Phase 2 Exit outcome truthfully.
4. Obtain actual full M3 decision and **separate implementation authorization**. Confirm which modules can start and which data/public/privileged operations remain blocked.
5. **Only then** open Phase 4 setup/Phase 5 code tasks and run future test/Docker procedures. Never auto-merge PRs or equate a proposed document with passing tests.

## 8. Design phase status summary

- **Present / draft complete:** three substantive ADR proposals, seven proposed logical modules, ERD with three diagrams, OpenAPI with 16 candidate operations, threat model, integration/testing/performance/deployment designs and structured backlog.
- **Review status:** substantive design decisions and future tool/host options **NOT ACCEPTED** yet.
- **Implementation status:** no backend code, ORM migration, Docker infrastructure, real source import, issued grant, runtime security test, k6 result or live deployment.
- **Current gate:** Phase 3 **design documentation authorized**; M3 **REVIEW REQUIRED**; full Phase 2 Exit **NOT READY / FAIL**; Phase 4/5 implementation **NOT AUTHORIZED**.

Design review should focus on unresolved actual choices and operational evidence, not reopen D01–D16 without a genuine defect.
