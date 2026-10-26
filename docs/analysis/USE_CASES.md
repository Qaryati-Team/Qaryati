# Goal-level use cases

This analysis derives interactions from the approved [FR catalog](../requirements/FUNCTIONAL_REQUIREMENTS.md) and [business rules](../requirements/BUSINESS_RULES.md). It does not add approved requirements. Actor IDs and proposed permissions are defined in [Actors and roles](ACTORS_AND_ROLES.md); requirement coverage and pending policy decisions are in [Analysis traceability](ANALYSIS_TRACEABILITY.md).

## Reading and common conditions

**Required outcome** means the underlying capability is mandatory, not that a dedicated endpoint or this decomposition is mandatory. **Candidate interaction** means a possible way to satisfy or operate a required policy; it is not an additional mandatory feature. FR-009 remains optional; FR-011 and FR-018 remain recommendations even when a flow can carry their data. Conditional available/applicable/selected information must not become a universal data checklist.

For every API-based case, validate request inputs (FR-025) and use consistent structured errors (FR-026), with REST/versioning conventions governed by NFR-015/NFR-017 and CON-004. Exact schemas, statuses, routes, list defaults and error fields remain OQ-017; this is not an API contract. Apply search/filter/sort/pagination to other lists where relevant (FR-006), once relevance and query semantics are decided.

For every protected action, recognize the authenticated principal (FR-021) and enforce the agreed operation/information-type/scope permission (FR-022). Authentication is a precondition where required, not a compulsory `include` relationship or repeated login. Establishing access (UC-010) grants no content permission by itself. Public read access is undecided.

For every important village-information modification, success must leave evidence of who changed it and when (FR-023/BR-007). Exact important-change scope, evidence access and retention remain OQ-007. In the write cases, reject unauthorized/invalid input without accepting the requested change; never silently overwrite a conflict or fabricate missing data (FR-024). Failure must not be reported as success. Multi-step consistency and evidence-failure mechanics are later decisions (NFR-009), not a transaction/storage selection here.

“Agreed policy” in a flow is an explicit **future dependency**, not a claim of acceptance today. Cases can be reviewed now; affected acceptance examples cannot be executed until their policies and contracts are agreed. The actor playing a primary role is authorized only if the team later grants that operation. No UI, scheduler, internal database or application component is an actor.

## UC-001 — Discover villages

**Use Case ID:** UC-001

**Classification:** Required outcome (FR-006).

**Goal:** Find relevant villages using supported discovery controls.

**Primary actor:** ACT-001 — Knowledge/API Consumer.

**Supporting actors:** None.

**Related Functional Requirements:** FR-006; cross-cutting FR-021, FR-022, FR-025, FR-026 where applicable.

**Preconditions:** A permitted read scope and supported query semantics exist. Representative village information is available; an empty result is valid.

**Trigger:** The consumer submits a village-list/search request.

**Main success scenario:**

1. The consumer supplies supported search, filter, order and page controls as needed.
2. Qaryati validates the controls and determines the permitted result scope.
3. Qaryati returns matching structured village summaries with the agreed ordering and page contract.
4. The consumer can retrieve subsequent pages within that contract.

**Alternative flows:** No matches returns the agreed empty-result representation. Defaults apply only where documented. Search, filter, sorting and pagination are independently usable/testable; other relevant lists follow the same agreed control obligations.

**Failure and exception flows:** Unsupported/malformed controls return useful structured validation errors. Forbidden scope or operational retrieval failure uses the agreed error behavior without exposing restricted information.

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

**Preconditions:** A target village can be identified and its information is readable within the actor's permitted scope.

**Trigger:** The consumer requests village information.

**Main success scenario:**

1. The consumer identifies the intended village under the agreed identity semantics.
2. Qaryati returns structured identity, current/common name, available English name, applicable variants and documented naming origin.
3. It returns the village's administrative/location context, relationships, historical overview and selected events, applicable landmarks/heritage, economy and selected facilities.
4. Important historical information can identify its associated source/origin; applicable recommended metadata can accompany it.

**Alternative flows:** Unavailable English/name-origin information is not invented. Optional reliable elevation/area appears only if adopted and available. Unknown or incomplete information follows the agreed representation. Population history is retrievable through UC-003; no combined endpoint is implied.

**Failure and exception flows:** Unknown/ambiguous target or forbidden access returns the agreed structured outcome. Retrieval failure is reported without claiming missing information is verified or absent.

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

