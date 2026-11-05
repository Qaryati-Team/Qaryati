# Goal-level use cases

This analysis derives interactions from the approved [FR catalog](../requirements/FUNCTIONAL_REQUIREMENTS.md) and [business rules](../requirements/BUSINESS_RULES.md). It does not add approved requirements. Actor IDs and adopted scoped responsibilities are defined in [Actors and roles](ACTORS_AND_ROLES.md); requirement coverage and pending policy decisions are in [Analysis traceability](ANALYSIS_TRACEABILITY.md).

## Reading and common conditions

**Required outcome** means the underlying capability is mandatory, not that a dedicated endpoint or this decomposition is mandatory. **Candidate interaction** means a possible way to satisfy or operate a required policy; it is not an additional mandatory feature. FR-009 remains optional; FR-011 and FR-018 remain recommendations even when a flow can carry their data. Conditional available/applicable/selected information must not become a universal data checklist.

For every API-based case, validate request inputs (FR-025) and use consistent structured errors (FR-026), with REST/versioning conventions governed by NFR-015/NFR-017 and CON-004. Exact schemas, statuses, routes, list defaults and error fields remain OQ-017; this is not an API contract. Village resources support searching, filtering, sorting and pagination (FR-006). Other relevant list endpoints support pagination, filtering and sorting where applicable; searching additional resources is not mandatory unless separately supported and adopted. List relevance and query semantics remain pending.

For every protected action, recognize the authenticated principal (FR-021) and enforce the agreed operation/information-type/scope permission (FR-022). Authenticated identity is a success condition checked by runtime guards where required, not a compulsory `include` relationship or repeated login. Establishing access (UC-010) grants no content permission by itself. D09/S23-F01 adopt public reading of eligible non-sensitive information for every profile; protected metadata, audit evidence, private principal context and retired content remain excluded. D15 distinguishes public/protected classification from retirement lifecycle. The [U02 initial inventory](domain/FIELD_CLASSIFICATION_INVENTORY.md) guides review; actual classification authority and field-level disclosure evidence remain pending; unclassified or sensitive/restricted fields cannot leak through R. Admission, attribution or verification alone is not public eligibility.

For every important village-information modification, success must leave evidence of who changed it and when (FR-023/BR-007). D11 defines important identity/geography/population/history/source/verification/retirement changes and trusted actor/time/action/target/explanation evidence. Actual audit recipient/field scope remains U01; retention/storage mechanisms remain deferred. In the write cases, reject unauthorized/invalid input without accepting the requested change; never silently overwrite a conflict or fabricate missing data (FR-024). Failure must not be reported as success. Multi-step consistency and evidence-failure mechanics are later decisions (NFR-009), not a transaction/storage selection here.

“Agreed policy” now means the adopted [D01–D16 and S23 refinements](domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md) where resolved. U01/U02 operational evidence, U04/U05 source/governance evidence and Phase 3 contracts remain explicit dependencies. D16 adopts former P01 and resolves U03 core admission policy; implementation and formal review remain pending. [PA/PM cases](domain/STEP_2_3_POLICY_ACCEPTANCE_CASES.md) remain NOT EXECUTED — SPECIFICATION ONLY. Actor participation alone grants no authority; actual assignments must meet the canonical matrix. No UI, scheduler, internal database or application component is an actor.

### Entry, guards and outcome convention

**Preconditions** identify the domain-policy/configuration context needed to interpret a case. They are prerequisites for a defined success path, not assertions that a submitted request is valid, its target exists or its caller is authorized. Adopted lightweight verification, controlled retirement and bounded assignment semantics do not mandate separate endpoints or storage entities; conditional mechanisms still require design review.

**Runtime guards** identify conditions that must hold for successful execution. Evaluate the applicable input, target and access checks after the trigger and before protected disclosure or the requested mutation, including the checks shown in the main flow. Authentication is checked only where the agreed access policy requires it; no authentication requirement is added to public reads. The lookup/check order, HTTP statuses and error-disclosure details remain API/security-design decisions.

**Rejected entry** describes an attempted invocation that fails those guards: for example, malformed input, a required target that cannot be identified, or missing authority. Do not execute the requested mutation or disclose forbidden information. API invocations use the common structured-error contract; optional operational interactions use their adopted process's outcome conventions. A guard that cannot be evaluated because of an operational failure does not grant protected access or establish success.

**Alternative flows** describe legitimate variants or explicit domain-policy outcomes of an admitted interaction. Empty search results, an existing village with no population observations and unavailable conditional name information are not automatically entry errors. A policy-defined rejection of a valid conflicting/incomplete submission can successfully complete UC-012 without completing its attempted write. It is distinct from malformed or unauthorized entry.

**Failure and exception flows** cover operational failures during guard evaluation or admitted processing; they must not claim success. The successful postconditions apply only when the goal succeeds. Rejected entry leaves the requested mutation unapplied; multi-step failure consistency remains governed by NFR-009 without selecting a transaction mechanism here. These categories clarify the existing behavior without selecting policies or adding endpoints.

## UC-001 — Discover villages

**Use Case ID:** UC-001

**Classification:** Required outcome (FR-006).

**Goal:** Find relevant villages using supported discovery controls.

**Primary actor:** ACT-001 — Knowledge/API Consumer.

**Supporting actors:** None.

**Related Functional Requirements:** FR-006; cross-cutting FR-021, FR-022, FR-025, FR-026 where applicable.

**Preconditions:** The read-scope policy and supported discovery/query semantics are defined. A dataset may be empty; no matching record is required for valid discovery.

**Trigger:** The consumer submits a village-list/search request.

