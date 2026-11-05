# Open questions and pending engineering decisions

OQ-001–OQ-011 and the domain/principal/access aspect of OQ-016 are **Partially Resolved — Project-Owner Approved Policy; Formal Closure Pending** under [Step 2.3 decisions](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md). Original contexts, alternatives, suggested next steps, dates, evidence requirements and gates below are retained as the question history; the added current dispositions identify which choices are now adopted. Unselected options are not approved. Later questions retain their own original schedules. OQ-021 publication/human-merge evidence is available, but a named closure record is not fabricated. D14/D15 resolve authority-separation and classification semantics while actual evidence remains pending. D16 adopts former P01, resolving U03 core admission policy with implementation/formal review pending. No question is automatically closed by policy selection; see the [Phase 2 Exit evidence/closure ledger](../analysis/PHASE_2_EXIT_REVIEW.md#review-and-closure-ledger).

## Decision governance and gates

All owners are **Unassigned pending team confirmation**. Suggested responsibilities below identify who the team should nominate; they do not appoint a real person or imply approval. Proposed deadlines use Asia/Gaza calendar dates from the proposed roadmap and are team planning proposals, not instructor deadlines. Missed dates require a recorded re-plan, not an automatic status change.

**Phase 2 Entry Gate:** requirements reviewed and accepted by the authorized human, with documented open questions, owner-assignment plans, proposed deadlines and closure evidence. Resolve publication/history verification and the human review prerequisites in the [roadmap](../planning/PROJECT_ROADMAP.md#phase-2-entry-gate). Domain decisions may still be open at entry.

**Phase 2 Exit Gate:** the domain model, actors, use cases and foundational identity/name/population/provenance/permission/audit/conflict policies are reviewed, with decisions and their requirement links recorded. See [the exit gate](../planning/PROJECT_ROADMAP.md#phase-2-exit-gate). Architecture, database/ORM, provider and detailed API choices remain later-phase decisions; not all 21 questions must close before Phase 2 starts or ends.

Closure requires an assigned owner, a dated decision with rationale, reviewed evidence matching the entry below, updated linked requirements, and a recorded reviewer/acceptance outcome. The agent must not infer that an option was approved merely because its proposed deadline arrived.

## OQ-001 - Village identity and duplicates

**Context:** The assignment requires structured village identity but does not define duplicate detection or how similarly named villages are distinguished.

**Available options:** Stable internal identity with documented matching attributes; managed external identifiers where available; manual duplicate review.

**Engineering impact:** Identity correctness and future import/update behavior.

**Suggested next step:** Agree domain identity and duplicate cases in Phase 2 before schema design.

**Related IDs:** FR-001, BR-001

**Decision owner:** Unassigned pending team confirmation (proposed responsibility: domain analysis).

**Proposed resolution deadline:** October 31, 2026 - Phase 2 exit. Planning proposal, not an instructor-mandated date.

**Required closure evidence:** Reviewed village-identity and duplicate examples, the agreed identification policy, and updated FR-001/BR-001 references.

**Decision gate:** Phase 2 exit.

**Decision status:** Partially Resolved — Project-Owner Approved Policy; Formal Closure Pending.

**Approved policy:** D01 stable identity/contextual matching. See the canonical Step 2.3 record; approval authority is the explicit owner request, not an inferred instructor decision.

**Remaining evidence / technical design deferred:** Reviewed same-name/distinct-place and changed-name/same-place evidence, named owner/reviewer and formal acceptance; physical matching/key mechanism remains Phase 3. SR01 approves the conceptual name and observation subject contexts; independent review and physical choices remain pending.

**Formal closure:** Original required evidence/gate remains applicable. Actual named owner/reviewer and review/acceptance evidence are pending (S23-F07); no original approval timestamp is invented.

## OQ-002 - Name-variant representation

**Context:** Current, English, alternative, transliterated and historical names have different semantics; languages, scripts and dates are unspecified.

**Available options:** Typed name variants; a simpler attributed name collection; temporal qualifiers where justified.

**Engineering impact:** Search, ambiguity resolution and modeling complexity.

**Suggested next step:** Collect actual naming examples and document required distinctions in Phase 2.

**Related IDs:** FR-002, FR-003, BR-002

**Decision owner:** Unassigned pending team confirmation (proposed responsibility: domain analysis).

**Proposed resolution deadline:** October 31, 2026 - Phase 2 exit. Planning proposal, not an instructor-mandated date.

**Required closure evidence:** Reviewed current/English/alternative/transliterated/historical-name examples and agreed semantic distinctions; leave physical storage design for Phase 3.

**Decision gate:** Phase 2 exit.

**Decision status:** Partially Resolved — Project-Owner Approved Policy; Formal Closure Pending.

**Approved policy:** D02 typed name uses with optional evidence-based temporal context. See the canonical Step 2.3 record; approval authority is the explicit owner request, not an inferred instructor decision.

**Remaining evidence / technical design deferred:** Reviewed real naming/language/script/overlap examples and named governance; storage and query conventions remain Phase 3.

**Formal closure:** Original required evidence/gate remains applicable. Actual named owner/reviewer and review/acceptance evidence are pending (S23-F07); no original approval timestamp is invented.

## OQ-003 - Population fields, precision and validation

**Context:** The PDF says each observation should include a value, reference year/date and source, and mandates a consistency policy without prescribing limits.

**Available options:** Year-only or full-date references; explicit precision; integer/non-negative proposal; explicit handling of unknowns.

**Engineering impact:** Historical comparability and validation behavior.

**Suggested next step:** Agree the minimum accepted record and constraints from representative source material.

**Related IDs:** FR-010, FR-011, FR-025, BR-003, BR-004

**Decision owner:** Unassigned pending team confirmation (proposed responsibility: population domain analysis).

**Proposed resolution deadline:** October 31, 2026 - Phase 2 exit. Planning proposal, not an instructor-mandated date.

**Required closure evidence:** A reviewed minimum-record/unknown-value policy, reference-date precision and valid/invalid population examples; preserve the source should qualifier unless a stronger team rule is explicitly adopted.

**Decision gate:** Phase 2 exit.

**Decision status:** Partially Resolved — Project-Owner Approved Policy; Formal Closure Pending.

**Approved policy:** D08/S23-F02/F03 population admission, precision and semantic equivalence. See the canonical Step 2.3 record; approval authority is the explicit owner request, not an inferred instructor decision.

**Remaining evidence / technical design deferred:** Reviewed PA-04–PA-13 and minimum/unknown outcomes; physical uniqueness, encoding and validation mechanics remain Phase 3. FR-011 remains Should.

**Formal closure:** Original required evidence/gate remains applicable. Actual named owner/reviewer and review/acceptance evidence are pending (S23-F07); no original approval timestamp is invented.

## OQ-004 - Conflicting observations and revisions

**Context:** Sources can disagree for the same village and year; silent overwrite is prohibited.

**Available options:** Parallel attributed records; rejection with a conflict outcome; review/reconciliation with retained evidence.

**Engineering impact:** Population retrieval meaning, write behavior and audit coverage.

**Suggested next step:** Use two conflicting-source examples to choose and document a reversible policy.

**Related IDs:** FR-024, BR-004, BR-008

**Decision owner:** Unassigned pending team confirmation (proposed responsibility: population and provenance analysis).

**Proposed resolution deadline:** October 31, 2026 - Phase 2 exit. Planning proposal, not an instructor-mandated date.

**Required closure evidence:** Two conflicting attributed observations with an approved expected handling/retrieval outcome and its rationale; FR-024 conflict scenario references the agreed policy.

**Decision gate:** Phase 2 exit.

**Decision status:** Partially Resolved — Project-Owner Approved Policy; Formal Closure Pending.

**Approved policy:** D03/D08/S23-F03 preserve attributed competition; distinguish correction/corroboration/duplicate. See the canonical Step 2.3 record; approval authority is the explicit owner request, not an inferred instructor decision.

**Remaining evidence / technical design deferred:** Reviewed two-source and correction evidence plus formal acceptance; no automatic winner or village/year uniqueness; physical representation remains deferred.

**Formal closure:** Original required evidence/gate remains applicable. Actual named owner/reviewer and review/acceptance evidence are pending (S23-F07); no original approval timestamp is invented.

## OQ-005 - Source representation and important-information scope

**Context:** Source/origin capability is mandatory for important history/population, but importance and reference fields are undefined.

**Available options:** Shared source catalog; embedded reference metadata; a justified combination.

**Engineering impact:** Attribution quality, reference lifecycle and API scope.

**Suggested next step:** Inventory source types, agree what is important, and define minimum reference evidence; do not assume a source-management subsystem.

**Related IDs:** FR-018, FR-019, BR-005

**Decision owner:** Unassigned pending team confirmation (proposed responsibility: provenance analysis).

**Proposed resolution deadline:** October 31, 2026 - Phase 2 exit for importance/reference semantics; November 4, 2026 for storage representation. Planning proposal, not an instructor-mandated date.

**Required closure evidence:** Reviewed definition of important information, source types and required attribution meaning; later design evidence justifies reference representation without prescribing a standalone CRUD subsystem.

**Decision gate:** Phase 2 exit for semantics; Phase 3 exit for representation.

**Decision status:** Partially Resolved — Project-Owner Approved Policy; Formal Closure Pending.

**Approved policy:** D04/D10/D15/D16 claim-level multi-source attribution, disclosure treatment and rejection of unsupported new/materially revised important non-population historical admission. Authority: explicit owner Step 2.3 and final policy-closure requests; no instructor mandate or actual appointment is inferred.

**Remaining evidence / technical design deferred:** U03 core policy is resolved through D16 (former P01 adopted), with implementation/formal review pending. U02 actual human classification authority/field inventory/disclosure evidence and U04 real-source/rights evidence remain; source/citation representation stays Phase 3. SR04 approves claim-level association and Village context; U02 initial baseline exists, with field-level review and rights evidence still pending.

**Formal closure:** Original required evidence/gate remains applicable. Actual named owner/reviewer and review/acceptance evidence are pending (S23-F07); no original approval timestamp is invented.

## OQ-006 - Actors, permissions and verification

**Context:** Who may create/edit/verify/remove each type, public read access and verification semantics are unspecified.

**Available options:** Role matrix; attribute/ownership-based rules; combined model; verification annotation or review state only if justified.

**Engineering impact:** Authorization tests, authentication design and any editorial workflow.

**Suggested next step:** Draft an actor/operation/type matrix in Phase 2; seek instructor clarification where scope remains unclear.

**Related IDs:** FR-021, FR-022, BR-006, BR-014

**Decision owner:** Unassigned pending team confirmation (proposed responsibility: actors and permissions analysis).

**Proposed resolution deadline:** October 31, 2026 - Phase 2 exit. Planning proposal, not an instructor-mandated date.

**Required closure evidence:** Reviewed actor/operation/information-type matrix including allowed and forbidden cases, public-read scope and verification meaning; no unapproved role set is inferred.

**Decision gate:** Phase 2 exit.

**Decision status:** Partially Resolved — Project-Owner Approved Policy; Formal Closure Pending.

**Approved policy:** D05/D09/D14/D15/S23-F01/F04 scoped RBAC, independent assessment, separated human grant approval/delegated assignment execution and public/protected treatment. Authority: explicit owner Step 2.3 and final policy-closure requests; no instructor mandate or actual appointment is inferred.

**Remaining evidence / technical design deferred:** U01 actual approver/executor appointments, recipients/scopes and approval/assignment evidence; U02 concrete classification inventory/authority evidence; reviewed assignment/verification/disclosure cases. Enforcement/assessment mechanisms remain Phase 3. U01 responsibility allocation and U02 initial inventory are owner-approved; this does not appoint personnel, issue grants or sign off fields.

**Formal closure:** Original required evidence/gate remains applicable. Actual named owner/reviewer and review/acceptance evidence are pending (S23-F07); no original approval timestamp is invented.

## OQ-007 - Audit scope and evidence

**Context:** The PDF requires who/when for important modifications, but not a particular audit store, diff format, retention or viewer.

**Available options:** Selected change-event records; version history; before/after snapshots where warranted.

**Engineering impact:** Storage, permissions, transaction behavior and sensitive data handling.

**Suggested next step:** Define important modifications, audit read authority and retention rationale before design.

**Related IDs:** FR-023, BR-007, NFR-011

**Decision owner:** Unassigned pending team confirmation (proposed responsibility: audit and lifecycle analysis).

**Proposed resolution deadline:** October 31, 2026 - Phase 2 exit. Planning proposal, not an instructor-mandated date.

**Required closure evidence:** Reviewed important-change inventory, actor/time evidence expectations and audit-access/retention policy, with unresolved storage mechanics assigned to Phase 3.

**Decision gate:** Phase 2 exit for domain policy; Phase 3 for storage mechanics.

**Decision status:** Partially Resolved — Project-Owner Approved Policy; Formal Closure Pending.

**Approved policy:** D06/D11/D14/D15 selective change evidence, independently approved bounded audit assignments and protected/public treatment. Authority: explicit owner Step 2.3 and final policy-closure requests; no instructor mandate or actual appointment is inferred.

**Remaining evidence / technical design deferred:** U01 actual authority/recipient/scope/evidence records; U02 concrete field inventory; reviewed evidence/retention/privacy rationale. Storage/retention mechanisms remain Phase 3. SR05 approves important-change/actor context and separate disclosure scope; U01 and U02 operational evidence remains pending.

**Formal closure:** Original required evidence/gate remains applicable. Actual named owner/reviewer and review/acceptance evidence are pending (S23-F07); no original approval timestamp is invented.

## OQ-008 - Incomplete information

**Context:** A strategy is mandatory, but the distinction between unknown, not applicable and not yet verified is not defined.

**Available options:** Explicit unknown/not-applicable markers; omitted optional attributes; reject incomplete critical fields with a documented reason.

**Engineering impact:** Data integrity, retrieval meaning and population metadata policy.

**Suggested next step:** Agree examples and field-level rules without fabricating missing data.

**Related IDs:** FR-024, BR-008

**Decision owner:** Unassigned pending team confirmation (proposed responsibility: domain data-quality analysis).

**Proposed resolution deadline:** October 31, 2026 - Phase 2 exit. Planning proposal, not an instructor-mandated date.

**Required closure evidence:** Reviewed incomplete-input examples and accepted/rejected/unknown outcomes, linked to the FR-024 incomplete-information scenario; response encoding stays with API design.

**Decision gate:** Phase 2 exit for policy; Phase 3 for response encoding.

**Decision status:** Partially Resolved — Project-Owner Approved Policy; Formal Closure Pending.

**Approved policy:** D07/D08/D15/D16/S23-F02 explicit absence, bounded population admission, disclosure treatment and adequate-origin important historical admission. Authority: explicit owner Step 2.3 and final policy-closure requests; no instructor mandate or actual appointment is inferred.

**Remaining evidence / technical design deferred:** U03 core admission policy is resolved; reviewed missing-data/source/disclosure examples and formal closure remain pending. D08 known-date/unknown-source population acceptance is unchanged; response encoding remains Phase 3.

**Formal closure:** Original required evidence/gate remains applicable. Actual named owner/reviewer and review/acceptance evidence are pending (S23-F07); no original approval timestamp is invented.

## OQ-009 - Geographic conventions and reliability

**Context:** Coordinate reference system, units, precision, relationship rules, and reliability criteria for optional measurements are unspecified.

**Available options:** WGS 84 or another justified system; explicit units; sourced measurement precision; optional area/elevation omitted if unreliable.

**Engineering impact:** Validation, provider mapping and comparability.

**Suggested next step:** Evaluate available data and provider conventions; document proposed geographic rules in Phase 2/3.

**Related IDs:** FR-007, FR-008, FR-009, BR-009, BR-010

**Decision owner:** Unassigned pending team confirmation (proposed responsibility: geographic domain analysis).

**Proposed resolution deadline:** October 31, 2026 for geographic meaning/reliability; November 4, 2026 for coordinate/provider conventions. Planning proposal, not an instructor-mandated date.

**Required closure evidence:** Reviewed relationship and measurement examples with reliability/unknown-value policy; later coordinate units/reference-system decisions documented against provider/data needs.

**Decision gate:** Phase 2 exit for semantics; Phase 3 exit for technical conventions.

**Decision status:** Partially Resolved — Project-Owner Approved Policy; Formal Closure Pending.

**Approved policy:** D07 evidence-based geographic meaning, affiliation distinct from proximity and optional reliable elevation/area. See the canonical Step 2.3 record; approval authority is the explicit owner request, not an inferred instructor decision.

**Remaining evidence / technical design deferred:** Reviewed real relation/reliability examples; coordinate system, units, precision, provider conventions and unselected relationship rules remain Phase 3. SR02 approves distinct geographic meanings; CRS, hierarchy implementation, precision, distance and matching remain deferred.

**Formal closure:** Original required evidence/gate remains applicable. Actual named owner/reviewer and review/acceptance evidence are pending (S23-F07); no original approval timestamp is invented.

## OQ-010 - Initial content and selection depth

**Context:** No village count, geographic coverage target, landmark/facility count, or dataset rights policy is supplied.

**Available options:** Small representative verified sample; a larger attributed dataset if feasible and permitted.

**Engineering impact:** Schedule, data provenance and load-test realism.

**Suggested next step:** Agree representative content, source usage rights, and evaluation expectations; avoid inventing a mandatory coverage quota.

**Related IDs:** BR-012, NFR-014, NFR-016

**Decision owner:** Unassigned pending team confirmation (proposed responsibility: content and test-data planning).

**Proposed resolution deadline:** October 31, 2026 - Phase 2 exit. Planning proposal, not an instructor-mandated date.

**Required closure evidence:** Reviewed representative content inventory, available attribution/usage evidence and a feasible selection plan, without inventing an official coverage quota.

**Decision gate:** Phase 2 exit.

**Decision status:** Partially Resolved — Project-Owner Approved Policy; Formal Closure Pending.

**Approved policy:** D12 representative feasible source-attributed sample without quota. See the canonical Step 2.3 record; approval authority is the explicit owner request, not an inferred instructor decision.

**Remaining evidence / technical design deferred:** S23-F06 actual real inventory/provenance/usage-rights review and selection evidence; sharing/cardinality alternatives not blanket-approved. No real import authorized by the plan. SR03 approves thematic relevance without quotas or storage ownership. The U04 bounded deferral is not accepted.

**Formal closure:** Original required evidence/gate remains applicable. Actual named owner/reviewer and review/acceptance evidence are pending (S23-F07); no original approval timestamp is invented.

## OQ-011 - Removal and retention

**Context:** Permission to remove must be defined, but physical deletion and its interaction with historical/audit data are not specified.

**Available options:** Physical deletion with sufficient retained evidence; soft deletion; version retirement.

**Engineering impact:** Referential consistency, retention and auditability.

**Suggested next step:** Agree lifecycle examples and retention trade-offs before defining operations.

**Related IDs:** FR-022, FR-023, BR-013

**Decision owner:** Unassigned pending team confirmation (proposed responsibility: information lifecycle analysis).

**Proposed resolution deadline:** October 31, 2026 - Phase 2 exit. Planning proposal, not an instructor-mandated date.

**Required closure evidence:** Reviewed removal/use-case examples and preservation expectations consistent with history/provenance/audit; physical deletion/storage mechanism remains a design decision.

**Decision gate:** Phase 2 exit for lifecycle semantics; Phase 3 for mechanism.

**Decision status:** Partially Resolved — Project-Owner Approved Policy; Formal Closure Pending.

**Approved policy:** D06/D11/D14/D15/S23-F05 independently approved scoped controlled retirement, separate classification/visibility, evidence preservation and exceptional deletion boundary. Authority: explicit owner Step 2.3 and final policy-closure requests; no instructor mandate or actual appointment is inferred.

**Remaining evidence / technical design deferred:** U01 actual grant approvers/executors/recipients/scopes and trustworthy approval/assignment evidence; reviewed preservation/privacy/lifecycle cases. Retirement/deletion/retention mechanisms remain Phase 3; D14 approval does not supply permanent deletion authority. SR05 preserves the boundary between retirement and deletion. U01 allocation is approved; no grant is issued.

**Formal closure:** Original required evidence/gate remains applicable. Actual named owner/reviewer and review/acceptance evidence are pending (S23-F07); no original approval timestamp is invented.

## OQ-012 - External provider and integration contract

**Context:** At least one useful integration is mandatory, but provider, credentials, usage terms and exact benefit are unspecified.

**Available options:** Geocoding, mapping, geolocation or another useful API within permitted terms.

**Engineering impact:** Rate limits, cost, attribution, availability and DTO isolation.

**Suggested next step:** Compare candidates and verify current provider terms during Phase 3; select no provider in Phase 1.

**Related IDs:** FR-020, CON-007, NFR-001, NFR-003, NFR-005

**Decision owner:** Unassigned pending team confirmation (proposed responsibility: integration design).

**Proposed resolution deadline:** November 4, 2026 - Phase 3 exit. Planning proposal, not an instructor-mandated date.

**Required closure evidence:** Dated candidate comparison, verified provider terms/limits/access requirements, selected integration benefit and boundary rationale, reviewed by the team.

**Decision gate:** Phase 3 exit.

**Decision status:** Open / pending.

## OQ-013 - Retries, caching and external failure outcomes

**Context:** The team must define retries or explain their absence and cache when useful.

**Available options:** Limited retries for eligible failures; no retries where unsuitable; selective caching or justified no-cache.

**Engineering impact:** Latency, duplicate side effects, freshness and rate-limit compliance.

**Suggested next step:** Define provider failure cases and compare policies after provider selection.

**Related IDs:** NFR-001, NFR-002, NFR-003, NFR-004

**Decision owner:** Unassigned pending team confirmation (proposed responsibility: integration reliability design).

**Proposed resolution deadline:** November 4, 2026 - Phase 3 exit. Planning proposal, not an instructor-mandated date.

**Required closure evidence:** Reviewed failure-case matrix, justified retry/no-retry and cache/no-cache decisions, provider rate-limit treatment and expected failure outcomes.

**Decision gate:** Phase 3 exit.

**Decision status:** Open / pending.

## OQ-014 - Performance targets and workload

**Context:** Two scenarios, reported metrics and an evidence-based improvement are mandatory; numeric targets, data volume, arrival rates and duration are absent.

**Available options:** PROPOSAL, NOT APPROVED: pilot-based latency/error budgets and a representative stepped workload; instructor-agreed targets if supplied.

**Engineering impact:** Acceptance thresholds, infrastructure cost and reproducibility.

**Suggested next step:** Measure a baseline, agree justified targets and workload before Phase 7; record approval for proposed numeric targets.

**Related IDs:** NFR-016, CON-009

**Decision owner:** Unassigned pending team confirmation (proposed responsibility: performance planning).

**Proposed resolution deadline:** November 4, 2026 for the evaluation plan; November 21, 2026 for pilot-based workload/targets before Phase 7. Planning proposal, not an instructor-mandated date.

**Required closure evidence:** Reviewed read/write workload, dataset/environment and measurement/comparison plan, plus pilot evidence and any separately adopted target approvals. No numeric instructor SLA is inferred.

**Decision gate:** Phase 3 exit for plan; Phase 7 entry for pilot/workload readiness.

**Decision status:** Open / pending.

## OQ-015 - Architecture, stack, ORM and consistency design

**Context:** Allowed stacks and relational/ORM/raw-SQL obligations are known; architecture, database, transaction boundaries and module design are open.

**Available options:** Compare suitable layered, modular, hexagonal or other justified alternatives; evaluate allowed stacks and persistence tools.

**Engineering impact:** Maintainability, testability, scalability, delivery time and data integrity.

**Suggested next step:** Phase 2 identifies domain boundaries; Phase 3 compares alternatives and records decisions in at least three ADRs.

**Related IDs:** CON-001, CON-002, CON-003, CON-014, NFR-006, NFR-009, NFR-010

**Decision owner:** Unassigned pending team confirmation (proposed responsibility: architecture and persistence design).

**Proposed resolution deadline:** November 4, 2026 - Phase 3 exit. Planning proposal, not an instructor-mandated date.

**Required closure evidence:** Reviewed alternatives and decisions for allowed stack, architecture, persistence/ORM/raw-SQL use and consistency, supported by at least three substantive ADRs; domain boundaries come from Phase 2.

**Decision gate:** Phase 3 exit; not a Phase 2 entry requirement.

**Decision status:** Open / pending.

## OQ-016 - Authentication and security policy

**Context:** Authentication/authorization and reasoned security configuration are mandatory; account provisioning, protocol and security values are unspecified.

**Available options:** Documented managed accounts or another justified provisioning model; compare session/token approaches without assuming JWT.

**Engineering impact:** Password handling, token lifetime if applicable, CORS, rate limiting, secrets and tests.

**Suggested next step:** Define actors and threats first, then document the chosen security controls in Phase 3.

**Related IDs:** FR-021, FR-022, NFR-012

**Decision owner:** Unassigned pending team confirmation (proposed responsibility: security and actor analysis).

**Proposed resolution deadline:** October 31, 2026 for actors/access expectations; November 4, 2026 for security design. Planning proposal, not an instructor-mandated date.

**Required closure evidence:** Reviewed actor/threat/access expectations, then a justified authentication and security-configuration decision covering applicable password/token/CORS/rate-limit/secret topics.

**Decision gate:** Phase 2 exit for actors; Phase 3 exit for security design.

**Decision status:** Partially Resolved — Project-Owner Approved Policy; Formal Closure Pending.

**Approved policy:** D09/D13/D14/D15 managed principals, trusted attribution, scoped access, separated grant approval/execution and human-authorized disclosure classification. Authority: explicit owner Step 2.3 and final policy-closure requests; no instructor mandate or actual appointment is inferred.

**Remaining evidence / technical design deferred:** Actual approver/executor/recipient appointments and evidence (U01), classification authority/inventory (U02) and named review/closure (U05) remain pending. Authentication protocol/framework, token/session strategy, provisioning/revocation mechanisms and security configuration remain Phase 3. U01 and U02 baseline approvals do not establish actual personnel, field sign-off or Phase 3 mechanisms.

**Formal closure:** Original required evidence/gate remains applicable. Actual named owner/reviewer and review/acceptance evidence are pending (S23-F07); no original approval timestamp is invented.

## OQ-017 - API contract and tool agreements

**Context:** Search fields, language/collation behavior, list defaults, DTO mapping and exact error fields are unspecified; equivalents to API-Dog/k6 require agreement/approval.

**Available options:** Documented field/order/page allowlists; a consistent error structure; default required tools or explicitly approved equivalents.

**Engineering impact:** Contract consistency, validation, load-test tooling and documentation acceptance.

**Suggested next step:** Resolve contract details in Phase 3 and record any instructor agreement before adopting equivalents.

**Related IDs:** FR-006, FR-025, FR-026, NFR-015, NFR-017, CON-008, CON-009

**Decision owner:** Unassigned pending team confirmation (proposed responsibility: API and tool design).

**Proposed resolution deadline:** November 4, 2026 - Phase 3 exit. Planning proposal, not an instructor-mandated date.

**Required closure evidence:** Reviewed API/query/error/absence conventions with concrete expected fixtures for FR-002/FR-006; recorded instructor agreement/approval if equivalent API/load tools are chosen.

**Decision gate:** Phase 3 exit; acceptance fixtures needed before affected verification.

**Decision status:** Open / pending.

## OQ-018 - Testing, environments and observability

**Context:** Unit/integration division, test data, mocking, correlation format, log handling and environments are team decisions.

**Available options:** Controlled fixtures and provider doubles plus targeted integration validation; documented environment and logging conventions.

**Engineering impact:** Reproducibility, sensitive-data exposure and diagnosis.

**Suggested next step:** Prepare verification and configuration decisions in Phase 3/4; do not claim a test-coverage or uptime target from the PDF.

**Related IDs:** NFR-011, NFR-013, NFR-014

**Decision owner:** Unassigned pending team confirmation (proposed responsibility: verification and environment design).

**Proposed resolution deadline:** November 4, 2026 for strategies; November 6, 2026 for environment setup evidence. Planning proposal, not an instructor-mandated date.

**Required closure evidence:** Reviewed unit/integration/data/mocking, configuration and logging/correlation policies; later clean-start evidence and relevant verification commands.

**Decision gate:** Phase 3 exit for strategy; Phase 4 exit for setup.

**Decision status:** Open / pending.

## OQ-019 - Deployment expectations

**Context:** The lifecycle and documentation include deployment, but no host, cloud service, public URL or availability SLA is prescribed.

**Available options:** Reproducible Docker execution; a hosted environment if required/agreed.

**Engineering impact:** Cost, access, credentials and final demonstration readiness.

**Suggested next step:** Confirm expected deployment evidence with the instructor before Phase 8.

**Related IDs:** CON-006, CON-016

**Decision owner:** Unassigned pending team confirmation (proposed responsibility: deployment planning and instructor clarification).

**Proposed resolution deadline:** November 4, 2026 for expected delivery evidence; November 29, 2026 for deployment verification. Planning proposal, not an instructor-mandated date.

**Required closure evidence:** Recorded clarification of hosting/deployment expectations, then reviewed reproducible startup/deployment instructions and agreed execution evidence.

**Decision gate:** Phase 3 exit for expectations; Phase 8 exit for delivery.

**Decision status:** Open / pending.

## OQ-020 - Final submission mechanics

**Context:** The date is December 1, 2026; time, timezone, delivery channel and final presentation requirements are absent.

**Available options:** Instructor-confirmed submission channel/cutoff; internal completion by November 29 with November 30 contingency.

**Engineering impact:** Deadline compliance and final packaging.

**Suggested next step:** Confirm the cutoff and submission process early; keep the proposed internal buffer.

**Related IDs:** CON-017

**Decision owner:** Unassigned pending team confirmation (proposed responsibility: submission coordination).

**Proposed resolution deadline:** October 31, 2026 for cutoff/channel clarification. Planning proposal, not an instructor-mandated date.

**Required closure evidence:** Recorded instructor-confirmed submission date/time/timezone/channel; preserve the December 1 official date. If confirmation is unavailable, keep the question open with explicit unresolved details and a follow-up owner.

**Decision gate:** Early clarification checkpoint; remaining uncertainty has an owner and follow-up plan.

**Decision status:** Open / pending.

## OQ-021 - Repository existence, visibility and access

**Context:** Initial connector/Git authentication failures were recorded during remediation. CLI/Git access is now restored as alaa452. Verified remote main is root 1d22ecf with a title-only README. The owner approved migration of the reviewed documentation to docs/phase-one-baseline based on origin/main, preserving the original branch/commits. Publication and human review evidence must be recorded without inferring acceptance.

**Available options:** Complete the approved safe feature-branch publication and provide its commit/PR evidence; leave review and any merge to an authorized human. If access/history changes unexpectedly, preserve all work and report it. No direct main publication or unrelated-history merge is allowed.

**Engineering impact:** Safe feature-branch publication and preservation of approved remote history. Direct main commits/pushes and automatic initialization are prohibited, even if the remote is empty.

**Suggested next step:** Record feature-branch push and PR evidence in the publication report/PR metadata after checks pass; stop after PR creation. Obtain human review/acceptance before Phase 2. Access and ancestry checks have passed; do not mark human acceptance complete.

**Related IDs:** CON-010, CON-011, CON-019

**Decision owner:** Unassigned pending team confirmation (proposed responsibility: repository owner/access administration).

**Proposed resolution deadline:** October 27, 2026, or before Phase 2 entry if still blocked. Planning proposal, not an instructor-mandated date.

**Required closure evidence:** Successful authenticated repository/ref inspection; approved-main identification; safe feature-branch ancestry or owner-approved migration evidence; published branch and PR URL; human review/acceptance evidence. If approved main is absent, record the authorized human initialization decision.

**Decision gate:** Phase 2 entry publication/review prerequisite; access/ancestry verified, human acceptance pending.

**Decision status:** Publication/access and human-merge prerequisites evidenced; formal named closure record pending.

**Current evidence:** PR #1 and PR #2 established earlier approved baselines; [PR #3](https://github.com/Qaryati-Team/Qaryati/pull/3) was human-merged at `2026-10-26T16:38:20Z`, producing main `3760d1962eb3979f7338ccb9dfb9e7ab366f9f0a`. [PR #4](https://github.com/Qaryati-Team/Qaryati/pull/4) was human-merged at `2026-10-27T08:19:35Z`, producing verified main `cfb6e303126775e05d963f32ae5091be0c228ed2`. [PR #5](https://github.com/Qaryati-Team/Qaryati/pull/5) was human-merged at `2026-10-27T09:42:46Z`, producing verified main `153caee8f3b6fdc24f9e4f1b050995c8f6ac5e1a`. Authenticated ref inspection confirms access and approved ancestry. Original context/next-step wording above records the Phase 1 publication history, not a current access blocker. These merges do not certify all domain choices or formal Phase 2 Exit.

**Remaining evidence:** Named responsible person and recorded closure/review reference under S23-F07; future publication still follows AGENTS/CONTRIBUTING. No reviewer, closure date or gate approval is fabricated.
