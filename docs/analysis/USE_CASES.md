# Goal-level use cases

This analysis derives interactions from the approved [FR catalog](../requirements/FUNCTIONAL_REQUIREMENTS.md) and [business rules](../requirements/BUSINESS_RULES.md). It does not add approved requirements. Actor IDs and proposed permissions are defined in [Actors and roles](ACTORS_AND_ROLES.md); requirement coverage and pending policy decisions are in [Analysis traceability](ANALYSIS_TRACEABILITY.md).

## Reading and common conditions

**Required outcome** means the underlying capability is mandatory, not that a dedicated endpoint or this decomposition is mandatory. **Candidate interaction** means a possible way to satisfy or operate a required policy; it is not an additional mandatory feature. FR-009 remains optional; FR-011 and FR-018 remain recommendations even when a flow can carry their data. Conditional available/applicable/selected information must not become a universal data checklist.

For every API-based case, validate request inputs (FR-025) and use consistent structured errors (FR-026), with REST/versioning conventions governed by NFR-015/NFR-017 and CON-004. Exact schemas, statuses, routes, list defaults and error fields remain OQ-017; this is not an API contract. Village resources support searching, filtering, sorting and pagination (FR-006). Other relevant list endpoints support pagination, filtering and sorting where applicable; searching additional resources is not mandatory unless separately supported and adopted. List relevance and query semantics remain pending.

For every protected action, recognize the authenticated principal (FR-021) and enforce the agreed operation/information-type/scope permission (FR-022). Authenticated identity is a success condition checked by runtime guards where required, not a compulsory `include` relationship or repeated login. Establishing access (UC-010) grants no content permission by itself. Public read access is undecided.

For every important village-information modification, success must leave evidence of who changed it and when (FR-023/BR-007). Exact important-change scope, evidence access and retention remain OQ-007. In the write cases, reject unauthorized/invalid input without accepting the requested change; never silently overwrite a conflict or fabricate missing data (FR-024). Failure must not be reported as success. Multi-step consistency and evidence-failure mechanics are later decisions (NFR-009), not a transaction/storage selection here.

“Agreed policy” in a flow is an explicit **future dependency**, not a claim of acceptance today. Cases can be reviewed now; affected acceptance examples cannot be executed until their policies and contracts are agreed. The actor playing a primary role is authorized only if the team later grants that operation. No UI, scheduler, internal database or application component is an actor.

### Entry, guards and outcome convention

**Preconditions** identify the domain-policy/configuration context needed to interpret a case. They are prerequisites for a defined success path, not assertions that a submitted request is valid, its target exists or its caller is authorized. Conditional interactions require actual adoption before use; the analysis does not adopt them.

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

**Authorization considerations:** Public versus authenticated discovery and any restricted fields/scopes remain pending; query parameters cannot widen authority.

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

**Authorization considerations:** Read scope and sensitive reference fields are unresolved. Acting as a consumer confers no write or audit-read permission.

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

**Alternative flows:** No observations yields the agreed empty-history outcome. If parallel conflicting observations are retained, represent them as agreed rather than silently selecting a winner. Metadata absence follows the incomplete-data policy, preserving the FR-011 recommendation.

**Failure and exception flows:** An access-check or history-retrieval failure is reported as an operational error. Do not replace an unavailable history with a fabricated population total.

**Postconditions:** Historical observations remain unchanged and retrievable; the result preserves agreed historical/provenance meaning.

**Authorization considerations:** History/source read access is part of the pending read policy, not implied audit access.

**Relevant business rules:** BR-003, BR-005, BR-006, BR-008.

**Open decisions:** OQ-003, OQ-004, OQ-005, OQ-006, OQ-008, OQ-017.

## UC-004 — Create a village record

**Use Case ID:** UC-004

**Classification:** Required information-storage outcome; creation interaction grouping is proposed.

**Goal:** Establish a structured village record with supported identity and location information.