**Runtime guards:** Validate supported query controls and permitted result scope. Establish identity and check read authority only if discovery is protected by the agreed policy; query parameters cannot widen that scope.

**Rejected entry:** Malformed/unsupported controls or disallowed scope are rejected using the agreed structured outcome. No matches is the existing empty-result alternative, not rejected entry.

**Main success scenario:**

1. The consumer supplies supported search, filter, order and page controls as needed.
2. Qaryati validates the controls and determines the permitted result scope.
3. Qaryati returns matching structured village summaries with the agreed ordering and page contract.
4. The consumer can retrieve subsequent pages within that contract.

**Alternative flows:** No matches returns the agreed empty-result representation. Defaults apply only where documented. Village searching, filtering, sorting and pagination are independently usable/testable; other relevant lists follow the common pagination/filtering/sorting obligations where applicable.

**Failure and exception flows:** A query/authorization-check or retrieval outage returns the agreed operational error without exposing restricted information or claiming a successful result.

**Postconditions:** No domain information is changed; the result reflects the permitted query. Across fixed data, stable order and no intervening writes, paging preserves the expected set without omissions/repetition.

**Authorization considerations:** Public eligible discovery follows R for every profile; protected field classification remains U02, and query parameters cannot widen authority.

**Relevant business rules:** BR-002/BR-009 constrain interpretation of name/geographic queries once adopted; BR-006 governs protected scope. No name-matching algorithm is prescribed.

**Open decisions:** OQ-002, OQ-006, OQ-009, OQ-016, OQ-017 (fields, name meaning, ordering/ties, list relevance, defaults and paging).

## UC-002 — View village knowledge

**Use Case ID:** UC-002

**Classification:** Required outcome; optional and recommended information retains its qualifiers.

**Goal:** Understand a village through structured, contextual, attributable knowledge.

**Primary actor:** ACT-001 — Knowledge/API Consumer.

**Supporting actors:** None. Live external enrichment is UC-009 only if the integration contract adopts it.

**Related Functional Requirements:** FR-001, FR-002, FR-003, FR-004, FR-005, FR-007, FR-008, FR-009 (optional), FR-013, FR-014, FR-015, FR-016, FR-017, FR-018 (recommended), FR-019; common access/validation/error conditions apply.

**Preconditions:** Village identity, read-scope and missing-information conventions are defined. Target existence and the caller's permission are established by runtime guards, not assumed before invocation.

**Trigger:** The consumer requests village information.

**Runtime guards:** Validate the target identifier, resolve an unambiguous village and enforce the permitted information scope. Authenticate only if the agreed read policy requires it, before protected disclosure.

**Rejected entry:** Malformed identifiers, unknown/ambiguous villages or forbidden access produce the agreed structured outcome without disclosing restricted information. Absence of conditional English/name-origin data follows the existing alternative.

**Main success scenario:**

1. The consumer identifies the intended village under the agreed identity semantics.
2. Qaryati returns structured identity, current/common name, available English name, applicable variants and documented naming origin.
3. It returns the village's administrative/location context, relationships, historical overview and selected events, applicable landmarks/heritage, economy and selected facilities.
4. Important historical information can identify its associated source/origin; applicable recommended metadata can accompany it.

**Alternative flows:** Unavailable English/name-origin information is not invented. Optional reliable elevation/area appears only if adopted and available. Unknown or incomplete information follows the agreed representation. Population history is retrievable through UC-003; no combined endpoint is implied.

**Failure and exception flows:** Target-resolution, access-check or retrieval failure is reported without claiming missing information is verified or absent.

**Postconditions:** The consumer receives permitted structured information retaining village and source associations. No information is modified.

**Authorization considerations:** Public eligible reading is adopted; precise sensitive/reference field classification remains U02. Acting as a consumer confers no write or audit-read permission.

**Relevant business rules:** BR-001, BR-002, BR-005, BR-006, BR-008, BR-009, BR-010 (optional), BR-011, BR-012.

**Open decisions:** OQ-001, OQ-002, OQ-005, OQ-006, OQ-008, OQ-009, OQ-010, OQ-017.

## UC-003 — Retrieve population history

**Use Case ID:** UC-003

**Classification:** Required outcome; FR-011 metadata remains recommended.

**Goal:** Retrieve population observations in their historical and source context rather than one permanent total.

**Primary actor:** ACT-001 — Knowledge/API Consumer.

**Supporting actors:** None.

**Related Functional Requirements:** FR-010, FR-011 (recommended), FR-012, FR-019, FR-024; FR-006 for relevant list controls, plus common access/validation/error conditions.

**Preconditions:** History retrieval, relevant list controls, read scope and conflict/absence policies are defined. No observation is required for a valid empty-history result.

**Trigger:** The consumer requests population history for a village.

**Runtime guards:** Validate the village identifier and any supported list controls, establish that the target village exists and enforce history/source read scope. Authenticate only if that scope is protected.

**Rejected entry:** An unknown/unidentifiable village, invalid query or forbidden access uses the documented structured outcome. A known village with no observations follows the empty-history alternative.

**Main success scenario:**

1. The consumer identifies the village and supplies any supported list controls.
2. Qaryati retrieves permitted historical observations without collapsing them into one permanent population value.
3. The response preserves each observation's village association and supplied value/reference date/source context under the agreed contract.
4. Important population information can identify its source/origin; conflicting/incomplete observations appear according to the chosen explicit policy.

**Alternative flows:** No observations yields the agreed empty-history outcome. Preserve independently attributed competing observations with explicit context rather than selecting a winner. Metadata absence follows the incomplete-data policy, preserving the FR-011 recommendation.

**Failure and exception flows:** An access-check or history-retrieval failure is reported as an operational error. Do not replace an unavailable history with a fabricated population total.

