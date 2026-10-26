# Proposed project roadmap

This is a team planning proposal dated October 26, 2026, not an instructor-mandated schedule. It ends November 29, leaving November 30 as contingency before the official **December 1, 2026** deadline. Submission time/channel/timezone is unspecified (OQ-020). Dates are calendar dates using Asia/Gaza for team planning.

Only Phase 1 is authorized in the current task. Later rows describe future work; no domain model, architecture, schema, code or Docker artifacts have been produced. The plan assumes regular team availability over roughly five weeks and timely review; actual staffing and capacity remain to be confirmed. Owners remain unassigned pending team confirmation; the question log now proposes responsibilities, resolution dates and closure evidence. Assign named owners/reviewers when the team adopts the plan. Protect required outcomes before considering optional elevation/area or UI work.

| Phase | Proposed dates | Major deliverables | Dependencies | Milestone and quality checkpoint |
|---|---|---|---|---|
| 1. Requirements Engineering | Oct 26-27 | Scope, functional/quality requirements, business rules, constraints, traceability, questions, roadmap, repository/contribution baseline. | Full assignment read; local workspace inspection. Human review and acceptance of the published Phase 1 documentation remain pending. | M1: documentary consistency review complete; no unsupported mandates; open policies and access limits explicit. |
| 2. System Analysis and Domain Modeling | Oct 28-31 | Domain vocabulary, actor/permission analysis, operation/use-case inventory, identity/history/provenance/conflict rules. | Accepted M1 with documented open questions and owner-assignment plans; Phase 2 Entry Gate accepted. Domain decisions are resolved during this phase, not before entry. | M2 / Phase 2 Exit Gate: domain model, actors, use cases and foundational policies reviewed; decisions have owners/evidence; later design questions remain tracked. |
| 3. Architecture and Database Design | Nov 1-4 | Compare allowed stacks/architecture alternatives; component/dependency model; database design/ERD; API/security/integration contracts; at least three substantive ADRs; verification/performance plan. | M2; provider/tool/deployment clarification. | M3: rationale covers maintainability, security, testability, scalability and efficiency; review contracts, transactions, indexes, caching, logging, configuration and test strategy; confirm deployment expectations and performance plan. |
| 4. Development Environment and Repository Setup | Nov 5-6 | Reproducible application/infrastructure startup using Docker; agreed environment and secret handling; build/test/tool setup; verified remote branch/PR workflow. | M3; working repository credentials and tool approvals. | M4: another member follows clean-start instructions; no secrets tracked. The approved-main/PR workflow is already verified at Phase 2 entry and is exercised here for setup work. |
| 5. Backend Implementation | Nov 7-16 | Required village/history/geography/economy/facility behaviors; population history; attribution; access control; audit/conflict policy; external-provider abstraction and integration; ORM and selected appropriate raw SQL; evolving API documentation. | M4 and reviewed contracts. | M5: mandatory workflows demonstrated with focused tests and reviewed PRs; no expansion into municipal services; unresolved policies block affected work. |
| 6. Testing and External Integration Validation | Nov 17-21 | Unit/integration evidence; validation/authorization/consistency checks; provider success/timeout/failure/rate-limit and retry-policy checks; documented defects resolved. | M5; controlled test data/provider setup. | M6: required acceptance behavior verified; useful consistent errors and traceable test evidence; API docs agree with behavior. |
| 7. Performance Analysis and Optimization | Nov 22-25 | k6/approved-equivalent read-heavy and authenticated write scenarios; average, p95, throughput, error rate, bottlenecks; one measured optimization and comparable before/after report. | M6; stable representative data/environment and approved workload/targets. | M7: likely root cause and chosen optimization supported by measurement; rerun relevant correctness checks after optimization. |
| 8. Documentation, Deployment, and Final Review | Nov 26-29 | Final overview; architecture explanation/diagram; ERD/rationale; API/error/security/integration docs; at least three ADRs; deployment/configuration instructions and agreed deployment evidence; performance report; submission package and contribution review. | M7 and resolved deployment/submission expectations. | M8: independent walkthrough, source/traceability review, reproducible startup and final readiness review completed before the deadline. |

## Definition of Done

