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

## Current Phase 2 Step 2.3 boundary

PR #5 was human-merged at `2026-10-27T09:42:46Z`, producing verified main `153caee8f3b6fdc24f9e4f1b050995c8f6ac5e1a`. Step 2.3 records the owner's adopted [D01–D16 and QP/S23 refinements](docs/analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md), [acceptance specifications](docs/analysis/domain/STEP_2_3_POLICY_ACCEPTANCE_CASES.md) and [review/evidence](docs/analysis/domain/STEP_2_3_POLICY_REVIEW.md). Preserve original assignment catalogs/priorities and stable actor/role/use-case/domain IDs. Historical reviews and unselected policy alternatives remain evidence of earlier stages.

Apply canonical adopted domain semantics; do not reopen approved choices without a real contradiction. D14 separates independently authorized human grant approval from delegated assignment execution; actual appointments/grants/evidence remain U01. D15 defines human-authorized classification separately from retirement visibility; the [initial U02 inventory](docs/analysis/domain/FIELD_CLASSIFICATION_INVENTORY.md) is approved for review; actual classification authority and field-level evidence remain pending. D16 adopts former P01 for new/materially revised important non-population historical admission; U03 core policy is resolved, with implementation/formal review pending. U04 real-data rights and U05 named review/closure remain incomplete. OQ-016 domain/principal/access semantics are approved; authentication/security mechanisms remain Phase 3. SR01–SR05 are owner-approved conceptually; independent review is pending, and model decomposition/cardinalities are not blanket-approved. Policy approval and documentation merging do not issue actual permissions, execute specifications or complete Phase 2.

The current development boundary is Phase 2 policy documentation, consistency/validation and [Exit readiness review](docs/analysis/PHASE_2_EXIT_REVIEW.md). Do not begin Phase 3 automatically, choose architecture/framework/ORM/cache/provider, design schema/ERD/keys/indexes, implement APIs/migrations/Docker infrastructure or introduce UI/municipal workflows. Require recorded human Phase 2 Exit acceptance and separate authorization for later work. All mandatory Git/PR rules above remain in force, including stopping after PR creation. Repository governance is not an additional assignment product requirement.

See [CONTRIBUTING.md](CONTRIBUTING.md) and [the documentation index](docs/README.md). Repository instructions are owner policy, not additional product requirements attributed to the assignment.
