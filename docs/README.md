# Documentation index

## Current repository checkpoint — 2026-12-07

The verified `main` head is `d2ddf52c7def562901b8b44d01cee4161dd69099` (PR #188 merge, 2026-12-06). The application runtime baseline remains `92e78b83ca76e832d1623cf578b97dbbae46d5a3` (PR #183); PRs #187 and #188 add real-data staging evidence and a bounded authorization decision, not application runtime activation.

The current standard runtime still composes Health, Identity, Village and Audit. Village create and revision-safe update are protected and integrated. Standard Village list/detail remain fail-closed because no production `VILLAGE_READ_VISIBILITY` provider is composed; Population History and Knowledge HTTP remain unregistered in `AppModule`. The separate FINAL-01 coursework composition demonstrates those workflows with fictional fixtures and synthetic eligibility/source-use decisions.

**Real-data status:** PR #187 adds an offline-only manifest validator. `npm run real-villages -- validate <local-manifest.json>` checks provenance and measurement consistency and returns a `staging-only` summary; it performs zero database writes and has no import action. PR #188 was merged by Project Owner `@Ahmad501-ai` and approves the fixed REAL-DATA-02 loopback coursework inventory: five Nablus Governorate localities, six eligible population observations, 29 pinned OpenStreetMap contextual features, and selected UNESCO heritage facts. The importer and real-data REST composition are not implemented yet; the main application has admitted **zero real records**.

**PR #186 is closed without merge.** Its `demo/start.ps1` launcher and related Compose changes are not present on `main`; do not treat a local run from `fix/standard-runtime-compose` as evidence that those changes are in the main branch. The standard runtime status below remains authoritative for the code currently on `main`.

PR #187 and PR #188 each passed the hosted Backend foundation and Village-read PostgreSQL workflows: [#187 Backend](https://github.com/Qaryati-Team/Qaryati/actions/runs/47673507753) · [#187 Village PostgreSQL](https://github.com/Qaryati-Team/Qaryati/actions/runs/47673507750) · [#188 Backend](https://github.com/Qaryati-Team/Qaryati/actions/runs/47681282265) · [#188 Village PostgreSQL](https://github.com/Qaryati-Team/Qaryati/actions/runs/47681282273). These checks validate the submitted code and tests; they do not imply that real records were imported.

**E17-A2 is effective** through human-merged PR #52 (2026-11-15): independent peer review is optional under the team's repository policy. Dedicated branches, actual checks, truthful PRs, human-only merges and all application security boundaries remain mandatory.

The dated Phase 2/3/4 checkpoints below are preserved as historical decision records. When a dated statement conflicts with current code composition, use the [Runtime implementation status](architecture/RUNTIME_IMPLEMENTATION_STATUS.md) and exact current `main` as the implementation reference. The REAL-DATA-02 decision is bounded to its fixed inventory; general operational and production gates remain separate.

## Historical project and governance checkpoints

The current delivery is backend-only under the [assignment scope baseline](requirements/SCOPE_BASELINE.md). [PR #65](https://github.com/Qaryati-Team/Qaryati/pull/65) records the earlier optional frontend implementation.

**VIL-01 implementation checkpoint (verified November 14, 2026):** E15 became effective through human-merged governance [PR #36](https://github.com/Qaryati-Team/Qaryati/pull/36). Its narrowly authorized, framework-independent Village Context Domain Core was delivered through merged [PR #37](https://github.com/Qaryati-Team/Qaryati/pull/37), [PR #38](https://github.com/Qaryati-Team/Qaryati/pull/38), [PR #40](https://github.com/Qaryati-Team/Qaryati/pull/40) and [PR #41](https://github.com/Qaryati-Team/Qaryati/pull/41), including preserved partial unresolved-identity facts, immutable geographic snapshots and runtime domain validation. The latest [PR #41 CI run](https://github.com/Qaryati-Team/Qaryati/actions/runs/43503415242) passed typecheck, build, lint, format check, 3 Jest suites/40 tests, Docker Compose health and 2 PostgreSQL integration tests. GitHub records no submitted review approvals or inline review threads for PRs #37/#38/#40/#41; retrospective independent technical review remains outstanding and must not be backdated or attributed to a reviewer. The E15 Domain Core slice is complete, but Issue #27 remains **OPEN / PARTIALLY COMPLETE**. Population, APIs, persistence/migrations, authentication/sessions/grants, audit integration, real data, providers, frontend #32 and deployment remain outside E15 and require applicable approvals. Phase 2 Exit remains **NOT READY / FAIL**, final M3 remains **NOT ACCEPTED / REVIEW REQUIRED**, and U01/U02/U04/U05 remain unresolved.

This branch adds the restricted Phase 4A backend foundation and local development setup under effective E14. Requirements, conceptual domain policies and the Phase 3 design packet remain the reference baseline. Business-feature implementation and final M3 acceptance retain their separate gates.

**Historical checkpoint (November 6, 2026):** [PR #6](https://github.com/Qaryati-Team/Qaryati/pull/6) was human-merged at `2026-11-05T13:16:59Z`, producing verified main `febf471a5fded96431cd80c1595d90999d37074e`. The owner approved D01–D16, QP-01–QP-08 and S23-F01–F05; S23-F06/F07 approve follow-up processes with actual evidence incomplete. The [canonical policy record](analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md), [acceptance specifications](analysis/domain/STEP_2_3_POLICY_ACCEPTANCE_CASES.md) and [current review](analysis/domain/STEP_2_3_POLICY_REVIEW.md) distinguish policy, implementation of documentation, local checks and human acceptance.

The source catalogs/priorities and original 76-row extraction matrix are preserved. OQ-001–OQ-011 and the domain/access aspect of OQ-016 are partially resolved, with formal closure pending. OQ-016 security mechanisms and other technical choices retain their Phase 3 or original later gates. The owner approved SR01–SR05 conceptually, the U01 responsibility allocation and the [initial U02 inventory](analysis/domain/FIELD_CLASSIFICATION_INVENTORY.md). Named independent review, actual appointments and field-level sign-off remain pending. Former P01 is adopted through D16: U03 core admission resolved, implementation/formal review pending. U04/U05 source/rights/governance evidence remains incomplete. Conceptual decomposition/cardinalities are not blanket-approved. The [Phase 2 Exit assessment](analysis/PHASE_2_EXIT_REVIEW.md) records the owner's approval to advance closure (E10) and retains NOT READY / FAIL for formal Exit. Independent review, governance/field evidence, U04 rights evidence or an accepted bounded deferral, and formal gate disposition remain pending. The [separate Phase 3 decisions](analysis/PHASE_2_EXIT_REVIEW.md#phase-3-decisions-for-owner-review) are proposals for review. Historical reviews/publication narratives below describe earlier stages and do not override this status or the canonical policies.

**Owner M3 technical decision (E13, November 8, 2026):** The Project Owner expressly [approved M3-D01–D10 technical directions](planning/PHASE_3_M3_OWNER_TECHNICAL_APPROVAL_E13.md): Modular Monolith, NestJS/TypeScript, PostgreSQL/TypeORM, opaque bearer/revocable sessions, append-only citation evidence, typed audit targets, API-Dog, k6 and future Docker API+DB topology. **Provider selection alone is deferred; U04 rights are not cleared.** ADR-001/002/003 are accepted **at design-direction level only**; full M3 approval, U01/U02/U04/U05, formal Phase 2 Exit and a separate implementation gate remain open.

**Owner design authorization (E12):** The Project Owner explicitly authorized **restricted Phase 3 design documentation only** despite a still-incomplete formal Phase 2 Exit. See the [authorization and retained restrictions](planning/PHASE_3_DESIGN_AUTHORIZATION.md) and [Exit Review](analysis/PHASE_2_EXIT_REVIEW.md). Its repository effect requires the human merge of the authorization PR and scoped AGENTS update. This is not approval of code, the actual stack, grants, unreviewed field publication or real-data import. The older status paragraphs above are historical context for the prior default boundary.

**Setup checkpoint (November 12, 2026)** [E14](planning/PHASE_4_SETUP_AUTHORIZATION_E14.md) became effective through human-merged PR #25 at `d2992521f48a926032674f1cc33a94880bd6ffeb`. This separate task prepares the restricted environment and team plan using the E13-selected technology directions. Formal Phase 2 Exit and final M3 acceptance remain unresolved, Issues #8/#23 remain open, and broader business implementation and real-data operations stay blocked.

Phase 4A foundation onboarding is in the [developer guide](development/ONBOARDING.md), with the [four-member implementation plan](planning/TEAM_IMPLEMENTATION_PLAN.md) describing future ownership and blocked work packages. E14 became effective through human-merged PR #25.

**E17-A2 equal-admin amendment (effective 2026-11-15 via human-merged PR #52):** [E17 policy](planning/PHASE_4_STANDING_FEATURE_IMPLEMENTATION_POLICY_E17.md) makes independent peer review **optional** for routine assignment-aligned work by the four verified GitHub admins. PR #50 and PR #51 remain accurately recorded as merged without independent review; the [historical remediation packet](planning/E17_INDEPENDENT_REVIEW_REMEDIATION.md) preserves that history. Dedicated branches, actual checks, human-only merge and application security boundaries remain mandatory.

## Navigation

| Document | Purpose |
|---|---|
| [Runtime implementation status](architecture/RUNTIME_IMPLEMENTATION_STATUS.md) | Current verified Main runtime, registered routes, fail-closed gates, migrations, Nominatim, PERF-01 results and deployment boundary. |
| [REAL-DATA-01 research packet](development/REAL_VILLAGES_DATASET.md) | Five researched Nablus Governorate localities, source-rights inventory and offline staging-validator evidence. |
| [REAL-DATA-02 coursework authorization](planning/REAL_DATA_02_COURSEWORK_AUTHORIZATION.md) | Project Owner-approved fixed five-locality inventory and bounded loopback coursework data/read scope; importer remains pending. |
| [Issue #27 coursework closeout](development/ISSUE_27_COURSEWORK_CLOSEOUT.md) | Team delivery, rubric evidence, merged correction integration, hosted PostgreSQL results and retained operational limits. |
| [Identity and Access development implementation](development/IDENTITY_ACCESS.md) | Executable Issue #26 session/authentication, scoped policy, transaction participation, pre-query eligibility, explicit migration and tests under E17-A2; no operational issuance or publication authority. |
| [Scope baseline](requirements/SCOPE_BASELINE.md) | Objectives, boundaries, mandatory outcomes, deliverables and assumptions. |
| [Functional requirements](requirements/FUNCTIONAL_REQUIREMENTS.md) | FR-001 through FR-026, priorities, acceptance scenarios and dependencies. |
| [Non-functional requirements](requirements/NON_FUNCTIONAL_REQUIREMENTS.md) | NFR-001 through NFR-017, quality attributes and verification approaches. |
| [Business rules](requirements/BUSINESS_RULES.md) | BR-001 through BR-014, explicit domain rules and pending policy alternatives. |
| [Constraints](requirements/CONSTRAINTS.md) | CON-001 through CON-019, technical/process restrictions and final engineering deliverables. |
| [Traceability](requirements/REQUIREMENTS_TRACEABILITY.md) | Complete catalog matrix, page/section coverage ledger and official evaluation weights. |
| [Open questions](requirements/OPEN_QUESTIONS.md) | OQ-001 through OQ-021; approved policy aspects, remaining evidence and original phase gates. |
| [Proposed roadmap](planning/PROJECT_ROADMAP.md) | Eight proposed phases through November 29, 2026 and delivery checkpoints. |
| [E17 — Equal-Admin standing feature policy / E17-A2 optional peer review](planning/PHASE_4_STANDING_FEATURE_IMPLEMENTATION_POLICY_E17.md) | After verified authorized-human merge of E17-A2: all four admins can code existing-backlog features without mandatory independent peer review or separate implementation grants. GitHub protections, quality checks, human-only merge and security boundaries remain. |
| [Historical E17 independent-review remediation packet](planning/E17_INDEPENDENT_REVIEW_REMEDIATION.md) | Documents the original unmet review conditions on PR #50/#51; superseded prospectively by E17-A2 only after its authorized human merge; not evidence of a review. |
| [E15 / E15-A1 — Restricted VIL-01 Domain Core exception and PR #36 owner waiver](planning/PHASE_4_VIL01_DOMAIN_IMPLEMENTATION_EXCEPTION_E15.md) | Effective exception and delivery evidence for the completed framework-independent Village Domain Core slice; E15-A1 is a one-time PR #36 owner waiver, not independent approval. At that historical checkpoint, Issue #27's broader work remained blocked. |
| [E16 — Restricted CreateVillage Application Core authorization](planning/PHASE_4_VIL01_CREATE_APPLICATION_EXCEPTION_E16.md) | Proposed, not effective authorization for a framework-independent CreateVillage application slice; shared identity, creation-scope, transaction and audit contracts require their authorized owners' acceptance before coding. |
| [Member 2 CreateVillage contract acceptance](planning/MEMBER_2_CREATE_VILLAGE_CONTRACT_ACCEPTANCE.md) | Owner/Member 2 acceptance of only the nine Member 2-owned command, result, ID, insert-only repository, outcome and Domain Core reuse contracts; E16 and all Member 1/Member 4/shared contracts remain unaccepted. |
| [Member 1 CreateVillage authorization contract review](planning/MEMBER_1_CREATE_VILLAGE_AUTHORIZATION_CONTRACT_REVIEW.md) | Proposed trusted principal, bounded pre-object creation scope, exact D09 W policy and commit-consistency contract; Member 2 integration, Member 4/shared acceptance dependencies and unexecuted security scenarios. Does not activate E16. |
| [ADR-001 — Backend Architecture and Framework](architecture/adr/ADR-001-BACKEND-ARCHITECTURE-AND-FRAMEWORK.md) | E13-accepted Modular Monolith + NestJS/TypeScript technical direction; detailed architecture review and code permission still pending. |
| [Phase 3 Component and Module Architecture](architecture/COMPONENT_AND_MODULE_ARCHITECTURE.md) | Step 3.2 design proposal: seven capability boundaries, interfaces, transaction/audit choreography, D15 projections and synthetic testing seams; no code or schema approval. |
| [ADR-002 — Relational Persistence and Transactions](architecture/adr/ADR-002-PERSISTENCE-AND-TRANSACTIONS.md) | E13-accepted PostgreSQL/TypeORM design direction; physical schema, versions, migrations and implementation not approved. |
| [Phase 3 Database ERD and Data Integrity](architecture/DATABASE_ERD_AND_DATA_INTEGRITY.md) | Step 3.3 proposed physical table decomposition, three ER diagrams, integrity/privacy restrictions and concurrency/test checkpoints; no migrations. |
| [REST API Contract — Step 3.4](architecture/api/REST_API_CONTRACT.md) | Proposed resources, DTOs, pagination, D08/D09/D11/D14/D15/D16 security guards, structured errors and review checklist; no live endpoints. |
| [Machine-readable OpenAPI 3.1 Draft](architecture/api/openapi-proposal.json) | Proposed **18 operations across 14 paths / 31 schemas**, including two optional W-scoped citation-state reads; actual auth, fields, rights and final M3 approval remain pending. |
| [ADR-003 — Authentication, Authorization and Protected Audit](architecture/adr/ADR-003-AUTHENTICATION-AUTHORIZATION-AND-AUDIT.md) | E13-accepted opaque bearer/revocable sessions and scoped authorization direction; actual credential/enrollment, operational grants and final security review pending. |
| [Security Architecture and Threat Model](architecture/SECURITY_ARCHITECTURE_AND_THREAT_MODEL.md) | Step 3.5 proposed trust boundaries, 15 prioritized threats, 17 future security test cases and retained U01/U02/U04/U05 gates. |
| [External API Integration and Reliability](architecture/EXTERNAL_API_INTEGRATION_DESIGN.md) | Phase 3.6 provider alternatives, UC-009 bounded host, failure/rate/caching design, source-rights restrictions and eight future stub tests. |
| [Verification and k6 Performance Plan](architecture/VERIFICATION_AND_PERFORMANCE_PLAN.md) | Phase 3.6 test layers, canonical PA/PM coverage, synthetic fixtures, read/write load metrics and before/after optimization plan; no tests executed. |
| [Docker, Configuration and Deployment Design](architecture/DEPLOYMENT_CONFIGURATION_DESIGN.md) | Phase 3.6 proposed container topology, secrets/migrations/health and clean-start verification plan; no infrastructure created. |
| [Phase 3.7 Team Implementation Backlog](planning/PHASE_3_IMPLEMENTATION_BACKLOG.md) | Proposed gated work packages, dependency graph, acceptance tests, module tracks and unassigned team/reviewer placeholders; no code. |
| [M3 — Phase 3 Design Acceptance Review](planning/PHASE_3_M3_DESIGN_REVIEW.md) | Consolidated architecture/ADR/ERD/API/security/integration acceptance criteria, decision register and Phase 2/implementation blockers; approval not yet recorded. |
| [M3 Assistant-Led Engineering Assessment](planning/PHASE_3_M3_ENGINEERING_ASSESSMENT.md) | Direct design consistency audit, F01–F06 findings and explicit separation of AI technical review from human M3 signoff. |
| [E13 — Owner M3 Technical Approval](planning/PHASE_3_M3_OWNER_TECHNICAL_APPROVAL_E13.md) | Verbatim owner approval of M3-D01–D10 technical directions, selected ADR stack and tools, deferred provider, and unchanged Phase 2/M3/implementation blockers. |
| [E14 — Restricted Setup Authorization](planning/PHASE_4_SETUP_AUTHORIZATION_E14.md) | Owner-directed setup exception, human-merge prerequisite, later validation and retained business/data/security restrictions. |
| [M3 Owner Technical Decision Slate](planning/PHASE_3_M3_OWNER_DECISION_SLATE.md) | Owner-approved design directions E13 with focused implementation details still pending; no full M3 PASS or code authorization. |
| [M3 Contract-Integrity Refinement](architecture/M3_CONTRACT_INTEGRITY_REFINEMENT.md) | E13-accepted direction for F02–F05 refinements; detailed FK/credential/contract validation and implementation still pending. |
| [M3 Detailed Contract Conformance Review](architecture/M3_DETAILED_CONTRACT_REVIEW.md) | Candidate citation/evidence concurrency, typed audit target review matrix, E13 bearer session trust oracles, public-versus-writer API schema separation, and pending human signoff. |
| [Actors and roles](analysis/ACTORS_AND_ROLES.md) | Five actors, three scoped role responsibilities and the canonical permission reference. |
| [Use cases](analysis/USE_CASES.md) | UC-001 through UC-015; required outcomes distinguished from candidate workflows. |
| [Core use-case diagram](analysis/diagrams/CORE_USE_CASE_DIAGRAM.puml) | Core village, history, attribution, authentication and integration goals. |
| [Administrative/verification diagram](analysis/diagrams/ADMIN_VERIFICATION_USE_CASE_DIAGRAM.puml) | Adopted assessment/retirement and bounded operational access responsibilities; interfaces remain undesigned. |
| [Analysis traceability](analysis/ANALYSIS_TRACEABILITY.md) | All 26 FRs, goal/rule connections and review of all 21 open questions. |
| [Step 2.1 review](analysis/STEP_2_1_REVIEW.md) | Entry evidence, local checks, limitations and Step 2.2 readiness conditions. |
| [Domain model](analysis/domain/DOMAIN_MODEL.md) | Fourteen domain concepts and three supporting descriptions/reference roles; no mandatory table decomposition. |
| [Domain relationships](analysis/domain/DOMAIN_RELATIONSHIPS.md) | Sixteen relationships, thirteen obligations/invariants and pending lifecycle/cardinality decisions. |
| [Domain glossary](analysis/domain/DOMAIN_GLOSSARY.md) | Identity, names, historical observations, attribution, verification and audit distinctions. |
| [Conceptual UML](analysis/domain/diagrams/DOMAIN_MODEL.puml) | Three readable views of one conceptual model, with proposed bounds and explicit pending dependencies. |
| [Domain policy proposals](analysis/domain/DOMAIN_POLICY_PROPOSALS.md) | Historical alternatives with adopted D/S23 dispositions; unselected structural choices remain open. |
| [Domain traceability](analysis/domain/DOMAIN_TRACEABILITY.md) | All 26 FRs, concepts/relationships/invariants and all 15 UC dispositions. |
| [Step 2.2 review](analysis/domain/STEP_2_2_REVIEW.md) | Entry verification, local validation, quality assessment and remaining design gates. |
| [Step 2.3 decisions](analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md) | Canonical D01–D16, 56-cell matrix, QP/S23 refinements, deferred register and open dispositions. |
| [Policy acceptance specifications](analysis/domain/STEP_2_3_POLICY_ACCEPTANCE_CASES.md) | 37 PA and 56 PM specifications, all NOT EXECUTED. |
| [Step 2.3 review](analysis/domain/STEP_2_3_POLICY_REVIEW.md) | Actual documentation validation, U01–U05, source/rights and governance follow-up, pending Phase 2 Exit. |
| [Field classification inventory](analysis/domain/FIELD_CLASSIFICATION_INVENTORY.md) | U02 owner-approved review baseline; field sign-off and effective disclosure evidence pending. |
| [Phase 2 Exit review](analysis/PHASE_2_EXIT_REVIEW.md) | Criteria, structural review, D14–D16 closure, source/rights deferral proposal and human acceptance ledger. |
| [Agent policy](../AGENTS.md) | Mandatory owner instructions for future Codex sessions. |
| [Contributing](../CONTRIBUTING.md) | Branches, commits, PR review, documentation and future verification practices. |

## Source register

**Authoritative assignment:** `Qaryati  - 2026 Fall.pdf`, supplied by the user, six physical pages, title “Advanced Software Engineering - Course Project - Fall 2026”, Dr. Amjad AbuHassan. The original supplied copy is identified by filename and fingerprint below; no workstation-specific path is required. The PDF is not redistributed in this baseline; future contributors need the supplied assignment copy.

**SHA-256:** `4cce9d12932412793a5c1905a915f9a01f2090e32083906dd17f0a5fa1a4b245`.

References such as `p. 2, Project scope §3` identify physical PDF page order, as the source has no printed page numbers. Headings and scope section numbers refer to the source. All six pages were text-extracted and visually inspected, including the evaluation table and deadline.

| Page | Source sections |
|---|---|
| 1 | Course/project identification; objectives and engineering discretion; Project scope §1: Village Identity, Names & Administrative Information. |
| 2 | Project scope §2: Geography & Location; §3: Population Records; §4: History, Heritage & Landmarks; §5: Agriculture, Local Economy & Community Information; External API Integration. |
| 3 | Data quality, provenance and change history; Application requirements; Software Engineering responsibility and internal decisions (first five bullets). |
| 4 | Internal decisions (remaining five bullets); Project planning and version control; Architecture & code quality. |
| 5 | REST API design; API Documentation; Performance & Load Testing (Mandatory); Documentation Requirements (first eight bullets). |
| 6 | Documentation Requirements continuation (minimum three ADRs and rationale); Evaluation Criteria; Final Notes; Deadline: 01/12/2026. |

**User request:** the supplied “Role: Senior Software Architect & Requirements Engineer” task. It establishes An-Najah National University context, intended GitHub repository, confirms December 1, 2026, specifies the documentation structure, English language, Conventional Commits, review workflow, roadmap phases and initial commit message. The later Mandatory Git & GitHub Workflow Policy and Phase 1 Audit Remediation request supersede the original bootstrap exception: agents must never commit/push directly to main or initialize it. These owner requirements are recorded in [AGENTS.md](../AGENTS.md), separately from PDF product requirements. The conversation-level AGENTS.md instructions also govern working/communication style.

## Interpretation and status policy

- Preserve `must`, `should`, `may`, `selected`, `where applicable`, and `when available` distinctions. Conditional mandatory capabilities do not require fabricated data for every village.
- `Must` is a required outcome; `Should` preserves a recommendation; `Could` marks an optional capability.
- Requiring the team to choose a policy does not mandate any candidate policy. All proposed numeric targets and domain validations require a recorded decision before adoption.
- `Ready for Design` means a clear extracted outcome; `Needs Clarification` means unresolved details; `Identified` records an optional capability. None means implemented, tested or stakeholder-approved.
- One source obligation may appear as a behavior, quality attribute, business invariant and technical constraint. Those complementary references are not four independent feature commitments.

## Repository verification and delivery

**Historical Phase 1 publication snapshot.** Current status is recorded at the top of this index and in the Step 2.3 review.

The original local baseline is commit `5a46eff` on `docs/requirements-baseline`, with origin `https://github.com/Qaryati-Team/Qaryati.git`. That original branch remains at `1b327ba`, preserving `5a46eff`, `f3bf1bd` and `1b327ba` on their independent history. After access was restored, the owner explicitly approved safe publication from the latest remote main. The new branch `docs/phase-one-baseline` starts from `origin/main` at `1d22ecf83be11e1f8cfbc7d04767a00121b450d2`; the agent does not create or modify a local main branch or push to remote main.

The following initial remediation failures on October 26, 2026 are historical observations, not the current CLI/Git access state:

- GitHub connector repository metadata: HTTP 404 `Not Found`. This does not distinguish an absent repository from private/inaccessible content or insufficient connection permissions.
- Sandboxed `git ls-remote origin`: `Could not resolve host: github.com`.
- Network-enabled `GIT_TERMINAL_PROMPT=0 git ls-remote origin`: `could not read Username for 'https://github.com': terminal prompts disabled`.
- `gh auth status`: `You are not logged into any GitHub hosts.`

**Phase 1 access and migration evidence (historical):** network-enabled GitHub CLI authentication succeeds as `alaa452`, and repository push permission is verified. Remote main is a separate root commit (`1d22ecf`) containing only `README.md` with the project title. The owner approved migration onto that base. The title-only README is expanded into the reviewed project overview; no substantive remote documentation is discarded.

The original three documentation commits were reapplied as focused commits on the new branch, without joining unrelated histories. Before updating these publication-status notes, the migrated tree was verified byte-for-byte identical to the reviewed 13-file tree at `1b327ba`. The original branch/ref remains unchanged. The sole uncommitted roadmap difference was an accidental trailing `q`; removing only that character restored the committed roadmap exactly.

**A-02 access/ancestry portion is resolved.** Feature-branch push and PR evidence belong to the publication task's final report and GitHub PR metadata when created; this document does not fabricate a URL or claim human acceptance. OQ-021 remains open for that evidence and human review/acceptance. Any future access/history failure still blocks publication. No branch-protection configuration is claimed.

### Publication decision procedure

An authorized person first restores repository access and confirms the correct repository. The following are read-only inspection commands; they do not initialize or modify main:

```bash
git remote get-url origin
gh auth status
git ls-remote origin
git ls-remote origin refs/heads/main
```

Then follow the applicable case:

1. **Access still fails:** preserve local commits and report the exact error. Stop publication work.
2. **Access works but approved remote main is absent or approval is unconfirmed:** report that repository initialization/approval requires an authorized human decision. Do not create or populate main automatically, including for an empty remote.
3. **Approved main exists with related history:** verify the task branch's relationship to the latest approved main and any existing remote task branch without rewriting shared history. Run checks and review the diff. Publish completed commits only to the corresponding feature branch when the history checks pass.
4. **Approved main has unrelated history:** preserve the entire local Phase 1 branch. Safe migration options for a later authorized task are (a) a fresh clone, a dedicated branch explicitly based on the latest approved main, and application of reviewed documentation patches; or (b) that same verified base with carefully reviewed cherry-picks of the local documentation commits. Both retain the original local branch/commits. Review conflicts and any existing remote task branch; never overwrite files blindly, join unrelated roots, force-push, or rewrite shared history. Confirm the exact migration with the owner before performing it.

After a verified feature-branch push, create a PR targeting main with summary, related requirements/audit findings, engineering decisions, checks/results and limitations. The Phase 1 PR title is `docs: establish Qaryati Phase 1 requirements baseline`. **After PR creation, STOP.** The agent must not merge, squash-merge, rebase-merge, enable auto-merge or bypass branch protection/rulesets. Only an authorized human may merge after explicit approval.

This procedure governs publication; the observations above establish restored access and safe migration. Publication status comes from the task report/PR metadata, while human acceptance remains pending. See [AGENTS.md](../AGENTS.md) and [CONTRIBUTING.md](../CONTRIBUTING.md) for the mandatory workflow and reporting requirements.

## Quality review and limitations

**Historical Phase 1 quality snapshot.** It does not supersede the current Step 2.3 review.

Review checks cover all six PDF pages and section-level coverage, ID uniqueness, matrix completeness, defined cross-references, local Markdown links/anchors, mandatory versus conditional/recommended/proposed language, deadline/evaluation consistency, requested structure, absence of application artifacts and whitespace/staged-diff hygiene. Verification scripts and PDF renderings are temporary tooling outside the repository, not application code or extra deliverables. Actual command results are reported in the delivery message; verification guidance here is not a claim that future software was tested.

The baseline contains 26 functional requirements (23 Must, 2 Should, 1 Could), 17 quality entries, 14 business-rule entries, 19 constraint/process entries and 21 pending questions. The 76-row matrix includes all cataloged requirement/rule/constraint IDs. All assignment sections have an extraction mapping, including process and final deliverables.

Not verified: human review/acceptance; instructor agreement on unresolved policies, equivalent tools or schedule; actual source dataset content/rights; team capacity; implementation behavior; application tests; load results; deployment and final submission mechanics. Repository access, approved-main identity and the new branch ancestry have been verified. No architecture, schema, code, infrastructure or later-phase completion is implied. Phase 2 may begin only after its documented entry gate is accepted by the authorized human; see the [roadmap](planning/PROJECT_ROADMAP.md). This publication does not begin domain analysis.

## Phase 1 audit remediation

**Historical Phase 1 remediation snapshot.** Later owner decisions and merges are recorded in the current status above.

The original `5a46eff` baseline is preserved. Remediation was confined to the authorized original Phase 1 branch; the subsequent owner-approved publication migrates that documentation onto a new branch from approved main. The original twelve files plus root AGENTS.md form a thirteen-file documentation/ignore set. No domain question is closed and no architecture, ORM, schema, provider or backend implementation is selected.

| Finding | Remediation and evidence | Current status |
|---|---|---|
| A-01: obsolete main workflow | Root [AGENTS.md](../AGENTS.md), [CONTRIBUTING.md](../CONTRIBUTING.md), constraints and publication guidance enforce protected main, approved-base branching, complete PR evidence, stop after PR creation and human-only merging. Obsolete direct-main commands are removed. | Resolved locally; human review pending. |
| A-02: publication and approved-main ancestry | CLI/Git access restored; owner approved migration; new branch descends from verified main; original commits/branch preserved; reviewed tree equality checked. Push/PR evidence is recorded by the publication task and PR metadata. | Access/ancestry resolved; publication evidence and human review tracked in OQ-021. |
| A-03: combined acceptance criteria | [Functional requirements](requirements/FUNCTIONAL_REQUIREMENTS.md) now contain two English-availability scenarios, five independent query/list scenarios and two conflict/incompleteness scenarios, with explicit pending-policy dependencies. | Resolved locally; executing application acceptance tests remains future work. |
| A-04: overstated NFR mandate | All 17 [NFR entries](requirements/NON_FUNCTIONAL_REQUIREMENTS.md) have classifications. Mandatory boundaries/domain/dependency obligations remain; cohesion/coupling and avoidable-practice recommendations retain should wording. No stronger quality standard is silently adopted. | Resolved locally. |
| A-05: table rendering | Removed the blank line terminating the main [traceability table](requirements/REQUIREMENTS_TRACEABILITY.md). A table-enabled Markdown parser verifies 76 unique body rows, each with six cells. | Resolved locally. |
| A-06: decision governance and phase gates | All 21 [questions](requirements/OPEN_QUESTIONS.md) include unassigned owners pending team confirmation, proposed dates, closure evidence and gates. The [roadmap](planning/PROJECT_ROADMAP.md) separates reviewed/accepted requirements at entry from reviewed domain model/actors/use cases/policies at exit. | Governance resolved locally; owner assignments, decisions and gate acceptance remain pending. |

Automated local checks pass for stable catalog IDs and counts, unchanged FR descriptions/priorities, unchanged FR/NFR/business-rule source locators, unchanged business rules, defined references, local links/anchors, first-table rendering, acceptance-scenario structure, NFR classifications, decision-governance fields, workflow consistency, documentation-only files, preserved baseline ancestry and absence of a local main branch. PDF fingerprint comparison also passes. These checks do not prove application behavior, publication or stakeholder approval. Git whitespace and staged-diff review supplement them.

**Readiness recommendation:** documentation remediation and safe migration are complete; publication evidence is supplied by the publication task/PR metadata. Phase 1 remains approved with conditions at the engineering-review level, not human-accepted. The Phase 2 Entry Gate awaits verified publication and human review/acceptance. Agents stop after PR creation and never merge; no Phase 2 work is performed.
