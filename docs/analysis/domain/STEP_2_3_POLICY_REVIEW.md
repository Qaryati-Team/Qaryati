# Step 2.3 — Policy documentation review

## Scope and verified baseline

This review covers documentation implementation of the owner-approved Step 2.3 policies and FIX-01–FIX-06, with the subsequent D14–D16 closure follow-up. The focused [Phase 2 Exit review](../PHASE_2_EXIT_REVIEW.md) owns the current gate assessment and closure ledger. It records a local engineering review, not an independent team approval, implemented application behavior or permission assignment. No Phase 3 design or implementation is performed.

**Historical PR #4 implementation baseline:** Verified remote main before branching: `3760d1962eb3979f7338ccb9dfb9e7ab366f9f0a`. [PR #3](https://github.com/Qaryati-Team/Qaryati/pull/3) was human-merged by `alaa452` at `2026-10-26T16:38:20Z`; its source head was `770a7dda471efcd55acc4e510627350595505481`. The initial local working tree was clean and its tree matched that approved merge. A dedicated `docs/phase2-domain-policies` branch starts from the fetched approved main. Existing branches/commits are preserved. The merge establishes the documentation baseline, not acceptance of every former proposal.

Policy authority is the project owner's explicit Step 2.3 requests and final implementation request. October 27, 2026 (Asia/Gaza) is this documentation recording date. Original approval timestamps, named decision owners and other team reviewers were not supplied and are not invented. Previously drafted material was reconstructed from retained working context, the explicit approved rules and verified repository files; no unavailable full draft is claimed to have been read verbatim.

## Reviewed materials and method

Read the [FR catalog](../../requirements/FUNCTIONAL_REQUIREMENTS.md), [NFR catalog](../../requirements/NON_FUNCTIONAL_REQUIREMENTS.md), [business rules](../../requirements/BUSINESS_RULES.md), [constraints](../../requirements/CONSTRAINTS.md), [question register](../../requirements/OPEN_QUESTIONS.md), [source/extraction traceability](../../requirements/REQUIREMENTS_TRACEABILITY.md), [roadmap](../../planning/PROJECT_ROADMAP.md), [actors](../ACTORS_AND_ROLES.md), [use cases](../USE_CASES.md), [analysis traceability](../ANALYSIS_TRACEABILITY.md), [domain model](DOMAIN_MODEL.md), [relationships](DOMAIN_RELATIONSHIPS.md), [glossary](DOMAIN_GLOSSARY.md), [historical alternatives](DOMAIN_POLICY_PROPOSALS.md), [domain traceability](DOMAIN_TRACEABILITY.md), [domain UML](diagrams/DOMAIN_MODEL.puml), [administrative UML](../diagrams/ADMIN_VERIFICATION_USE_CASE_DIAGRAM.puml), [core UML](../diagrams/CORE_USE_CASE_DIAGRAM.puml), [historical Step 2.2 review](STEP_2_2_REVIEW.md), [documentation index](../../README.md), [root overview](../../../README.md), [agent policy](../../../AGENTS.md) and [contribution rules](../../../CONTRIBUTING.md).