**Primary actor:** ACT-002 — Knowledge Contributor.

**Supporting actors:** None; provider assistance is conditional UC-009, not a required dependency.

**Related Functional Requirements:** FR-001, FR-002, FR-003, FR-004, FR-005, FR-007, FR-008, FR-009 (optional), FR-021, FR-022, FR-023, FR-024, FR-025, FR-026.

**Preconditions:** Identity/duplicate, creation authority, required-input and geography policies are defined. The creation completeness policy determines whether other mandatory village content accompanies creation or is completed through UC-005/UC-007; no incomplete-record lifecycle is selected.

**Trigger:** The contributor submits a proposed new village record.

**Runtime guards:** Authenticate the protected create attempt, check create authority for the supplied types/scope, validate input and evaluate village distinction under the agreed duplicate/completeness policy. Do not require an existing target village for creation.

**Rejected entry:** Missing/invalid authentication, forbidden creation scope or input rejected by a defined entry rule does not create a village. An unavailable English representation alone is not a rejection reason. Explicit duplicate/conflict handling follows the agreed alternative/UC-012.

**Main success scenario:**

1. The contributor supplies structured identity/current name, available English representation, applicable variants/origin, administrative affiliation and geographic information under the agreed input policy.
2. Qaryati checks create authority, input validity and the agreed distinction from existing villages.
3. It handles conflicts/incompleteness explicitly; only input accepted by those policies proceeds.
4. It establishes the village information and makes important changes auditable with actor/time.
5. It returns the agreed success outcome identifying the created village for later retrieval.

**Alternative flows:** Missing English representation alone is not grounds for rejection. Name variants are conditional. Reliable elevation/area is optional. An apparent duplicate follows the selected duplicate policy rather than an assumed name-unique rule; conflict/incomplete handling is described in UC-012.

**Failure and exception flows:** Creation, access-check or required audit-evidence failure must not be reported as successful creation; multi-step consistency behavior remains a later design decision.

**Postconditions:** On success, a structured village is retrievable with its accepted associations and required audit evidence. Existing villages are not silently overwritten.

**Authorization considerations:** Create rights are scoped by information type; create does not imply verify, remove, or manage accounts. A provider cannot create on its own authority.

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

**Authorization considerations:** An economy edit does not imply population or geographic edit authority. No complaint, ticket or facility service-management powers exist.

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

**Alternative flows:** Two sources reporting different values for the same year follow UC-012; this analysis chooses neither a winner nor a one-record-per-year rule. Year-only/full-date/unknown references follow the eventual precision policy. Rejection is a valid conflict outcome, not a successful write.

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

**Authorization considerations:** Enforce type/scope for overview, events, landmarks and heritage rather than assuming one unlimited editor. Verification remains a separate pending grant.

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
3. It associates the evidence with the intended information without claiming the source automatically proves truth.
4. It preserves required important-change evidence and returns an outcome through which the association can be retrieved by permitted consumers.

**Alternative flows:** Embedded references, a shared catalog or a combination are future representation options. Recommended metadata on other content stays optional unless separately adopted. Conflicting attribution follows the explicit conflict policy.

**Failure and exception flows:** Access-check, reference-association or required evidence failure returns an operational error without claiming the association succeeded.

**Postconditions:** On success, the relevant source/origin is identifiable from the associated permitted content. No standalone source creation/update/delete subsystem is implied.

**Authorization considerations:** Target-content permissions govern reference changes; attaching a source grants no broader content or verification authority. Sensitive reference fields need a read policy.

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

**Alternative flows:** Caching is used only when justified as useful; no caching mechanism or freshness limit is chosen. A read-only result is possible. Persistence is an alternative requiring local authority, not a provider privilege. No bulk import, scheduled refresh or dedicated endpoint is mandated.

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

**Alternative flows:** Already-established valid identity can satisfy a protected operation's authentication guard. If public reading is accepted, that read need not invoke this case. Sessions, tokens or other approaches remain alternatives, not selected designs.

