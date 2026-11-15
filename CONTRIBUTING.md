# Contributing to Qaryati

Development must remain traceable through focused Git work, feature branches, Pull Requests and review. Keep requirements and design evidence synchronized with each change. The owner's mandatory policy in [AGENTS.md](AGENTS.md) supersedes the original bootstrap exception, including for an empty remote.

## Before starting

Read the [scope](docs/requirements/SCOPE_BASELINE.md), [constraints](docs/requirements/CONSTRAINTS.md) and [open questions](docs/requirements/OPEN_QUESTIONS.md). Work within the currently authorized phase. Do not treat a proposed policy as an approved rule or implement unresolved design decisions silently.

The earlier delivery boundary was documentation-only; E14 later authorized the backend foundation and E15 authorized the Village Domain Core. The [proposed equal-admin E17 standing feature policy](docs/planning/PHASE_4_STANDING_FEATURE_IMPLEMENTATION_POLICY_E17.md) would allow **all four verified team admins** to implement any assignment-aligned feature in local/test/synthetic environments after human review and merge of E17, without extra approval from a sole Project Owner or recurring permissions for each feature. Until E17 activation the previous boundaries still govern; no GitHub admin status overrides actual end-user authorization, source rights, operational grants or human PR review. Inspect the branch, working tree, history and remote before changes. Preserve existing commits and uncommitted work; if the task's expected state differs, stop Git-changing operations and report it. Once access is restored, follow the [publication decision procedure](docs/README.md#repository-verification-and-delivery). Do not assume this local repository shares remote history. If approved remote `main` is absent, initialization requires an authorized human decision; agents must not create or populate it.

## Branches and commits

Never commit or push directly to `main`, rename a task branch to `main`, or otherwise modify `main` automatically. Create each new branch from the latest approved remote `main`, after verifying its identity and preserving uncommitted work; the remote default branch is not sufficient evidence. Use `feature/`, `fix/`, `docs/`, `refactor/` or `test/` with descriptive names such as `feature/population-history` or `docs/clarify-population-policy`. These examples do not authorize later-phase work.

An existing task branch may be continued when the task explicitly permits it and its state is verified. Phase 1 remediation permits continuing `docs/requirements-baseline` locally; its root baseline does not prove a safe relationship to approved remote history. Verify that relationship before publication.

Use Conventional Commits as requested by the team: `type: concise description` or `type(scope): concise description`. Examples:

- `docs: initialize Qaryati requirements baseline`
- `docs(requirements): clarify population source conflicts`
- `test(auth): cover forbidden village edits`

Use `feat`, `fix`, `docs`, `test`, `refactor`, `perf` or `chore`, with an optional scope. Keep one coherent change per commit. Attribute contributions to the actual authors; every member must have traceable activity. Never force-push any branch, rewrite shared history, merge unrelated histories, or bypass branch protection or repository rulesets. Never perform destructive Git operations without explicit authorization.

## Pull Requests and review

Review changes locally and execute relevant tests/checks before opening a PR. Report exact outcomes and disclose failures; never claim success without evidence. For documentation-only changes, check sources, IDs, local links, rendered tables and consistency; do not imply application tests were run.

Push completed commits only to the corresponding feature branch after authentication, permission and approved-history checks pass. Preserve local commits and report exact blockers if pushing or PR creation is unavailable; never claim publication succeeded without evidence.

Create a PR targeting `main`. Every PR must include a summary of changes, related requirements/issues, engineering decisions, tests performed and results (including failures), and known limitations. Link relevant ADRs once they exist; do not assume `--fill` alone provides the required content.

**After creating the PR, STOP.** Leave it unmerged for human review. Never merge a PR automatically, perform a merge, squash-merge or rebase-merge, or enable auto-merge. Merging is exclusively an authorized human action after explicit approval. A successful check or self-review is not human approval.

Obtain review from another team member under the owner's review convention. The reviewer checks correctness, scope, relevant security behavior, requirement coverage, test evidence and documentation consistency. A PR author must not present self-review as another member's approval. Keep review pending if reviewers are unavailable. No branch protection or ruleset is claimed to be configured by this documentation.

## Definition of Done and reporting

A change is ready for review only when work is complete, relevant checks have run, code/documentation has been reviewed locally, focused commits exist, the feature branch is pushed and an unmerged PR targeting `main` exists. Local-only work is publication-blocked, not fully ready for GitHub review.

Every final task report includes branch, commit hashes/messages, changed files, checks/results, push status, PR number/URL, `NOT MERGED` status and unresolved issues. Distinguish unverified remote state from confirmed absence of publication or a PR.

## Requirements and documentation maintenance

Preserve stable IDs once published; do not renumber unrelated requirements or reuse retired IDs. Record the PDF page/heading for source-derived changes and identify user-imposed constraints separately. Update affected acceptance criteria, business rules, constraints, open questions, traceability rows and roadmap expectations together.

Distinguish mandatory capabilities, conditional requirements, recommendations and proposals. When a policy is decided later, record the rationale, decision date and owner in the appropriate decision record, then update the related question and requirements. Never invent instructor approval or claim the baseline is signed off without evidence.

## Future testing expectations

In implementation phases, add meaningful tests for the behavior changed, using the agreed unit/integration boundaries, test data and mocking policy. Cover relevant validation, authorization, transaction failure, provider timeout/failure and rate-limit behavior. Record commands and outcomes in the PR. No coverage percentage or arbitrary performance threshold is prescribed by the assignment.

Before final delivery, run both mandatory load scenarios with k6 or an approved equivalent and retain all required metrics plus comparable before/after evidence for one measured optimization. Use the agreed API documentation tool to keep endpoint descriptions, authentication flow, schemas and errors current.

## Repository hygiene

Before committing, inspect `git status`, the complete staged diff and `git diff --cached --check`. Do not commit secrets, real credentials, sensitive datasets, local configuration, environment files, database dumps, generated build/test output or unrelated files. Use placeholders in future example configuration and verify they contain no credentials. The ignore file is a convenience, not a guarantee against sensitive-data exposure.

The assignment PDF is supplied separately and is not copied into this baseline. Preserve its fingerprint and source references in the documentation index so future contributors can verify they use the same edition.