**Postconditions:** Historical observations remain unchanged and retrievable; the result preserves agreed historical/provenance meaning.

**Authorization considerations:** Eligible history/source context uses public R with explicit uncertainty; protected source fields and retired information are excluded. R never implies audit access.

**Relevant business rules:** BR-003, BR-005, BR-006, BR-008.

**Open decisions:** OQ-003, OQ-004, OQ-005, OQ-006, OQ-008, OQ-017.

## UC-004 — Create a village record

**Use Case ID:** UC-004

**Classification:** Required information-storage outcome; creation interaction grouping is proposed.

**Goal:** Establish a structured village record with supported identity and location information.

**Primary actor:** ACT-002 — Knowledge Contributor.

**Supporting actors:** None; provider assistance is conditional UC-009, not a required dependency.

**Related Functional Requirements:** FR-001, FR-002, FR-003, FR-004, FR-005, FR-007, FR-008, FR-009 (optional), FR-021, FR-022, FR-023, FR-024, FR-025, FR-026.

**Preconditions:** D01/D02/D07 and S23-F02 define stable contextual identity and the current/common-name creation minimum. Creation requires scoped Contributor authority; identifiable context is required, not fabricated coordinates/English. Other mandatory representational capabilities remain supported through maintenance; no incomplete-record lifecycle or physical matching mechanism is selected.

**Trigger:** The contributor submits a proposed new village record.

**Runtime guards:** Authenticate the protected create attempt, check create authority for the supplied types/scope, validate input and evaluate village distinction under the agreed duplicate/completeness policy. Do not require an existing target village for creation.

**Rejected entry:** Missing/invalid authentication, forbidden creation scope or input rejected by a defined entry rule does not create a village. An unavailable English representation alone is not a rejection reason. Explicit duplicate/conflict handling follows the agreed alternative/UC-012.

**Main success scenario:**

1. The contributor supplies structured identity/current name, available English representation, applicable variants/origin, administrative affiliation and geographic information under the agreed input policy.
2. Qaryati checks create authority, input validity and the agreed distinction from existing villages.
3. It handles conflicts/incompleteness explicitly; only input accepted by those policies proceeds.
4. It establishes the village information and makes important changes auditable with actor/time.
5. It returns the agreed success outcome identifying the created village for later retrieval.

**Alternative flows:** Missing English representation alone is not grounds for rejection. Name variants are conditional. Reliable elevation/area is optional. Same-name villages remain distinct when context distinguishes them; renaming preserves identity. Unidentifiable or missing-current/common-name creation is rejected. Ambiguous identity needs clarification or explicit rejection, never silent merge. Missing coordinates/affiliation remains explicit unknown where the subject is identifiable; UC-012 handles conflict/incompleteness.

**Failure and exception flows:** Creation, access-check or required audit-evidence failure must not be reported as successful creation; multi-step consistency behavior remains a later design decision.

**Postconditions:** On success, a structured village is retrievable with its accepted associations and required audit evidence. Existing villages are not silently overwritten.

**Authorization considerations:** Create rights are scoped by information type; any new important naming-origin/historical assertion also needs D16 traceable origin. Create does not imply verify, remove, or manage accounts. A provider cannot create on its own authority.

**Relevant business rules:** BR-001, BR-002, BR-006, BR-007, BR-008, BR-009, BR-010 (optional).

**Open decisions:** OQ-001, OQ-002, OQ-006, OQ-007, OQ-008, OQ-009, OQ-016, OQ-017.

## UC-005 — Maintain village profile and context

**Use Case ID:** UC-005

**Classification:** Required information-maintenance outcome; interaction grouping is proposed.

**Goal:** Maintain structured identity, geography, economy and supporting facility knowledge for an existing village.

**Primary actor:** ACT-002 — Knowledge Contributor.

**Supporting actors:** None; optional provider assistance is UC-009 if adopted.

**Related Functional Requirements:** FR-001, FR-002, FR-003, FR-004, FR-005, FR-007, FR-008, FR-009 (optional), FR-016, FR-017, FR-021, FR-022, FR-023, FR-024, FR-025, FR-026.

**Preconditions:** Identity/name/geographic/content policies and the per-type update authority are defined. Target existence and the contributor's current authority are checked at runtime.

**Trigger:** The contributor submits additions or revisions to village profile/context information.

**Runtime guards:** Authenticate the protected update, identify the existing village, check authority for each targeted information type/scope and validate the proposed additions/revisions. Apply the agreed conflict/incomplete policy to admitted submissions.

**Rejected entry:** Unknown/unidentifiable village, forbidden type/scope, missing/invalid authentication or input that fails an entry rule leaves the requested change unapplied. Domain-policy conflict outcomes follow the existing alternative/UC-012.

**Main success scenario:**

1. The contributor identifies the village and intended identity/name, affiliation/location, relationship, economy or selected-facility change.
2. Qaryati checks authority for the targeted types and validates the supplied information.
3. It applies the agreed conflict/incomplete handling rather than silently overwriting prior information.
4. It records accepted changes with actor/time auditability for important modifications and returns the agreed outcome.

**Alternative flows:** Unchanged or unavailable optional/applicable fields follow the agreed contract, without fabricated values. Population observations use UC-006 and history/heritage uses UC-007. Maintaining an attachment may use UC-008 without a separate endpoint.

**Failure and exception flows:** Access-check, update or required evidence failure returns an operational error without claiming success; exact multi-part consistency remains undecided.

**Postconditions:** Accepted information remains associated with the intended village; important changes identify actor/time. Prior information is handled under the explicit policy.

