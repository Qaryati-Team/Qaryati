# E14 — Restricted Development Environment Authorization

- **Recorded date** November 12, 2026 (Asia/Gaza).
- **Decision authority** Project Owner, through the current project-conversation request.
- **Status** Owner direction recorded. Repository effectiveness is **PENDING HUMAN REVIEW AND MERGE** of this authorization PR and its AGENTS.md update.
- **Scope** Restricted Phase 4 development environment and team preparation using the E13-selected technical directions.

## Owner direction and evidence

The source is the owner's attached request titled **“Qaryati — Project Setup and Team Implementation Planning,”** Step 1, Steps 2–7 and Important Boundaries, received in this project conversation on November 12, 2026. Step 1 explicitly directs creation of only the focused E14 documentation PR if E14 is not effective, followed by a stop and a separate task after human merge. Steps 2–7 define the subsequent setup and organizational scope below. This record paraphrases that request and does not supply a missing earlier quotation or approval date.

The reviewed baseline is human-merged [PR #22](https://github.com/Qaryati-Team/Qaryati/pull/22), main `d7be671dff5daefc201dcaa141077b5ab69fd3ed`. PR #22 was merged by `alaa452` on November 8, 2026 at `15:34:12Z`. [E13](PHASE_3_M3_OWNER_TECHNICAL_APPROVAL_E13.md), published through human-merged [PR #20](https://github.com/Qaryati-Team/Qaryati/pull/20), selects the technology directions. E14 was absent from that baseline. [PR #24](https://github.com/Qaryati-Team/Qaryati/pull/24) is closed without merge, so its preparation packet is outside the approved baseline.

E14 explicitly revises the internal sequencing restriction for this limited setup scope despite unresolved formal Phase 2 Exit and final M3 acceptance. The [Phase 2 Exit](../analysis/PHASE_2_EXIT_REVIEW.md) remains **NOT READY / FAIL** and [M3](PHASE_3_M3_DESIGN_REVIEW.md) remains **REVIEW REQUIRED / NOT ACCEPTED**. Their evidence requirements continue to govern broader implementation and affected operations.

## Allowed after human merge, in a separate task

- Scaffold a simple NestJS/TypeScript modular monolith. Reuse the [seven capability boundaries](../architecture/COMPONENT_AND_MODULE_ARCHITECTURE.md) and existing contracts. Create files as needed for runnable foundation behavior, avoiding empty business boilerplate.
- Configure PostgreSQL and TypeORM connectivity, validated environment variables, a safe `.env.example`, global input validation and basic structured errors. Keep automatic schema synchronization and automatic migration execution disabled. No domain entities, tables or migrations are authorized by this setup record.
- Provide local Docker API and PostgreSQL services, Dockerfile/Compose configuration, ESLint/Prettier, build commands and basic unit and integration tests. A simple CI workflow may execute foundation checks with synthetic fixtures.
- Provide a basic health endpoint under the existing `/api/v1` convention. Health output should contain service readiness only, without connection strings, credentials, personal information or application records.
- Document local startup and teardown, configuration, module ownership conventions, migration ownership for later approved work, validation/errors, tests and the branch/review workflow.
- Prepare a practical team responsibility matrix and implementation order using the [existing backlog](PHASE_3_IMPLEMENTATION_BACKLOG.md). Create a small number of useful GitHub work-package issues, identify blocked business work clearly, and assign accounts only when identities and availability are supplied or verified. Planning a feature package does not activate it.

## Retained restrictions

Business-feature implementation remains outside E14. Village, population, historical knowledge, source, verification and audit workflows require the applicable broader authorization and accepted designs. Identity provisioning, session/credential issuance and operational grants remain disabled. The E13-selected opaque bearer/server-side session direction stays the future security baseline.

Use synthetic fixtures only. No real-data import, redistribution or publication, no disclosure of unclassified fields, no live external provider connections, no source-rights assumptions and no production deployment. U01 actual grant authority/execution evidence, U02 field decisions, U04 source rights or a separately evidenced bounded deferral, and U05 review/closure remain unresolved on the recorded evidence. E14 grants no source rights or operational permissions.

[Issue #8](https://github.com/Qaryati-Team/Qaryati/issues/8) and [Issue #23](https://github.com/Qaryati-Team/Qaryati/issues/23) remain open. On November 12 their bodies contained checked tasks, but the available comments supplied no dated independent human findings, operational appointments, field decisions, rights evidence or final gate verdict. Checked boxes alone do not complete those acceptance criteria. Preserve the actual statuses until retrievable evidence supports a change.

## Setup validation and handoff

The later setup PR must report actual build, lint and unit/integration results, Docker Compose startup, PostgreSQL connectivity, health response and tracked-secret checks. Document failures and environmental blockers. Another member's clean-start result requires that person's actual evidence. No runnable implementation or runtime test result is supplied by this authorization PR.

After this E14 PR is human-reviewed and human-merged, a separate task verifies the merge and starts a dedicated feature branch from the latest approved main for the restricted setup work. Before business-feature development, obtain the applicable formal gate dispositions, detailed design approvals and separate owner authorization. Real-data, disclosure, grant and provider restrictions retain their own evidence checkpoints.

Every task follows [AGENTS.md](../../AGENTS.md), including focused commits, review and checks, branch-only push, a PR targeting main, immediate stop after PR creation and human-only merge. The November 5–6 setup dates in the historical roadmap are planning dates. Actual capacity and remaining delivery dates need reassessment against the December 1, 2026 assignment deadline.
