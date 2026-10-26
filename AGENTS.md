# Qaryati agent instructions

These instructions apply to this repository and future Codex work within it. They record the project owner's mandatory Git/GitHub policy and supersede the original bootstrap exception. There is no agent exception for an empty remote.

## Mandatory workflow

- Never commit directly to `main`.
- Never push directly to `main`.
- Never create or populate `main`, rename another branch to `main`, or otherwise modify `main` automatically. If approved remote `main` is absent, report that initialization requires an authorized human decision.
- Never merge a Pull Request automatically, perform a merge, squash-merge or rebase-merge, or enable auto-merge. Merging is exclusively an authorized human action after explicit approval.
- Never force-push any branch, rewrite shared history, merge unrelated histories, or bypass branch protection or repository rulesets.
- Never perform destructive Git operations without explicit authorization. Preserve existing commits and uncommitted work.
- Before changing anything, inspect the branch, working tree, history and remote. If these differ from the task's expected state, stop Git-changing operations and report the discrepancy.
- Every feature, fix, documentation change, refactoring and test change uses a dedicated branch. Create new branches from the latest approved remote `main` after verifying access and preserving uncommitted work. The remote default branch is not proof of approved `main`.
- Use `feature/`, `fix/`, `docs/`, `refactor/` or `test/` branch prefixes with descriptive names.
- Continue an existing task branch only when the task authorizes it and its state is verified. Phase 1 remediation explicitly permits continuing `docs/requirements-baseline` locally; publication still requires approved-history checks.
- Use meaningful, focused Conventional Commits: `feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `perf:` or `chore:`; an optional scope is allowed.
- Review changes locally and execute relevant tests/checks before opening a PR. Report exact outcomes and disclose failures; never claim success without evidence.
- Push completed commits only to the corresponding feature branch after verifying authentication, permissions and a safe relationship to approved remote history. Preserve local commits and report blockers rather than bypassing them.
- Create a Pull Request targeting `main`. Include summary, related requirements/issues, engineering decisions, tests/results and known limitations. Do not assume `--fill` alone supplies those sections.
- After creating the PR, STOP. Leave it unmerged and wait for human review. Do not continue repository work in that task after PR creation.

## Completion and reporting

A change is ready for review only when work is complete, relevant checks have run, local review is complete, focused commits exist, the branch is pushed and an unmerged PR targeting `main` exists. Local-only completion is publication-blocked.

The final report includes branch, commit hashes/messages, changed files, checks/results, push status, PR number/URL, merge status (`NOT MERGED`) and unresolved issues. Distinguish unverified remote state from confirmed absence of publication or a PR.

## Current Phase 2 Step 2.1 boundary

PR #1 was human-merged into approved main at `cc5ac6e9a5d4587378bae99d95ef93f6854bb972`. The owner's subsequent request authorizes only Step 2.1: actors, proposed roles/permissions, use cases, diagrams and analysis traceability/review. Preserve the approved Phase 1 catalogs and historical roadmap; their original phase/status statements describe the baseline at publication. See [current analysis evidence](docs/analysis/STEP_2_1_REVIEW.md).

Do not begin Step 2.2 automatically, implement backend APIs, select final architecture/framework/ORM/cache/provider, design a schema/ERD, or create migrations or Docker infrastructure. Do not introduce UI or municipal service workflows. Preserve requirement IDs and official sources. Distinguish mandatory, conditional, recommended and proposed requirements; do not invent instructor approval or domain-policy decisions. After opening the Step 2.1 PR, stop for human review; all mandatory Git rules above remain in force.

See [CONTRIBUTING.md](CONTRIBUTING.md) and [the documentation index](docs/README.md). Repository instructions are owner policy, not additional product requirements attributed to the assignment.
