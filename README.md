# Qaryati - Palestinian Villages Knowledge Platform

Qaryati is an API-centric backend project for reliable, structured knowledge about Palestinian villages. It covers village identity and names, geography, population history, history and heritage, local economy, selected facilities, information provenance and change history.

The project demonstrates the Software Engineering lifecycle: reasoned design, implementation, verification, deployment and measured improvement. This documentation branch contains the **approved Phase 1/Step 2.1 documentation, merged Step 2.2 conceptual analysis and adopted Step 2.3 domain policy documentation**. Backend functionality, tests, infrastructure and deployment do not yet exist.

## Course context

- **University:** An-Najah National University (user-provided course context).
- **Course:** Advanced Software Engineering, Fall 2026.
- **Instructor:** Dr. Amjad AbuHassan.
- **Official deadline:** December 1, 2026; exact submission time/channel remains open.
- **Intended repository:** [Qaryati-Team/Qaryati](https://github.com/Qaryati-Team/Qaryati).

## Scope and current status

The assignment requires a versioned REST backend, authentication/authorization, relational persistence with ORM and selected raw SQL, Docker execution, at least one resilient external integration, traceable Git work, API documentation and a measured performance improvement. Frontend development is outside mandatory scope; municipal complaint and service-management workflows are excluded.

The permitted backend options are Spring Boot, Express.js/NestJS, Django REST Framework or FastAPI. **No framework, database product, ORM, architecture style, provider or caching technology has been selected.** Phase 1 is the approved requirements baseline; no functionality is implemented. The owner has approved D01–D16 and S23-F01–F05; the S23-F06/F07 follow-up processes are approved with actual evidence incomplete. SR01–SR05 are owner-approved conceptually. The U01 responsibility allocation and [initial U02 field inventory](docs/analysis/domain/FIELD_CLASSIFICATION_INVENTORY.md) are approved; actual appointments, field-level sign-off, independent review and U04/U05 evidence remain pending; former P01 is adopted through D16, with U03 implementation/formal review pending; conceptual decomposition/cardinalities and technical design are not blanket-approved.

GitHub CLI/Git access is verified. [PR #1](https://github.com/Qaryati-Team/Qaryati/pull/1) established the approved Phase 1 baseline. [PR #2](https://github.com/Qaryati-Team/Qaryati/pull/2) was human-merged by `alaa452` at `2026-10-26T13:12:18Z`, producing main `b30f7200264b763e9cb043dbc880bed69a0a4b59`. [PR #3](https://github.com/Qaryati-Team/Qaryati/pull/3) was human-merged at `2026-10-26T16:38:20Z`, producing approved main `3760d1962eb3979f7338ccb9dfb9e7ab366f9f0a`. [PR #4](https://github.com/Qaryati-Team/Qaryati/pull/4) was human-merged at `2026-10-27T08:19:35Z`, producing main `cfb6e303126775e05d963f32ae5091be0c228ed2`. [PR #5](https://github.com/Qaryati-Team/Qaryati/pull/5) was human-merged at `2026-10-27T09:42:46Z`, producing verified main `153caee8f3b6fdc24f9e4f1b050995c8f6ac5e1a`. The human-review follow-up starts from that baseline. Existing branches and commits remain preserved. The [owner workflow](AGENTS.md) prohibits direct main commits/pushes, automatic merging and automatic initialization. See the [current policy review and outstanding evidence](docs/analysis/domain/STEP_2_3_POLICY_REVIEW.md); historical merge evidence does not establish formal Phase 2 Exit.

## Repository structure

```text
Qaryati/
├── README.md
├── AGENTS.md
├── CONTRIBUTING.md
├── .gitignore
└── docs/
    ├── README.md
    ├── requirements/
    │   ├── SCOPE_BASELINE.md
    │   ├── FUNCTIONAL_REQUIREMENTS.md
    │   ├── NON_FUNCTIONAL_REQUIREMENTS.md
    │   ├── BUSINESS_RULES.md
    │   ├── CONSTRAINTS.md
    │   ├── REQUIREMENTS_TRACEABILITY.md
    │   └── OPEN_QUESTIONS.md
    ├── analysis/
    │   ├── ACTORS_AND_ROLES.md
    │   ├── USE_CASES.md
    │   ├── ANALYSIS_TRACEABILITY.md
    │   ├── STEP_2_1_REVIEW.md
    │   ├── PHASE_2_EXIT_REVIEW.md
    │   ├── diagrams/
    │   │   ├── CORE_USE_CASE_DIAGRAM.puml
    │   │   └── ADMIN_VERIFICATION_USE_CASE_DIAGRAM.puml
    │   └── domain/
    │       ├── DOMAIN_MODEL.md
    │       ├── DOMAIN_RELATIONSHIPS.md
    │       ├── DOMAIN_GLOSSARY.md
    │       ├── FIELD_CLASSIFICATION_INVENTORY.md
    │       ├── DOMAIN_POLICY_PROPOSALS.md
    │       ├── DOMAIN_TRACEABILITY.md
    │       ├── STEP_2_2_REVIEW.md
    │       ├── STEP_2_3_DOMAIN_POLICY_DECISIONS.md
    │       ├── STEP_2_3_POLICY_ACCEPTANCE_CASES.md
    │       ├── STEP_2_3_POLICY_REVIEW.md
    │       └── diagrams/
    │           └── DOMAIN_MODEL.puml
    └── planning/
        └── PROJECT_ROADMAP.md
```

## Start reading

1. [Documentation index and source register](docs/README.md).
2. [Scope baseline](docs/requirements/SCOPE_BASELINE.md).
3. [Functional requirements](docs/requirements/FUNCTIONAL_REQUIREMENTS.md) and [quality requirements](docs/requirements/NON_FUNCTIONAL_REQUIREMENTS.md).
4. [Business rules](docs/requirements/BUSINESS_RULES.md) and [constraints](docs/requirements/CONSTRAINTS.md).
5. [Traceability and specification coverage](docs/requirements/REQUIREMENTS_TRACEABILITY.md).
6. [Open questions](docs/requirements/OPEN_QUESTIONS.md) and [proposed roadmap](docs/planning/PROJECT_ROADMAP.md).
7. [Mandatory agent policy](AGENTS.md) and [contribution workflow](CONTRIBUTING.md).
8. [Actors and scoped roles](docs/analysis/ACTORS_AND_ROLES.md), [use cases](docs/analysis/USE_CASES.md), [analysis traceability](docs/analysis/ANALYSIS_TRACEABILITY.md) and [Step 2.1 review](docs/analysis/STEP_2_1_REVIEW.md).
9. [Conceptual domain model](docs/analysis/domain/DOMAIN_MODEL.md), [relationships/invariants](docs/analysis/domain/DOMAIN_RELATIONSHIPS.md), [glossary](docs/analysis/domain/DOMAIN_GLOSSARY.md), [UML views](docs/analysis/domain/diagrams/DOMAIN_MODEL.puml), [policy proposals](docs/analysis/domain/DOMAIN_POLICY_PROPOSALS.md), [domain traceability](docs/analysis/domain/DOMAIN_TRACEABILITY.md) and [Step 2.2 review](docs/analysis/domain/STEP_2_2_REVIEW.md).
10. [Canonical Step 2.3 policy decisions](docs/analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md), [37 acceptance scenarios and 56 permission specifications](docs/analysis/domain/STEP_2_3_POLICY_ACCEPTANCE_CASES.md) and [current review/follow-up](docs/analysis/domain/STEP_2_3_POLICY_REVIEW.md).

11. [Phase 2 Exit readiness and closure ledger](docs/analysis/PHASE_2_EXIT_REVIEW.md).

## Next phases

Step 2.3 records D01–D16 and acceptance specifications. D14 grant approval/execution, D15 disclosure/lifecycle and D16 important historical admission are approved; actual grant appointments/evidence, concrete classification, real-source rights, independent review of the owner-approved concepts and formal governance remain pending. [Phase 2 Exit readiness](docs/analysis/PHASE_2_EXIT_REVIEW.md) is NOT READY / FAIL until required evidence, human review and any explicit bounded deferrals/Exit acceptance are recorded. Phase 2 Exit requires recorded human review/acceptance; it is not demonstrated by documentation implementation. OQ-016 principal/access semantics are approved while authentication/security mechanisms remain Phase 3. No Phase 3 work begins automatically. Later phases include architecture/database design, environment setup, backend implementation, testing/integration validation, performance optimization and documentation/deployment/final review. The preserved Phase 1 [roadmap](docs/planning/PROJECT_ROADMAP.md) schedules these as proposals ending November 29, with November 30 contingency; its original publication/entry status is historical, superseded by the verified merges and current limited authorization above.
