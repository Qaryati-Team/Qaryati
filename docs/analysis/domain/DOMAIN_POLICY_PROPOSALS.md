# Domain policy proposals and human decision requirements

These 12 Step 2.2 proposals are preserved as **historical engineering alternatives** for OQ-001–OQ-011 and the domain/access portion of OQ-016. Their original recommendation/evidence language below records that earlier state; it is not the current approval status of selected semantics. [Step 2.3 D01–D16/S23 refinements](STEP_2_3_DOMAIN_POLICY_DECISIONS.md) are now canonical owner-approved policy. A merged analysis PR alone did not approve them; the explicit owner decisions did. Unselected alternatives and decomposition/cardinalities are not automatically approved. Former P01 is now adopted through D16 under the explicit follow-up owner request; it is not an unapproved current choice.

The [question register](../../requirements/OPEN_QUESTIONS.md) now records precise partial dispositions while retaining original context/gates/evidence. All decision owners are **Unassigned pending team confirmation**; its proposed responsibilities, dates, gates and required closure evidence remain authoritative. Closure still needs a named owner, a dated decision/rationale, representative reviewed evidence, synchronized references and recorded acceptance. No deadline automatically closes a question. Phase 2 exit dates are planning proposals; representation/security/provider decisions retain their Phase 3 or later gates.

All examples below are synthetic reasoning fixtures, not factual claims about real villages. [Traceability](DOMAIN_TRACEABILITY.md) and [relationships/invariants](DOMAIN_RELATIONSHIPS.md) identify the affected concepts without imposing a data model implementation.

## DP-001 — OQ-001: Village identity and duplicates

**Problem:** Name similarity does not establish village identity; similarly named places and changed names can otherwise cause mistaken merges or duplicate knowledge.

**Alternatives and trade-offs:** Matching by name is simple but unsafe across scripts and locations. Reviewed identity context using names/location/affiliation is explainable but requires evidence and handling ambiguity. External identifiers can help when reliable but create coverage/dependency issues. None prescribes a physical identity mechanism.

**Recommendation:** **PROPOSED — PENDING HUMAN APPROVAL:** Treat village continuity as distinct from any name; use reviewed contextual evidence for ambiguous matches and explicit rejection/clarification when a confident distinction cannot be made. Do not silently merge or create a mandatory duplicate-review subsystem. This preserves meaning without selecting a matching algorithm.

**Effects:** DC-001/DC-002/DC-003; DR-001/DR-003; DI-001/DI-002; UC-001/UC-002/UC-004/UC-005/UC-012.

**Approval/evidence required:** Review same-name/different-place and changed-name/same-place examples; decide matching and ambiguous-submission outcomes. Preserve OQ-001's identity policy evidence and linked FR-001/BR-001. Owner remains unassigned.

## DP-002 — OQ-002: Alternative and historical names

**Problem:** Current/common, English, transliterated, alternative and historical meanings can overlap; a flat unqualified list loses meaning while strict exclusivity can invent it.

**Alternatives and trade-offs:** An untyped collection is simple but ambiguous. Name uses with documented roles/language context support interpretation but add classification decisions. Temporal qualifiers improve historical meaning when evidence exists but can imply false precision if compulsory.

**Recommendation:** **PROPOSED — PENDING HUMAN APPROVAL:** Use village-specific name-use meaning, with documented roles and known language/script context; allow overlap rather than assuming one role per text. Add temporal context only when supported. This is a semantic recommendation, not a prescribed representation or exact-one-current-name rule.

**Effects:** DC-001/DC-002; DR-001; DI-002; UC-001/UC-002/UC-004/UC-005. Search collation and encoding remain later contract work.

**Approval/evidence required:** Review current/English/alternative/transliterated/historical examples, unavailable-English cases and overlapping roles. Record accepted distinctions and update OQ-002 evidence; no fabricated dates/translations. Owner remains unassigned.

## DP-003 — OQ-003: Population validation and reference precision

**Problem:** Historical observations require interpretable context, while FR-011 says metadata should be present and does not define minimum accepted fields or unknown-date behavior.

**Alternatives and trade-offs:** A strict complete-record rule improves comparisons but excludes incomplete evidence and strengthens the baseline. Permitting explicitly incomplete observations preserves available evidence but complicates interpretation. Year-only versus more precise references must reflect actual evidence; arbitrary date precision loses fidelity.

