# Documentation index

This documentation captures Phase 1 of Qaryati: the course specification is translated into traceable requirements while unresolved choices remain explicit. No application code, architecture selection, database model or infrastructure has been created.

## Navigation

| Document | Purpose |
|---|---|
| [Scope baseline](requirements/SCOPE_BASELINE.md) | Objectives, boundaries, mandatory outcomes, deliverables and assumptions. |
| [Functional requirements](requirements/FUNCTIONAL_REQUIREMENTS.md) | FR-001 through FR-026, priorities, acceptance scenarios and dependencies. |
| [Non-functional requirements](requirements/NON_FUNCTIONAL_REQUIREMENTS.md) | NFR-001 through NFR-017, quality attributes and verification approaches. |
| [Business rules](requirements/BUSINESS_RULES.md) | BR-001 through BR-014, explicit domain rules and pending policy alternatives. |
| [Constraints](requirements/CONSTRAINTS.md) | CON-001 through CON-019, technical/process restrictions and final engineering deliverables. |
| [Traceability](requirements/REQUIREMENTS_TRACEABILITY.md) | Complete catalog matrix, page/section coverage ledger and official evaluation weights. |
| [Open questions](requirements/OPEN_QUESTIONS.md) | OQ-001 through OQ-021 and next steps; all decisions pending. |
| [Proposed roadmap](planning/PROJECT_ROADMAP.md) | Eight proposed phases through November 29, 2026 and delivery checkpoints. |
| [Agent policy](../AGENTS.md) | Mandatory owner instructions for future Codex sessions. |
| [Contributing](../CONTRIBUTING.md) | Branches, commits, PR review, documentation and future verification practices. |

## Source register

**Authoritative assignment:** `Qaryati  - 2026 Fall.pdf`, supplied by the user, six physical pages, title “Advanced Software Engineering - Course Project - Fall 2026”, Dr. Amjad AbuHassan. The provided copy is at `/home/alaa/Downloads/Qaryati  - 2026 Fall.pdf` on the originating workstation. This path is provenance information, not a portable repository dependency. The PDF is not redistributed in this baseline; future contributors need the supplied assignment copy.

**SHA-256:** `4cce9d12932412793a5c1905a915f9a01f2090e32083906dd17f0a5fa1a4b245`.

References such as `p. 2, Project scope §3` identify physical PDF page order, as the source has no printed page numbers. Headings and scope section numbers refer to the source. All six pages were text-extracted and visually inspected, including the evaluation table and deadline.

| Page | Source sections |
|---|---|
| 1 | Course/project identification; objectives and engineering discretion; Project scope §1: Village Identity, Names & Administrative Information. |
| 2 | Project scope §2: Geography & Location; §3: Population Records; §4: History, Heritage & Landmarks; §5: Agriculture, Local Economy & Community Information; External API Integration. |
| 3 | Data quality, provenance and change history; Application requirements; Software Engineering responsibility and internal decisions (first five bullets). |
| 4 | Internal decisions (remaining five bullets); Project planning and version control; Architecture & code quality. |
| 5 | REST API design; API Documentation; Performance & Load Testing (Mandatory); Documentation Requirements (first eight bullets). |
| 6 | Documentation Requirements continuation (minimum three ADRs and rationale); Evaluation Criteria; Final Notes; Deadline: 01/12/2026. |

**User request:** the supplied “Role: Senior Software Architect & Requirements Engineer” task. It establishes An-Najah National University context, intended GitHub repository, confirms December 1, 2026, specifies the documentation structure, English language, Conventional Commits, review workflow, roadmap phases and initial commit message. The later Mandatory Git & GitHub Workflow Policy and Phase 1 Audit Remediation request supersede the original bootstrap exception: agents must never commit/push directly to main or initialize it. These owner requirements are recorded in [AGENTS.md](../AGENTS.md), separately from PDF product requirements. The conversation-level AGENTS.md instructions also govern working/communication style.

## Interpretation and status policy

