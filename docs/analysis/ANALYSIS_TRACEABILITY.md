# Step 2.1 analysis traceability and decision review

This document maps the approved Phase 1 functional baseline to proposed [actors](ACTORS_AND_ROLES.md) and [use cases](USE_CASES.md). It supplements, without replacing or changing, the original [76-row assignment traceability matrix](../requirements/REQUIREMENTS_TRACEABILITY.md). A mapping is analysis coverage, not implementation evidence, a new mandate or team acceptance.

## Coverage contract

All 26 original FRs appear once in the primary table: **23 Must, 2 Should, 1 Could**. All 23 mandatory outcomes have goal-level or explicit cross-cutting coverage; execution remains future work. Availability/applicability qualifiers, metadata recommendations and optional measurements retain their original strength.

ACT-001 is a consumer responsibility, ACT-002 contribution, ACT-003 candidate verification, ACT-004 candidate access maintenance and ACT-005 an external supporting provider. Role names are not permission approvals. Proposed interactions UC-011/UC-013/UC-015 do not become mandatory endpoints. UC-012 requires explicit handling, not necessarily a separate resolver. UC-014 makes inspection concrete without mandating an audit API.

FR-021/FR-022 apply to every protected interaction, not necessarily to every read. FR-025/FR-026 apply to every API-facing case; the common conditions and individual exceptions in USE_CASES.md are their behavioral coverage. FR-023 is an important-change postcondition on adopted village-information writes, not an internal “audit service” actor. Cells with no direct domain BR intentionally say so.

## Functional Requirement → Actor → Use Case → Business Rule

| FR | Original priority | Actors | Use-case coverage | BR connection / qualification | Unresolved dependency |
|---|---|---|---|---|---|
| FR-001 | Must | ACT-001, ACT-002 | UC-002, UC-004, UC-005 | BR-001: structured identity, no selected unique key. | OQ-001 |
| FR-002 | Must | ACT-001, ACT-002 | UC-002, UC-004, UC-005 | BR-002: current name; English when available, not fabricated. | OQ-002, OQ-008, OQ-017 |
| FR-003 | Must | ACT-001, ACT-002 | UC-002, UC-004, UC-005 | BR-002: applicable variants retain village context. | OQ-001, OQ-002 |
| FR-004 | Must | ACT-001, ACT-002 | UC-002, UC-004, UC-005 | BR-002: documented origin when available. | OQ-002, OQ-005 |
| FR-005 | Must | ACT-001, ACT-002 | UC-002, UC-004, UC-005 | BR-009: village geographic/administrative context. | OQ-009 |
| FR-006 | Must | ACT-001; UC-014's actors if an audit list is adopted | UC-001; UC-003 and UC-014 where list controls are relevant; common list condition | No dedicated query BR. BR-002/BR-009 contextualize name/geographic semantics only. | OQ-002, OQ-006, OQ-009, OQ-017 |
| FR-007 | Must | ACT-001, ACT-002 | UC-002, UC-004, UC-005 | BR-009: coordinates/structured location; conventions pending. | OQ-009 |
| FR-008 | Must | ACT-001, ACT-002 | UC-002, UC-004, UC-005 | BR-009: nearby places and relevant relationships. | OQ-009 |
| FR-009 | Could | ACT-001, ACT-002 | UC-002, UC-004, UC-005 only if elected | BR-010: reliable optional elevation/area. | OQ-009; optional adoption not inferred |
| FR-010 | Must | ACT-001, ACT-002 | UC-003, UC-006; UC-012 for conflict context | BR-003: historical observations, not one permanent total. | OQ-003, OQ-004 |
| FR-011 | Should | ACT-001, ACT-002 | UC-003, UC-006, UC-008; UC-012 for incomplete-input context | BR-003: metadata recommendation; BR-005 stronger attribution for important information. | OQ-003, OQ-005, OQ-008 |
| FR-012 | Must | ACT-001 | UC-003 | BR-003: retrievable village population history. | OQ-003, OQ-004, OQ-017 |
| FR-013 | Must | ACT-001, ACT-002 | UC-002, UC-007 | BR-012: overview and selected events. | OQ-005, OQ-008, OQ-010 |
| FR-014 | Must | ACT-001, ACT-002 | UC-002, UC-007 | BR-012: applicable landmarks, examples not a checklist. | OQ-010 |
| FR-015 | Must | ACT-001, ACT-002 | UC-002, UC-007 | BR-012: documented cultural characteristics. | OQ-010 |
| FR-016 | Must | ACT-001, ACT-002 | UC-002, UC-005 | No dedicated economy BR; BR-006 authorizes the maintenance, not an invented economy invariant. | OQ-006, OQ-010 |
| FR-017 | Must | ACT-001, ACT-002 | UC-002, UC-005 | BR-011/BR-012: selected facilities as supporting context, no municipal workflow. | OQ-010 |
| FR-018 | Should | ACT-001, ACT-002 | UC-002, UC-007, UC-008 | BR-005: broader historical metadata remains recommended. | OQ-005 |
| FR-019 | Must | ACT-001, ACT-002; ACT-003 for candidate verification evidence | UC-002, UC-003, UC-006, UC-007, UC-008; UC-011/UC-012 as evidence context | BR-005: source/origin capability for important history/population; no catalog CRUD mandate. | OQ-005, OQ-006 |
| FR-020 | Must | ACT-001 or ACT-002 (initiator pending); ACT-005 supporting | UC-009 | No direct integration BR. NFR-001–NFR-005 are primary; content BRs only if writes are adopted. | OQ-006, OQ-012, OQ-013 |
| FR-021 | Must | ACT-001 when protected; ACT-002, ACT-003, ACT-004 | UC-010; protected-case runtime guards throughout; UC-015 as optional operational support | No authentication-specific BR. BR-006 governs subsequent authority. | OQ-006, OQ-016 |
| FR-022 | Must | ACT-001–ACT-004 as applicable; ACT-005 has no local grant | Protected cases throughout; UC-004–UC-008; conditional UC-009/UC-011–UC-015 | BR-006 mandatory permission policy; BR-014 verification authority; BR-013 proposed lifecycle. | OQ-006, OQ-011, OQ-016 |
| FR-023 | Must | ACT-002; ACT-003 for adopted important changes; ACT-002/ACT-003/ACT-004 inspection grants pending | Important-change postconditions UC-004–UC-008, conditional UC-009/UC-011–UC-013; UC-014 inspection | BR-007: who/when; no mandated snapshots or public audit endpoint. UC-015 security events are not a new FR-023 mandate. | OQ-007, OQ-011 |
| FR-024 | Must | ACT-002; ACT-003 if manual resolution; ACT-001 reads retained outcomes | UC-012 and write alternatives; UC-002/UC-003 read effects; UC-013 lifecycle if adopted | BR-008: explicit conflict/incomplete handling; BR-004 population policy; BR-013 proposed removal implications. | OQ-003–OQ-008, OQ-011 |
| FR-025 | Must | Initiating actors for API-facing cases | Common conditions and validation/failure flows UC-001–UC-015 where API-facing; UC-006 population-specific | BR-004 population consistency; other BRs supply only their applicable domain checks. Numeric/uniqueness limits remain proposals. | OQ-003, OQ-009, OQ-017 |
| FR-026 | Must | Initiating actors for API-facing cases | Common conditions and error flows UC-001–UC-015 where API-facing | No direct domain BR; NFR-015/NFR-017 govern API boundary/error conventions. | OQ-017 |