**Recommendation:** **PROPOSED — PENDING HUMAN APPROVAL:** Preserve reference precision and known/unknown distinctions; review a minimum accepted observation separately from the recommended value/date/source set. Evaluate nonnegative integer counts, duplicate handling and date bounds against examples before adopting any rule. Do not convert FR-011 into an unconditional Must.

**Effects:** DC-005/DC-011; DR-002/DR-011; DI-003/DI-004/DI-010; UC-003/UC-006/UC-008/UC-012.

**Approval/evidence required:** Valid/invalid/incomplete observation fixtures, minimum-record decision, reference precision and retained Should wording unless a stricter team rule is explicitly approved. OQ-003 owner remains unassigned.

## DP-004 — OQ-004: Conflicting population observations and revisions

**Problem:** Two sources may report different counts for comparable village/time contexts; a newer submission is not automatically a correction or a more reliable truth.

**Alternatives and trade-offs:** Parallel attributed observations preserve disagreement but require clear retrieval meaning. Explicit rejection avoids ambiguous accepted data but excludes the competing observation. Reviewed reconciliation can explain a chosen interpretation but adds authority, evidence and workflow decisions.

**Recommendation:** **PROPOSED — PENDING HUMAN APPROVAL:** Prefer preserving attributable competing observations where feasible, with explicit retrieval context and no automatic winner; compare this with an explicit-rejection policy before adoption. Do not impose one observation per village/year or a manual approval queue. A revision must be distinguished from adding a competing observation.

**Effects:** DC-005/DC-011/DC-013; DR-002/DR-011/DR-013; DI-003/DI-006; UC-003/UC-006/UC-012.

**Approval/evidence required:** For synthetic same-year counts of 1,200 and 1,450 from different sources, record the accepted write and retrieval outcomes under the chosen policy and its rationale. These numbers are not validation limits or historical data. Preserve OQ-004's two-source evidence requirement. Owner remains unassigned.

## DP-005 — OQ-005: Source attribution, importance and reliability

**Problem:** Important history/population must support attributable origin, but importance, citation context, source identity and reliability criteria are undefined.

**Alternatives and trade-offs:** Embedded references minimize independent lifecycle but may repeat metadata. Shared source identity supports reuse but adds identity/maintenance concerns. A combination can separate source identity from citation-specific context but requires a justified boundary. Numerical reliability rankings simplify comparison while risking unsupported certainty.

**Recommendation:** **PROPOSED — PENDING HUMAN APPROVAL:** First define important assertions and sufficient origin evidence; permit several sources per target and citation-specific context. Prefer explainable source/reliability evidence over an automatic truth or trust score. Defer embedded/shared representation; a catalog interface is not required merely because InformationSource is modeled.

**Effects:** DC-005/DC-006/DC-011 and VR-001; DR-011/DR-016; DI-004/DI-006; UC-002/UC-003/UC-006/UC-007/UC-008/UC-011/UC-012.

**Approval/evidence required:** Reviewed important-information definition, source types, origin/citation examples and reliability interpretation. Resolve semantic evidence at Phase 2 exit; representation later under OQ-005. Owner remains unassigned.

## DP-006 — OQ-006: Verification and access-control authority

**Problem:** The team must define create/edit/verify/remove authority by information type, but neither the three candidate roles nor a verification state/workflow is prescribed.

**Alternatives and trade-offs:** Role groupings are understandable but can overgrant broad access. Attribute/ownership scope can express finer restrictions but increases policy complexity. Verification as an annotation is lighter than a stateful review process; a separate review process adds lifecycle and separation-of-duty concerns. Documented verification authority within maintenance may need no independent object.

**Recommendation:** **PROPOSED — PENDING HUMAN APPROVAL:** Review the existing operation/type/scope matrix under least privilege before selecting enforcement. Define what verification means first and retain DC-012 only if a separate assessment concept is useful. Do not infer an administrator's content powers, public reads, mandatory two-person review or automatic self-verification permission.

**Effects:** DC-012/DC-014; DR-012/DR-015; DI-009/DI-013; UC-010/UC-011/UC-012/UC-013/UC-014/UC-015 and protected maintenance cases.

**Approval/evidence required:** Reviewed allowed/forbidden cases for each information type, public/protected read scope, verification effect, overlap/self-verification and assignment authority. The original 56 permission cells remain unchanged and pending. OQ-006 owner remains unassigned; this draft does not close the question.

## DP-007 — OQ-007: Important-change auditing