**Authorization considerations:** An economy edit does not imply population or geographic edit authority. A new/materially revised important naming-origin/historical assertion needs D16 origin evidence; unsupported substantive admission is rejected without silently modifying existing accepted information. No complaint, ticket or facility service-management powers exist.

**Relevant business rules:** BR-001, BR-002, BR-006, BR-007, BR-008, BR-009, BR-010 (optional), BR-011, BR-012.

**Open decisions:** OQ-001, OQ-002, OQ-006, OQ-007, OQ-008, OQ-009, OQ-010, OQ-011 (removal, handled separately), OQ-017.

## UC-006 — Record or revise a population observation

**Use Case ID:** UC-006

**Classification:** Required outcome; metadata recommendation and chosen validation policy remain distinct.

**Goal:** Add or revise population information while preserving historical context, source meaning and explicit conflict outcomes.

**Primary actor:** ACT-002 — Knowledge Contributor.

**Supporting actors:** None.

**Related Functional Requirements:** FR-010, FR-011 (recommended), FR-019, FR-021, FR-022, FR-023, FR-024, FR-025, FR-026.

**Preconditions:** Population authority, reference precision, accepted minimum input, revision meaning, importance and consistency/conflict policies are defined. The target village and any observation being revised are identified at runtime.

**Trigger:** The contributor submits a population observation or an identified revision.

**Runtime guards:** Authenticate the protected population write, check its type/scope, resolve the village and any revision target, and validate the request against agreed population rules. Incomplete input allowed by those rules is not automatically invalid.

**Rejected entry:** Missing/invalid authentication, forbidden scope, unknown required target, malformed input or a violation of an agreed entry/validation rule is not accepted. A valid attributed conflict follows UC-012; rejection there is an explicit policy outcome.

**Main success scenario:**

1. The contributor identifies the village/observation and supplies the observation and available date/source evidence under the agreed policy.
2. Qaryati validates the request and the team-defined population consistency rules.
3. It determines whether the submission adds historical information, revises an observation, conflicts, or is incomplete under that policy.
4. It applies the approved outcome without replacing history with one permanent number; important information retains attributable origin capability.
5. It makes important modifications auditable with actor/time and returns the accepted outcome.

**Alternative flows:** D08/S23-F02/F03 require an identifiable village and actual non-negative integer count; missing/negative/fractional values reject. Known reference date + unknown source accepts as incomplete when all other applicable validation/authorization rules pass; preserve unknown source and do not mark verified. Unknown date + traceable source may accept incomplete only with sufficient contextual evidence; both unknown reject. Preserve actual precision, independent competing observations and corroboration without a winner or village/year uniqueness. Exact unchanged resubmission adds no unnecessary observation; an authorized correction identifies changed meaning and leaves required audit evidence. Materially changed meaning cannot inherit previous verification. Rejection is not a successful write; UC-012 handles host policy outcomes.

**Failure and exception flows:** Access-check, population-write or required evidence failure must not claim an observation was recorded successfully; prior information is not silently replaced.

**Postconditions:** Successful accepted observations/revisions are retrievable through UC-003 with historical context and required attribution/audit capability. Rejected inputs do not change the existing observation.

**Authorization considerations:** Population write authority does not grant verification or source-catalog administration. Trusted actor attribution cannot be set by an arbitrary source-name field.

**Relevant business rules:** BR-003, BR-004, BR-005, BR-006, BR-007, BR-008.

**Open decisions:** OQ-003, OQ-004, OQ-005, OQ-006, OQ-007, OQ-008, OQ-011 (revision versus removal), OQ-017.

## UC-007 — Maintain history, landmarks and heritage

**Use Case ID:** UC-007

**Classification:** Required outcome for overview, selected events and applicable documented content; FR-018 remains recommended.

**Goal:** Maintain the village's historical and cultural knowledge with appropriate source associations.

**Primary actor:** ACT-002 — Knowledge Contributor.

**Supporting actors:** None.

**Related Functional Requirements:** FR-013, FR-014, FR-015, FR-018 (recommended), FR-019, FR-021, FR-022, FR-023, FR-024, FR-025, FR-026.

**Preconditions:** History/heritage authority, content selection, importance and reference policies are defined. Village/content target existence is determined at runtime.

**Trigger:** The contributor submits an overview, selected event, applicable landmark or documented cultural characteristic addition/revision.

**Runtime guards:** Authenticate the protected change, identify the existing village and any revision target, check the relevant overview/event/landmark/heritage scope and validate the supplied information.

**Rejected entry:** Unknown required target, missing/invalid authentication, forbidden content scope or entry-invalid input is not accepted. Applicable content absence and valid conflicting/incomplete submissions follow the existing alternatives and agreed policy.

**Main success scenario:**

1. The contributor identifies the village, content type and proposed information, supplying available reference evidence.
2. Qaryati checks authority and validity and follows the agreed conflict/incomplete policy.
3. It maintains the village association and source/origin capability for important historical information; broader applicable reference metadata is supported as recommended.
4. It makes important modifications auditable and returns the accepted outcome.

**Alternative flows:** A village need not have every example landmark/facility/culture type. Adding source evidence can be part of this goal or UC-008. Conflicting accounts follow UC-012 rather than unrecorded replacement.

**Failure and exception flows:** Access-check, content-write or required evidence failure returns the agreed operational error without claiming the content was maintained successfully.

**Postconditions:** Accepted overview/content remains associated with the village, source context and required change evidence; prior information follows the explicit policy.