**Preconditions:** The village is identifiable; the actor has any required history-read permission. Retrieval/conflict/absence policies are defined for the returned data.

**Trigger:** The consumer requests population history for a village.

**Main success scenario:**

1. The consumer identifies the village and supplies any supported list controls.
2. Qaryati retrieves permitted historical observations without collapsing them into one permanent population value.
3. The response preserves each observation's village association and supplied value/reference date/source context under the agreed contract.
4. Important population information can identify its source/origin; conflicting/incomplete observations appear according to the chosen explicit policy.

**Alternative flows:** No observations yields the agreed empty-history outcome. If parallel conflicting observations are retained, represent them as agreed rather than silently selecting a winner. Metadata absence follows the incomplete-data policy, preserving the FR-011 recommendation.

**Failure and exception flows:** Unknown village, invalid query, forbidden access or retrieval failure returns the documented structured outcome. Do not replace an unavailable history with a fabricated population total.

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

**Preconditions:** Authenticated identity and scoped create authority; agreed identity/duplicate, required-input and geography policies. The creation completeness policy determines whether other mandatory village content must accompany creation or can be completed through UC-005/UC-007; no incomplete-record lifecycle is chosen.

**Trigger:** The contributor submits a proposed new village record.

**Main success scenario:**

1. The contributor supplies structured identity/current name, available English representation, applicable variants/origin, administrative affiliation and geographic information under the agreed input policy.
2. Qaryati checks create authority, input validity and the agreed distinction from existing villages.
3. It handles conflicts/incompleteness explicitly; only input accepted by those policies proceeds.
4. It establishes the village information and makes important changes auditable with actor/time.
5. It returns the agreed success outcome identifying the created village for later retrieval.

**Alternative flows:** Missing English representation alone is not grounds for rejection. Name variants are conditional. Reliable elevation/area is optional. An apparent duplicate follows the selected duplicate policy rather than an assumed name-unique rule; conflict/incomplete handling is described in UC-012.

**Failure and exception flows:** Unauthorized, invalid or policy-rejected submissions do not create a village. Creation or required audit-evidence failure must not be reported as successful creation; consistency behavior remains a later design decision.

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

**Preconditions:** The village exists; the contributor is authenticated and authorized for each targeted information type. Identity/name/geographic/content policies exist for the update.

**Trigger:** The contributor submits additions or revisions to village profile/context information.

**Main success scenario:**

1. The contributor identifies the village and intended identity/name, affiliation/location, relationship, economy or selected-facility change.
2. Qaryati checks authority for the targeted types and validates the supplied information.
3. It applies the agreed conflict/incomplete handling rather than silently overwriting prior information.
4. It records accepted changes with actor/time auditability for important modifications and returns the agreed outcome.

**Alternative flows:** Unchanged or unavailable optional/applicable fields follow the agreed contract, without fabricated values. Population observations use UC-006 and history/heritage uses UC-007. Maintaining an attachment may use UC-008 without a separate endpoint.

**Failure and exception flows:** Unknown village, forbidden type/scope, invalid inputs or a rejected conflict leaves the requested change unapplied. Operational/evidence failure returns an error; exact multi-part consistency remains undecided.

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

**Preconditions:** The village exists; the contributor has scoped population-write authority. Reference precision, accepted minimum input, revision meaning, importance and consistency/conflict policies have been agreed.

**Trigger:** The contributor submits a population observation or an identified revision.

**Main success scenario:**

1. The contributor identifies the village/observation and supplies the observation and available date/source evidence under the agreed policy.
2. Qaryati validates the request and the team-defined population consistency rules.
3. It determines whether the submission adds historical information, revises an observation, conflicts, or is incomplete under that policy.
4. It applies the approved outcome without replacing history with one permanent number; important information retains attributable origin capability.
5. It makes important modifications auditable with actor/time and returns the accepted outcome.

**Alternative flows:** Two sources reporting different values for the same year follow UC-012; this analysis chooses neither a winner nor a one-record-per-year rule. Year-only/full-date/unknown references follow the eventual precision policy. Rejection is a valid conflict outcome, not a successful write.

**Failure and exception flows:** Unauthorized, malformed or population-policy-invalid input is not accepted. Operational/evidence failure must not claim an observation was recorded successfully; prior data is not silently replaced.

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

**Preconditions:** The village exists; scoped history/heritage authority and content/importance/reference policies are defined.

**Trigger:** The contributor submits an overview, selected event, applicable landmark or documented cultural characteristic addition/revision.

**Main success scenario:**