### Reverse use-case check

The primary goal basis below excludes ubiquitous access/validation/error conditions already described above. It also excludes supporting list controls where those controls do not define the business goal: for example, FR-006 applies to a relevant UC-003 or adopted UC-014 list, while history retrieval and auditability remain their respective primary goals. The forward matrix and common conditions retain these supporting obligations. This distinction prevents cross-cutting FRs from disguising unsupported feature scope; a broad range must not imply that viewing, creating or editing one village performs discovery.

| Use case | Goal basis | Domain-rule basis | Scope status |
|---|---|---|---|
| UC-001 | FR-006 | No dedicated query BR; BR-002/BR-009 contextual | Required discovery. |
| UC-002 | FR-001–FR-005, FR-007–FR-009, FR-013–FR-019 | BR-001/BR-002/BR-005/BR-008–BR-012 as applicable | Required reading; optional/recommended content retains qualifiers. |
| UC-003 | FR-010/FR-011/FR-012/FR-019/FR-024 | BR-003/BR-005/BR-008 | Required history retrieval; metadata recommendation preserved. |
| UC-004 | FR-001–FR-005, FR-007–FR-009 | BR-001/BR-002/BR-006–BR-010 as applicable | Required storage outcome; proposed creation grouping. |
| UC-005 | FR-001–FR-005, FR-007–FR-009, FR-016/FR-017 | BR-001/BR-002/BR-006–BR-012 as applicable | Required maintenance outcome; no municipal workflow. |
| UC-006 | FR-010/FR-011/FR-019/FR-024/FR-025 | BR-003–BR-008 | Required population maintenance/consistency. |
| UC-007 | FR-013–FR-015, FR-018/FR-019 | BR-005–BR-008, BR-012 | Required selected/applicable history/heritage. |
| UC-008 | FR-019; FR-011/FR-018 recommended | BR-003/BR-005–BR-008 | Required attribution capability; no standalone catalog workflow. |
| UC-009 | FR-020 | No direct integration BR; content BRs conditional | Required useful integration; triggering goal/provider pending. |
| UC-010 | FR-021 | BR-006 for authority after authentication | Required identity establishment; protocol pending. |
| UC-011 | FR-022; FR-019 evidence context | BR-006/BR-014; BR-005/BR-007/BR-008 as applicable | Candidate interaction; mandatory verification-authority definition. |
| UC-012 | FR-024, FR-025 | BR-004/BR-008; BR-003/BR-005–BR-007 as applicable | Required policy handling; manual workflow conditional. |
| UC-013 | FR-022/FR-023/FR-024 | BR-006–BR-008; BR-013 proposed | Candidate removal operation; authority/lifecycle must be defined. |
| UC-014 | FR-023 | BR-007; BR-006 for scoped inspection | Required auditability; inspection channel/viewers pending. |
| UC-015 | FR-021/FR-022 motivate operational support only | BR-006; no account-CRUD mandate | Optional operational grouping; remove from product-facing scope if not adopted. |