**Failure and exception flows:** Authentication-system or policy-evaluation failure returns the agreed operational error and does not establish authenticated access or imply a successful login.

**Postconditions:** Success establishes recognized identity under the documented policy. Failure leaves the attempted protected access ungranted.

**Authorization considerations:** Authentication and authorization remain distinct. No JWT, password recovery, public registration or account-management API is mandated; security configuration stays with OQ-016/NFR-012.

**Relevant business rules:** BR-006 governs subsequent operation authority; there is no separate authentication-specific BR in the baseline.

**Open decisions:** OQ-006, OQ-007 (actor attribution), OQ-016, OQ-017, OQ-018.

## UC-011 — Verify specified information (candidate)

**Use Case ID:** UC-011

**Classification:** Verification authority/meaning must be defined; a separately invoked verification interaction is conditional, not mandated.

**Goal:** Record or express the agreed verification outcome for selected village information if that interaction is adopted.

**Primary actor:** ACT-003 — Information Verifier, or ACT-002 if assigned verification authority; responsibility separation is pending.

**Supporting actors:** None selected.

**Related Functional Requirements:** FR-022; FR-019 as evidence context; FR-021, FR-023, FR-024, FR-025, FR-026 if this interaction is adopted and applicable.

**Preconditions:** The team has adopted a verification interaction and defined its meaning/type/scope. Any self-verification restriction must be an actual decision; target existence and actor authority are runtime checks.

**Trigger:** The actor seeks to verify specified information against available evidence.

**Runtime guards:** Authenticate the protected attempt; check permitted evidence-read scope before disclosure, target existence, explicit verification authority and adopted outcome conditions before changing verification information.

**Rejected entry:** Missing/invalid authentication, missing/forbidden target, missing verification authority or entry-invalid outcome/evidence does not change verification information. An admitted insufficient/conflicting-evidence case follows the adopted policy alternative.

**Main success scenario:**

1. The actor identifies the target and examines permitted content/source evidence.
2. The actor supplies the outcome/evidence required by the adopted verification policy.
3. Qaryati checks verification authority and policy conditions for that target/type.
4. It expresses the adopted outcome and, if an important modification occurs, preserves who/when auditability.

**Alternative flows:** Verification can be an annotation, an adopted state or a documented authority exercised within maintenance rather than a separate workflow. Insufficient/conflicting evidence follows the agreed outcome; no approval queue or automatic truth score is implied.

**Failure and exception flows:** Access-check, verification-processing or required evidence failure is reported accurately without claiming a verification outcome was recorded.

**Postconditions:** If adopted and successful, the policy-defined outcome is available as agreed; no unapproved state transition or publication gate is inferred.

**Authorization considerations:** Verify is distinct from edit/remove. Actor associations do not approve grants or require two-person review.

**Relevant business rules:** BR-005 (source context), BR-006, BR-007, BR-008, BR-014.

**Open decisions:** OQ-005, OQ-006, OQ-007, OQ-008, OQ-017. Resolve whether this is a separate interaction before treating it as a delivery commitment.

## UC-012 — Handle conflicting or incomplete information

**Use Case ID:** UC-012

**Classification:** Explicit handling strategy is required; a separate manual resolution interaction is conditional.

**Goal:** Reach a policy-defined outcome for conflict/incompleteness without silent information loss.

**Primary actor:** ACT-002 for a submitted write; ACT-003 only if the team adopts and authorizes manual resolution.

**Supporting actors:** None selected. Data validation components are internal responsibilities, not actors.

**Related Functional Requirements:** FR-024, FR-025, FR-026; FR-010/FR-011/FR-019 for population/source context; FR-021, FR-022, FR-023 for protected important changes.

**Preconditions:** Agreed policies distinguish conflicts, incomplete-but-acceptable input and rejected omissions. A manual-resolution interaction is available only if adopted; no review state or reconciliation mechanism is chosen.