1. The contributor identifies the village, content type and proposed information, supplying available reference evidence.
2. Qaryati checks authority and validity and follows the agreed conflict/incomplete policy.
3. It maintains the village association and source/origin capability for important historical information; broader applicable reference metadata is supported as recommended.
4. It makes important modifications auditable and returns the accepted outcome.

**Alternative flows:** A village need not have every example landmark/facility/culture type. Adding source evidence can be part of this goal or UC-008. Conflicting accounts follow UC-012 rather than unrecorded replacement.

**Failure and exception flows:** Invalid/forbidden content or rejected incomplete/conflicting input is not accepted. Unknown village and operational/evidence failures return the agreed structured outcome.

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

**Preconditions:** The contributor may maintain the target population/historical information, either existing or being submitted. Required attribution semantics are agreed.

**Trigger:** The contributor supplies or revises an origin/reference association with information, including during UC-006/UC-007.

**Main success scenario:**

1. The contributor identifies the target content and supplies reference/origin evidence.
2. Qaryati checks target-content authority and the accepted attribution requirements.
3. It associates the evidence with the intended information without claiming the source automatically proves truth.
4. It preserves required important-change evidence and returns an outcome through which the association can be retrieved by permitted consumers.

**Alternative flows:** Embedded references, a shared catalog or a combination are future representation options. Recommended metadata on other content stays optional unless separately adopted. Conflicting attribution follows the explicit conflict policy.

**Failure and exception flows:** Invalid association, missing/forbidden target or rejected conflict does not alter the reference. Operational/evidence failure returns a structured error.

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

**Preconditions:** At least one useful integration contract, provider-access arrangement and permitted initiating operation are agreed; failure/rate-limit policy is defined. A writable village is required only if the interaction persists information.

**Trigger:** The permitted actor requests an operation for which the selected contract uses external information.

**Main success scenario:**

1. Qaryati checks the initiating operation's inputs and any required permission.
2. It obtains information from the selected external API under its documented usage/limit policy.
3. It validates/interprets that external information under the agreed village context and contract.
4. It returns the useful enrichment, or applies it through an authorized content operation if persistence is adopted, with applicable validation/conflict/audit obligations.

**Alternative flows:** Caching is used only when justified as useful; no caching mechanism or freshness limit is chosen. A read-only result is possible. Persistence is an alternative requiring local authority, not a provider privilege. No bulk import, scheduled refresh or dedicated endpoint is mandated.

**Failure and exception flows:** Provider timeout, unavailability, malformed response and rate limiting are contained without crashing Qaryati. Return the agreed failure/degraded outcome; do not report missing enrichment as a successful external result. Retries or their absence must be justified. Any pre-existing local knowledge follows the agreed fallback policy rather than being fabricated or erased.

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

**Preconditions:** The selected authentication policy defines recognized identities and acceptable proof. Provisioning is outside this case and may use a reviewed operational process; public registration is not presumed.

**Trigger:** A principal seeks authenticated access under the selected flow.

**Main success scenario:**

1. The actor supplies identity proof through the agreed authentication interaction.
2. Qaryati validates the proof under the selected policy.
3. It establishes the documented authenticated identity for subsequent protected operations.
4. Each operation separately checks the relevant authority; identity alone grants no additional permission.

**Alternative flows:** Already-established valid identity can satisfy a protected operation's authentication precondition. If public reading is accepted, that read need not invoke this case. Sessions, tokens or other approaches remain alternatives, not selected designs.

**Failure and exception flows:** Invalid, missing or unusable proof does not grant protected access. Authentication/system failure returns the appropriate structured outcome without leaking credentials or implying a successful login.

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

**Preconditions:** The team has defined verification meaning/type/scope and adopted an interaction; the target exists and the actor has explicit verification authority. Any self-verification restriction must be an actual decision.

**Trigger:** The authorized actor seeks to verify specified information against available evidence.

**Main success scenario:**

1. The actor identifies the target and examines permitted content/source evidence.
2. The actor supplies the outcome/evidence required by the adopted verification policy.
3. Qaryati checks verification authority and policy conditions for that target/type.
4. It expresses the adopted outcome and, if an important modification occurs, preserves who/when auditability.

**Alternative flows:** Verification can be an annotation, an adopted state or a documented authority exercised within maintenance rather than a separate workflow. Insufficient/conflicting evidence follows the agreed outcome; no approval queue or automatic truth score is implied.

**Failure and exception flows:** Missing authority/target, invalid outcome or rejected conflict does not change verification information. Operational/evidence failure is reported accurately.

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