**Phase 1 local documentation complete:** all six pages reviewed; all assignment sections mapped; stable unique IDs, valid links and a rendered 76-row matrix; independent acceptance scenarios and preserved source qualifiers; synchronized AGENTS/contributor policy; governance fields recorded; baseline plus focused remediation commits preserved; no implementation artifacts. This is local remediation completion, not stakeholder acceptance or domain-policy closure. A-02 access/ancestry checks are now resolved through owner-approved migration; OQ-021 tracks publication evidence and human acceptance.

**Phase 1 ready for review:** local checks/review complete, feature-branch history verified against approved main, branch published and an unmerged PR targeting main exists. The agent stops after PR creation. Review/acceptance and any merge are human actions; agents never merge or initialize main. The owner's final report must identify blockers rather than calling local-only work fully review-ready.

**A later phase complete:** its listed deliverables exist, related decisions are recorded, review comments are addressed, appropriate verification evidence is attached, documentation/traceability is updated, and unresolved items have explicit owners and impact. Normal changes pass through feature branches and reviewed PRs.

**Project complete:** mandatory functional and quality outcomes verified; security and provider failures exercised; relational/ORM/raw-SQL and Docker obligations demonstrated; both load scenarios and all metrics reported with one evidence-based before/after improvement; complete API/final engineering documentation and at least three ADRs; deployment/configuration verified to the agreed expectations; traceable member contributions; final submission confirmed by the official cutoff. Do not mark these outcomes complete in Phase 1.

## Phase 2 Entry Gate

Requirements must be **reviewed and accepted with documented open questions**. Before a later Phase 2 task starts:

- Local remediation checks pass and audit findings are resolved or explicitly recorded as blocked.
- A-02/OQ-021 access/history verification is resolved: approved main is identified, the feature branch has safe ancestry (or a reviewed migration is completed), publication and the PR are verified, and human review/acceptance is recorded. If approved main is absent, initialization requires an authorized human decision; agents must not create/populate it.
- The authorized human accepts the scope and open-question plan, confirms owner assignments or explicitly accepts the unassigned-owner plan, and authorizes Phase 2. Any merge needed to establish the next approved-main base is performed exclusively by an authorized human.
- Domain questions may remain open with proposed resolution dates and required closure evidence. Do not require the domain model, all policies, architecture, schema, ORM or provider to exist before Phase 2 begins.

**Current gate state:** Not passed. Access and safe ancestry are verified for the owner-approved publication branch; publication evidence is delivered by the task/PR, and human review/acceptance is still required. No Phase 2 work is authorized by this roadmap.

## Phase 2 Exit Gate

Before proceeding to Phase 3, review the domain model, actors, use cases and foundational identity/names/population/provenance/permissions/audit/conflict/incompleteness/lifecycle policies. Record owners, rationale, representative cases, review evidence and updates to linked requirements. OQ-001 through OQ-011 and the actor/access portion of OQ-016 provide the proposed exit workload; their technical design portions remain in Phase 3.

Not every question must close at this gate. Provider selection, retry/cache configuration, final architecture/ORM/database schema, API encoding and implementation tooling remain Phase 3 decisions. Performance pilot evidence and final deployment verification have later checkpoints. For any unresolved foundational policy, record its impact and obtain explicit human review of the proposed deferral before entering affected design work.

These gates and dates are owner/team planning proposals; they do not add instructor-mandated functionality or authorize this remediation to conduct domain analysis.

## Contingency and delivery risks

- **Repository publication/review:** access and safe ancestry are verified; the original local branch is preserved and the owner-approved publication branch descends from origin/main. Record push/PR evidence and obtain human acceptance through OQ-021. Preserve work and stop if new access/history discrepancies appear.
- **Domain policy ambiguity:** resolve identity, attribution, conflicts, authorization and audit scope before locking the design. Ask the instructor about assignment expectations where necessary.
- **Provider/tool approval:** compare provider terms/limits and obtain agreement/approval for alternatives to API-Dog/k6 before adoption. Use controlled provider failures in tests.
- **Capacity:** the dates assume sustained team work; if capacity is lower, reduce optional work and content volume before reducing required engineering evidence. Re-plan transparently.
- **Performance/deployment:** pilot the workload before the performance phase; clarify hosting and submission mechanics early. Neither public cloud hosting nor a numeric SLA is assumed.
- **November 30:** reserve for defect correction, packaging and submission contingency; do not schedule new features. Aim for internal readiness on November 29. No cutoff time is invented for December 1.