**Problem:** Who/when evidence is mandatory for important modifications, but important-change scope, evidence unit, viewers, retention and delegated-client attribution are not defined.

**Alternatives and trade-offs:** Selected change evidence minimizes sensitive data but requires sufficient context. Versions or before/after snapshots can aid explanation but add retention/privacy and lifecycle complexity. Reusing operational logs can be convenient but does not inherently provide the required domain evidence or correct access control.

**Recommendation:** **PROPOSED — PENDING HUMAN APPROVAL:** Define important-change examples and the minimum actor/time/affected-information meaning before representation. Grant audit inspection separately from content reading; preserve enough context to explain an important change without automatically retaining every payload or credential.

**Effects:** DC-013/DC-014 and VR-001; DR-013/DR-014; DI-005/DI-009/DI-012; important changes in UC-004–UC-008, conditional UC-009/UC-011–UC-013, and UC-014.

**Approval/evidence required:** Important-change inventory, actor/delegation examples, evidence-access and retention rationale. Storage, snapshots and transaction mechanics remain later decisions. OQ-007 owner remains unassigned.

## DP-008 — OQ-008: Incomplete information

**Problem:** Unknown, not applicable and not verified have different meanings; mandatory data capabilities do not justify invented values or acceptance of every incomplete submission.

**Alternatives and trade-offs:** Omission is simple but ambiguous. Explicit absence meanings improve interpretation but require vocabulary. Rejection of defined critical omissions improves integrity but can exclude useful partial evidence and needs a justified completeness policy.

**Recommendation:** **PROPOSED — PENDING HUMAN APPROVAL:** Use representative cases to distinguish unknown/not-applicable from verification status and decide which omissions block each goal. Preserve the known village context and reject or represent absence explicitly according to that policy. Do not select response encoding or an automatic incomplete-record lifecycle.

**Effects:** All knowledge concepts as applicable, especially DC-001/DC-002/DC-005; DI-002/DI-006/DI-010; UC-002–UC-008 and UC-012.

**Approval/evidence required:** Unavailable English, unknown population reference precision, unknown source and missing required identity examples with accepted/rejected/unknown outcomes. OQ-008 owner remains unassigned; encoding remains Phase 3.

## DP-009 — OQ-009: Geography, affiliation and reliability

**Problem:** Nearby-place meaning, affiliation changes, geographic precision and reliability of optional measurements are not specified.

**Alternatives and trade-offs:** Explicit geographic relationships preserve known meaning without inferred distances. Computed proximity can be useful but needs coordinates/thresholds and adds interpretation. A full administrative hierarchy improves navigation but is additional modeling work; contextual place references avoid requiring one now.

**Recommendation:** **PROPOSED — PENDING HUMAN APPROVAL:** Keep administrative affiliation and geographic relationship meanings distinct; use documented place context without requiring every target to be a managed Village. Keep optional area/elevation out when not elected or unreliable. Choose technical conventions only after data/provider needs are known.

**Effects:** DC-001/DC-003/DC-004; VR-002/VR-003; DR-003–DR-005; DI-007/DI-011; UC-001/UC-002/UC-004/UC-005, UC-009 only if geographic enrichment is selected.

**Approval/evidence required:** Reviewed affiliation/nearby/reliability/unknown examples and accepted vocabulary; coordinate units/system/precision later. No symmetry, self-reference, duplicate or distance rule is adopted. OQ-009 owner remains unassigned.

## DP-010 — OQ-010: Content selection, sharing and usage evidence

**Problem:** The assignment supplies examples, not data quotas, a national coverage target, rights evidence or canonical shared-content identity rules.

**Alternatives and trade-offs:** Village-scoped descriptions minimize identity management but may repeat regional information. Shared content identity can preserve cross-village context but introduces reconciliation/maintenance decisions. A small representative sample is feasible; a larger dataset can improve breadth only if sourcing, quality and time permit it.

**Recommendation:** **PROPOSED — PENDING HUMAN APPROVAL:** Start with a representative, attributable, permitted sample covering the difficult identity/population/history cases. Use broad conceptual village-relevance associations to avoid forcing exclusive ownership, without selecting a shared catalog or a quota. Combine economic/agricultural descriptions unless examples show distinct responsibilities.

**Effects:** DC-006–DC-010; DR-006–DR-010; DI-008; UC-002/UC-005/UC-007. All proposed sharing/cardinality choices need human review.

