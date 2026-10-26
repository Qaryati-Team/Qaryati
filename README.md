# Qaryati - Palestinian Villages Knowledge Platform

Qaryati is an API-centric backend project for reliable, structured knowledge about Palestinian villages. It covers village identity and names, geography, population history, history and heritage, local economy, selected facilities, information provenance and change history.

The project demonstrates the Software Engineering lifecycle: reasoned design, implementation, verification, deployment and measured improvement. This documentation branch contains the **approved Phase 1 and Step 2.1 documentation plus proposed Step 2.2 conceptual domain analysis**. Backend functionality, tests, infrastructure and deployment do not yet exist.

## Course context

- **University:** An-Najah National University (user-provided course context).
- **Course:** Advanced Software Engineering, Fall 2026.
- **Instructor:** Dr. Amjad AbuHassan.
- **Official deadline:** December 1, 2026; exact submission time/channel remains open.
- **Intended repository:** [Qaryati-Team/Qaryati](https://github.com/Qaryati-Team/Qaryati).

## Scope and current status

The assignment requires a versioned REST backend, authentication/authorization, relational persistence with ORM and selected raw SQL, Docker execution, at least one resilient external integration, traceable Git work, API documentation and a measured performance improvement. Frontend development is outside mandatory scope; municipal complaint and service-management workflows are excluded.

The permitted backend options are Spring Boot, Express.js/NestJS, Django REST Framework or FastAPI. **No framework, database product, ORM, architecture style, provider or caching technology has been selected.** Phase 1 is the approved requirements baseline; no functionality is implemented and unresolved domain policies remain open. Step 2.1's candidate roles/permissions and Step 2.2's domain choices remain proposals pending explicit human policy approval.

GitHub CLI/Git access is verified. [PR #1](https://github.com/Qaryati-Team/Qaryati/pull/1) established the approved Phase 1 baseline. [PR #2](https://github.com/Qaryati-Team/Qaryati/pull/2) was human-merged by `alaa452` at `2026-10-26T13:12:18Z`, producing main `b30f7200264b763e9cb043dbc880bed69a0a4b59`. The owner subsequently authorized Step 2.2 only; `docs/phase2-domain-model` starts from that approved main. Existing branches and commits remain preserved. The [owner workflow](AGENTS.md) prohibits direct main commits/pushes, automatic merging and automatic initialization. See the [domain review and pending decisions](docs/analysis/domain/STEP_2_2_REVIEW.md).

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
    │   ├── diagrams/
    │   │   ├── CORE_USE_CASE_DIAGRAM.puml
    │   │   └── ADMIN_VERIFICATION_USE_CASE_DIAGRAM.puml
    │   └── domain/
    │       ├── DOMAIN_MODEL.md
    │       ├── DOMAIN_RELATIONSHIPS.md
    │       ├── DOMAIN_GLOSSARY.md
    │       ├── DOMAIN_POLICY_PROPOSALS.md
    │       ├── DOMAIN_TRACEABILITY.md
    │       ├── STEP_2_2_REVIEW.md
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
8. [Actors and proposed roles](docs/analysis/ACTORS_AND_ROLES.md), [use cases](docs/analysis/USE_CASES.md), [analysis traceability](docs/analysis/ANALYSIS_TRACEABILITY.md) and [Step 2.1 review](docs/analysis/STEP_2_1_REVIEW.md).
9. [Conceptual domain model](docs/analysis/domain/DOMAIN_MODEL.md), [relationships/invariants](docs/analysis/domain/DOMAIN_RELATIONSHIPS.md), [glossary](docs/analysis/domain/DOMAIN_GLOSSARY.md), [UML views](docs/analysis/domain/diagrams/DOMAIN_MODEL.puml), [policy proposals](docs/analysis/domain/DOMAIN_POLICY_PROPOSALS.md), [domain traceability](docs/analysis/domain/DOMAIN_TRACEABILITY.md) and [Step 2.2 review](docs/analysis/domain/STEP_2_2_REVIEW.md).

## Next phases

Step 2.2 is limited to conceptual domain analysis. Its decomposition, cardinalities and policy recommendations are **PROPOSED — PENDING HUMAN APPROVAL**; they do not select architecture or persistence. Step 2.3 and Phase 3 require separate authorization. Later phases include architecture/database design, environment setup, backend implementation, testing/integration validation, performance optimization and documentation/deployment/final review. The preserved Phase 1 [roadmap](docs/planning/PROJECT_ROADMAP.md) schedules these as proposals ending November 29, with November 30 contingency; its original publication/entry status is historical, superseded by the verified merges and current limited authorization above.