**Trigger:** A content operation encounters a policy-defined conflict or incomplete input; alternatively an actor requests an adopted manual resolution.

**Runtime guards:** Check the underlying write's authenticated authority, required village/content context and request validity. For adopted manual resolution, also check its specific authority. Do not reject incompleteness solely because information is missing when the agreed policy permits it.

**Rejected entry:** Forbidden resolution/write scope, missing/invalid authentication, an unidentifiable required target or request input that fails the agreed entry rules leaves the requested mutation unapplied. The explicit conflict/incomplete-policy rejection described in the alternative flow remains a valid handling outcome.

**Main success scenario:**

1. The actor submits information identifying its village/content and available source context.
2. Qaryati evaluates the submission against the agreed conflict/incompleteness policy, retaining the existing information context.
3. It returns/applies the documented outcome: for example, attributed parallel observations, explicit rejection, accepted unknown information, or an adopted review result. These are alternatives awaiting a decision.
4. For an accepted important modification, it preserves actor/time auditability; the retrievable outcome matches the explicit policy.

**Alternative flows:** Rejection completes conflict handling successfully without completing the attempted write. The policy may need no manual resolver, review state or dedicated endpoint. Two conflicting population values for the same year and an unavailable English name are separate examples requiring distinct expected outcomes.

**Failure and exception flows:** Policy-evaluation, access-check, processing or required evidence failure is reported without silent overwrite or a success claim. Failed entry does not fabricate missing values or alter existing information.

**Postconditions:** The response and retained/retrievable information match the recorded policy outcome. Successful handling does not necessarily mean information was modified.

**Authorization considerations:** Underlying write authority does not automatically include manual reconciliation authority. The verifier's participation remains conditional.

**Relevant business rules:** BR-003, BR-004, BR-005, BR-006, BR-007, BR-008.

**Open decisions:** OQ-001, OQ-003, OQ-004, OQ-005, OQ-006, OQ-007, OQ-008, OQ-011, OQ-017.

## UC-013 — Remove specified information (candidate)

**Use Case ID:** UC-013

**Classification:** Removal authority must be defined; exposing a removal operation and its lifecycle mechanism are unapproved choices.

**Goal:** Apply the adopted removal outcome to specified information without silently defeating history, provenance or audit expectations.

**Primary actor:** ACT-002 only if specifically assigned removal authority. The matrix leaves that grant pending; “administrator” is not a default alternative.

**Supporting actors:** None selected.

**Related Functional Requirements:** FR-022; FR-023/FR-024 for retained important-change/conflict obligations if removal is adopted; FR-021, FR-025, FR-026 for a protected API interaction.

**Preconditions:** The team has adopted removal for the target type and a history/reference/retention policy. It has not thereby granted a caller permission or established that a submitted target exists.

**Trigger:** The actor requests the adopted removal of identified information.

**Runtime guards:** Authenticate the protected request, identify the existing target and validate the request and explicit removal scope. Evaluate the adopted lifecycle constraints before applying any removal effect.

**Rejected entry:** Missing/invalid authentication, unknown/unidentifiable target, forbidden removal scope or entry-invalid input does not perform the requested removal. An explicit lifecycle-policy rejection also leaves removal unapplied, as described in the alternative flow.

**Main success scenario:**

1. The actor identifies the target and supplies any policy-required context.
2. Qaryati checks removal authority and applicable lifecycle constraints.
3. It applies the approved effect on the target and its historical/source context.
4. It preserves required auditability for important modifications and reports the exact policy-defined outcome.

**Alternative flows:** The team can decline to expose removal for a type. Physical deletion, soft deletion and retirement are alternatives for later evaluation; this analysis selects none. Conflicting lifecycle constraints can explicitly reject an otherwise admitted request without performing removal; this is a policy outcome, not a successful removal.

**Failure and exception flows:** Access-check, removal-processing or required evidence failure does not claim success; retained history/source/audit effects remain governed by the accepted lifecycle policy.

