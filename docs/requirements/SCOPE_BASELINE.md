# Scope baseline

Qaryati organizes reliable, structured village knowledge through an API-centric backend. This Phase 1 baseline describes required outcomes, conditional capabilities, recommendations and open decisions. It does not select a system design or claim software delivery.

**Baseline date:** October 26, 2026 (Asia/Gaza). **State:** extracted and checked for documentation consistency; unresolved questions remain; no stakeholder sign-off is claimed. The official six-page assignment is authoritative for course requirements. The user's instructions govern this task's Phase 1 boundary and repository conventions. See the [source register](../README.md#source-register).

## Problem statement

Village identity, demographic, historical and geographic information may originate from different sources, be incomplete, conflict, or change over time. A single description or permanent population number cannot express that knowledge adequately. The platform must represent the information structurally, retain its important source context, control modifications and make important changes auditable. [PDF pp. 1-3, introduction, Project scope, Data quality, provenance and change history.]

## Objectives

- Support the domain areas below as reliable village knowledge.
- Demonstrate the full Software Engineering lifecycle through justified decisions, maintainable implementation, testing, resilient integration, deployment and documentation.
- Evaluate observed performance and demonstrate one evidence-based improvement.
- Keep engineering decisions explicit and defensible rather than maximizing feature count.

Sources: PDF p. 1, introduction; pp. 3-4, internal decisions and Architecture & code quality; p. 5, Performance & Load Testing; p. 6, Final Notes.

## Official in-scope capabilities

| Area | Required outcome and qualification | Source / catalog |
|---|---|---|
| Identity and names | Structured identity; current/common name; English representation when available; applicable name variants; documented name origin when available; administrative affiliation; village search/filter/sort/pagination. | p. 1, Project scope §1; FR-001 through FR-006 |
| Geography | Coordinates and structured location; governorate, nearby places and relevant geographic relationships. Elevation/land area are optional and conditional on reliable data. | p. 2, §2; FR-007 through FR-009 |
| Population | Historical observations, API history retrieval and a defined validation/consistency policy. Value, reference year/date and source on each record are explicitly recommended; attribution capability for important population information is mandatory. | p. 2, §3; p. 3, Data quality; FR-010 through FR-012, FR-019, FR-025 |
| History and heritage | Village historical overview and selected events/timeline entries; applicable landmarks; documented culture. Broader reference metadata is recommended where applicable; important historical information must support source/origin attribution. | p. 2, §4; p. 3, Data quality; FR-013 through FR-015, FR-018, FR-019 |
| Economy and community | Major agricultural/economic characteristics and selected public facilities as supporting context. Listed types are examples, not a mandatory per-village checklist. | p. 2, §5; FR-016, FR-017 |
| External API | At least one useful external integration; handle timeouts/failures, decide retries, respect rate limits, cache when useful and isolate provider details. | p. 2, External API Integration; FR-020; NFR-001 through NFR-005 |
| Trust and access | Authentication/authorization; define permissions to create/edit/verify/remove information; audit important changes with actor/time; define conflict/incompleteness strategy without silent overwrite. | p. 3, Data quality and Application requirements; FR-021 through FR-024 |
| API behavior | Versioned REST; useful request validation, structured errors, consistent resource/method/status/naming conventions and relevant list controls. | pp. 3, 5, Application requirements and REST API design; FR-006, FR-025, FR-026; NFR-015, NFR-017 |

The assignment requires representational and API capabilities; it does not enumerate a complete CRUD endpoint set for every data type. Exact operations and contracts follow policy clarification. Source attribution is required where stated, but a standalone reference-management subsystem is not prescribed. Permission definitions include verification/removal without prescribing a verification queue or deletion mechanism.

## Outside mandatory product scope

- Municipal complaint, ticket and service-management workflows are explicitly excluded (p. 2, §5).
- Frontend/UI development is outside mandatory scope (p. 3, Application requirements).
- Elevation/land-area support is optional (p. 2, §2); geocoding/mapping are integration examples, not exclusive choices.
- Full national dataset coverage, a particular village count, public registration/recovery flows, GIS routing, a complete content-approval system, microservices, specific cache products, autoscaling and a public cloud host are not specified requirements. They are not added to this baseline.

Unspecified capabilities require explicit scope review before adoption; absence from the PDF does not establish instructor prohibition. Do not substitute optional work for mandatory engineering outcomes.

## Mandatory technical constraints

Select one permitted backend technology and justify it against the five stated quality/efficiency dimensions. Use a relational database, ORM plus selected appropriate raw SQL, versioned REST under `/api/v1/...`, authentication/authorization, Docker, at least one external API, API-Dog or an agreed equivalent, and k6 or an approved equivalent. At least three ADRs are required. [PDF pp. 2-3, 5-6; CON-001 through CON-009, CON-014.]

No final framework, ORM, database product, architecture style, cache product or provider is selected in this baseline. The assignment explicitly leaves internal choices to the team, requiring alternatives, trade-offs and rationale.

## Engineering quality expectations

Document and implement cohesive responsibilities, controlled dependencies, testable domain rules, justified transaction/index/cache decisions, organized environments, appropriate logging/tracing, testing/data/mocking strategy and security configuration. The assignment recommends avoiding repeated logic, hard-coded configuration, unnecessary global state and tight infrastructure coupling; module cohesion/coupling wording also retains its recommendation qualifier. No stricter team quality standard is adopted by this remediation. Maintain traceable member contributions, feature branches, PRs, meaningful focused commits and a clean repository without sensitive data. [PDF pp. 3-4; NFR-004 through NFR-014, NFR-017; CON-010 through CON-013.]

The assignment does not mandate a numeric SLA, latency target, load size, coverage percentage, or test count. Performance verification requires two scenarios, all listed metrics and an evidence-based optimization, with targets/workloads to be proposed separately. [PDF p. 5; NFR-016; OQ-014.]

## Deliverables and current phase boundary

**Phase 1 delivery:** the original twelve-file documentation/ignore baseline and its initial commit are preserved. Audit remediation adds root AGENTS.md and focused documentation commits, bringing the tracked documentation/ignore set to thirteen files. Access and approved-main identity are now verified. The owner approved migration to docs/phase-one-baseline from origin/main; the reviewed tree was preserved exactly before publication-status updates. The original branch and commits remain intact. Publication evidence is reported by the task/PR, and human acceptance remains pending. The owner policy prohibits direct main commits/pushes, automatic initialization and agent merging.

**Later project deliverables:** backend functionality, relational persistence with ORM/raw-SQL evidence, Docker execution, security, resilient integration, appropriate tests, complete API documentation, the required load scenarios and before/after improvement analysis, architecture diagram and explanation, ERD/modeling rationale, at least three ADRs, and deployment/configuration instructions explaining what and why. These are tracked now but are not produced during Phase 1. [PDF pp. 1-6; CON-001 through CON-016.]

The current task expressly excludes domain modeling, architecture selection, schema/ERD generation, application code, migrations, Docker files and backend APIs. The next phases require a later task; a roadmap date does not authorize starting them now. [User request §§4, 9, 16.]

## Assumptions, proposals and unresolved scope

- University/course repository context and Conventional Commits come from the user; the PDF confirms the course, instructor and deadline but does not name the university or GitHub repository.
- December 1 is confirmed by the user for the printed `01/12/2026`; exact submission time/channel/timezone remains open.
- The schedule assumes the team can work through the next five weeks and agree task allocation. Capacity and reviewer availability have not been verified.
- Identity/duplicate rules, name representation, population field precision, conflicts/incompleteness, source metadata, actors, verification, audit scope/retention, coordinates, initial content, provider behavior, numeric performance targets, deployment and submission mechanics remain open. See [all 21 questions](OPEN_QUESTIONS.md).
- Proposed non-negative population validation, coordinate conventions, soft deletion, two-person editorial verification, full audit snapshots and any numeric performance targets are not approved mandatory requirements.
- GitHub access and remote main at 1d22ecf are verified. Owner-approved migration preserves the original branch and uses a new branch based on origin/main; human review/acceptance remains pending. See [migration evidence and delivery](../README.md#repository-verification-and-delivery).
