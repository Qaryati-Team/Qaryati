# Constraints and engineering obligations

The assignment fixes required outcomes and selected tools, while leaving important internal choices to the team. This register includes technical restrictions, process obligations and final deliverables so they are traceable alongside product behavior. Unless explicitly labeled otherwise, entries are mandatory assignment constraints. Overlapping functional/quality entries elaborate the same obligation; they are not extra features.

No final framework, ORM, database product, architecture style, caching technology, provider or hosting platform is chosen here. All design and implementation artifacts below are **future deliverables**, not files to generate during Phase 1.

## CON-001 - Permitted backend choices

**Constraint:** Choose one of Spring Boot (Java), Node.js with Express.js or NestJS, Django REST Framework, or FastAPI (Python). Justify the choice against maintainability, security, testability, scalability, and development efficiency. No stack is chosen in Phase 1.

**Source:** p. 3, Application requirements, opening paragraph

**Classification:** Mandatory assignment constraint

**Verification:** Review later stack decision against the allowed list and all five rationale dimensions.

**Status:** Needs Clarification

## CON-002 - Relational persistence

**Constraint:** Use a relational database. Product choice is pending.

**Source:** p. 3, Application requirements, first bullet

**Classification:** Mandatory assignment constraint

**Verification:** Review selected database and later deployed persistence configuration.

**Status:** Needs Clarification

## CON-003 - ORM and selected native/raw SQL

**Constraint:** Use an ORM and demonstrate appropriate native/raw SQL in selected data-access cases; a SQL quota is not specified.

**Source:** p. 3, Application requirements, first bullet

**Classification:** Mandatory assignment constraint

**Verification:** Review ORM use and justified native/raw SQL cases with their validation evidence.

**Status:** Needs Clarification

## CON-004 - Versioned RESTful API

**Constraint:** Expose backend system functionality through versioned RESTful APIs under /api/v1/....

**Source:** p. 3, Application requirements, API bullet

**Classification:** Mandatory assignment constraint

**Verification:** Inspect later API documentation and representative route behavior.

**Status:** Ready for Design

## CON-005 - Mandatory access control

**Constraint:** Implement authentication and authorization. Scheme and actor model are pending under FR-021 and FR-022.

**Source:** p. 3, Application requirements, access-control bullet

**Classification:** Mandatory assignment constraint

**Verification:** Review and test the later authentication flow and permission matrix.

**Status:** Needs Clarification

## CON-006 - Docker execution

**Constraint:** Use Docker so the application and required infrastructure start consistently. Phase 1 records the obligation; Docker files are deferred.

**Source:** p. 3, Application requirements, Docker bullet

**Classification:** Mandatory assignment constraint

**Verification:** Execute the later documented Docker startup procedure from a clean environment.

**Status:** Ready for Design

## CON-007 - External integration minimum

**Constraint:** Integrate at least one external API that improves village information; provider choice remains open.

**Source:** p. 2, External API Integration, opening paragraph

**Classification:** Mandatory assignment constraint

**Verification:** Review and exercise the later integration and its village-information benefit.

**Status:** Needs Clarification

## CON-008 - API documentation tool and content

**Constraint:** Document all APIs using API-Dog or an agreed equivalent. Include endpoint descriptions, authentication flow, request/response schemas, and error formats. An alternative requires agreement; none is selected now.

**Source:** p. 5, API Documentation

**Classification:** Mandatory assignment constraint

**Verification:** Review complete endpoint coverage and required documentation content; retain agreement if an equivalent tool is chosen.

**Status:** Needs Clarification

## CON-009 - Approved load-test tooling

**Constraint:** Use k6 or an approved equivalent for the mandatory performance evaluation. An equivalent requires approval.

**Source:** p. 5, Performance & Load Testing (Mandatory), opening paragraph

**Classification:** Mandatory assignment constraint

**Verification:** Inspect tool selection and approval evidence for any equivalent.

**Status:** Needs Clarification

## CON-010 - Feature branches and pull requests

**Constraint:** Use dedicated feature branches and Pull Requests targeting main. Under the current owner policy, never commit/push directly to main, initialize or populate it automatically, force-push, rewrite shared history, bypass protection/rulesets, merge as an agent or enable auto-merge. New branches start from the latest approved main; preserve uncommitted work. Push only the feature branch after access/history checks. Stop after PR creation; merging is exclusively an authorized human action after explicit approval. The remediation request permits continuing the verified existing Phase 1 branch locally.

**Source:** p. 4, Project planning and version control, first bullet; owner Mandatory Git & GitHub Workflow Policy and Audit Remediation §§1-2, 8

**Classification:** Mandatory assignment branch/PR requirement plus stricter mandatory owner workflow

**Verification:** Check AGENTS.md/CONTRIBUTING.md consistency, branch ancestry, feature-branch publication, complete PR context, validation evidence and human-only merge controls. Access/history blockers must remain explicit.

**Status:** Ready for Design

## CON-011 - Traceable contributions and focused commits

**Constraint:** Every project member must contribute through traceable Git activity. Use meaningful commit messages and reasonably focused commits; do not upload only a final untracked solution.

**Source:** p. 4, Project planning and version control, opening paragraph and commit bullet

**Classification:** Mandatory assignment constraint

**Verification:** Review member-attributable commits and PR activity throughout the project.

**Status:** Ready for Design

## CON-012 - Pull-request context

**Constraint:** The assignment recommends explanatory PR context. The newer owner policy makes summary, related requirements/issues, engineering decisions, tests/results and limitations mandatory for every PR. Execute/report relevant checks and review locally before opening the PR; disclose failures. Human review and explicit human merge authorization are required. See AGENTS.md and CONTRIBUTING.md.

