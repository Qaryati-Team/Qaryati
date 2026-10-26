# Contributing to Qaryati

Development must remain traceable through focused Git work, feature branches, Pull Requests and review. Keep requirements and design evidence synchronized with each change.

## Before starting

Read the [scope](docs/requirements/SCOPE_BASELINE.md), [constraints](docs/requirements/CONSTRAINTS.md) and [open questions](docs/requirements/OPEN_QUESTIONS.md). Work within the currently authorized phase. Do not treat a proposed policy as an approved rule or implement unresolved design decisions silently.

The current delivery is documentation only. Once remote access is restored, follow the [safe publication procedure](docs/README.md#repository-verification-and-delivery). Do not assume this local repository shares remote history. The user permits a first bootstrap commit on main only after an empty remote is verified. All subsequent changes use branches and PRs.

## Branches and commits

Branch from the verified, up-to-date main branch for each focused task. Use descriptive names such as `docs/clarify-population-policy`, `feat/population-history`, `fix/provider-timeout` or `test/authorization`. Feature and fix examples describe future phases, not current work authorization.

Use Conventional Commits as requested by the team: `type: concise description` or `type(scope): concise description`. Examples:

- `docs: initialize Qaryati requirements baseline`
- `docs(requirements): clarify population source conflicts`
- `test(auth): cover forbidden village edits`

Use meaningful types such as `docs`, `feat`, `fix`, `refactor`, `test`, `build` and `chore`. Keep one coherent change per commit. Attribute contributions to the actual authors; every member must have traceable activity. Never force-push main, rewrite shared history or merge unrelated repository histories.

## Pull Requests and review

Open a PR into main for each development branch. Explain the concrete problem, resulting behavior or documentation change, related requirement/question IDs, relevant decisions, validation performed and known limitations. Link the relevant ADR after design decisions exist. For documentation-only changes, report checks of sources, IDs, links and consistency; do not imply application tests were run.

As a user-required team convention, obtain review from another team member before merging. The reviewer checks correctness, scope, security where relevant, requirement coverage, test evidence and documentation consistency. Resolve actionable comments and record unresolved questions. A PR author must not present self-review as another member's approval. If reviewers are unavailable, keep the PR pending rather than bypassing this convention. Branch protection is recommended for later setup but is not claimed to be configured.

## Requirements and documentation maintenance

Preserve stable IDs once published; do not renumber unrelated requirements or reuse retired IDs. Record the PDF page/heading for source-derived changes and identify user-imposed constraints separately. Update affected acceptance criteria, business rules, constraints, open questions, traceability rows and roadmap expectations together.

Distinguish mandatory capabilities, conditional requirements, recommendations and proposals. When a policy is decided later, record the rationale, decision date and owner in the appropriate decision record, then update the related question and requirements. Never invent instructor approval or claim the baseline is signed off without evidence.

## Future testing expectations

In implementation phases, add meaningful tests for the behavior changed, using the agreed unit/integration boundaries, test data and mocking policy. Cover relevant validation, authorization, transaction failure, provider timeout/failure and rate-limit behavior. Record commands and outcomes in the PR. No coverage percentage or arbitrary performance threshold is prescribed by the assignment.

Before final delivery, run both mandatory load scenarios with k6 or an approved equivalent and retain all required metrics plus comparable before/after evidence for one measured optimization. Use the agreed API documentation tool to keep endpoint descriptions, authentication flow, schemas and errors current.

## Repository hygiene

Before committing, inspect `git status`, the complete staged diff and `git diff --cached --check`. Do not commit secrets, real credentials, sensitive datasets, local configuration, environment files, database dumps, generated build/test output or unrelated files. Use placeholders in future example configuration and verify they contain no credentials. The ignore file is a convenience, not a guarantee against sensitive-data exposure.

The assignment PDF is supplied separately and is not copied into this baseline. Preserve its fingerprint and source references in the documentation index so future contributors can verify they use the same edition.