**Authorization considerations:** Enforce type/scope for overview, events, landmarks and heritage rather than assuming one unlimited editor. Verification requires independently assigned Verifier scope and cannot be self-verification; D16 rejects new or materially revised important non-population historical assertions without sufficient traceable origin, leaving existing accepted information unchanged by that request. Suitable lawful attributable oral/archival/published evidence can qualify; no academic citation is required for every ordinary field. Adequate evidence permits guarded admission, not automatic verification/publication. D08 population exceptions are unchanged, and D16 authorizes no automatic existing-content cleanup.

**Relevant business rules:** BR-005, BR-006, BR-007, BR-008, BR-012.

**Open decisions:** OQ-005, OQ-006, OQ-007, OQ-008, OQ-010, OQ-011 (removal), OQ-017.

## UC-008 — Attribute information to a source

**Use Case ID:** UC-008

**Classification:** Required attribution capability for important history/population; standalone interaction is not required.

**Goal:** Make the source/origin of a specific piece of information identifiable.

**Primary actor:** ACT-002 — Knowledge Contributor.

**Supporting actors:** None. A cited publication is evidence, not an actor unless it actively participates in an integration.

**Related Functional Requirements:** FR-019; FR-011 and FR-018 for recommended metadata; FR-021, FR-022, FR-023, FR-024, FR-025, FR-026 for the protected modification.

**Preconditions:** Attribution semantics and target-content authority are defined. The target can be existing population/history information or information accepted within the same host submission; no standalone reference subsystem is assumed.

**Trigger:** The contributor supplies or revises an origin/reference association with information, including during UC-006/UC-007.

**Runtime guards:** Authenticate the protected reference change, resolve the existing or same-submission target, check authority to maintain that content and validate the proposed association/evidence under the agreed reference policy.

**Rejected entry:** Missing/invalid authentication, a missing or forbidden target, or an invalid association request does not alter a reference. For an embedded attachment, the host operation's accepted target satisfies the target guard. Conflicting attribution follows the explicit policy.

**Main success scenario:**

1. The contributor identifies the target content and supplies reference/origin evidence.
2. Qaryati checks target-content authority and the accepted attribution requirements.
3. It associates one or more sources and citation-use context with the specific claim under D04/D10. Evidence must identify/locate its origin using available bibliographic/URL/locator context; a vague label alone is insufficient and no source automatically proves truth.
4. It preserves required important-change evidence and returns an outcome through which the association can be retrieved by permitted consumers.

**Alternative flows:** Embedded references, a shared catalog or a combination are future representation options. Recommended metadata on other content stays optional unless separately adopted. Conflicting attribution follows the explicit conflict policy.

**Failure and exception flows:** Access-check, reference-association or required evidence failure returns an operational error without claiming the association succeeded.

**Postconditions:** On success, the relevant source/origin is identifiable from the associated permitted content. No standalone source creation/update/delete subsystem is implied.

**Authorization considerations:** Target-content permissions govern reference changes; attaching a source grants no broader content or verification authority. Sensitive reference fields remain protected pending precise U02 classification; a citation does not confer public eligibility or verification.

**Relevant business rules:** BR-003 (population metadata recommendation), BR-005, BR-006, BR-007, BR-008.

**Open decisions:** OQ-003, OQ-005, OQ-006, OQ-007, OQ-008, OQ-017.

## UC-009 — Enrich village information using an external API

**Use Case ID:** UC-009

**Classification:** Required integration outcome; exact benefit, initiator and interaction placement remain pending.

**Goal:** Improve village information with useful external information while containing provider failures.

**Primary actor:** ACT-001 or ACT-002, depending on whether the selected benefit is read enrichment or authorized content maintenance. This alternative is unresolved, not two required invocation modes.

**Supporting actors:** ACT-005 — External Village Information Provider.

**Related Functional Requirements:** FR-020; FR-025 and FR-026 for API-facing outcomes; FR-021/FR-022 when protected, FR-023/FR-024 if information is persisted. FR-007/FR-008 are conditional contextual links only if geographic enrichment is chosen.

**Preconditions:** A useful integration contract, provider-access arrangement and initiating-operation/failure/rate-limit policies are defined. This does not assume provider availability, a permitted caller or a writable local village.

**Trigger:** The actor requests an operation for which the selected contract uses external information.

**Runtime guards:** Validate the initiating request and required village context. Enforce initiating-operation access, authenticating only when protected; if persistence is adopted, also check the local content-write authority and target rules before applying returned data.

**Rejected entry:** Invalid initiating input, an unknown required target or forbidden initiating/write scope rejects that requested operation. Do not treat provider credentials as local authority or require write authority for an adopted read-only enrichment.

**Main success scenario:**

1. Qaryati checks the initiating operation's inputs and any required permission.
2. It obtains information from the selected external API under its documented usage/limit policy.
3. It validates/interprets that external information under the agreed village context and contract.
4. It returns the useful enrichment, or applies it through an authorized content operation if persistence is adopted, with applicable validation/conflict/audit obligations.

**Alternative flows:** Caching is used only when justified as useful; no caching mechanism or freshness limit is chosen. A read-only result is possible. Persistence is an alternative requiring local authority, not a provider privilege. No standalone enrichment operation is adopted by the matrix; the required useful FR-020 integration occurs within an authorized selected host operation. No bulk import or scheduled refresh is mandated.

**Failure and exception flows:** Provider timeout, unavailability, malformed response and rate limiting are contained without crashing Qaryati. Return the agreed failure/degraded outcome without claiming successful enrichment. Retries or their absence must be justified; pre-existing local knowledge follows the agreed fallback policy rather than being fabricated or erased. Access-check or local persistence/evidence failures also do not establish success.

**Postconditions:** Success supplies the approved enrichment benefit; any important persisted change remains attributable/auditable. Failure is contained and accurately reported, with local-data effects governed by the agreed contract.

