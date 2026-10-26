# Functional requirements

This is an extracted requirements baseline, not an implementation claim. Source references use the six physical PDF pages and their printed headings; see [source register](../README.md#source-register). `Must` marks required outcomes, including capabilities conditional on available/applicable data. `Should` preserves explicit recommendation wording. `Could` is optional. Acceptance criteria operationalize the stated outcome without selecting endpoints, roles, storage schemas, or unspecified numeric limits. Proposed policies are not silently included in acceptance criteria.

All entries are awaiting design or clarification. Cross-cutting integration quality is in [non-functional requirements](NON_FUNCTIONAL_REQUIREMENTS.md); technical/process obligations are in [constraints](CONSTRAINTS.md). Dependencies name related prerequisites, not a prescribed implementation order. Policy-definition requirements may refer to one another because their decisions must be resolved together.

## FR-001 - Structured village identity

**Requirement ID:** FR-001

**Title:** Structured village identity

**Description:** The system shall store village identity as a structured record and expose that information through the versioned API.

**Source:** p. 1, Project scope §1, structured-record bullet; p. 3, Application requirements, API bullet

**Priority:** Must

**Acceptance Criteria:**

- Given a village record with separately represented identity information.
- When an authorized client stores it and a permitted client retrieves it.
- Then the returned information preserves those structured identity attributes, rather than only a free-text description.

**Dependencies:** None

**Status:** Ready for Design

## FR-002 - Current name and available English representation

**Requirement ID:** FR-002

**Title:** Current name and available English representation

**Description:** The system shall store the current or commonly used village name and its English representation when available.

**Source:** p. 1, Project scope §1, names bullet

**Priority:** Must

**Acceptance Criteria:**

**Scenario A - English representation is available**

- Given a valid village record with its current/common name and an available English representation.
- When an authorized client stores it and a permitted client retrieves it.
- Then both supplied name representations are returned with the same village.

**Scenario B - English representation is unavailable**

- Given a village record that satisfies other agreed validation rules and has a current/common name but no available English representation.
- When an authorized client stores it and a permitted client retrieves it.
- Then it is not rejected solely for the unavailable English representation; the current/common name remains retrievable and no invented English name is returned.

**Policy dependency:** OQ-008 and OQ-017 must define how absence is represented in the response. This scenario does not choose null, omission or an explicit unknown marker.

**Dependencies:** FR-001; OQ-008 and OQ-017 for the absence representation

**Status:** Ready for Design

## FR-003 - Name variants

**Requirement ID:** FR-003

**Title:** Name variants

**Description:** The system shall support applicable alternative spellings, transliterations, former names, and historical names.

**Source:** p. 1, Project scope §1, alternative-names bullet

**Priority:** Must

**Acceptance Criteria:**

- Given a village with documented applicable name variants.
- When those variants are recorded and retrieved.
- Then the variants remain associated with that village; the representation and uniqueness policy remain pending.

**Dependencies:** FR-001

**Status:** Needs Clarification

## FR-004 - Documented name meaning or origin

**Requirement ID:** FR-004

**Title:** Documented name meaning or origin

**Description:** The system shall support the documented meaning or origin of a village name when that information is available.

**Source:** p. 1, Project scope §1, naming-origin bullet

**Priority:** Must

**Acceptance Criteria:**

- Given available documented naming-origin information.
- When it is recorded and retrieved.
- Then its association with the village is retained; absent information need not be fabricated.

**Dependencies:** FR-001

**Status:** Ready for Design

## FR-005 - Administrative affiliation

**Requirement ID:** FR-005

**Title:** Administrative affiliation

**Description:** The system shall represent the governorate and relevant local or municipal administrative relationship of a village.

**Source:** p. 1, Project scope §1, administrative-affiliation bullet

**Priority:** Must

**Acceptance Criteria:**

- Given a village with known relevant administrative affiliation.
- When the affiliation is stored and retrieved.
- Then the governorate and applicable administrative relationship can be represented.

**Dependencies:** FR-001

**Status:** Ready for Design

## FR-006 - Village discovery and relevant list controls

**Requirement ID:** FR-006

**Title:** Village discovery and relevant list controls

**Description:** The system shall provide searching, filtering, sorting, and pagination for village resources and pagination, filtering, and sorting on other list endpoints where relevant.

**Source:** p. 1, Project scope §1, final bullet; p. 5, REST API design, list-endpoint bullet

**Priority:** Must

**Acceptance Criteria:**

**Scenario A - Search**

- Given a fixed village dataset and a supported search term with an expected matching set derived from the agreed search semantics.
- When a permitted client searches using that term while keeping other controls fixed.
- Then the complete result, collected across pages if necessary, contains the expected matching records and excludes nonmatches under those semantics.

**Scenario B - Filtering**

- Given a fixed dataset with records that meet and do not meet one supported filter.
- When a permitted client applies that filter while keeping other controls fixed.
- Then the complete paginated result contains the expected matching set and no records that violate the filter.

**Scenario C - Sorting**

- Given a fixed dataset with distinct values for a supported sort field and an agreed ordering.
- When a permitted client requests that ordering.
- Then the returned sequence across pages follows the requested order. Ties are tested separately after their rule is agreed.

**Scenario D - Pagination**

- Given a fixed dataset that spans more than one page under the agreed pagination contract, with a fixed deterministic order and no intervening writes.
- When a permitted client retrieves consecutive pages through the end of the result.
- Then each response respects the agreed page limit and the combined pages contain the expected records without omission or repetition.

**Scenario E - Other relevant list endpoints**

- Given an endpoint identified as a relevant list in the approved API contract and a fixed dataset for it.
- When the permitted client exercises its documented pagination, filtering and sorting independently.
- Then each applicable control satisfies the corresponding expected result and ordering in scenarios B-D.

**Policy dependency:** OQ-002, OQ-009 and OQ-017 govern available fields, name/geographic semantics, ordering/ties, list relevance and pagination conventions. Agree concrete fixtures and expected results before executing these scenarios. No search algorithm, field list, page size or pagination mechanism is selected here.

**Dependencies:** FR-001; OQ-002, OQ-009 and OQ-017 for query semantics and expected results

**Status:** Needs Clarification

## FR-007 - Coordinates and structured location

**Requirement ID:** FR-007

**Title:** Coordinates and structured location

**Description:** The system shall store geographic coordinates and a structured description of village location.

**Source:** p. 2, Project scope §2, first bullet

**Priority:** Must

**Acceptance Criteria:**

- Given village coordinates and a structured location description.
- When the information is stored and retrieved.
- Then the coordinates and location attributes are retained under the coordinate conventions to be decided.

**Dependencies:** FR-001

**Status:** Needs Clarification

## FR-008 - Geographic relationships

**Requirement ID:** FR-008

**Title:** Geographic relationships

**Description:** The system shall represent the governorate, nearby villages or cities, and relevant geographic relationships.

**Source:** p. 2, Project scope §2, second bullet

**Priority:** Must

**Acceptance Criteria:**

- Given known nearby places and relevant geographic relationships.
- When they are recorded and retrieved.
- Then the relationships are represented with their village context; relationship vocabulary remains pending.

**Dependencies:** FR-005, FR-007

**Status:** Needs Clarification

## FR-009 - Optional elevation or land area

**Requirement ID:** FR-009

**Title:** Optional elevation or land area

**Description:** The system may represent elevation or land area when reliable data is available. This capability is optional.

**Source:** p. 2, Project scope §2, final bullet ("may")

**Priority:** Could

**Acceptance Criteria:**

- Given the team elects to include this capability and reliable measurements exist.
- When the measurements are recorded and retrieved.
- Then the values follow the chosen units and reliability policy; omitting the capability does not fail the mandatory baseline.

**Dependencies:** FR-007

**Status:** Identified

## FR-010 - Historical population records

**Requirement ID:** FR-010

**Title:** Historical population records

**Description:** The system shall represent population as historical records associated with a village, rather than a single permanent number.

**Source:** p. 2, Project scope §3, first bullet

**Priority:** Must

**Acceptance Criteria:**

- Given population observations for different reference dates.
- When the observations are stored.
- Then earlier observations remain available as history rather than being replaced by a single current total.

**Dependencies:** FR-001

**Status:** Ready for Design

## FR-011 - Recommended population record metadata

**Requirement ID:** FR-011

**Title:** Recommended population record metadata

**Description:** Each population record should contain at least a population value, reference year or date, and source/reference information. The per-record wording is "should"; important population information must still support attribution under FR-019.

**Source:** p. 2, Project scope §3, second bullet; p. 3, Data quality, provenance and change history, first bullet

**Priority:** Should

**Acceptance Criteria:**

- Given a population observation with value, reference year/date, and source metadata.
- When it is stored and retrieved.
- Then the metadata remains associated with the observation; any permitted incomplete record follows the documented incomplete-data policy.

**Dependencies:** FR-010, FR-019, FR-024

**Status:** Needs Clarification

## FR-012 - Population history retrieval

**Requirement ID:** FR-012

**Title:** Population history retrieval

**Description:** The API shall allow retrieval of population history for a village.

**Source:** p. 2, Project scope §3, third bullet

**Priority:** Must

**Acceptance Criteria:**

- Given a village with multiple stored historical population records.
- When a permitted client requests its population history.
- Then the API makes those records retrievable for that village under the documented retrieval contract.

**Dependencies:** FR-010

**Status:** Ready for Design

## FR-013 - Historical overview and events

**Requirement ID:** FR-013

**Title:** Historical overview and events

**Description:** The system shall store a historical overview for each village and support selected historical events or timeline entries.

**Source:** p. 2, Project scope §4, first bullet

**Priority:** Must

**Acceptance Criteria:**

- Given a village historical overview and selected documented events.
- When the information is stored and retrieved.
- Then the overview and selected events remain associated with that village.

**Dependencies:** FR-001

**Status:** Ready for Design

## FR-014 - Applicable landmarks

**Requirement ID:** FR-014

**Title:** Applicable landmarks

**Description:** The system shall represent applicable notable landmarks, including relevant heritage sites, archaeological locations, traditional buildings, springs, religious sites, or viewpoints. The examples do not require one instance of every type.

**Source:** p. 2, Project scope §4, second bullet

**Priority:** Must

**Acceptance Criteria:**

- Given an applicable documented village landmark.
- When it is recorded and retrieved.
- Then its identifying information and village association are represented.

**Dependencies:** FR-001

**Status:** Ready for Design

## FR-015 - Documented cultural heritage

**Requirement ID:** FR-015

**Title:** Documented cultural heritage

**Description:** The system shall support documented village cultural characteristics, such as traditional crafts, foods, or agricultural practices.

**Source:** p. 2, Project scope §4, third bullet

**Priority:** Must

**Acceptance Criteria:**

- Given documented cultural information relevant to a village.
- When the information is stored and retrieved.
- Then the documented characteristic remains associated with that village.

**Dependencies:** FR-001

**Status:** Ready for Design

## FR-016 - Agriculture and local economy

**Requirement ID:** FR-016

**Title:** Agriculture and local economy

**Description:** The system shall represent major crops, agricultural products, crafts, industries, or other important economic characteristics of a village.

**Source:** p. 2, Project scope §5, first bullet

**Priority:** Must

**Acceptance Criteria:**

- Given documented major agricultural or economic characteristics.
- When the information is recorded and retrieved.
- Then the selected characteristics are represented within their village context.

**Dependencies:** FR-001

**Status:** Ready for Design

## FR-017 - Selected public facilities

**Requirement ID:** FR-017

**Title:** Selected public facilities

**Description:** The system shall represent selected public facilities as supporting village information, such as schools, clinics, libraries, community centers, parks, or sports facilities.

**Source:** p. 2, Project scope §5, second and third bullets

**Priority:** Must

**Acceptance Criteria:**

- Given a selected village public facility.
- When its contextual information is stored and retrieved.
- Then the facility remains associated with the village; the capability does not require complaint or service workflows.

**Dependencies:** FR-001

**Status:** Ready for Design

## FR-018 - Broader historical reference metadata

**Requirement ID:** FR-018

**Title:** Broader historical reference metadata

**Description:** Historical information should support source/reference metadata where applicable. Important historical information is subject to the stronger mandatory attribution capability in FR-019.

**Source:** p. 2, Project scope §4, final bullet; p. 3, Data quality, provenance and change history, first bullet

**Priority:** Should

**Acceptance Criteria:**

- Given applicable historical content and available reference metadata.
- When the content is recorded and retrieved.
- Then the reference metadata can be represented with the content.

**Dependencies:** FR-013, FR-019

**Status:** Ready for Design

## FR-019 - Important-information source attribution

**Requirement ID:** FR-019

**Title:** Important-information source attribution

**Description:** The system shall allow important historical and population information to reference its source or origin. The definition of important and the reference representation remain open.

**Source:** p. 3, Data quality, provenance and change history, first bullet

**Priority:** Must

**Acceptance Criteria:**

- Given important historical or population information and its source or origin.
- When an authorized client records and a permitted client retrieves that information.
- Then the associated source or origin can be identified; a separate source-catalog CRUD interface is not prescribed.

**Dependencies:** FR-010, FR-013

**Status:** Needs Clarification

## FR-020 - External information enrichment

**Requirement ID:** FR-020

**Title:** External information enrichment

**Description:** The system shall integrate with at least one external API that improves village information. Geolocation, geocoding, and mapping providers are examples rather than prescribed providers.

**Source:** p. 2, External API Integration, opening paragraph

**Priority:** Must

**Acceptance Criteria:**

- Given a selected provider and a controlled successful provider response.
- When the documented integration use case runs.
- Then the provider information improves the village information as described in the approved integration contract.

**Dependencies:** FR-001

**Status:** Needs Clarification

## FR-021 - Authentication

**Requirement ID:** FR-021

**Title:** Authentication

**Description:** The system shall authenticate access where required by the selected authentication and access policy. The assignment does not prescribe public registration, account recovery, or an authentication protocol.

**Source:** p. 3, Application requirements, authentication/authorization bullet

**Priority:** Must

**Acceptance Criteria:**

- Given valid and invalid authentication inputs under the documented authentication flow.
- When a client attempts to authenticate and access a protected resource.
- Then valid inputs establish the documented authenticated identity and invalid inputs do not grant protected access.

**Dependencies:** None

**Status:** Needs Clarification

## FR-022 - Authorization and information-operation permissions

**Requirement ID:** FR-022

**Title:** Authorization and information-operation permissions

**Description:** The system shall enforce the team-defined permissions for creating, editing, verifying, and removing different information types. The team must decide who may do each operation; a particular role set or separate verification workflow is not specified.

**Source:** p. 3, Data quality, provenance and change history, second bullet; Application requirements, authentication/authorization bullet

**Priority:** Must

**Acceptance Criteria:**

- Given a defined actor/operation/information-type permission matrix.
- When permitted and forbidden operations are attempted.
- Then permitted operations follow the policy and forbidden operations do not change the protected information.

**Dependencies:** FR-021

**Status:** Needs Clarification

## FR-023 - Audit important modifications

**Requirement ID:** FR-023

**Title:** Audit important modifications

**Description:** The system shall make important modifications auditable, including the actor and time of change. Audit coverage, retention, and read permissions remain pending.

**Source:** p. 3, Data quality, provenance and change history, third bullet

**Priority:** Must

**Acceptance Criteria:**

- Given an authenticated permitted actor and a modification classified as important.
- When the modification succeeds.
- Then the recorded change is auditable with who made it and when.

**Dependencies:** FR-022

**Status:** Needs Clarification

## FR-024 - Conflicting and incomplete information

**Requirement ID:** FR-024

**Title:** Conflicting and incomplete information

**Description:** The system shall follow a team-defined strategy for conflicting or incomplete data rather than silently overwriting information. The assignment requires a strategy, not a particular reconciliation algorithm.

**Source:** p. 3, Data quality, provenance and change history, final bullet

**Priority:** Must

**Acceptance Criteria:**

**Scenario A - Conflicting information**

- Given an existing observation and a new attributed observation classified as conflicting by the agreed policy, with the expected policy outcome recorded in the test fixture.
- When an authorized client submits the conflicting observation.
- Then the response and resulting retrievable data match that recorded outcome; prior information is not silently overwritten.

**Scenario B - Incomplete information**

- Given an incomplete input classified by the agreed policy as accepted with explicitly represented missing information or rejected, with that expected outcome recorded in the fixture.
- When an authorized client submits it.
- Then the response and stored/retrievable state match that outcome; accepted data uses the agreed missing-information representation, and a rejected input does not alter the existing record. Existing information is not silently overwritten.

**Policy dependency:** OQ-003 through OQ-008, OQ-011 and BR-004 through BR-008 govern record identity, importance, permissions and conflict/incompleteness outcomes. Closure of these domain questions is a Phase 2 exit concern, not an entry prerequisite. These scenarios do not choose reconciliation, verification, deletion or missing-value mechanisms.

**Dependencies:** FR-001, FR-022; BR-004 through BR-008; OQ-003 through OQ-008 and OQ-011 for concrete policy outcomes

**Status:** Needs Clarification

## FR-025 - Request validation

**Requirement ID:** FR-025

**Title:** Request validation

**Description:** The system shall validate incoming requests, return useful validation errors, and apply the team-defined population consistency rules on addition or update. Specific validation limits are pending.

**Source:** p. 5, REST API design, validation bullet; p. 2, Project scope §3, final bullet

**Priority:** Must

**Acceptance Criteria:**

- Given an input violating a documented request or population consistency rule.
- When the API receives the request.
- Then the API returns a useful validation error and does not accept data that violates that rule.

**Dependencies:** None

**Status:** Needs Clarification

## FR-026 - Structured API errors

**Requirement ID:** FR-026

**Title:** Structured API errors

**Description:** The system shall use a consistent structured error format across the API. Exact fields and error conventions remain design decisions.

**Source:** p. 5, REST API design, structured-error bullet

**Priority:** Must

**Acceptance Criteria:**

- Given representative validation, authentication, authorization, and operational errors.
- When the API responds to those conditions.
- Then the documented common error structure is used consistently with appropriate HTTP semantics.

**Dependencies:** FR-021, FR-022, FR-025

**Status:** Needs Clarification