The official six-page assignment is identified by its existing [source register and fingerprint](../../README.md#source-register). This task preserves the extracted source catalogs byte-for-byte and verifies the supplied PDF fingerprint; it does not claim a new independent six-page visual audit. Review compares current owner policy against those source classifications, stable IDs, actual changed text, UML semantics and the complete branch diff. Automated documentation checks supplement, not replace, that comparison.

## D14–D16 follow-up baseline and authority

[PR #4](https://github.com/Qaryati-Team/Qaryati/pull/4) was human-merged by `alaa452` at `2026-10-27T08:19:35Z`, producing main `cfb6e303126775e05d963f32ae5091be0c228ed2`. Authenticated GitHub inspection confirmed it remains latest approved main; its tree matches the prior Step 2.3 source commit `708f4edd2661f17a36f13233f82b85ddae79c660`. The clean new `docs/phase2-policy-closure` branch starts from that fetched approved baseline; earlier branches/commits are preserved. PR #4 metadata has no submitted reviews or check runs; its human merge is not named policy-review/Exit acceptance evidence for every decision.

The owner explicitly approves D14–D16 and continued S23-F06/F07 processes in **“Qaryati — Phase 2 Final Policy Closure & Exit Readiness.”** This is a new authority reference, not an invented approval timestamp or appointment. D01–D13/QP/S23 policies remain; U03 source admission is now resolved semantically. U01/U02 actual operational evidence, U04 real sources/rights and U05 named review/acceptance remain incomplete. Four additional specifications supplement existing cases without renumbering them; no matrix cells, UML sources, concepts, relationships or cardinalities are changed.

## Decision and permission consistency

[D01–D16](STEP_2_3_DOMAIN_POLICY_DECISIONS.md) are adopted owner policy. D14 separates independently authorized human grant approval from delegated assignment execution; actual appointments/recipient/scope/evidence remain U01. D15 adopts public/protected treatment separately from retirement visibility; actual human authority, field inventory and disclosure evidence remain U02. D16 adopts former P01: reject unsupported new/materially revised important non-population historical admission, preserve existing accepted content and D08 exceptions. D09/D11/D10 refine D05/D06/D04; D08 refines D03 and complements D07; D13 supplies trusted principal meaning. No approved refinement is treated as contradictory duplication. FR-011/FR-018 remain Should; FR-009 remains Could. D08's stricter team count/admission policy is not attributed to the instructor.

The sole canonical matrix contains **14 operations × 4 profiles = 56 cells**: 12 R, 5 W, 1 V, 1 S, 1 T_C, 3 G, 25 D, 8 N. Three roles are distinct from the Consumer profile and five actor responsibilities. T_C needs an additional contributor-scoped grant; Verifier/Maintainer profiles alone do not qualify. G needs independently authorized recipient/evidence/field scope and is not a grant to all three profiles. No actual recipient or issuer is fabricated. Public R is identical across profiles and excludes protected/retired content.

There is no role hierarchy or global write power. Independent verification denies the same trusted principal's authored/materially modified claim despite overlapping assignments. Material changes do not inherit verification; source changes can be material. No broader organization-wide separation rule is adopted. UC-012 host handling and the FR-020 useful host integration remain supported despite standalone N cells.

## Traceability assessment

The original 26 FR / 17 NFR / 14 BR / 19 CON catalogs and 76-row extraction matrix remain unchanged. Current policy refinements link existing OQ/DP/DC/DR/DI/UC IDs to D/QP/S23 decisions and PA specifications; no artificial entity is invented for API mechanisms. All 15 UCs, 14 DCs, 16 DRs and 13 DIs remain. Conceptual multiplicities/decomposition still require structural review; adopting assessment meaning does not select a stored verification entity.

There are **37 PA scenarios and 56 enumerated PM specifications**, all **NOT EXECUTED — SPECIFICATION ONLY**. These support future tests, not exhaustive requirement validation or application coverage. Source/risk admission, self-verification, default deny, protected reading, correction, unknown data, retirement and principal attribution are explicit. Former P01 is adopted as D16. PA-19 now specifies rejection of unsupported important new/substantive historical admission; PA-34–PA-37 cover newly distinct grant, disclosure, adequate-origin and no-cleanup behavior. Provider, API, transaction, security and load behavior require later design/implementation and their own checks.

## Findings, remediation and final corrections

| Item | Documentation result | Evidence / remaining limit |
|---|---|---|
| QP-01 | Complete canonical matrix and 56 per-cell specifications. | T_C/G guards; U01 actual authority pending. |
| QP-02 | Explicit population/provenance admission. | PA-04–PA-10; FR-011 unchanged. |
| QP-03 | Independent meaning/version-bound lightweight assessment. | PA-17–PA-20/PA-31; mechanism deferred. |
| QP-04 | Controlled retirement, bounded audit, separate deletion boundary. | PA-16/PA-21–PA-23/PA-33. |
| QP-05 | Semantic duplicate/corroboration/competition/correction distinction. | PA-05/PA-11–PA-13; physical uniqueness deferred. |
| QP-06 | Explicit absence and evidence-based geography/name minimum. | PA-24–PA-26/PA-30. |
| QP-07 | Representative source/rights process documented. | S23-F06 actual evidence incomplete. |
| QP-08 | Decision authority, traceability and truthful closure documented. | S23-F07 actual owners/review evidence incomplete. |
| S23-F01 | Public eligibility versus protected information clarified. | U02 precise fields/publication authority pending. |
| S23-F02 | Missing count/new-village current name rejection adopted. | PA-10/PA-30; English absence differs. |
| S23-F03 | Meaningful observation equivalence clarified. | PA-05/PA-11–PA-13. |
| S23-F04 | Materiality and assessment applicability clarified. | PA-17–PA-20/PA-31. |
| S23-F05 | Retired access and exceptional deletion clarified. | PA-21–PA-23/PA-33. |
| S23-F06 | Follow-up process approved and recorded below. | No real inventory/rights review completed. |
| S23-F07 | Governance process approved and recorded below. | No named appointments or formal acceptance invented. |
| FIX-01 | Known-date/unknown-source acceptance is definite when other applicable guards pass. | Decision admission table, UC-006/UC-012 and PA-07 agree; unknown-date acceptance remains conditional on sufficient evidence. |
| FIX-02 | Overview/index/AGENTS describe durable current Phase 2 status and boundary. | No obsolete response-only/no-modification instruction is promoted to project policy; Phase 2 is not declared complete. |
| FIX-03 | Repository links are relative to each file. | Local links/anchors validated; original workstation path removed from source-register prose. |
| FIX-04 | OQ-001–OQ-011 and OQ-016 have precise partial dispositions. | Original context, evidence, IDs, deadlines and gates retained. |
| FIX-05 | Targeted section/guard edits; one canonical policy matrix. | Concepts/relationships/UCs retained; only semantically obsolete UML labels/associations adjusted. |
| FIX-06 | OQ-016 domain/principal/access policy approved; security mechanisms Phase 3. | Roadmap/index/question/deferred register agree; other questions keep original gates. |

The Step 2.2 S22-A01–S22-A03 corrections remain: target DR-011/DR-012/DR-013/DR-016 separated from actor DR-014/DR-015; DI-011 limited to optional elevation/area; no permanent-total prohibition modeled as a population attribute. Historical Step 2.1/2.2 reviews and Phase 1 findings are preserved as dated evidence, not rewritten to claim later acceptance.

## S23-F06 — Representative data and rights follow-up

**Approved process; actual evidence incomplete.** Proposed responsibility: a content/provenance steward, actual person **unassigned pending human confirmation**. This is a work responsibility, not a fourth product role. A human reviewer of source suitability/rights is also unassigned.

Candidate evidence categories: population counts/estimates/projections and their definitions/periods; current/historical names and naming origin; geographic/administrative context; significant history; applicable heritage/landmarks; selected facilities/economy. This is a representative selection plan, not a quota or an obligation to populate every example for every village.

The source inventory must record: (1) candidate/source identity and title; (2) author/publisher/origin; (3) source location/URL/locator; (4) village/claim category and claim scope; (5) reference date/precision and population definition when applicable; (6) available claim-level citation; (7) license/permission/usage basis; (8) actual rights evidence reference and review date; (9) required attribution; (10) uncertainties/conflicts/privacy limits; (11) proposed use/import dependency; (12) actual named reviewer and disposition; (13) acceptance/deferral rationale and follow-up owner. Unknown values remain unknown; a public URL alone proves no redistribution right.

Acceptance requires a feasible representative sample with traceable claim context, explicit known/unknown/conflicting cases, recorded usage and attribution basis suitable for intended use, uncertainty handling and actual human review. Do not label synthetic fixtures as real-source evidence or treat documented processes as permission. No real dataset is imported or approved by this package.

**Bounded deferral:** If actual review cannot finish at Phase 2 Exit, the authorized human must record what is missing, why deferral is safe for the unaffected work, an actual owner, evidence to obtain, a revisit deadline/gate and prohibited dependent actions. Revisit before Phase 3 source-specific design commitments and before any real import. No import proceeds without its reviewed provenance/rights disposition. Such a deferral has **not been accepted** merely by this document.

## S23-F07 — Governance and formal closure follow-up

**Approved process; actual assignments/review incomplete.** Proposed responsibility: requirements/domain decision steward, actual person unassigned. Decision authority: project owner for adopted domain policy; instructor agreement remains necessary only where required by assignment/tool/submission questions. Actual team reviewers and named accountable owners remain unassigned. Do not equate the CLI account, commit author or PR merger with all decision-owner/reviewer roles.

For each decision/question record: actual accountable person; decision authority; real reviewer(s); source request/evidence reference; actual decision date if known; rationale; affected requirements/cases; current review status; dependencies; closure criterion and acceptance evidence. Where an original timestamp is unavailable, explicitly record that limitation and any later confirmation date as a separate fact. Do not substitute this recording date or PR merge time for the original approval date.

Closure process: nominate/confirm actual owners and reviewers; attach retrievable policy authority; review applicable PA/PM and real-source examples; complete the remaining U01/U02/U04/U05 evidence and U03 implementation/formal review records, or explicitly accept bounded deferrals where appropriate; synchronize remaining references; record review/acceptance outcome; assess the original gate and close only supported questions. Owner policy approval and documentation implementation can coexist with **Partially Resolved — Formal Closure Pending**. No deadline, agent self-review or merged documentation automatically closes OQs or Phase 2.

## Remaining issues U01–U05

| ID | Actual status | Human action / dependency |
|---|---|---|
| U01 | D14 authority-separation policy approved; actual approver/executor appointments, grant recipients/scopes and approval/assignment evidence location remain absent. | Appoint actual authority and delegated executors; record trustworthy approval/assignment evidence before affected use. Provisioning/revocation mechanics remain Phase 3. |
| U02 | D15 public/protected classification and separate retirement visibility approved; concrete inventory, actual human classification authority and accepted borderline/disclosure evidence absent. | Complete field review/authority evidence before affected exposure; unknown fields remain non-public. |
| U03 | **Core Domain Policy Resolved — Implementation and Formal Review Pending:** former P01 adopted as D16. | Review/implement new/materially revised important historical origin cases in the appropriate phase; no automatic legacy cleanup, academic-only evidence restriction or change to D08 population exceptions. No further option selection is pending. |
| U04 | Real sample/provenance/rights inventory and review absent. | Execute S23-F06 or explicitly review bounded deferral; block dependent real import. |
| U05 | Named owners/reviewers, evidence references and formal closure absent. | Execute S23-F07 and record actual gate acceptance; no fabricated names/dates. |

## Phase 2 Exit Gate assessment

**NOT DEMONSTRATED — required human acceptance and evidence remain pending.** Core policies D01–D16 and S23-F01–F05 are approved, and their documentation is implemented. This does not supply review acceptance for the domain model, actors/use cases, unresolved structural assumptions, actual permissions/field classifications or real-source evidence. U01/U02/U04/U05 actual evidence, U03 formal review and structural/model review need closure or explicitly accepted bounded deferral where appropriate consistent with the [roadmap gate](../../planning/PROJECT_ROADMAP.md#phase-2-exit-gate). A future reviewer must assess which unresolved foundations block affected design; this review cannot approve its own deferrals.

OQ-001–OQ-011 and the domain/principal/access part of OQ-016 are partially resolved by adopted policy. OQ-016 authentication protocol/framework/tokens/sessions/provisioning/security configuration remain Phase 3 decisions. Other questions retain their actual schedules: Phase 3 design, Phase 4 setup, Phase 7 performance readiness, Phase 8 deployment, or early submission clarification as applicable. No blanket demand closes all later questions at Phase 2 Exit, and no blanket deferral ignores approved OQ-016 semantics.

No architecture, database schema, ERD, keys/indexes, ORM choice, auth protocol, provider, API contract, transaction mechanism, performance optimization or deployment implementation is selected. At least three future substantive ADRs, both mandatory load scenarios and measured improvement evidence remain required. This policy register is not a substitute for them.

## Actual validation and evidence limitations

**Historical validation for the PR #4 implementation**, executed on October 27, 2026 (counts below describe that merged tree; current follow-up validation is recorded in the Phase 2 Exit review):

- Python/Markdown-It structural, table/link/anchor, ID, policy-matrix, preservation, scope and Git-ancestry checks: **PASS**. All 25 Markdown files, 44 tables and 211 local links/anchors were checked. Catalog counts, 76 original trace rows, 13 decisions, 33 PA scenarios, 56 PM specifications and the exact 14×4 permission matrix match the expected baseline/owner target.
- Fingerprint comparisons: **PASS** for the six original scope/requirement/rule/constraint/trace catalogs, CONTRIBUTING.md, both historical Step 2.1/2.2 reviews, unchanged core UML and .gitignore. Original question context/governance fields, UC business goals and FR/BR references, 14 DCs, 16 DRs, 13 DIs, domain UML structural edges/multiplicities and mandatory AGENTS workflow text are preserved. The supplied assignment SHA-256 matches the source register.
- PlantUML 1.2026.9 `-checkonly` on all three source files: **PASS**, exit 0. PNG rendering of the two changed sources produced four views, exit 0; all four were visually inspected. Labels are readable and the diagrams preserve the approved semantic boundary. Some crossing lines remain in the compact conceptual/administrative layouts; no decorative layout rewrite was made. A concurrent JVM emitted a non-fatal temporary performance-data lock warning; rendering completed successfully.
- Complete local diff and documentation-scope review plus `git diff --check`: **PASS**. No application/Phase 3 artifacts or generated images are added. An initial link check caught an existing contribution-guide anchor affected by a renamed index heading; the original heading/anchor was restored and the final link check passes. Historical temporary-tool command paths in the unchanged Step 2.1 review are preserved as execution evidence, not machine-specific Markdown links; active documentation contains no workstation-specific path.

Validation uses temporary tooling outside the repository, including Python 3 with Markdown-It and the existing PlantUML jar. Portable Git/diagram checks are `git diff --check` and `java -Djava.awt.headless=true -jar "$PLANTUML_JAR" -checkonly` followed by the three repository-relative UML source paths. Render output is kept outside the repository. The Python checks inspect Markdown token/table structure and links, compare catalogs and question fields to the approved Git base, and compare every PM cell against the owner-specified matrix; they are documentation checks, not a product test suite.

Behavioral PA/PM cases remain **NOT EXECUTED — SPECIFICATION ONLY**. No application tests, load tests, real-data import, usage-rights approval, stakeholder approval or Phase 3 work is claimed.

The final delivery report/PR supplies branch commits, push and PR evidence. A publication record proves documentation delivery only. Human review and any merge remain exclusively human actions under [AGENTS.md](../../../AGENTS.md) and [CONTRIBUTING.md](../../../CONTRIBUTING.md).

## Engineering conclusion

The package records approved semantics, scoped authorization, explicit acceptance specifications and honest unresolved evidence. Local documentation validation passes; the package is suitable for human review. Formal Phase 2 completion and authorization to begin Phase 3 are **pending**. Remaining U matters and structural/technical deferrals are visible rather than silently decided.
