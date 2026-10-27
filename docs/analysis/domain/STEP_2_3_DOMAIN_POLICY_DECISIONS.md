# Step 2.3 — Domain policy decisions

## Authority, baseline and precedence

This is the canonical record of the project owner's **approved domain policies**, not a claim of implemented behavior or formal Phase 2 acceptance. The authoritative assignment remains the six-page Qaryati assignment identified in the [source register](../../README.md#source-register). The [Phase 1 catalogs](../../requirements/REQUIREMENTS_TRACEABILITY.md) preserve its mandatory, recommended and optional distinctions. Owner-adopted rules refine those obligations without changing their source classification.

Step 2.2 was human-merged through [PR #3](https://github.com/Qaryati-Team/Qaryati/pull/3) at `2026-10-26T16:38:20Z`, producing approved main `3760d1962eb3979f7338ccb9dfb9e7ab366f9f0a`. This baseline has 26 FRs (23 Must, 2 Should, 1 Could), 17 NFRs, 14 BRs, 19 constraints, 21 questions, 15 UCs, 14 DCs, 16 DRs and 13 DIs. Approval of policies below does not adopt every proposed decomposition, cardinality or physical representation in the model.

The owner approved D01–D13, QP-01–QP-08 and S23-F01–S23-F05 in the supplied Step 2.3 requests. S23-F06/F07 approve follow-up processes; their actual evidence is incomplete. The latest implementation request also supplies FIX-01–FIX-06. Earlier response drafts are available only through retained context; these files reconstruct and reconcile that material against the explicit implementation request and repository sources, without claiming an unavailable verbatim draft was read.

D09 refines D05; D11 refines D06; D10 refines D04; D08 refines D03 and complements D07; D13 supplies principal/attribution meaning for D09/D11. Read these together. Current adopted meaning supersedes obsolete pending-policy wording in historical analysis; original alternatives remain historical decision material.

## Governance conventions

For every decision below: **Policy status: PROJECT-OWNER APPROVED.** Authority is the owner's explicit Step 2.3 requests, not an inferred instructor decision or a documentation merge. The requests provide no independently verifiable original policy-approval timestamp: it is **not supplied**. The PR #3 merge time is not that timestamp. Named decision owners and team reviewers are **unassigned pending human confirmation**. Team review and formal question closure are **pending**. Documentation records policy; application implementation is **not present**. Acceptance cases are **NOT EXECUTED — SPECIFICATION ONLY**.

Documentation implementation date: October 27, 2026 (Asia/Gaza). This is a recording date, not a retroactive approval date. [Review and follow-up evidence](STEP_2_3_POLICY_REVIEW.md) must distinguish owner selection, repository implementation, local checks, team acceptance and Phase 2 Exit.

## D01 — Stable village identity + contextual matching

**Policy:** Village continuity is independent of names. Same-name places can be different villages; documented name changes retain village identity. Use available name, place, geographic and administrative context to distinguish subjects. An ambiguous identity requires clarification or explicit rejection; never silently merge it. No matching algorithm, external identifier, physical key or automatic merge process is selected.

**Rationale:** Context preserves historical continuity while avoiding false matches across locations and scripts.

**Trace:** FR-001–FR-004; BR-001/BR-002; OQ-001; DP-001; DI-001/DI-002; UC-004/UC-005; PA-01–PA-03.

## D02 — Typed name variants with optional temporal context

**Policy:** Preserve current/common, English, alternative, transliterated and historical meanings with known language/script context. Roles can overlap; do not force one role per text. Temporal context is optional and evidence-based. No fabricated dates/translations or global name uniqueness. New village admission requires a current/common name under S23-F02; missing English alone is acceptable.

**Rationale:** Typed meanings avoid losing naming history without inventing precision or an exact-one-current-name rule.

**Trace:** FR-002–FR-004; BR-002; OQ-002/OQ-008; DP-002; DI-002; UC-002/UC-004/UC-005; PA-01/PA-25/PA-30.

## D03 — Multiple source-attributed population observations

**Policy:** Population is historical observation, never a permanent Village total. Preserve independently attributed competing observations, including comparable same-year disagreements. No automatic winner or one-record-per-village/year rule. Distinguish adding evidence, corroborating evidence, exact resubmission and an authorized correction using D08/S23-F03.

**Rationale:** Separate observations retain disagreement and historical meaning instead of letting the latest write replace evidence.

**Trace:** FR-010–FR-012/FR-019/FR-024; BR-003/BR-004/BR-008; OQ-003/OQ-004; DP-003/DP-004; DI-003/DI-006; UC-003/UC-006/UC-012; PA-04–PA-13.

## D04 — Claim-level attribution + multiple sources

**Policy:** Attach origin/evidence to the specific assertion, preserving source identity and citation-use context. Support several sources per claim and reuse of a source across claims. A source is neither its authoring contributor nor proof of truth. No automatic numerical reliability score or standalone source-catalog CRUD is introduced.

**Rationale:** Claim-level association explains what evidence supports, avoiding an ambiguous village-wide bibliography.

**Trace:** FR-019; FR-011/FR-018 remain Should; BR-005; OQ-005; DP-005; DI-004; DR-011/DR-016; UC-008; PA-05/PA-12/PA-19.

## D05 — Scoped RBAC + lightweight verification

**Policy:** Adopt Contributor, Verifier and Access-Control Maintainer responsibilities, with operation, information-type and object/village scope. Authentication alone grants nothing. Verification is a lightweight evidence assessment; it does not introduce an editorial queue, publication approval or full account-management subsystem. D09 supplies independence and default-deny guards.

**Rationale:** Recognizable responsibilities can be assigned without global editor/administrator powers or unnecessary workflows.

**Trace:** FR-021/FR-022; BR-006/BR-014; OQ-006; DP-006; DI-009/DI-013; UC-010/UC-011/UC-015; PA-14–PA-20/PA-28.

## D06 — Selective audit + controlled retirement

**Policy:** Important modifications retain who/when and interpretable change context. Controlled retirement excludes important information from ordinary public presentation while preserving necessary history, provenance and audit evidence. No destructive cascade. D11 and S23-F05 refine access and exceptional deletion boundaries.

**Rationale:** Selective evidence supports accountability without mandating payload snapshots or unlimited public history.

**Trace:** FR-022–FR-024; BR-007/BR-013; OQ-007/OQ-011; DP-007/DP-011; DI-005/DI-012; UC-013/UC-014; PA-21–PA-23/PA-33.

## D07 — Explicit unknowns + evidence-based geography

**Policy:** Unknown, Not Applicable and Not Verified have distinct meanings. Never fabricate coordinates, administrative affiliation, dates, measurements or historical facts. Preserve administrative affiliation separately from proximity. Elevation/area remain optional and depend on reliable evidence. A new village needs identifiable context and a current/common name; this does not require fabricated coordinates or English.

**Rationale:** Missing evidence remains visible without creating false geographic certainty or waiving representation capabilities.

**Trace:** FR-002/FR-005/FR-007–FR-009/FR-024; BR-002/BR-008–BR-010; OQ-008/OQ-009; DP-008/DP-009; DI-002/DI-007/DI-011; UC-004/UC-005/UC-012; PA-24–PA-26/PA-30.

## D08 — Controlled population validation + explicit missing data

**Policy:** Require an identifiable village and an actual non-negative integer population value under adopted team policy. Preserve actual reference precision. Known reference date + unknown source: **accept as incomplete when all other applicable validation and authorization rules pass; preserve unknown-source status and do not mark verified**. Unknown date + traceable source may be accepted as incomplete only with sufficient contextual evidence. Both unknown: reject. Missing value, negative value or fractional count: reject. Exact unchanged resubmission creates no unnecessary extra observation. Competing independent evidence is preserved; corrections identify the observation/meaning changed and leave important-change evidence.

**Rationale:** A bounded admission policy preserves useful incomplete evidence without accepting a meaningless count or converting a source recommendation into an assignment mandate. FR-011 remains **Should**; no arbitrary date range or maximum count is adopted.

**Trace:** FR-010/FR-011/FR-024/FR-025; BR-003/BR-004/BR-008; OQ-003/OQ-004/OQ-008; DI-003/DI-006/DI-010; UC-006/UC-012; PA-04–PA-13.

## D09 — Scoped RBAC + independent verification + default deny

**Policy:** Use the canonical matrix below. Public reading covers eligible non-sensitive information. Contributors write only in assigned scope; Verifiers assess only in assigned scope; Maintainers manage assignments only within delegated scope. No role inheritance or global grants. A principal may hold separately approved responsibilities, but cannot verify its own authored or materially modified claims even when also a Verifier. Assessments apply to an identified claim/version; material changes do not inherit earlier verification. Retirement and audit reading require separate authority. Neither designation issues a real grant.

**Rationale:** Explicit authority prevents identity, administration or overlapping roles from bypassing least privilege and self-verification restrictions.

**Trace:** FR-021/FR-022; BR-006/BR-014; OQ-006/OQ-016; DI-009/DI-013; UC-001–UC-015 as applicable; PA-14–PA-23/PA-28/PA-31; PM-01-P–PM-14-M as enumerated in the [acceptance specification](STEP_2_3_POLICY_ACCEPTANCE_CASES.md#permission-test-specifications).

## D10 — Risk-based attribution + minimum traceable evidence

**Policy:** Important information includes population, significant events, naming origin and meaningful historical changes; other content is assessed by significance. Identify/locate the source using available title, author/publisher, date, URL or citation locator as appropriate. A vague label alone is insufficient evidence. Multiple sources are supported without truth scores. Population's D08 exceptions are bounded and do not approve unsupported non-population historical assertions. U03/P01 remains explicit.

**Rationale:** Traceability depends on usable evidence context, not on requiring every possible bibliographic field or assuming all metadata is public.

**Trace:** FR-019; FR-011/FR-018 recommendations; BR-005; OQ-005; DI-004; UC-007/UC-008/UC-011; PA-07–PA-09/PA-19/PA-32.

## D11 — Selective audit + restricted access + controlled retirement

**Policy:** Important identity, geography, population, historical, source, verification and retirement changes require trusted actor, timestamp, action, target and sufficient explanation. Protect evidence independently from content. Retirement requires a separate contributor-scoped grant and excludes retired important information from ordinary public results. Preserve necessary provenance/history/audit meaning without shared-source cascade. Audit inspection is bounded by recipient, evidence scope and permitted fields; neither retirement nor audit authority opens a complete archive or authorizes permanent deletion.

**Rationale:** Interpretable accountability and limited disclosure must survive withdrawal without prescribing storage, indefinite retention or full snapshots.

**Trace:** FR-022–FR-024; BR-006/BR-007/BR-013; OQ-007/OQ-011; DI-005/DI-009/DI-012; UC-013/UC-014; PA-16/PA-21–PA-23/PA-33.

## D12 — Small representative, source-attributed dataset

**Policy:** Plan a feasible representative sample covering identity, names, geography, population conflicts/incompleteness, history and attribution. No official village-count or national-coverage quota. Review real source provenance and usage/attribution rights before import. Synthetic acceptance fixtures are not a reviewed real dataset. S23-F06 defines the evidence process; no dataset is approved by this record.

**Rationale:** Representative difficult cases support engineering evaluation without expanding scope or inventing evidence rights.

**Trace:** BR-012; NFR-014/NFR-016; OQ-010; DP-010; DI-008; UC-002/UC-003/UC-007; PA-32.

## D13 — Managed principals + explicit actor attribution

**Policy:** Distinguish humans, software clients, recognized principals and source authors. Use trusted authentication/delegation context for important-change attribution; arbitrary caller-supplied usernames cannot establish the actor. Manage explicit scoped assignments. Public registration/recovery, token/session choice and provisioning/revocation mechanisms are not selected.

**Rationale:** Trusted actor meaning prevents forged accountability while keeping account infrastructure outside conceptual modeling.

**Trace:** FR-021–FR-023; BR-006/BR-007; OQ-016; DP-012; DC-014; DR-014/DR-015; DI-005/DI-009; UC-010/UC-014/UC-015; PA-17/PA-27/PA-28.

## Canonical permission matrix

Exactly **14 operations × 4 profiles = 56 cells**. Consumer is a reading profile, not a fourth authorization role. ROL-001 = Contributor, ROL-002 = Verifier, ROL-003 = Access-Control Maintainer. Actor interactions do not themselves issue assignments.

| Code | Meaning and necessary guard |
|---|---|
| R | Public reading of eligible non-sensitive information; protected fields and retired content remain excluded for every profile. |
| W | Authenticated Contributor operation within explicit operation/type/object or village scope. |
| V | Authenticated scoped independent verification; same-principal authorship/material modification denies assessment even with overlapping responsibilities. |
| S | Authenticated scoped assignment authority; no self-escalation or unrelated content power. |
| T_C | Contributor role alone is insufficient. A separately documented contributor-scoped retirement grant is required; U01 still governs actual recipients/issuer/scope. |
| G | Profile alone is insufficient. Separately authorized recipient, evidence scope and permitted fields are required; U01 remains open. This does not approve every profile as an eligible recipient. |
| D | Denied by the stated profile; another separately approved responsibility must be evaluated explicitly, never inferred. |
| N | No standalone operation in current scope. Host-operation capabilities and their own guards remain required. |

| Operation | Consumer | Contributor | Verifier | Access Maintainer |
|---|---|---|---|---|
| View Village Knowledge | R | R | R | R |
| Search / Filter / Sort / Page | R | R | R | R |
| Retrieve Population History | R | R | R | R |
| Create Village Information | D | W | D | D |
| Edit Village / Geography / Economy | D | W | D | D |
| Add / Correct Population | D | W | D | D |
| Maintain Historical Knowledge | D | W | D | D |
| Maintain Source Attribution | D | W | D | D |
| Verify Information | D | D | V | D |
| Standalone Manual Conflict Resolution | N | N | N | N |
| Retire Information | D | T_C | D | D |
| Inspect Protected Audit Evidence | D | G | G | G |
| Manage Access Assignments | D | D | D | S |
| Standalone External Enrichment | N | N | N | N |

Totals: 12 R, 5 W, 1 V, 1 S, 1 T_C, 3 G, 25 D, 8 N. T_C creates no automatic grant and does not make Verifier/Maintainer independently retirement-eligible. A principal separately holding Contributor responsibility and a valid retirement grant acts under that authority. G does not grant an archive, publish evidence or authorize deletion. U01 must be resolved before exercising the affected real grants.

W spans identity/names, geography, population, overview/events/landmarks/heritage, economy/facilities and attached references only as explicitly assigned. V is similarly type/object-scoped, never global. Retirement for any type needs T_C; audit for any affected information needs G. A denied or unevaluable protected guard cannot grant access. UC-012 handles conflict/incompleteness within authorized host operations; N does not remove FR-024. UC-009 remains the required FR-020 integration within a selected host operation; N does not remove the useful external API obligation or select its provider/initiator.

## Population and source admission

These outcomes assume valid authorization, identifiable village, an actual non-negative integer value and all other applicable rules. An exact unchanged resubmission is not a new independent observation. “Incomplete” does not mean verified or automatically public.

| Reference context | Source context | Outcome |
|---|---|---|
| Known actual date/year/period at its supported precision | Traceable source and sufficient observation context | Accept with retained context; not automatically verified. |
| Known actual date/year | Unknown source | Accept as incomplete when all other applicable validation and authorization rules pass. Preserve unknown-source status and do not mark the observation as verified. |
| Unknown date | Traceable source plus sufficient contextual evidence | May accept as incomplete on that evidence; preserve unknown date and do not invent precision or verification. |
| Unknown date | Unknown or untraceable source | Reject. |
| Any | Missing population value, negative/fractional value or unidentifiable village | Reject regardless of source/date completeness. |
| Comparable context, independent disagreeing evidence | Attributed competing observations | Preserve each context; no automatic winner. |
| Unchanged meaning/evidence and resubmission intent | Exact duplicate | No unnecessary additional observation. |

S23-F03 compares village, reference period/precision, population definition/coverage, value, source/citation context and submission intent. Same value/year alone does not establish equivalence. Independent corroboration is not discarded; distinguish a new observation from additional evidence for one assertion without selecting storage. An authorized correction identifies what meaning changes and preserves explanatory important-change evidence. Do not create a physical uniqueness rule here.

## QP remediation coverage

| ID | Adopted resolution | Behavioral evidence specification |
|---|---|---|
| QP-01 | Complete scoped matrix with separate T_C/G authority; no role inheritance. | All 56 PM cells; PA-14–PA-23/PA-28/PA-29. |
| QP-02 | D08 admission and D10 provenance with explicit incomplete outcomes. | PA-04–PA-10. |
| QP-03 | Same-principal self-verification denied; assessment tied to meaning/version. | PA-17–PA-20/PA-31. |
| QP-04 | Controlled retirement and independently restricted audit access. | PA-16/PA-21–PA-23/PA-33. |
| QP-05 | Distinguish exact duplicate, corroboration, competition and correction. | PA-05/PA-11–PA-13. |
| QP-06 | Explicit unknowns; no fabricated geography or English; creation minimum. | PA-24–PA-26/PA-30. |
| QP-07 | Representative-source inventory/rights review before real import. | PA-32; S23-F06 follow-up. |
| QP-08 | Record authority, rationale, traceability and truthful closure status. | S23-F07 follow-up and the review ledger. |

## Adopted S23 refinements

| ID | Binding refinement | Limits preserved |
|---|---|---|
| S23-F01 | Public reads cover eligible, appropriately attributable non-sensitive history/population; communicate conflict/incompleteness/unverified meaning. All profiles have the same public-read baseline. | Exclude private principal data, protected audit, internal annotations, sensitive metadata and retired content. Verification is not publication. Exact fields/publication authority remain U02; an unknown classification is not assumed public. Explicit D08 unknown-source admissions remain possible. |
| S23-F02 | Missing count or unidentifiable population subject rejects; new Village without current/common name rejects. Missing English alone accepts; no fabricated placeholders. | D08 date/source exceptions apply to population, not all history. U03 remains. |
| S23-F03 | Compare semantic observation context, provenance and intent, not merely year/value. | No one-observation-per-year uniqueness; independent corroboration retained; correction distinguished and auditable. |
| S23-F04 | Material changes alter asserted value, subject village, temporal/history meaning, population basis, relied-upon evidence or other interpreted meaning. Such changes cannot inherit prior verification. | Cosmetic formatting alone is not automatically material. Source changes can be material. Insufficient evidence cannot support a positive assessment. No broader cross-principal/organizational independence rule is adopted. |
| S23-F05 | Retirement removes ordinary public eligibility; protected evidence access is bounded and is not unrestricted archived-content access. | Permanent deletion needs independent documented authorization, justification and evaluation of history/provenance/privacy/evidence consequences. T_C/G do not provide that authority. No shared-source cascade or chosen erasure mechanism. |

S23-F06/F07 follow-up processes are adopted; the actual real-data, rights, ownership, review and formal closure evidence is incomplete. The [review](STEP_2_3_POLICY_REVIEW.md#s23-f06--representative-data-and-rights-follow-up) defines responsibilities, evidence fields, import restrictions and bounded deferral. Documenting a process does not approve sources, assign people or close a gate.

## Domain obligation refinements

These interpretations refine [DI-001–DI-013](DOMAIN_RELATIONSHIPS.md#confirmed-obligations-and-pending-invariants) without adding IDs or silently approving proposed relationship bounds.

| DI | Adopted interpretation | Decisions / cases |
|---|---|---|
| DI-001 | Stable contextual identity; no name-only merge. | D01; PA-01–PA-03. |
| DI-002 | Typed evidence-based names; current/common creation minimum; English availability preserved. | D02/D07; PA-25/PA-30. |
| DI-003 | Historical, independently attributed observations; no permanent total/year uniqueness. | D03/D08; PA-04/PA-05/PA-11–PA-13. |
| DI-004 | Claim-level multi-source attribution and sufficient traceable evidence; D08 bounded exceptions; P01 unapproved. | D04/D10; PA-07–PA-09/PA-19. |
| DI-005 | Selective important-change actor/time/action/target/explanation, trusted attribution and restricted inspection. | D11/D13; PA-13/PA-16/PA-27. |
| DI-006 | Preserve competition; explicit incomplete/rejected outcomes; no silent overwrite. | D03/D07/D08; PA-05–PA-13/PA-24. |
| DI-007 | Evidence-based geography; affiliation distinct from proximity; technical conventions deferred. | D07; PA-24. |
| DI-008 | Selected knowledge and feasible representative sample, no municipal workflows or quotas. | D12; PA-32. |
| DI-009 | Explicit default-deny operation/type/object scope; separate grants; managed principal meaning. | D09/D13; PA-14–PA-23/PA-28. |
| DI-010 | Non-negative integer count, actual value, identifiable subject, precision/provenance/duplicate policy. | D08/S23-F03; PA-04–PA-13. |
| DI-011 | Only optional reliable elevation/area; not a generic mandate for geographic measurements. | D07; PA-26. |
| DI-012 | Controlled retirement preserves necessary evidence; exceptional deletion separately authorized. | D11/S23-F05; PA-21–PA-23/PA-33. |
| DI-013 | Adopted lightweight independent, meaning/version-bound assessment; no automatic truth/publication. | D09/S23-F04; PA-17–PA-20/PA-31. |

## Deferred decision register

Deferral preserves a required future engineering decision; it is not an implementation choice. Dates remain the original roadmap proposals. No technology or mechanism below is selected. Risk describes premature commitment or missing evidence.

| ID / what remains | Why deferred | Approved constraints | Required evidence | Phase / revisit | Risk |
|---|---|---|---|---|---|
| DD-01 Physical ERD/schema | Conceptual analysis does not select tables/aggregates. | Relational persistence; preserve DC/DR meanings and approved policy. | Reviewed ERD/modeling rationale and alternatives. | Phase 3; OQ-015. | Locking an unreviewed decomposition. |
| DD-02 Keys/indexes | Workload and representation not selected. | Stable identity; NFR-010; no name-only identity. | Key rationale, query plans/workload and index trade-offs. | Phase 3; later measurements. | False identity/unsupported optimization. |
| DD-03 Physical uniqueness/deduplication | Semantic equivalence is approved; mechanism is not. | D03/D08/S23-F03, no village/year uniqueness. | Duplicate/corroboration/conflict/correction examples and race behavior. | Phase 3; OQ-003/OQ-004 technical part. | Lost independent evidence. |
| DD-04 ORM/raw SQL | Product and access strategy need design. | CON-003 requires ORM plus appropriate selected raw SQL; no quota. | Alternatives and justified data-access examples/tests. | Phase 3; OQ-015. | Missing mandatory demonstration. |
| DD-05 Citation storage | Claim semantics do not select shared/embedded storage. | D04/D10; no required source-catalog API. | Citation/target identity and change examples. | Phase 3; OQ-005 technical part. | Source-use context lost. |
| DD-06 Verification persistence/version mechanism | Assessment meaning adopted; representation unselected. | Independent/current-meaning checks; no queue mandate. | Material/cosmetic/source-change and partial-failure evidence. | Phase 3; OQ-006 technical part. | Stale verification presented as current. |
| DD-07 Retirement persistence | Visibility/evidence effects adopted, physical method open. | D11; T_C; no cascade. | Retire/read/evidence lifecycle and consistency cases. | Phase 3; OQ-011 technical part. | Historical context lost. |
| DD-08 Retention/exceptional deletion mechanism | Privacy/evidence trade-offs require separate review. | S23-F05; independent case-specific authority and justification first. | Reviewed retention rationale and history/provenance/privacy effects. | Phase 3; before affected erasure design/execution. | Unauthorized irreversible evidence loss. |
| DD-09 Authentication framework/security configuration | Principal/access semantics adopted, controls not selected. | FR-021/FR-022; applicable password/CORS/rate-limit/secret decisions. | Threat/access review and justified control configuration. | Phase 3; OQ-016 technical part. | Mistaking policy approval for secure authentication. |
| DD-10 Tokens/sessions | Protocol and lifecycle trade-offs open. | Trusted identity; no JWT assumption. | Security/revocation/lifetime rationale and tests. | Phase 3; OQ-016. | Forged or stale access. |
| DD-11 Provisioning/delegation/revocation mechanics | Managed-principal semantics are approved; mechanisms open. | D13, trusted attribution, bounded assignment. | Human/client/delegation and revocation examples. | Phase 3; OQ-016. | Caller-forged attribution/escalation. |
| DD-12 CRS/units/precision | Need real data/provider conventions. | D07; no fabricated geography, optional reliable area/elevation. | Source/provider comparison and geographic fixtures. | Phase 3; OQ-009 technical part. | Incompatible measurements. |
| DD-13 Provider/integration contract | No provider or initiating benefit selected. | FR-020 mandatory; provider abstraction; host guards. | Useful-benefit comparison, current terms/limits/access evidence. | Phase 3; OQ-012. | Decorative or unusable integration. |
| DD-14 Retry/cache/rate-limit settings | Provider-specific failure behavior unknown. | NFR-001–NFR-005; justify retries/no retries and cache when useful. | Failure matrix, freshness/limits and rationale. | Phase 3; OQ-013. | Failure amplification or stale data. |
| DD-15 REST/DTO/errors/query/absence encoding | Semantics adopted, contract not selected. | Versioned REST, validation/errors, village search and relevant list controls. | Contract fixtures, mapping/error rationale and agreed documentation tool. | Phase 3; OQ-017. | Semantic policy lost at API boundary. |
| DD-16 Transactions/consistency | Need multi-step design and failure boundaries. | NFR-009; no success claim on required evidence failure. | Partial-failure/concurrency scenarios and reviewed boundaries. | Phase 3; OQ-015. | Accepted mutation without required accountability. |
| DD-17 Performance experiment/optimization | Need implemented system and measured baseline. | Read-heavy and authenticated write scenarios; average/p95/throughput/errors/bottleneck; one comparable measured improvement. | Evaluation plan, pilot/workload, root-cause analysis and before/after report; k6 or approved equivalent. | Phase 3 plan, Phase 7 entry pilot and Phase 7 measurement; OQ-014. | Unsupported SLA or optimization claims. |
| DD-18 Architecture/ADRs | No architecture/stack selection in Phase 2. | Allowed stack, clear/testable boundaries, at least 3 substantive ADRs. | Alternatives and maintainability/security/testability/scalability/efficiency rationale. | Phase 3; OQ-015. | Policy register mistaken for completed architecture ADRs. |
| DD-19 Deployment/environment | Execution choices and evidence expectations open. | Docker, organized configuration; no mandated cloud/SLA. | Clarified delivery expectations, clean-start and deployment evidence. | Phase 3 expectations, Phase 4 setup, Phase 8 delivery; OQ-018/OQ-019. | Unreproducible delivery or invented hosting obligation. |

## Remaining unresolved matters

| ID | Matter and boundary | Required human action |
|---|---|---|
| U01 | Actual retirement/audit recipients, issuer authority and scope are not assigned. T_C/G are conditional checks, not grants or blanket eligibility. | Record valid issuer, actual recipients, operation/type/object/evidence/field scope and review evidence before affected grant use. |
| U02 | Precise public/protected fields and publication authority remain incomplete. Unknown classification is not permission to publish. | Review concrete information/metadata examples and record field disclosure authority; keep protected/retired information excluded. |
| U03 | Admission of important non-population historical assertions lacking sufficient attribution remains undecided. | Review P01 explicitly; do not extend D08 to unrelated history or invent a source-verification queue. |
| U04 | Reviewed real-data inventory, provenance and usage rights are absent. | Execute S23-F06 evidence review or explicitly accept a bounded deferral; no real import is approved. |
| U05 | Named owners/reviewers, approval evidence references and formal closure are incomplete. | Execute S23-F07; record actual dates/evidence without inventing historical timestamps or team acceptance. |

**P01 — PROPOSED — PENDING HUMAN APPROVAL:** Reject requested admission of new/updated important non-population assertions until sufficient source evidence is supplied. This conservative proposal is not adopted, does not mandate a review queue/module, does not authorize deletion of existing content, and does not strengthen FR-018 or change FR-019's original capability classification. PA-19 identifies this unresolved branch rather than pretending it is executable approved behavior.

## Open-question disposition

The [question register](../../requirements/OPEN_QUESTIONS.md) retains original context, options, deadlines, source-related IDs, evidence requirements and gates. Policy approval is not formal closure.

| Question | Owner-approved policy | Remaining evidence / deferred design | Status |
|---|---|---|---|
| OQ-001 | D01 | Reviewed identity fixtures, owner/reviewer/closure; physical matching mechanism later. | Partially resolved; formal closure pending. |
| OQ-002 | D02 | Reviewed real naming examples, governance; physical storage/query conventions later. | Partially resolved; formal closure pending. |
| OQ-003 | D08 | Reviewed admission cases; precision encoding/physical equivalence later. | Partially resolved; formal closure pending. |
| OQ-004 | D03/D08/S23-F03 | Reviewed competition/corroboration/correction evidence; representation later. | Partially resolved; formal closure pending. |
| OQ-005 | D04/D10 | U02/U03/U04 where relevant; source/citation representation later. | Partially resolved; formal closure pending. |
| OQ-006 | D05/D09/S23-F01/F04 | U01/U02 and reviewed assignment/verification cases; enforcement mechanics later. | Partially resolved; formal closure pending. |
| OQ-007 | D06/D11 | U01, reviewed evidence inventory/access/retention rationale; storage later. | Partially resolved; formal closure pending. |
| OQ-008 | D07/D08/S23-F02 | U03, reviewed missing-data examples; response encoding later. | Partially resolved; formal closure pending. |
| OQ-009 | D07 | Real geography/reliability examples; units/CRS/precision/provider conventions later. | Partially resolved; formal closure pending. |
| OQ-010 | D12 | S23-F06 real inventory/rights and feasible selection evidence; sharing/cardinality not blanket-approved. | Partially resolved; formal closure pending. |
| OQ-011 | D06/D11/S23-F05 | U01, reviewed preservation/privacy/access rationale; mechanism later. | Partially resolved; formal closure pending. |
| OQ-016 | D09/D13 domain/principal/access semantics | U01/U02/U05 as relevant; protocol/framework/tokens/sessions/provisioning/security configuration remain Phase 3. | Policy aspect approved; partially resolved; formal closure pending. |

OQ-012/OQ-013/OQ-015/OQ-017 retain Phase 3 gates. OQ-014 retains Phase 3 planning and Phase 7 pilot/workload readiness. OQ-018 retains Phase 3 strategy/Phase 4 setup; OQ-019 Phase 3 expectations/Phase 8 delivery; OQ-020 early submission clarification. Do not group all later questions into a single wholly unresolved Phase 3 category. OQ-021 publication/merge evidence is available, while its named closure record remains pending. No Phase 3 decision is made here.

## Review and approval boundary

This record implements adopted policy documentation. [33 PA scenarios and 56 PM specifications](STEP_2_3_POLICY_ACCEPTANCE_CASES.md) describe expected behavior, not passing application tests. [The review](STEP_2_3_POLICY_REVIEW.md) records actual documentation validation and remaining human work. Formal Phase 2 Exit is **NOT DEMONSTRATED** until the required model/actor/use-case review, evidence/governance and accepted deferrals are recorded. No Phase 3 work is authorized by writing or merging this package.
