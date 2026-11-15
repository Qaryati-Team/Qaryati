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

## E12 — Owner-authorized restricted Phase 3 design exception (2026-11-06)

**A later, explicit Project Owner decision revises the earlier Phase 2 sequencing restriction for a limited scope only.** See [E12 design authorization](docs/planning/PHASE_3_DESIGN_AUTHORIZATION.md) and the [Exit Review](docs/analysis/PHASE_2_EXIT_REVIEW.md). This exception becomes effective for repository tasks only when the authorization PR is **human-reviewed and human-merged**. It is not a Phase 2 Exit PASS or an authorization for code.

- **Allowed after merge:** Phase 3 **design documentation only** — compare architecture/technology candidates; prepare ADRs, module/dependency diagrams, logical/physical ERD **proposals**, REST/API/auth/audit contracts, synthetic design fixtures, provider interface proposals, test/performance plans and a proposed developer backlog. Do not treat candidate NestJS/TypeScript/PostgreSQL/TypeORM stack as team-approved unless separate actual approval is recorded.
- **Prohibited:** application code, backend scaffolding, migrations, running application infrastructure/Docker, real data import/redistribution/publication, issuing/using privileged access grants, exposing unclassified fields, production provider-specific commitments, and claiming unexecuted tests or signoffs.
- **Unresolved gate:** formal Phase 2 Exit stays NOT READY/FAIL; U01 real grant appointments/delegation, U02 field-level classification, U04 source-rights evidence or original fully evidenced bounded deferral, and U05 formal independent review/closure remain tracked. The owner accepted the assistant's AI audit for moving into design only; it is not a human reviewer signature.
- **Before implementation:** Record full formal Exit disposition and evidence, approve the actual architecture/stack/ERD/API design, and obtain separate implementation authorization. A design PR does not satisfy these requirements.
- **All mandatory Git/PR restrictions above still apply**, including branch from verified latest approved main and stop after opening an unmerged PR.

The historical Phase 2 boundary below describes the earlier default and remains controlling for all activity **outside this narrow owner exception**.

## E13 — Owner approval of M3 technical directions (2026-11-08)

The Project Owner **explicitly approved M3-D01–M3-D10 technical directions** in the project conversation. This owner decision is recorded in [E13 design approval](docs/planning/PHASE_3_M3_OWNER_TECHNICAL_APPROVAL_E13.md) and becomes effective as repository documentation **after the E13 PR is human-merged**. E13 selects **Modular Monolith, NestJS + TypeScript, PostgreSQL + TypeORM, opaque bearer + revocable server-side sessions, scoped access, append-only citation evidence, typed audit-target references, API-Dog, k6, and future single-API-plus-DB Docker direction**. External provider **selection alone** remains deferred pending source rights and host selection; this is **not** U04 rights approval or evidence-backed rights deferral.

- ADR-001/002/003 may be marked **ACCEPTED — TECHNICAL DIRECTION ONLY**, while detailed physical schema, credential provisioning, REST/OpenAPI, audit FK coverage, test evidence, actual reviewer decisions and full M3 gate remain under review.
- **NO EXPANSION OF E12:** This owner technical decision **does not authorize backend scaffolding, application code, tests/scripts, migrations, Docker infrastructure/deployment, real data import/publication, operational privileged access grants, unclassified field disclosure or provider-specific production commitments**.
- Formal Phase 2 Exit remains **NOT READY/FAIL**. U01/U02/U04/U05 and actual independent human review remain unresolved; final M3 acceptance and **separate implementation authorization** are still required before implementation.
- The mandatory Git/PR workflow, human-only merge and **stop all repository work after PR creation** remain binding.

## E14 — Restricted Phase 4 setup authorization (2026-11-12)

The Project Owner's [E14 setup direction](docs/planning/PHASE_4_SETUP_AUTHORIZATION_E14.md) permits a limited exception to E12/E13 implementation restrictions **only after this governance PR is human-reviewed and human-merged**. Until that merge, the current task is documentation only and stops after PR creation.

