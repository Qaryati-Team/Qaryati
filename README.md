# Qaryati - Palestinian Villages Knowledge Platform

Qaryati is an API-centric backend project for reliable, structured knowledge about Palestinian villages. It covers village identity and names, geography, population history, history and heritage, local economy, selected facilities, information provenance and change history.

The project demonstrates the Software Engineering lifecycle: reasoned design, implementation, verification, deployment and measured improvement. This repository currently contains **only the Phase 1 Requirements Engineering baseline**. Backend functionality, tests, infrastructure and deployment do not yet exist.

## Course context

- **University:** An-Najah National University (user-provided course context).
- **Course:** Advanced Software Engineering, Fall 2026.
- **Instructor:** Dr. Amjad AbuHassan.
- **Official deadline:** December 1, 2026; exact submission time/channel remains open.
- **Intended repository:** [Qaryati-Team/Qaryati](https://github.com/Qaryati-Team/Qaryati).

## Scope and current status

The assignment requires a versioned REST backend, authentication/authorization, relational persistence with ORM and selected raw SQL, Docker execution, at least one resilient external integration, traceable Git work, API documentation and a measured performance improvement. Frontend development is outside mandatory scope; municipal complaint and service-management workflows are excluded.

The permitted backend options are Spring Boot, Express.js/NestJS, Django REST Framework or FastAPI. **No framework, database product, ORM, architecture style, provider or caching technology has been selected.** Requirements are extracted and reviewed for documentary consistency, not implemented or stakeholder-approved. Ambiguous policies remain open.

GitHub CLI/Git access is verified. The owner-approved publication branch `docs/phase-one-baseline` is based on remote main at `1d22ecf`; the original `docs/requirements-baseline` branch and commits remain preserved. Publication/PR evidence is reported in the publication task and GitHub PR metadata; human review remains pending. The [owner workflow](AGENTS.md) prohibits direct main commits/pushes, automatic merging and automatic initialization. See [migration evidence and delivery](docs/README.md#repository-verification-and-delivery).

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

## Next phases

After requirements review and clarification, the proposed sequence is system analysis/domain modeling; architecture/database design; development environment setup; backend implementation; testing/integration validation; performance optimization; and documentation/deployment/final review. The [roadmap](docs/planning/PROJECT_ROADMAP.md) schedules these as proposals ending November 29, with November 30 contingency before the official deadline.