- Preserve `must`, `should`, `may`, `selected`, `where applicable`, and `when available` distinctions. Conditional mandatory capabilities do not require fabricated data for every village.
- `Must` is a required outcome; `Should` preserves a recommendation; `Could` marks an optional capability.
- Requiring the team to choose a policy does not mandate any candidate policy. All proposed numeric targets and domain validations require a recorded decision before adoption.
- `Ready for Design` means a clear extracted outcome; `Needs Clarification` means unresolved details; `Identified` records an optional capability. None means implemented, tested or stakeholder-approved.
- One source obligation may appear as a behavior, quality attribute, business invariant and technical constraint. Those complementary references are not four independent feature commitments.

## Repository verification and delivery

The original local baseline is commit `5a46eff` on `docs/requirements-baseline`, with origin `https://github.com/Qaryati-Team/Qaryati.git`. It is an independent root, not a verified clone or a branch proven to descend from approved remote main. The task explicitly authorizes continuing that existing Phase 1 branch for remediation. No branch is renamed and no main branch is created, populated, committed to or pushed by the agent.

Access was rechecked for remediation on October 26, 2026:

- GitHub connector repository metadata: HTTP 404 `Not Found`. This does not distinguish an absent repository from private/inaccessible content or insufficient connection permissions.
- Sandboxed `git ls-remote origin`: `Could not resolve host: github.com`.
- Network-enabled `GIT_TERMINAL_PROMPT=0 git ls-remote origin`: `could not read Username for 'https://github.com': terminal prompts disabled`.
- `gh auth status`: `You are not logged into any GitHub hosts.`

**A-02 remains blocked:** repository existence/access, approved main, branch ancestry, publication and PR state cannot be verified. Local commits are preserved. No push or PR creation is attempted while these checks are blocked; remote absence/emptiness is not inferred from authentication failures. No branch-protection configuration is claimed.

### Publication decision procedure

An authorized person first restores repository access and confirms the correct repository. The following are read-only inspection commands; they do not initialize or modify main:

```bash
git remote get-url origin
gh auth status
git ls-remote origin
git ls-remote origin refs/heads/main
```

Then follow the applicable case:

1. **Access still fails:** preserve local commits and report the exact error. Stop publication work.
2. **Access works but approved remote main is absent or approval is unconfirmed:** report that repository initialization/approval requires an authorized human decision. Do not create or populate main automatically, including for an empty remote.
3. **Approved main exists with related history:** verify the task branch's relationship to the latest approved main and any existing remote task branch without rewriting shared history. Run checks and review the diff. Publish completed commits only to the corresponding feature branch when the history checks pass.
4. **Approved main has unrelated history:** preserve the entire local Phase 1 branch. Safe migration options for a later authorized task are (a) a fresh clone, a dedicated branch explicitly based on the latest approved main, and application of reviewed documentation patches; or (b) that same verified base with carefully reviewed cherry-picks of the local documentation commits. Both retain the original local branch/commits. Review conflicts and any existing remote task branch; never overwrite files blindly, join unrelated roots, force-push, or rewrite shared history. Confirm the exact migration with the owner before performing it.

After a verified feature-branch push, create a PR targeting main with summary, related requirements/audit findings, engineering decisions, checks/results and limitations. The Phase 1 PR title is `docs: establish Qaryati Phase 1 requirements baseline`. **After PR creation, STOP.** The agent must not merge, squash-merge, rebase-merge, enable auto-merge or bypass branch protection/rulesets. Only an authorized human may merge after explicit approval.

This is a future procedure, not evidence that access, publication or review succeeded. See [AGENTS.md](../AGENTS.md) and [CONTRIBUTING.md](../CONTRIBUTING.md) for the mandatory workflow and reporting requirements.

## Quality review and limitations

Review checks cover all six PDF pages and section-level coverage, ID uniqueness, matrix completeness, defined cross-references, local Markdown links/anchors, mandatory versus conditional/recommended/proposed language, deadline/evaluation consistency, requested structure, absence of application artifacts and whitespace/staged-diff hygiene. Verification scripts and PDF renderings are temporary tooling outside the repository, not application code or extra deliverables. Actual command results are reported in the delivery message; verification guidance here is not a claim that future software was tested.