- After verified human merge, a **separate task** may scaffold NestJS/TypeScript, configure PostgreSQL/TypeORM connectivity without domain tables/migrations or automatic schema synchronization, add local Docker API+DB, environment validation, basic health under `/api/v1`, lint/format/build/test configuration, optional simple CI and onboarding documentation.
- The same restricted scope permits team responsibility planning and a few work-package issues using the existing seven capability boundaries and backlog. Actual names/assignments require verified identities. Broader business work stays blocked.
- E14 revises internal sequencing for setup only. Formal Phase 2 Exit stays **NOT READY / FAIL**, final M3 stays **REVIEW REQUIRED / NOT ACCEPTED**, and Issues #8/#23 remain open pending their real evidence. Checked issue tasks alone do not supply signatures, appointments or final decisions.
- No business features, real identity provisioning, credential/session issuance, operational grants, domain tables/migrations, real-data import/publication, unclassified disclosure, live providers or production deployment. Synthetic fixtures only. U01/U02/U04/U05 evidence and applicable design/owner approvals still govern dependent work.
- All mandatory Git/PR rules remain binding. Branch from latest verified approved main, publish only the task branch, create an unmerged PR and **stop immediately**.

## E15 — Owner-authorized restricted VIL-01 domain-core implementation exception (2026-11-13)