**Postconditions:** On success, target visibility/history/reference effects match the accepted lifecycle policy and required evidence remains available. Denial/rejection leaves the requested removal unapplied.

**Authorization considerations:** Edit/verify does not imply remove; scope must be decided per type. No mandatory DELETE endpoint or permanent erasure right is inferred.

**Relevant business rules:** BR-006, BR-007, BR-008, BR-013 (proposed lifecycle policy, not an adopted deletion mechanism).

**Open decisions:** OQ-004, OQ-005, OQ-006, OQ-007, OQ-011, OQ-017.

## UC-014 — Inspect important-change evidence

**Use Case ID:** UC-014

**Classification:** Auditability is required; who inspects evidence and whether access is via API or operational review are pending.

**Goal:** Identify who made an important village-information modification and when.

**Primary actor:** ACT-002, ACT-003 or ACT-004 only if granted scoped evidence access. No actor has this grant accepted today.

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

**Authorization considerations:** Content reading and operational administration do not automatically grant audit reading. Sensitive principal information and retention require explicit policy; operational logging is not automatically the required domain evidence.

**Relevant business rules:** BR-006, BR-007.

**Open decisions:** OQ-006, OQ-007, OQ-011 (retention), OQ-016, OQ-017, OQ-018.

## UC-015 — Maintain authorized access assignments (candidate)

**Use Case ID:** UC-015

**Classification:** Proposed operational interaction supporting mandatory access control; no mandatory user/role-management API.

**Goal:** Keep recognized principals' authorized assignments consistent with an accepted permission policy.

**Primary actor:** ACT-004 — Access-Control Maintainer, if this operational responsibility is adopted.

**Supporting actors:** None selected. External identity/provisioning services are not assumed.

**Related Functional Requirements:** FR-021 and FR-022 motivate the access-control need but do not directly mandate this interaction; FR-025/FR-026 only if an API is adopted.

**Preconditions:** The team has adopted a provisioning/assignment process and defined assignment policy and who may authorize changes. The attempting operator's authority is verified at runtime rather than assumed.

**Trigger:** The adopted process receives a request for an assignment change.

**Runtime guards:** Under the adopted process, establish any required operator identity, check assignment authority, recognize the target principal and validate the requested assignment/scope without permitting unauthorized escalation.

**Rejected entry:** Unrecognized principal, forbidden assignment/escalation or invalid request is rejected without granting the requested authority. Missing/invalid identity proof is rejected where the adopted channel requires authentication; no public account-management API is inferred.

**Main success scenario:**

1. The maintainer identifies the principal and the reviewed assignment/scope change under that process.
2. The process checks the operator's assignment authority and permitted change.
3. It applies the authorized assignment and reports the outcome through the adopted mechanism.
4. Protected content operations subsequently enforce the effective assignments under the agreed policy.

**Alternative flows:** Managed configuration/manual provisioning or another reviewed mechanism can replace an administration API. Granting content permissions does not require a new public account lifecycle. Revocation timing and effect on existing authenticated access remain security-design decisions.

**Failure and exception flows:** Assignment-processing or authority-evaluation failure does not claim a grant/revocation succeeded. If an API is adopted it uses the common structured-error conventions; otherwise the operational process reports its own outcome.

**Postconditions:** Successful assignments match the reviewed request and scope; rejected changes do not grant the requested authority. No content record is changed by this goal.

**Authorization considerations:** Access assignment is sensitive but confers no implicit content edit/verify/remove powers. Security-event auditing can be evaluated later; FR-023 does not by itself mandate an account-audit subsystem.

**Relevant business rules:** BR-006 is the policy basis; no BR mandates account CRUD, public registration or password recovery.

**Open decisions:** OQ-006, OQ-016, OQ-017 (only if an API is chosen), OQ-018. Resolve whether a product-facing interaction is needed before including it in implementation scope.
