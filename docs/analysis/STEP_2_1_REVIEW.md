# Step 2.1 engineering review

**Assessment:** Ready for human review, with explicit domain-policy conditions before affected later work. Step 2.1 supplies an analysis foundation; it does not approve roles/permissions, complete Phase 2 or authorize Step 2.2.

**Self-assessed engineering quality:** **9/10**. Source qualifiers, goal-level coverage, permission boundaries and decision dependencies are explicit. The remaining limitation is that representative domain policies and permission grants require actual team decisions; this local review is not independent human approval or application verification.

## Authorization and baseline evidence

Before modifying files on October 26, 2026, the agent read root AGENTS.md and CONTRIBUTING.md, inspected the clean local tree/history/remotes, fetched origin and verified:

- [PR #1](https://github.com/Qaryati-Team/Qaryati/pull/1) was **merged**, with GitHub `merged_by.login = alaa452`, `merged_by.type = User`, and `merged_at = 2026-10-26T11:38:15Z`. This is the project owner's authenticated account used for the preceding publication. The agent did not merge it.
- Latest approved `origin/main` was `cc5ac6e9a5d4587378bae99d95ef93f6854bb972`, the recorded PR merge commit. All 13 Phase 1 files were present. Its tree matched the reviewed Phase 1 branch tip `fbd019961ae16bff8ca9103c5eca3abe6bb5cd92`.
- The owner subsequently requested only Step 2.1. A clean `docs/phase2-actors-usecases` branch was created from that approved `origin/main`, without changing main or deleting/rewriting existing branches.
- The original `docs/requirements-baseline` at `1b327bafb50393bc2f2835f30d41121defa2644b` preserves `5a46eff`, `f3bf1bd` and `1b327ba`. The Phase 1 publication branch remains preserved.

The original [roadmap](../planning/PROJECT_ROADMAP.md) and [open questions](../requirements/OPEN_QUESTIONS.md) are historical Phase 1 snapshots: their earlier publication/entry status is superseded by this evidence and limited owner authorization. Their domain-policy, ownership and closure requirements remain in force. No named decision owner, instructor agreement, domain acceptance or Phase 2 exit is inferred.

## Source review

All seven files under `docs/requirements/` and the roadmap were consulted. The authoritative six-page `Qaryati  - 2026 Fall.pdf` was accessible and consulted alongside the approved baseline. SHA-256: `4cce9d12932412793a5c1905a915f9a01f2090e32083906dd17f0a5fa1a4b245`. The [source register](../README.md#source-register) retains edition/page provenance; the assignment PDF is not copied into the repository.

| Source location | Analysis consequence |
|---|---|
| PDF p. 1, Project scope §1 | Structured identity, conditional English/variants/origin, affiliation and independent discovery controls; no name-only uniqueness assumption. |
| PDF p. 2, scope §§2–5 | Geographic context, population history/retrieval, overview/selected events, applicable heritage and supporting economy/facilities. FR-009 optional; FR-011/FR-018 recommended; no data quota or municipal workflows. |
| PDF p. 2, External API Integration | UC-009 plus external actor/trust/failure concerns; useful integration mandatory, provider/trigger contract unselected. |
| PDF p. 3, Data quality, provenance and change history | Source/origin capability, define create/edit/verify/remove authority, important actor/time auditability, explicit conflict/incomplete strategy. Separate verification queue, source catalog CRUD, delete API and audit API are not mandated. |
| PDF pp. 3–5, Application/internal engineering/REST | Authentication, authorization, validation/errors and future engineering obligations; no architecture, schema, API route/schema or framework selection in this step. |
| PDF pp. 4–6, Git/performance/documentation | Apply branch/PR policy; preserve both later load scenarios, all required metrics, measured improvement, final documentation and at least three ADRs. Analysis diagrams do not replace future architecture/ERD artifacts. |

## Deliverables and scope

| Deliverable | Result |
|---|---|
| [Actors and roles](ACTORS_AND_ROLES.md) | 5 actors; 3 candidate authorization roles; consumer access profile is not a prescribed role; provider is external software. Proposed 14-operation permission matrix distinguishes P(A), P(D), P(?) and approved A/D notation, with every grant still pending. |
| [Use cases](USE_CASES.md) | 15 unique goal-level cases with preconditions, success/alternative/error flows, postconditions, authority, rules and open decisions. Required outcomes distinguished from candidate interactions. |
| [Core diagram](diagrams/CORE_USE_CASE_DIAGRAM.puml) | UC-001–UC-010; consumer/contributor/provider responsibilities and explicit Qaryati boundary. |
| [Administrative/verification diagram](diagrams/ADMIN_VERIFICATION_USE_CASE_DIAGRAM.puml) | UC-010 shared plus UC-011–UC-015. Separate view is justified by conditional policy interactions and avoids crowding the core diagram. No include/extend or role inheritance is asserted. |
| [Analysis traceability](ANALYSIS_TRACEABILITY.md) | 26 FR rows, reverse check of all 15 UCs, quality/constraint treatment and individual review of all 21 OQs. Empty direct BR associations are explained rather than invented. |
| Current entry points | Root README, docs index and AGENTS current-step boundary identify this limited authorization. Mandatory Git policy and CONTRIBUTING remain consistent. Approved requirements and roadmap are unchanged. |

## Ten-point local engineering review

| Check | Evidence / assessment |
|---|---|
| 1. Actor justification | ACT-001/ACT-002 derive from retrieval/content capabilities; ACT-003 from verification-authority definition; ACT-004 is optional operational access maintenance; ACT-005 from FR-020. No database/logger/internal module actor. |
| 2. Minimal role overlap | Contributor, conditional verifier and limited access maintainer separate content, verification and assignment responsibilities. No super-admin/Reader/Public role is presumed; combining responsibilities requires an actual decision. |
| 3. Major mandatory capabilities | All 23 Must FRs mapped; 2 Should and 1 Could separately retained. Source attachment and conflict handling can occur inside existing goals rather than requiring new subsystems. |
| 4. Conditions and outcomes | Reads do not modify domain data; protected writes require agreed authority. Important changes preserve who/when. Rejected writes do not apply the requested change; successful conflict handling can explicitly reject a write. Unknown English names are not fabricated and population is not one permanent total. |
| 5. Authorization | Proposed matrix covers reads, creation/edits by content type, population, history, sources, verify/conflicts/remove, audit reading and access administration. Per-type/scoped refinements, publicness and accepted allow/deny fixtures remain required. |
| 6. Diagram consistency | Both diagrams use the same IDs/names/responsibilities as text. UC-010 is deliberately shared; all 15 unique cases appear across the views. Conditional associations are labeled or explained; no unjustified include/extend. |
| 7. Traceability | FR-to-actor/UC/BR primary matrix and reverse goal check; integration/authentication/error topics do not receive fake domain rules. Original 76-row matrix and 97 catalog IDs remain intact. |
| 8. Decisions visible | Every original OQ reviewed. Original owners remain unassigned, dates proposed and closure evidence required. Merge/access evidence updates the technical prerequisite without inventing accepted domain policies. |
| 9. Scope control | Candidate verification/removal/access interactions are not mandatory workflows/endpoints. No public registration/recovery, source CRUD, bulk import, scheduled refresh, UI or municipal service expansion. |
| 10. Phase separation | No Step 2.2 domain model, ERD, tables/keys, implementation, infrastructure, framework, architecture or provider choice. Later requirements remain tracked without being implemented. |

## Reproducible documentation validation

Validation results are recorded after local execution below; checks concern documentation, not application behavior. Temporary scripts, downloaded validation tooling and render outputs are kept outside the repository in `/tmp/qaryati-step2-validation/`.

<!-- VALIDATION_RESULTS -->
| Executed check | Result |
|---|---|
| Approved baseline preservation | PASS: all 7 requirement files and the roadmap are byte-identical to approved main; CONTRIBUTING and .gitignore are also unchanged. All 97 catalog IDs remain: 26 FR, 17 NFR, 14 BR, 19 CON, 21 OQ. Original matrix renders 76 unique six-cell body rows. |
| Analysis structure and coverage | PASS: 5 unique actors, 3 candidate roles, 15 unique use cases with required fields/main flows, 26 correctly prioritized FR mappings, 15 reverse mappings and all 21 OQ review rows. All referenced IDs are defined. |
| Permission status | PASS: all 56 cells across 14 operations use pending notation; no suggested grant is presented as accepted policy. |
| Markdown parsing and links | PASS: table-enabled Markdown parsing/rendering across all Markdown documents; 19 rectangular tables and 88 local links/anchors checked. |
| PlantUML syntax | PASS: both `.puml` files pass `-checkonly`, exit 0. |
| PlantUML rendering and inspection | PASS: both diagrams render to PNG with headless Java/Smetana, exit 0; visually inspected. All 15 unique UC IDs, external actors and expected actor associations match the text. UC-010 appears in both views intentionally. |
| History, scope and workflow | PASS: original baseline/publication refs and original three commits preserved; approved-main ancestry verified. Exactly 9 intended Markdown/PlantUML files differ from base; mandatory Git-policy text before the current-step boundary is unchanged. No application or premature design artifact is introduced. |
| Source and whitespace | PASS: PDF fingerprint matches; unstaged/staged whitespace checks report no errors. Complete content diff locally reviewed before publication. |

**Tooling issues disclosed:** An initial version probe without headless Java failed because no X11 display was reachable. The headless version probe identified PlantUML 1.2026.9 but exited 16 because its default Graphviz executable was absent. Diagram validation/rendering explicitly uses Smetana and passed; no Graphviz rendering is claimed. The first temporary validator also falsely matched `skinparam packageStyle rectangle` as the system boundary; the check was corrected to match the boundary declaration, then the full validator passed. No unresolved documentation-validation failure remains.
<!-- END_VALIDATION_RESULTS -->

PlantUML uses its in-process Smetana layout because a PlantUML executable and Graphviz were absent. Official release `v1.2026.9`'s `plantuml.jar` was downloaded temporarily from the PlantUML GitHub release. Its SHA-256 matched the release asset digest: `aa4a1d06f8911c4b842beff4828dd955be431692b631a312d04c0e9fab9581de`. It is validation tooling only, not a project dependency or architectural selection.

Representative commands (run from the repository; temporary paths are local tooling):

```bash
java -Djava.awt.headless=true -jar /tmp/qaryati-step2-validation/plantuml.jar -checkonly docs/analysis/diagrams/CORE_USE_CASE_DIAGRAM.puml docs/analysis/diagrams/ADMIN_VERIFICATION_USE_CASE_DIAGRAM.puml
java -Djava.awt.headless=true -jar /tmp/qaryati-step2-validation/plantuml.jar -tpng -o /tmp/qaryati-step2-validation/rendered docs/analysis/diagrams/CORE_USE_CASE_DIAGRAM.puml docs/analysis/diagrams/ADMIN_VERIFICATION_USE_CASE_DIAGRAM.puml
python /tmp/qaryati-step2-validation/validate_docs.py
git diff --check
git diff --cached --check
```

Rendered Markdown tables were structurally checked with a table-enabled Markdown parser. PNG diagram renderings were visually inspected for legibility, visible system boundaries, actor separation and readable goal labels. No application, load, integration or security tests are claimed; there is no application code. Remote push/PR outcomes belong to the publication report and GitHub metadata, not an invented URL in this pre-publication review.

## Step 2.2 readiness and remaining conditions

**READY WITH CONDITIONS FOR HUMAN REVIEW.** The actor/use-case foundation is suitable input to a later authorized domain-modeling task. Step 2.2 has not begun, and Phase 2's exit gate has not passed.

Before proceeding:

1. A human reviews this Step 2.1 PR and explicitly authorizes Step 2.2. Do not treat successful local checks or this self-assessment as approval; any merge remains human-only.
2. Confirm the actor responsibility split and review the proposed operation/information-type matrix. Decide public/protected read scope, verification meaning/separation, assignment authority and audit viewers, or explicitly record the impact/owner of deferred portions (OQ-006/OQ-007/OQ-016). No proposed grant is in effect today.
3. Confirm named owners or explicitly accept the unassigned-owner plan for foundational OQ-001–OQ-011 and actor/access OQ-016. Retain original dated closure-evidence requirements; update the register through a reviewed later decision record, not silent closure.
4. In Step 2.2, investigate identity/name distinctions, historical population precision/conflicts, importance/source semantics, unknowns, geographic meaning, selected content and removal/audit retention with representative cases. Record accepted decisions or explicitly reviewed deferrals before affected design work and the Phase 2 exit gate.
5. Keep provider/retry/cache, detailed security/API, architecture/persistence, tooling, load execution and deployment decisions in their documented later gates. OQ-012–OQ-020 do not all need closure to begin domain analysis; OQ-021's verified merge evidence does not close those questions.

The remaining issues are pending human decisions and later contract detail, not authorization to add features or start implementation. After the Step 2.1 PR is opened, the agent stops, leaves it **NOT MERGED**, and waits for human review.