**Preconditions:** Agreed rules distinguish conflicts, incomplete-but-acceptable input and rejected omissions; the submitting actor has authority for the underlying operation. Manual intervention is allowed only if adopted.

**Trigger:** A content operation encounters a policy-defined conflict or incomplete input; alternatively an authorized actor requests an adopted manual resolution.

**Main success scenario:**

1. The actor submits information identifying its village/content and available source context.
2. Qaryati evaluates the submission against the agreed conflict/incompleteness policy, retaining the existing information context.
3. It returns/applies the documented outcome: for example, attributed parallel observations, explicit rejection, accepted unknown information, or an adopted review result. These are alternatives awaiting a decision.
4. For an accepted important modification, it preserves actor/time auditability; the retrievable outcome matches the explicit policy.

**Alternative flows:** Rejection completes conflict handling successfully without completing the attempted write. The policy may need no manual resolver, review state or dedicated endpoint. Two conflicting population values for the same year and an unavailable English name are separate examples requiring distinct expected outcomes.

**Failure and exception flows:** Forbidden resolution, invalid input or operational/evidence failure is reported without silent overwrite. Rejected input does not alter existing information or fabricate missing values.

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

**Preconditions:** The team has adopted a removal operation for the target type and a consistent history/reference/retention policy. The target exists; the actor has explicit removal authority.

**Trigger:** The actor requests the adopted removal of identified information.

**Main success scenario:**

1. The actor identifies the target and supplies any policy-required context.
2. Qaryati checks removal authority and applicable lifecycle constraints.
3. It applies the approved effect on the target and its historical/source context.
4. It preserves required auditability for important modifications and reports the exact policy-defined outcome.

**Alternative flows:** The team can decline to expose removal for a type. Physical deletion, soft deletion and retirement are alternatives for later evaluation; this analysis selects none. Conflicting lifecycle constraints can lead to explicit rejection.

**Failure and exception flows:** Unknown/forbidden target, invalid request or lifecycle rejection does not perform the requested removal. Operational/evidence failures do not claim success.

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

**Preconditions:** The important-change/evidence policy is defined; a recorded important modification exists and an authorized inspection process is available.

**Trigger:** An authorized reviewer seeks evidence of an identified important modification.

**Main success scenario:**

1. The actor identifies the modification/information within the permitted audit scope.
2. Qaryati applies the agreed inspection authority and any protected-field limitations.
3. The process exposes the change's actor and time with sufficient agreed context to associate it with the important modification.

**Alternative flows:** Operational evidence review can satisfy the inspection need without a public audit-history endpoint. Snapshots, full diffs, tamper-evident storage and export are not mandatory capabilities. No matching evidence follows the agreed absence policy rather than invented records.

**Failure and exception flows:** Unauthorized scope does not expose evidence. Missing/unavailable evidence is reported as such; it is not proof no change occurred. Operational errors use the adopted channel's error conventions.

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

**Preconditions:** The team has selected a provisioning/assignment process, defined who authorizes changes and assigned the operator appropriate authority. The permission policy exists; self-escalation is not implied.

**Trigger:** The adopted process receives an authorized assignment change.

**Main success scenario:**

1. The maintainer identifies the principal and the reviewed assignment/scope change under that process.
2. The process checks the operator's assignment authority and permitted change.
3. It applies the authorized assignment and reports the outcome through the adopted mechanism.
4. Protected content operations subsequently enforce the effective assignments under the agreed policy.

**Alternative flows:** Managed configuration/manual provisioning or another reviewed mechanism can replace an administration API. Granting content permissions does not require a new public account lifecycle. Revocation timing and effect on existing authenticated access remain security-design decisions.

**Failure and exception flows:** Unrecognized principal, unauthorized escalation or invalid assignment is rejected by the adopted process; operational failure does not claim a grant/revocation succeeded. If an API exists it uses the common structured errors.

**Postconditions:** Successful assignments match the reviewed request and scope; rejected changes do not grant the requested authority. No content record is changed by this goal.

**Authorization considerations:** Access assignment is sensitive but confers no implicit content edit/verify/remove powers. Security-event auditing can be evaluated later; FR-023 does not by itself mandate an account-audit subsystem.

**Relevant business rules:** BR-006 is the policy basis; no BR mandates account CRUD, public registration or password recovery.

**Open decisions:** OQ-006, OQ-016, OQ-017 (only if an API is chosen), OQ-018. Resolve whether a product-facing interaction is needed before including it in implementation scope.