**Authorization considerations:** Provider data and credentials cross an external trust boundary and confer no local write authority. Initiator permissions, cost/rate exposure and any automatic persistence remain pending.

**Relevant business rules:** No direct integration-specific BR is prescribed. BR-006, BR-007 and BR-008 apply only if protected local content is changed; geographic BR-009 applies only to a chosen geographic benefit. NFR-001–NFR-005 are the primary integration obligations.

**Open decisions:** OQ-006, OQ-009 (if geographic), OQ-012, OQ-013, OQ-016, OQ-017, OQ-018. Provider, retries and cache design stay in Phase 3.

## UC-010 — Establish authenticated access

**Use Case ID:** UC-010

**Classification:** Required authentication outcome; protocol/interaction form is unselected.

**Goal:** Establish the recognized identity needed for protected access.

**Primary actor:** ACT-001, ACT-002, ACT-003 or ACT-004 when acting as a principal requiring authenticated access; this is one shared goal.

**Supporting actors:** None selected. A separate identity provider is not assumed or introduced as mandatory.

**Related Functional Requirements:** FR-021, FR-022, FR-025, FR-026.

**Preconditions:** The authentication policy defines recognized identities and acceptable proof. It does not assume that the attempting caller already has valid proof. Provisioning remains outside this case; public registration is not presumed.

**Trigger:** A principal seeks authenticated access under the selected flow.

**Runtime guards:** Validate the submitted identity proof under the selected authentication policy before establishing authenticated identity. Subsequent protected operations separately enforce their own authority.

**Rejected entry:** Missing, malformed, invalid or unusable proof does not establish the requested authenticated access and uses the agreed structured outcome without leaking credentials.

**Main success scenario:**

1. The actor supplies identity proof through the agreed authentication interaction.
2. Qaryati validates the proof under the selected policy.
3. It establishes the documented authenticated identity for subsequent protected operations.
4. Each operation separately checks the relevant authority; identity alone grants no additional permission.

**Alternative flows:** Already-established valid identity can satisfy a protected operation's authentication guard. Public eligible reading is adopted and need not invoke this case. Sessions, tokens or other approaches remain alternatives, not selected designs.

**Failure and exception flows:** Authentication-system or policy-evaluation failure returns the agreed operational error and does not establish authenticated access or imply a successful login.

**Postconditions:** Success establishes recognized identity under the documented policy. Failure leaves the attempted protected access ungranted.

**Authorization considerations:** Authentication and authorization remain distinct. No JWT, password recovery, public registration or account-management API is mandated; security configuration stays with OQ-016/NFR-012.

**Relevant business rules:** BR-006 governs subsequent operation authority; there is no separate authentication-specific BR in the baseline.

**Open decisions:** OQ-006, OQ-007 (actor attribution), OQ-016, OQ-017, OQ-018.

## UC-011 — Verify specified information

**Use Case ID:** UC-011

**Classification:** Adopted lightweight independent assessment supporting mandatory authority definition; a separate endpoint/record/queue is not mandated.

**Goal:** Record or express an evidence-based assessment for identified village information under adopted D09/S23-F04 semantics.

**Primary actor:** ACT-003 — Information Verifier. A Contributor may separately hold Verifier responsibility but cannot assess its own authored/materially modified claims.

**Supporting actors:** None selected.

**Related Functional Requirements:** FR-022; FR-019 as evidence context; FR-021, FR-023, FR-024, FR-025, FR-026 for applicable assessment outcomes.

**Preconditions:** D09/S23-F04 define lightweight assessment and independence. Actual target/meaning-version, scope, permitted evidence and actor authority are checked at runtime; persistence and version mechanics remain deferred.

**Trigger:** The actor seeks to verify specified information against available evidence.

**Runtime guards:** Authenticate the protected attempt; check permitted evidence-read scope, target existence/current meaning, explicit Verifier type/object authority and sufficient evidence. Deny the same trusted principal's authored/materially modified claim even with multiple roles; do not carry assessment to materially changed meaning.

**Rejected entry:** Missing/invalid authentication, missing/forbidden target, missing verification authority or entry-invalid outcome/evidence does not change verification information. An admitted insufficient/conflicting-evidence case follows the adopted policy alternative.

**Main success scenario:**

1. The actor identifies the target and examines permitted content/source evidence.
2. The actor supplies the outcome/evidence required by the adopted verification policy.
3. Qaryati checks verification authority and policy conditions for that target/type.
4. It expresses the adopted outcome and, if an important modification occurs, preserves who/when auditability.

**Alternative flows:** Lightweight assessment may be represented within maintenance; storage/state design is deferred. Insufficient evidence cannot support positive verification. A change in asserted value, subject, temporal meaning, population basis or relied-upon evidence can be material; cosmetic formatting alone is not automatically material. Broader organizational independence is not approved. No publication gate, queue or truth score is implied.

**Failure and exception flows:** Access-check, verification-processing or required evidence failure is reported accurately without claiming a verification outcome was recorded.

**Postconditions:** On success, the assessment applies only to the identified claim meaning/version with required important-change evidence. It neither certifies historical truth nor grants publication eligibility.

**Authorization considerations:** Verify is distinct from edit, retirement and audit access; actual scoped assignments are required. Same-principal self-verification is denied; no broader two-organization requirement is inferred.

**Relevant business rules:** BR-005 (source context), BR-006, BR-007, BR-008, BR-014.

**Open decisions:** OQ-005, OQ-006, OQ-007, OQ-008, OQ-017. Assessment meaning is adopted; endpoint/record design remains separate from that policy.

## UC-012 — Handle conflicting or incomplete information

**Use Case ID:** UC-012