No mandatory FR lacks an analysis mapping. Remaining gaps are **decision gaps**, not missing invented use cases: access/type grants, identity semantics, record completeness, verification meaning, evidence access, integration benefit and exact API behavior. A role matrix with pending cells does not satisfy final authorization acceptance testing; human policy decisions are still required. No unsupported mandatory use case is introduced.

## Requirements represented as quality attributes and constraints

| Baseline entries | Step 2.1 treatment / later evidence |
|---|---|
| NFR-001–NFR-005 | UC-009 external trust/failure behavior. Timeouts/failures contained; justify retry/no retry, limits, useful caching and provider abstraction. No provider, cache or failure timing is selected. |
| NFR-006–NFR-010 | Later design/implementation boundaries, testable rules, consistency and query/index decisions. Actor goals do not select architecture or persistence. Retain original must/should distinctions. |
| NFR-011–NFR-014 | Security/observability/configuration/testing obligations constrain future cases. Actor/time domain auditability is distinct from operational logging. No coverage percentage, uptime target or deployment host is invented. |
| NFR-015/NFR-017; FR-025/FR-026 | API-wide validation, relevant list controls, REST semantics, mapping and useful structured errors. Cross-cutting conditions, not artificial internal-function actors or one use case per validator. |
| NFR-016; CON-009 | Later read-heavy workload can use UC-001/UC-002/UC-003; authenticated create/update can use UC-004/UC-005/UC-006/UC-007. Measure average response time, p95, throughput, error rate and bottlenecks; justify one optimization with comparable before/after results. No numeric SLA or performance execution is claimed now. |
| CON-001–CON-008 | Allowed stack, relational/ORM/raw-SQL, versioning, access, Docker, useful integration and API documentation remain requirements for later phases, not new actors. No stack/schema/provider choice or API-tool equivalence approval now. |
| CON-010–CON-013 | Apply owner Git workflow to this documentation branch, focused commits, complete PR context and clean content. No direct main publication, history rewrite, merge or auto-merge. |
| CON-014–CON-018 | Future ADRs/final docs/deployment, December 1 deadline and bounded domain remain intact; use-case diagrams do not satisfy the later architecture diagram or ERD deliverable. |
| CON-019 | Original current-delivery restriction records Phase 1 context. The owner's later Step 2.1 request explicitly authorizes this analysis only; no backend, domain model, schema or infrastructure is produced here. |

BR-001 through BR-012 are addressed by the applicable goals and common conditions with their original qualifiers. BR-013 remains a **proposed** lifecycle policy in UC-013; BR-014 requires verification authority/meaning, with workflow conditional in UC-011. No approved BR text or status changes.

## Review of all 21 open questions

The original [open-question register](../requirements/OPEN_QUESTIONS.md) remains unchanged as an approved Phase 1 snapshot. **For each row below**, its decision owner remains **Unassigned pending team confirmation**, with the same proposed responsibility, proposed deadline, gate and required closure evidence in that register. Recommendations here are not assignments or accepted decisions. Closure still requires a named owner, dated rationale, reviewed representative evidence, synchronized requirement references and recorded acceptance. Dates remain planning proposals, not automatic closure or new instructor deadlines.