**Source:** p. 4, Project planning and version control, PR-context bullet; user request §13; owner Mandatory Git & GitHub Workflow Policy and Audit Remediation §§2, 8

**Classification:** Assignment recommendation (PR context); mandatory owner PR content, validation and review workflow

**Verification:** Review later PR descriptions and recorded reviews.

**Status:** Ready for Design

## CON-013 - Clean repository without sensitive data

**Constraint:** Maintain a clean repository and do not commit sensitive data. Ignore rules help but do not replace staged-diff review.

**Source:** p. 4, Project planning and version control, final bullet

**Classification:** Mandatory assignment constraint

**Verification:** Inspect tracked/staged material and later repository history for exposed secrets and unrelated generated files.

**Status:** Ready for Design

## CON-014 - At least three ADRs

**Constraint:** Provide at least three short Architecture Decision Records documenting important choices and trade-offs. Create them in the design/implementation phases, not as invented completed decisions now.

**Source:** p. 6, Documentation Requirements (continuation)

**Classification:** Mandatory assignment constraint

**Verification:** Count at least three substantive ADRs and review decision rationale and alternatives.

**Status:** Ready for Design

## CON-015 - Final engineering documentation

**Constraint:** Provide overview/scope; architecture diagram and components/boundaries/responsibilities; ERD and modeling rationale; API conventions and error model; authentication/authorization and security; external integration design; performance results/optimization; deployment/configuration instructions. Explain why important decisions were made.

**Source:** pp. 5-6, Documentation Requirements (Wiki or README)

**Classification:** Mandatory assignment constraint

**Verification:** Check the final documentation set against every listed artifact and the ADR requirement; diagrams and implementation details are deferred.

**Status:** Ready for Design

## CON-016 - Deployment/configuration evidence

**Constraint:** Carry the project through deployment and provide deployment/configuration instructions. Hosting provider, public URL, SLA, and mandatory cloud hosting are not specified. Clarify delivery expectations before deployment.

**Source:** p. 1, lifecycle objective; p. 5, Documentation Requirements, deployment bullet; p. 6, Final Notes

**Classification:** Mandatory assignment constraint

**Verification:** Review instructions and later reproducibility evidence; confirm any instructor-specific deployment expectations.

**Status:** Needs Clarification

## CON-017 - Submission deadline

**Constraint:** Submit by December 1, 2026. The PDF prints 01/12/2026 and the user explicitly confirms December 1. Submission time, channel, and timezone are not specified.

**Source:** p. 6, Deadline; user request, introduction

**Classification:** Mandatory assignment constraint

**Verification:** Verify submission evidence against the confirmed deadline; clarify exact cutoff details in OQ-020.

**Status:** Needs Clarification

## CON-018 - No mandatory frontend; bounded domain

**Constraint:** UI development is outside mandatory scope, and Qaryati must not become a municipal complaint/service-management system.

**Source:** p. 3, Application requirements, UI bullet; p. 2, Project scope §5, final bullet

**Classification:** Mandatory assignment constraint

**Verification:** Review scope changes against these boundaries.

**Status:** Ready for Design

## CON-019 - Current delivery is documentation only

**Constraint:** Complete repository bootstrap and Requirements Engineering only. Do not start Phase 2, choose final stack/architecture/ORM/cache, create database schema/ERD/migrations, implement APIs, or create Docker infrastructure in this delivery.

**Source:** User request §§4, 9, 16 and final restriction; Audit Remediation §§2, 7

**Classification:** User-imposed current-phase constraint

**Verification:** Inspect the complete staged/tracked file list; only Phase 1 documentation, owner instructions and .gitignore belong in this baseline; no application or infrastructure artifacts.

**Status:** Ready for Design

## Required internal decisions and their traceability

The assignment requires these choices to be reasoned, documented and defensible; it does not prescribe the answers.

| Decision area | Source | Tracking |
|---|---|---|
| Module/package responsibility boundaries | p. 3, internal decisions | NFR-006; OQ-015 |
| Architectural alternatives, component boundaries and dependency direction | pp. 3-4, internal decisions; p. 4, Architecture & code quality | NFR-006, NFR-007; OQ-015 |
| DTO organization, mapping, validation and error response | p. 3, internal decisions | NFR-017; OQ-017 |
| Transactions and multi-step consistency | p. 3, internal decisions | NFR-009; OQ-015 |
| Indexing and query optimization | p. 3, internal decisions | NFR-010; OQ-015 |
| Cache and no-cache rationale | p. 4, internal decisions | NFR-004; OQ-013 |
| Log structure, levels, correlation/tracing and sensitive data | p. 4, internal decisions | NFR-011; OQ-018 |
| Development, testing and production-like configuration | p. 4, internal decisions | NFR-013; OQ-018 |
| Unit/integration responsibilities, data and mocking | p. 4, internal decisions | NFR-014; OQ-018 |
| Passwords, token lifetime, CORS, rate limiting and secrets | p. 4, internal decisions | NFR-012; OQ-016 |

## User-required team conventions

Conventional Commits, root AGENTS.md, the documentation tree, human code review, the eight-phase roadmap and the current Phase 1 stop are owner requirements. The PDF requires meaningful/focused commits and PRs but does not name Conventional Commits or those phase names. The current Mandatory Git & GitHub Workflow Policy supersedes the original bootstrap exception: there are no direct main commits/pushes or automatic main initialization. If approved main is absent, an authorized human must decide initialization. The initial local commit is preserved and focused remediation commits are allowed. Access and safe ancestry of the owner-approved docs/phase-one-baseline publication branch are now verified; the original local branch remains preserved. OQ-021 tracks publication evidence and human acceptance. Never claim unverified publication/PR absence or human approval.
