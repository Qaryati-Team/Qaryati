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

**User request:** the supplied “Role: Senior Software Architect & Requirements Engineer” task. It establishes An-Najah National University context, intended GitHub repository, confirms December 1, 2026, specifies the documentation structure, English language, Conventional Commits, review workflow, roadmap phases, commit message and conditional main publication. These are labeled user requirements rather than attributed to the PDF. The accompanying AGENTS.md instructions govern working/communication style, not product behavior.

## Interpretation and status policy

- Preserve `must`, `should`, `may`, `selected`, `where applicable`, and `when available` distinctions. Conditional mandatory capabilities do not require fabricated data for every village.
- `Must` is a required outcome; `Should` preserves a recommendation; `Could` marks an optional capability.
- Requiring the team to choose a policy does not mandate any candidate policy. All proposed numeric targets and domain validations require a recorded decision before adoption.
- `Ready for Design` means a clear extracted outcome; `Needs Clarification` means unresolved details; `Identified` records an optional capability. None means implemented, tested or stakeholder-approved.
- One source obligation may appear as a behavior, quality attribute, business invariant and technical constraint. Those complementary references are not four independent feature commitments.

## Repository verification and delivery

On October 26, 2026, the workspace root had no usable Git repository or existing project files. Its `.git` directory is an environment-managed read-only placeholder, so work was isolated in `/home/alaa/Qarayati_Project/Qaryati` without modifying that placeholder. A new **local** repository was initialized on `docs/requirements-baseline` with `origin` set to `https://github.com/Qaryati-Team/Qaryati.git`. It is not a clone and no shared history has been verified.

Observed access results:

- GitHub connector repository metadata and branches: HTTP 404 `Not Found`. This does not distinguish an absent repository from an inaccessible/private repository or insufficient installation scope.
- Sandboxed `git ls-remote`: `Could not resolve host: github.com`.
- Network-enabled `git ls-remote`: `could not read Username for 'https://github.com': No such device or address`.
- `gh auth status`: `You are not logged into any GitHub hosts.`

Therefore repository existence, permissions, remote refs and emptiness are **unverified**; no clone or push was attempted after those failures, no remote history was changed, and no branch-protection configuration is claimed. One focused local commit is requested: `docs: initialize Qaryati requirements baseline`. Inspect actual Git history for its final hash; this document does not embed a self-referential commit hash.

### After access is restored

First confirm the intended repository exists and is available to the chosen GitHub connection. In an interactive terminal with appropriate repository permissions:

```bash
cd /home/alaa/Qarayati_Project/Qaryati
gh auth login
gh auth setup-git
git remote get-url origin
git ls-remote origin
```

The origin URL must match the intended repository. An authentication/network failure is not evidence of emptiness. Do not push directly to main if any existing refs or work are found.

**Only after confirming the correct remote and empty output from a successful refs query**, this conditional sequence rechecks refs, renames the local branch and publishes the authorized first commit without force:

```bash
cd /home/alaa/Qarayati_Project/Qaryati
if remote_refs=$(git ls-remote origin); then
  if [ -z "$remote_refs" ]; then
    git branch -m main && git push -u origin main
  else
    echo 'Remote has existing refs. Stop: use a feature branch on verified history.'
  fi
fi
```

This is a manual recovery procedure, not an action already performed. A rejected push must be investigated; never retry with force. Confirm remote state again if another person initializes the repository concurrently.

**If the remote already has history**, preserve it by cloning into a new directory and applying this single documentation commit onto a feature branch. `git am` applies the patch to verified history; it does not merge unrelated roots and will stop on conflicting additions. Review and resolve any existing documentation conflicts deliberately before proceeding.

```bash
cd /home/alaa/Qarayati_Project/Qaryati
git format-patch --root --stdout HEAD > /tmp/qaryati-requirements.patch
cd /home/alaa/Qarayati_Project
git clone https://github.com/Qaryati-Team/Qaryati.git Qaryati-verified
cd Qaryati-verified
git switch -c docs/requirements-baseline
git am /tmp/qaryati-requirements.patch
git status --short --branch
git diff HEAD^ HEAD --check
```

Do not run the following until patch application succeeds and review is complete:

```bash
git push -u origin docs/requirements-baseline
gh pr create --base main --head docs/requirements-baseline --fill
```

The PR command assumes the verified main branch exists; if it does not, confirm the team's base-branch policy first. A remote with tags/other refs but no usable base also needs explicit reconciliation before publication. If a destination directory already exists, choose a fresh directory rather than overwriting it.

## Quality review and limitations

Review checks cover all six PDF pages and section-level coverage, ID uniqueness, matrix completeness, defined cross-references, local Markdown links/anchors, mandatory versus conditional/recommended/proposed language, deadline/evaluation consistency, requested structure, absence of application artifacts and whitespace/staged-diff hygiene. Verification scripts and PDF renderings are temporary tooling outside the repository, not application code or extra deliverables. Actual command results are reported in the delivery message; verification guidance here is not a claim that future software was tested.

The baseline contains 26 functional requirements (23 Must, 2 Should, 1 Could), 17 quality entries, 14 business-rule entries, 19 constraint/process entries and 21 pending questions. The 76-row matrix includes all cataloged requirement/rule/constraint IDs. All assignment sections have an extraction mapping, including process and final deliverables.

Not verified: remote repository existence/access/emptiness; instructor acceptance of unresolved policies, equivalent tools or schedule; actual source dataset content/rights; team capacity; implementation behavior; tests; load results; deployment and final submission mechanics. No architecture, schema, code, infrastructure or later-phase completion is implied. The next engineering step is to review/clarify the baseline, restore repository access, then authorize Phase 2 domain analysis.