**Approval/evidence required:** Representative content inventory, attribution/usage evidence, feasible selection plan and shared-event/facility examples. Whether identical regional content is shared or village-scoped remains a recorded decision, not assumed implementation. OQ-010 owner remains unassigned.

## DP-011 — OQ-011: Removal and retention

**Problem:** Removing information can invalidate history, references and audit meaning. Permission definition does not prescribe a removal interface or destructive behavior.

**Alternatives and trade-offs:** Physical removal can reduce retained data but may defeat evidence/context. Withdrawal/retirement can preserve history but requires visibility and retention rules. Declining removal for a particular type minimizes risk but must be explicit in the authority policy. These are alternatives, not approved lifecycle states.

**Recommendation:** **PROPOSED — PENDING HUMAN APPROVAL:** Define removal's visibility/history/reference/evidence effects and authority before choosing a mechanism. Prefer preservation of interpretable evidence where justified; explicitly evaluate retention/privacy trade-offs. Do not infer cascading removal from a conceptual association or authorize destructive deletion here.

**Effects:** DC-001–DC-014 as affected, especially DC-005/DC-011/DC-013/DC-014; DI-005/DI-006/DI-012; UC-013 conditional and UC-014 evidence access.

**Approval/evidence required:** Reviewed removal cases, retention/access expectations and consistent audit/provenance/history outcomes. Any restoration or physical mechanism requires separate scope/design decisions. OQ-011 owner remains unassigned.

## DP-012 — OQ-016: Principal meaning and domain access expectations

**Problem:** A human responsibility, software caller, recognized principal and source author are different meanings. Conflating them can misattribute an important modification or overgrant access.

**Alternatives and trade-offs:** Direct human principals make authorship straightforward but may not fit delegated clients. Software principals need clear attribution/delegation semantics. Managed provisioning avoids unnecessary public account lifecycle but still needs ownership and revocation policy. Session/token/protocol choices belong later.

**Recommendation:** **PROPOSED — PENDING HUMAN APPROVAL:** Establish principal/actor attribution examples and type/scope authority first; represent only the identity reference needed by authentication and change evidence. Keep the optional access-maintenance interaction separate from content powers and postpone security protocol/configuration choices.

**Effects:** DC-014/DC-013/DC-012; DR-014/DR-015; DI-005/DI-009/DI-013; UC-010/UC-014/UC-015 and all protected cases.

**Approval/evidence required:** Reviewed human/delegated-client attribution, protected versus public access and forbidden-action examples; later security decisions cover applicable password/token/CORS/rate-limit/secret concerns. OQ-016 owner remains unassigned.

## Current adopted disposition and gate

| Historical proposal | Adopted semantic refinement | Still open |
|---|---|---|
| DP-001 | D01 | Evidence review and physical matching. |
| DP-002 | D02 | Real naming examples; storage/query conventions. |
| DP-003 | D08 | Reviewed cases; precision/validation implementation. |
| DP-004 | D03/D08/S23-F03 | Physical representation and correction mechanics. |
| DP-005 | D04/D10/D15/D16 | U02 concrete classification/authority evidence, U04 rights, formal review and citation storage; U03 core admission resolved. |
| DP-006 | D05/D09/D14/D15/S23-F01/F04 | U01/U02, enforcement/assessment representation. |
| DP-007 | D06/D11/D14/D15 | U01, evidence/retention mechanisms. |
| DP-008 | D07/D08/D15/D16/S23-F02 | Reviewed cases/response encoding; U03 core admission resolved. |
| DP-009 | D07 | Units/CRS/precision and unselected geographic rules. |
| DP-010 | D12 | Real inventory/rights and structural sharing choices. |
| DP-011 | D06/D11/D14/D15/S23-F05 | Actual grants and lifecycle/retention mechanism. |
| DP-012 | D09/D13/D14/D15 | OQ-016 protocol/framework/tokens/sessions/provisioning/security configuration in Phase 3. |

Named owners, reviewed evidence, retrievable authority and formal acceptance remain necessary; no OQ closes merely because its core policy was adopted. OQ-012/OQ-013/OQ-015/OQ-017 retain Phase 3 gates; OQ-014/018/019 retain split later checkpoints and OQ-020 early submission clarification. OQ-016 domain/principal/access semantics are approved while security mechanisms remain Phase 3. Phase 2 Exit remains unconfirmed; no Phase 3 work starts here.