The Project Owner `@Ahmad501-ai` explicitly authorized the narrowly bounded [E15 VIL-01 Domain Core decision](docs/planning/PHASE_4_VIL01_DOMAIN_IMPLEMENTATION_EXCEPTION_E15.md) in the project conversation on November 13, 2026. The dedicated [E15 authorization PR](https://github.com/Qaryati-Team/Qaryati/pull/36) must satisfy the recorded review conditions and be human-merged before this exception has repository effect.

- **Permitted only after that merge, in a separate implementation task:** framework-independent TypeScript Domain Core for opaque supplied `VillageId`; evidence-honest typed Village names and roles; same-name disambiguation and explicitly unresolved identity context; distinct Unknown, Not Applicable and Not Verified geography meanings; administrative affiliation separate from geographic proximity; approved domain validation; and focused synthetic unit tests.
- **Still prohibited:** Population/POP-01, Historical Knowledge/Sources, REST controllers/endpoints/DTOs, NestJS or TypeORM integration, repositories, domain tables/migrations, authentication/sessions/grants, transactional audit implementation, unclassified publication, real-data import, live providers, frontend #32 and production deployment.
- Formal Phase 2 Exit remains **NOT READY / FAIL**; final M3 remains **NOT ACCEPTED / REVIEW REQUIRED**; U01/U02/U04/U05 and the direction-only limits of E13 remain unchanged. E15 is not an Exit PASS, full M3 acceptance, an operational permission or a publication-rights decision.
- E15 narrowly supersedes only the earlier prohibition on the specified VIL-01 Domain Core. It does not change secret protection, branch/PR policy, human-only review and merge, or any other mandatory Git workflow rule.
- After E15 becomes effective, the implementation task must first verify the human merge and safely create or update `feature/village-context` from the latest approved `main`. No application code is authorized by the unmerged governance PR.
- **E15-A1 — PR #36 only:** the Project Owner accepted personal responsibility for reviewing the actual three-file governance diff and waived a second independent human reviewer for PR #36. No independent review has occurred, and this is not approval by `Abdulrhman-Sawalmeh`. The waiver does not bypass GitHub protections, required approvals or rulesets; human merge and every other workflow rule remain mandatory. Independent human review remains required for every future implementation PR and every other governance PR.

## E17 — Equal-Admin standing feature implementation policy (proposed November 15, 2026)

**November 15, 2026 checkpoint: NOT EFFECTIVE — REQUIRED INDEPENDENT REVIEW MISSING.** PR #50 was merged by its author without recorded independent human review; merge alone did not activate E17. E17 records the explicit equal-team-admin development direction from connected repository administrator `@alaa452`, with all four GitHub permissions verified as **Admin**: `@alaa452`, `@Ahmad501-ai`, `@AmeerSawafta`, and `@Abdulrhman-Sawalmeh`. See the [complete E17 policy](docs/planning/PHASE_4_STANDING_FEATURE_IMPLEMENTATION_POLICY_E17.md) and [independent-review remediation packet](docs/planning/E17_INDEPENDENT_REVIEW_REMEDIATION.md). The packet and corrective adoption route are proposals pending independent human review and human merge; this status checkpoint is not evidence of their future outcome.

- **Activation:** after a qualified human team member other than the PR author reviews the E17 governance PR and an authorized human admin merges it into verified approved `main`. **No separate sole-Project-Owner signature or recurring per-feature code authorization is needed.** Do not claim this has happened before merge.
- **PR #50 remediation — PROPOSED:** the prospective corrective adoption route in [E17 §2.1](docs/planning/PHASE_4_STANDING_FEATURE_IMPLEMENTATION_POLICY_E17.md#21-pr-50-review-gap--proposed-prospective-corrective-adoption) requires another qualified human admin to review the original six-file E17 policy and the final corrective PR head, explicitly approve prospective adoption, and satisfy all review/protection requirements before a human merges that corrective PR. Its effective point would be that corrective merge, never the original PR #50 merge. Until every condition is verified, earlier permitted scopes remain controlling. Do not fabricate or backdate review, apply E15-A1, or treat an agent audit as the independent review. After verified activation, follow the standing scope below without another per-feature authorization.
- **Standing development permission after activation:** all four equal admins may work on **any existing assignment-aligned backend/frontend feature**, including #26–#29 and #31–#34, with local/synthetic/test data: application, domain, NestJS, React, TypeORM, safe development migrations, REST, security services, integration and tests. Owners in the team plan are coordination contacts, **not exclusive implementers or permission gatekeepers**.
- **Precedence:** E17, once effective, supersedes E12–E16's blanket *coding* restrictions for covered development. Old issue labels such as "BLOCKED FOR BUSINESS IMPLEMENTATION", "planning-only", missing Phase 2 Exit PASS / final M3 PASS or an unactivated E16 **are not independent reasons to refuse an otherwise eligible coding task**. Preserve their historical gate and evidence states truthfully.
- **Concrete engineering dependencies:** draft and test missing contracts as work; bring affected interfaces, F02/F03/F04/F05, exact D09 scopes, D11 audit/UnitOfWork, API/ERD and irreversible changes through normal technical acceptance **before merged/used dependent integration**, not separate permission to begin code. If unsafe integration cannot be completed, deliver a safe isolated slice and name the precise prerequisite.
- **Never conflate** GitHub Admin rights with Qaryati end-user permissions, actual U01 operational grants, U02 publication classification, U04 source rights, real account/credential provisioning or production deployment. Security gates and real user 401/403 outcomes remain mandatory; E17 authorizes local development, not unreviewed real operations.
- Every PR still requires honest validation, a different human reviewer and human-only merge, with agents stopping immediately after PR creation. Never override GitHub protections, auto-merge or fabricate approval.

## Current Phase 2 Step 2.3 boundary

PR #5 was human-merged at `2026-10-27T09:42:46Z`, producing verified main `153caee8f3b6fdc24f9e4f1b050995c8f6ac5e1a`. Step 2.3 records the owner's adopted [D01–D16 and QP/S23 refinements](docs/analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md), [acceptance specifications](docs/analysis/domain/STEP_2_3_POLICY_ACCEPTANCE_CASES.md) and [review/evidence](docs/analysis/domain/STEP_2_3_POLICY_REVIEW.md). Preserve original assignment catalogs/priorities and stable actor/role/use-case/domain IDs. Historical reviews and unselected policy alternatives remain evidence of earlier stages.

Apply canonical adopted domain semantics; do not reopen approved choices without a real contradiction. D14 separates independently authorized human grant approval from delegated assignment execution; actual appointments/grants/evidence remain U01. D15 defines human-authorized classification separately from retirement visibility; the [initial U02 inventory](docs/analysis/domain/FIELD_CLASSIFICATION_INVENTORY.md) is approved for review; actual classification authority and field-level evidence remain pending. D16 adopts former P01 for new/materially revised important non-population historical admission; U03 core policy is resolved, with implementation/formal review pending. U04 real-data rights and U05 named review/closure remain incomplete. OQ-016 domain/principal/access semantics are approved; authentication/security mechanisms remain Phase 3. SR01–SR05 are owner-approved conceptually; independent review is pending, and model decomposition/cardinalities are not blanket-approved. Policy approval and documentation merging do not issue actual permissions, execute specifications or complete Phase 2.

The current development boundary is Phase 2 policy documentation, consistency/validation and [Exit readiness review](docs/analysis/PHASE_2_EXIT_REVIEW.md). Do not begin Phase 3 automatically, choose architecture/framework/ORM/cache/provider, design schema/ERD/keys/indexes, implement APIs/migrations/Docker infrastructure or introduce UI/municipal workflows. Require recorded human Phase 2 Exit acceptance and separate authorization for later work. All mandatory Git/PR rules above remain in force, including stopping after PR creation. Repository governance is not an additional assignment product requirement.

See [CONTRIBUTING.md](CONTRIBUTING.md) and [the documentation index](docs/README.md). Repository instructions are owner policy, not additional product requirements attributed to the assignment.