The original register and roadmap contain historical Phase 1 publication/entry status. The current verification evidence in [Step 2.1 review](STEP_2_1_REVIEW.md) supersedes that status for this task only: PR #1 is human-merged and the owner explicitly requested Step 2.1. This does not close any domain question or certify the entire Phase 2 exit gate.

| Question | Actor/use-case effect | Options and proposed recommendation with rationale | Step 2.2 / closure handling |
|---|---|---|---|
| OQ-001 — Identity/duplicates | ACT-001/ACT-002; UC-001/UC-002/UC-004/UC-005/UC-012 | Attribute-based distinction, external identifiers or manual duplicate review. Recommend reviewing same-name/different-place examples first; a name alone should not silently establish sameness. No identity key is selected. | Foundational domain input. Retain reviewed identity/duplicate examples and accepted identification meaning; implementation keys stay later. Pending. |
| OQ-002 — Name variants | ACT-001/ACT-002; UC-001/UC-002/UC-004/UC-005 | Typed variants, attributed collection, justified temporal qualifiers. Recommend documenting current/English/transliterated/historical meaning from real examples before representation choices, to preserve search meaning. | Domain semantics for Step 2.2; exact collation/encoding later. Original example/evidence requirement retained. Pending. |
| OQ-003 — Population precision/validation | ACT-001/ACT-002; UC-003/UC-006/UC-008/UC-012 | Year-only/full-date/explicit precision and unknown handling; nonnegative integer validation is only a proposal. Recommend representative valid/invalid/unknown observations before adopting rules, preserving the FR-011 should wording. | Foundational population meaning. Review minimum-record/precision/unknown outcomes; no numeric policy accepted. Pending. |
| OQ-004 — Conflicting observations | ACT-001/ACT-002; ACT-003 only if manual handling; UC-003/UC-006/UC-012 | Parallel attributed observations, explicit rejection, or reviewed reconciliation. Recommend comparing parallel preservation with rejection on two differing same-year sources; avoid silent replacement without prematurely selecting a winner/workflow. | Step 2.2 needs agreed conflict/retrieval examples or explicit reviewed deferral. Original two-source evidence retained. Pending. |
| OQ-005 — Sources/importance | ACT-001/ACT-002/ACT-003; UC-002/UC-003/UC-006–UC-008/UC-011/UC-012 | Embedded references, catalog or combination later. Recommend first defining “important” and what attribution identifies; this avoids accidental source-CRUD scope. | Attribution semantics at Phase 2 exit; representation at Phase 3. Original source-type/importance evidence retained. Pending. |
| OQ-006 — Actors/permissions/verification | ACT-001–ACT-004 and UC-001–UC-015 as applicable | Role grouping, attribute/ownership rules or combination; separate verification or documented authority without a queue. Recommend reviewing this matrix per operation/type and minimizing privileges before choosing an enforcement model. | Central actor/access dependency. Human review must resolve/explicitly defer read scope, verification meaning, grants and forbidden cases. This draft is evidence toward closure, not acceptance. Pending. |
| OQ-007 — Audit scope/evidence | ACT-002/ACT-003 modifications; ACT-002–ACT-004 candidate readers; UC-004–UC-008/UC-011–UC-014 and persisted UC-009 | Change-event evidence, versions or snapshots later. Recommend defining important-change examples, who/when evidence and viewer scope first; content readers must not inherit audit access. | Audit meaning/access/retention at Phase 2 exit; storage later. Original important-change inventory/access evidence retained. Pending. |
| OQ-008 — Incomplete information | ACT-001/ACT-002/ACT-003; UC-002–UC-008/UC-011/UC-012 | Explicit unknown/not-applicable, omission or rejection of defined critical gaps. Recommend distinguishing unavailable from unverified using examples, without fabricating values or choosing response encoding. | Foundational domain policy. Keep accepted/rejected/unknown fixtures and FR-024 linkage; API encoding later. Pending. |
| OQ-009 — Geographic meaning/reliability | ACT-001/ACT-002; ACT-005 only if geographic integration; UC-001/UC-002/UC-004/UC-005/UC-009 | Sourced relationships/precision; coordinate/unit alternatives later. Recommend agree nearby-place/reliability examples first and keep FR-009 optional. | Geographic semantics at Phase 2 exit; conventions/provider mapping at Phase 3. Original reviewed examples retained. Pending. |
| OQ-010 — Content/selection depth | ACT-002 and ACT-001 read goals; UC-002/UC-005/UC-007 | Small representative attributed sample or feasible larger dataset. Recommend a representative permitted sample to exercise names/history/conflicts without inventing a count or coverage quota. | Domain examples/test-data planning. Content inventory/usage evidence/selection plan still required. Pending. |
| OQ-011 — Removal/retention | ACT-002 and audit readers; UC-005–UC-008/UC-012/UC-013/UC-014 | Deletion with retained evidence, soft deletion or retirement later; not exposing removal is possible per type. Recommend define semantic removal/history/source effects before mechanisms. | Lifecycle examples at Phase 2 exit; physical mechanism later. Preserve retention/audit consistency evidence. Pending. |
| OQ-012 — Provider/benefit | ACT-005 and ACT-001 or ACT-002; UC-009 | Geolocation/geocoding/mapping or another useful API. Recommend articulate the enrichment benefit and initiating actor before a dated provider comparison; select no provider here. | Phase 3 selection/terms evidence. Step 2.2 can retain an external-system placeholder and unresolved goal detail. Pending. |
| OQ-013 — External failures/retries/cache | ACT-005 and UC-009 initiator | Limited eligible retries or justified none; selective caching or justified no cache. Recommend failure examples first, including timeout/limit/malformed response, then provider-informed trade-offs. | Phase 3 failure-policy matrix/justifications retained; no retry count/cache mechanism chosen. Pending. |
| OQ-014 — Performance workload/targets | ACT-001 read goals; ACT-002 authenticated writes | Pilot-derived workload/targets or instructor-agreed targets. Recommend representative read and authenticated create/update cases with fixed datasets/environment and all required metrics; no invented SLA. | Phase 3 plan, Phase 7 pilot/readiness. No performance execution in Step 2.1. Pending. |
| OQ-015 — Architecture/stack/persistence | No new actor; all goals constrain later design | Compare permitted options in Phase 3, informed by domain analysis. Recommend defer choice; actors/use cases are not evidence selecting architecture. | Phase 3 gate; Step 2.2 may clarify domain vocabulary only when authorized. At least three substantive ADRs remain future evidence. Pending. |
| OQ-016 — Authentication/security | ACT-001–ACT-004; UC-010/UC-015 and all protected cases | Managed provisioning or another justified model; session/token alternatives later. Recommend minimum principal/access expectations and threat cases now; keep provisioning/authentication design open. | Phase 2 actor/threat/access evidence, Phase 3 security decisions. No JWT/registration/recovery mandate. Pending. |
| OQ-017 — API contract/tools | All API initiators; especially UC-001/UC-003/UC-010 | Documented query/absence/error conventions and default tools or explicitly approved equivalents. Recommend retain semantic examples now, postpone routes/schemas/defaults to API design. | Phase 3 contract/tool evidence; no alternative-tool approval assumed. Pending. |
| OQ-018 — Tests/environments/observability | No internal test/logger actors; UC-009 failure tests and protected cases | Controlled fixtures/provider doubles with targeted integration checks. Recommend preserve case outcomes and sensitive-data concerns as later verification inputs, without prescribing tooling or coverage thresholds. | Phase 3 strategy and Phase 4 setup. Original policies/clean-start evidence retained. Pending. |
| OQ-019 — Deployment | No new business actor/use case | Reproducible Docker execution or an agreed hosted target. Recommend clarify expected evidence before hosting decisions; public URL/SLA not prescribed. | Phase 3 expectations/Phase 8 evidence; does not block actor analysis. Pending. |
| OQ-020 — Submission | No new business actor/use case | Instructor-confirmed cutoff/channel and proposed internal buffer. Recommend prompt human clarification while retaining December 1 official date. | Early clarification checkpoint; time/timezone/channel/presentation remain unknown. Original owner/follow-up requirement retained. Pending. |
| OQ-021 — Repository/access/acceptance | Delivery governance, not a product actor | Technical publication/history prerequisite now evidenced by merged PR #1, approved merge commit and authenticated ref inspection. Current owner request authorizes only Step 2.1. Recommend attach that evidence without implying domain acceptance. | Phase 2 entry technical/human-merge prerequisite satisfied for this task. Original log is preserved historically; named owner/closure record and ongoing review governance are not fabricated. Step 2.1 review remains pending. |

### Inputs for a future Step 2.2 task

Before starting Step 2.2, obtain human review and explicit authorization for that task. Confirm or assign owners for OQ-001–OQ-011 and the actor/access part of OQ-016, or explicitly accept the tracked unassigned-owner plan. Review the actor/type/operation matrix and unresolved verification/audit responsibility before treating it as policy. Step 2.2 can investigate domain questions; it need not wait for architecture/provider/API-tool choices. Foundational policies must be decided or explicitly deferred with impact/evidence by the Phase 2 exit gate. This Step 2.1 task does not begin that work or claim the exit gate has passed.