**Classification:** Required explicit handling strategy within authorized host operations; no standalone manual-resolution operation is adopted.

**Goal:** Reach a policy-defined outcome for conflict/incompleteness without silent information loss.

**Primary actor:** ACT-002 for a submitted authorized host write. Verifier responsibility alone grants no standalone manual-resolution operation.

**Supporting actors:** None selected. Data validation components are internal responsibilities, not actors.

**Related Functional Requirements:** FR-024, FR-025, FR-026; FR-010/FR-011/FR-019 for population/source context; FR-021, FR-022, FR-023 for protected important changes.

**Preconditions:** Agreed policies distinguish conflicts, incomplete-but-acceptable input and rejected omissions. No separate manual-resolution interaction or review queue is adopted.

**Trigger:** A content operation encounters a policy-defined conflict or incomplete input.

**Runtime guards:** Check the underlying write's authenticated authority, required village/content context and request validity. No standalone resolution authority is inferred. Do not reject incompleteness solely because information is missing when the agreed policy permits it.

**Rejected entry:** Forbidden resolution/write scope, missing/invalid authentication, an unidentifiable required target or request input that fails the agreed entry rules leaves the requested mutation unapplied. The explicit conflict/incomplete-policy rejection described in the alternative flow remains a valid handling outcome.

**Main success scenario:**

1. The actor submits information identifying its village/content and available source context.
2. Qaryati evaluates the submission against the agreed conflict/incompleteness policy, retaining the existing information context.
3. It applies D01/D03/D07/D08 and S23-F02/F03 outcomes: preserve independent competing observations, reject defined critical omissions, accept explicit unknown information under its bounds, and avoid unnecessary exact duplicates. Known population date with unknown source accepts incomplete when all other applicable rules pass, without verification; unknown date requires sufficient traceable contextual evidence; both unknown reject. D16 rejects requested new/substantive important historical admission without adequate traceable origin, with no automatic cleanup of prior accepted information. It does not change D08 population exceptions.
4. For an accepted important modification, it preserves actor/time auditability; the retrievable outcome matches the explicit policy.

**Alternative flows:** Rejection completes conflict handling successfully without completing the attempted write. The policy has no standalone manual resolver, review state or dedicated endpoint requirement. Two conflicting population values for the same year and an unavailable English name are separate examples requiring distinct expected outcomes.

**Failure and exception flows:** Policy-evaluation, access-check, processing or required evidence failure is reported without silent overwrite or a success claim. Failed entry does not fabricate missing values or alter existing information.

**Postconditions:** The response and retained/retrievable information match the recorded policy outcome. Successful handling does not necessarily mean information was modified.

**Authorization considerations:** Apply host operation/type/object authority. No separate manual resolver permission or automatic Verifier participation is approved.

**Relevant business rules:** BR-003, BR-004, BR-005, BR-006, BR-007, BR-008.

**Open decisions:** OQ-001, OQ-003, OQ-004, OQ-005, OQ-006, OQ-007, OQ-008, OQ-011, OQ-017.

## UC-013 — Retire specified information

**Use Case ID:** UC-013

**Classification:** Adopted controlled-retirement semantics; separate interface/storage mechanism remains a design choice.

**Goal:** Apply the adopted removal outcome to specified information without silently defeating history, provenance or audit expectations.

**Primary actor:** ACT-002 only with a separately valid contributor-scoped retirement grant (T_C). D14 requires independently authorized human grant approval identifying recipient/responsibility, operation/type/village scope and trustworthy context, with assignment execution confined to separate delegation. Actual appointments/grants/evidence remain U01. Verifier/Maintainer alone have no retirement authority.

**Supporting actors:** None selected.

**Related Functional Requirements:** FR-022; FR-023/FR-024 for retained important-change/conflict obligations of controlled retirement; FR-021, FR-025, FR-026 for a protected API interaction.

**Preconditions:** The team has adopted removal for the target type and a history/reference/retention policy. It has not thereby granted a caller permission or established that a submitted target exists.

**Trigger:** The actor requests the adopted removal of identified information.

**Runtime guards:** Authenticate the protected request, identify the existing target and validate the request and explicit removal scope. Evaluate the adopted lifecycle constraints before applying any removal effect.

**Rejected entry:** Missing/invalid authentication, unknown/unidentifiable target, forbidden removal scope or entry-invalid input does not perform the requested removal. An explicit lifecycle-policy rejection also leaves removal unapplied, as described in the alternative flow.

**Main success scenario:**

1. The actor identifies the target and supplies any policy-required context.
2. Qaryati checks removal authority and applicable lifecycle constraints.
3. It applies the approved effect on the target and its historical/source context.
4. It preserves required auditability for important modifications and reports the exact policy-defined outcome.

**Alternative flows:** Controlled retirement excludes important information from ordinary public presentation and preserves necessary history/provenance/audit without shared-source cascade. Conflicting lifecycle constraints may reject retirement. Permanent deletion needs independent documented authorization/justification and review of history/provenance/privacy/evidence consequences; T_C and G provide no erasure rights. Persistence/retention mechanisms remain Phase 3.

**Failure and exception flows:** Access-check, removal-processing or required evidence failure does not claim success; retained history/source/audit effects remain governed by the accepted lifecycle policy.

**Postconditions:** On success, target visibility/history/reference effects match the accepted lifecycle policy and required evidence remains available. Denial/rejection leaves the requested removal unapplied.

**Authorization considerations:** Edit/verify does not imply remove; scope must be decided per type. No mandatory DELETE endpoint or permanent erasure right is inferred.

**Relevant business rules:** BR-006, BR-007, BR-008, BR-013 (historical proposed source question, refined by adopted D11/S23-F05 controlled-retirement policy; no physical deletion mechanism).