The baseline contains 26 functional requirements (23 Must, 2 Should, 1 Could), 17 quality entries, 14 business-rule entries, 19 constraint/process entries and 21 pending questions. The 76-row matrix includes all cataloged requirement/rule/constraint IDs. All assignment sections have an extraction mapping, including process and final deliverables.

Not verified: remote repository existence/access/emptiness; instructor acceptance of unresolved policies, equivalent tools or schedule; actual source dataset content/rights; team capacity; implementation behavior; tests; load results; deployment and final submission mechanics. No architecture, schema, code, infrastructure or later-phase completion is implied. Phase 2 may begin only after its documented entry gate is accepted by the authorized human. Restoring publication access remains an explicit prerequisite in the [roadmap](planning/PROJECT_ROADMAP.md); this remediation does not begin domain analysis.

## Phase 1 audit remediation

The original `5a46eff` baseline is preserved. Remediation is confined to documentation on the explicitly authorized existing Phase 1 branch. The original twelve files plus root AGENTS.md form a thirteen-file documentation/ignore set. No domain question is closed and no architecture, ORM, schema, provider or backend implementation is selected.

| Finding | Remediation and evidence | Current status |
|---|---|---|
| A-01: obsolete main workflow | Root [AGENTS.md](../AGENTS.md), [CONTRIBUTING.md](../CONTRIBUTING.md), constraints and publication guidance enforce protected main, approved-base branching, complete PR evidence, stop after PR creation and human-only merging. Obsolete direct-main commands are removed. | Resolved locally; human review pending. |
| A-02: publication and approved-main ancestry | Access rechecked; exact errors, preserved local history and safe migration alternatives recorded above and in OQ-021. No main branch or unrelated-history merge is created. | Blocked by authentication/access and unverified approved history. |
| A-03: combined acceptance criteria | [Functional requirements](requirements/FUNCTIONAL_REQUIREMENTS.md) now contain two English-availability scenarios, five independent query/list scenarios and two conflict/incompleteness scenarios, with explicit pending-policy dependencies. | Resolved locally; executing application acceptance tests remains future work. |
| A-04: overstated NFR mandate | All 17 [NFR entries](requirements/NON_FUNCTIONAL_REQUIREMENTS.md) have classifications. Mandatory boundaries/domain/dependency obligations remain; cohesion/coupling and avoidable-practice recommendations retain should wording. No stronger quality standard is silently adopted. | Resolved locally. |
| A-05: table rendering | Removed the blank line terminating the main [traceability table](requirements/REQUIREMENTS_TRACEABILITY.md). A table-enabled Markdown parser verifies 76 unique body rows, each with six cells. | Resolved locally. |
| A-06: decision governance and phase gates | All 21 [questions](requirements/OPEN_QUESTIONS.md) include unassigned owners pending team confirmation, proposed dates, closure evidence and gates. The [roadmap](planning/PROJECT_ROADMAP.md) separates reviewed/accepted requirements at entry from reviewed domain model/actors/use cases/policies at exit. | Governance resolved locally; owner assignments, decisions and gate acceptance remain pending. |

Automated local checks pass for stable catalog IDs and counts, unchanged FR descriptions/priorities, unchanged FR/NFR/business-rule source locators, unchanged business rules, defined references, local links/anchors, first-table rendering, acceptance-scenario structure, NFR classifications, decision-governance fields, workflow consistency, documentation-only files, preserved baseline ancestry and absence of a local main branch. PDF fingerprint comparison also passes. These checks do not prove application behavior, publication or stakeholder approval. Git whitespace and staged-diff review supplement them.

**Readiness recommendation:** local remediation is complete, with A-02 explicitly blocked. Phase 1 remains approved with conditions at the engineering-review level, not fully published or human-accepted. The Phase 2 Entry Gate has not passed. Restore access, verify approved history, publish the safe feature branch and obtain human review/acceptance before a later authorized Phase 2 task. Agents stop after creating the PR and never merge it.