**Open decisions:** OQ-004, OQ-005, OQ-006, OQ-007, OQ-011, OQ-017.

## UC-014 — Inspect important-change evidence

**Use Case ID:** UC-014

**Classification:** Auditability is required; who inspects evidence and whether access is via API or operational review are pending.

**Goal:** Identify who made an important village-information modification and when.

**Primary actor:** ACT-002, ACT-003 or ACT-004 only if granted scoped evidence access. No actual recipient/issuer is assigned by this document; G is conditional scope authority, not an automatic profile grant.

**Supporting actors:** None. The audit store/log is not an external actor.

**Related Functional Requirements:** FR-023; FR-021/FR-022 for protected access, FR-025/FR-026 and FR-006 relevant list controls if API access is adopted.

**Preconditions:** The important-change/evidence policy and an inspection process are defined. The query does not assume matching evidence exists or is currently available.

**Trigger:** A reviewer seeks evidence of an identified important modification.

**Runtime guards:** Validate the inspection request and enforce the adopted channel's principal/inspection authority, permitted audit scope and protected-field restrictions before exposing evidence. Authentication applies where that channel requires it.

**Rejected entry:** Invalid inspection input or forbidden scope does not expose evidence. No matching evidence follows the agreed absence alternative; unavailable evidence is an operational exception, not proof that no change occurred.

**Main success scenario:**

1. The actor identifies the modification/information within the permitted audit scope.
2. Qaryati applies the agreed inspection authority and any protected-field limitations.
3. The process exposes the change's actor and time with sufficient agreed context to associate it with the important modification.

**Alternative flows:** Operational evidence review can satisfy the inspection need without a public audit-history endpoint. Snapshots, full diffs, tamper-evident storage and export are not mandatory capabilities. No matching evidence follows the agreed absence policy rather than invented records.

**Failure and exception flows:** Evidence retrieval or access-check failure is reported as unavailability, not as proof that no change occurred. Operational errors use the adopted channel's conventions.

**Postconditions:** Permitted actor/time evidence is available for review without changing content or audit history.

**Authorization considerations:** Content reading and operational administration do not grant audit reading. G requires D14 independently human-approved recipient/evidence/field scope with trustworthy approval/assignment evidence and bounded delegated execution; neither G nor T_C opens a full retired archive, publication or deletion authority. U01/U02 actual grants/classification and retention design remain pending. Operational logging is not automatically domain audit evidence.

**Relevant business rules:** BR-006, BR-007.

**Open decisions:** OQ-006, OQ-007, OQ-011 (retention), OQ-016, OQ-017, OQ-018.

## UC-015 — Maintain authorized access assignments

**Use Case ID:** UC-015

**Classification:** Adopted scoped assignment responsibility supporting mandatory access control; no mandatory user/role-management API.

**Goal:** Keep recognized principals' authorized assignments consistent with an accepted permission policy.

**Primary actor:** ACT-004 — Access-Control Maintainer under adopted scoped assignment responsibility (S); actual delegation must be documented.

**Supporting actors:** None selected. External identity/provisioning services are not assumed.

**Related Functional Requirements:** FR-021 and FR-022 motivate the access-control need but do not directly mandate this interaction; FR-025/FR-026 only if an API is adopted.

**Preconditions:** D14 and the [approved U01 allocation](PHASE_2_EXIT_REVIEW.md#u01-responsibility-allocation) separate Project Owner or explicit owner-delegate approval from delegated Maintainer execution. Actual human/executor appointments, trustworthy approval/assignment evidence and scopes must exist (U01); operational provisioning/revocation mechanism remains deferred. No new product role, queue or API is mandated.

**Trigger:** The adopted process receives a request for an assignment change.

**Runtime guards:** Under the adopted process, establish any required operator identity, check independent grant approval and executor delegation, trustworthy approval context, target recipient/responsibility, operation/type and object/village or evidence/field scope. Reject self-approved privileged grants, unapproved/mismatched execution and scope widening; authentication or Maintainer responsibility alone grants no approval authority.

**Rejected entry:** Unrecognized principal, forbidden assignment/escalation or invalid request is rejected without granting the requested authority. Missing/invalid identity proof is rejected where the adopted channel requires authentication; no public account-management API is inferred.

**Main success scenario:**

1. The maintainer identifies the principal and the reviewed assignment/scope change under that process.
2. The process checks independent human approval, trustworthy evidence and the operator's separate execution delegation against the exact recipient/operation/type/scope change.
3. It applies the authorized assignment and reports the outcome through the adopted mechanism.
4. Protected content operations subsequently enforce the effective assignments under the agreed policy.

**Alternative flows:** Managed configuration/manual provisioning or another reviewed mechanism can replace an administration API. Granting content permissions does not require a new public account lifecycle. Revocation timing and effect on existing authenticated access remain security-design decisions.

**Failure and exception flows:** Assignment-processing or authority-evaluation failure does not claim a grant/revocation succeeded. If an API is adopted it uses the common structured-error conventions; otherwise the operational process reports its own outcome.

**Postconditions:** Successful assignments match the reviewed request and scope; rejected changes do not grant the requested authority. No content record is changed by this goal.

**Authorization considerations:** Access assignment is sensitive but confers no implicit content edit/verify/remove powers. Security-event auditing can be evaluated later; FR-023 does not by itself mandate an account-audit subsystem.

**Relevant business rules:** BR-006 is the policy basis; no BR mandates account CRUD, public registration or password recovery.

**Open decisions:** OQ-006, OQ-016, OQ-017 (only if an API is chosen), OQ-018. Resolve whether a product-facing interaction is needed before including it in implementation scope.
