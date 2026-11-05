# Actors, responsibilities and scoped permissions

Step 2.1 identifies external participants and their goals. Step 2.3 adopts scoped RBAC and lightweight independent verification under the [canonical domain policy record](domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md). The [approved functional requirements](../requirements/FUNCTIONAL_REQUIREMENTS.md), [business rules](../requirements/BUSINESS_RULES.md) and six-page assignment remain authoritative; the assignment does not prescribe public access, a role set, or a separate verification workflow.

## Interpretation

- An **actor** is a responsibility played by a human or external software interacting with Qaryati. A person can play several actors. Humans interact through API clients; no user interface is implied.
- A **principal** is the identity recognized under D13 managed-principal semantics (authentication mechanism remains Phase 3). A software client is not automatically a separate human identity. Use trusted authentication/delegation context, never an arbitrary caller-supplied username. Mechanisms remain OQ-016 design work.
- An **authorization role** groups explicitly scoped responsibilities under D05/D09. Actor associations in a diagram describe interactions, not grants. No role hierarchy or authentication protocol is selected; scoped RBAC is adopted semantically, with enforcement mechanisms deferred.
- A consumer may be a researcher using an API client or an integrating application. The Consumer profile has public reading of eligible non-sensitive information under S23-F01; it is not a fourth role and confers no protected permissions.
- Assignment obligations are distinguished from owner-adopted policies and interaction groupings. Verification, removal and access administration below do not create mandatory queues, delete endpoints or user-management APIs.

## ACT-001 — Knowledge/API Consumer

**Kind:** External software/API consumer, or human using an API client. Not an authorization role.

**Description:** A participant seeking village knowledge. D15 public/protected treatment and the separate retirement visibility condition are adopted; the [U02 inventory baseline](domain/FIELD_CLASSIFICATION_INVENTORY.md) is approved for review; actual classification authority and field sign-off remain pending.

**Responsibilities:** Supply supported query inputs; use the returned village context, source associations and historical observations without treating incomplete data as fabricated certainty.

**Goals:** Discover villages, understand village information and retrieve population history.

**Interactions:** UC-001, UC-002, UC-003; UC-009 if enrichment is consumer-facing; UC-010 when protected access is required.

**Related FRs:** FR-001 through FR-019 for reading represented information (FR-009 optional; FR-011 and FR-018 recommended); FR-020 for candidate enrichment; FR-021, FR-025, FR-026 for access and request outcomes. FR-006 also applies to other relevant lists.

**Permissions needed:** Public eligible read/search scope under D09/S23-F01; unknown fields are not assumed public. No content mutation, verification, audit inspection or access administration is granted by this actor identity.

**Trust boundaries:** Requests cross the API boundary; treat query input as untrusted. Do not expose private attribution/audit data or infer authenticated identity from caller-supplied names. Sensitive reference fields require explicit classification under U02 and are not public merely because they are cited.

## ACT-002 — Knowledge Contributor

**Kind:** Human content responsibility, acting through an API client. Delegated software writing must use D13 trusted principal/actor attribution; the mechanism remains deferred, not an assumed separate actor.

**Description:** A participant maintaining village information within an explicitly authorized information-type scope.

**Responsibilities:** Supply structured identity and names, geography, population observations, history/heritage, economy and facilities; associate sources; handle conflict and incomplete input under the agreed policy.

**Goals:** Create or maintain reliable village knowledge without silently losing prior information.

**Interactions:** UC-004 through UC-010; UC-012 within host writes; UC-013 only with a separate contributor-scoped retirement grant and UC-014 only with separately authorized audit scope. UC-011 requires independently assigned Verifier responsibility and cannot verify the same principal's own authored/materially modified claim. A contributor can separately play ACT-001 for reading; this implies no role inheritance.

**Related FRs:** FR-001 through FR-005, FR-007 through FR-011, FR-013 through FR-026 as applicable to content operations; optional/recommended qualifiers are preserved. Discovery FR-006 and population retrieval FR-012 are exercised as ACT-001.

**Permissions needed:** Scoped create/edit/source-reference responsibility is adopted. Contributor alone does not grant verification, retirement or audit inspection. No standalone manual-resolution operation is adopted. No account/permission administration is implied.

**Trust boundaries:** Authentication does not authorize an operation. Check operation, village/information type and any agreed scope on each protected action. Contributor-supplied origin, population values and provider results remain untrusted data. Capture the actual authenticated actor/time for important changes (FR-023); D11 defines important actor/time/action/target/explanation evidence; actual audit recipients and mechanism remain U01 and Phase 3 respectively.

## ACT-003 — Information Verifier

**Kind:** Human review responsibility. Its separate authority is adopted by D09; a principal may hold multiple explicitly assigned responsibilities, subject to self-verification denial.

**Description:** A participant checking selected information against source evidence under adopted lightweight assessment semantics. The mandatory obligation is to define verification authority and meaning (FR-022, BR-014).

**Responsibilities:** Examine the target and attributable evidence; act only within the adopted verification scope. No standalone manual conflict resolver is adopted; audit inspection requires separate G authority.

**Goals:** Express the agreed verification outcome without implying guaranteed historical truth or an unrequired approval queue.

**Interactions:** UC-010 and UC-011; UC-014 only with separately authorized evidence scope. No standalone UC-012 manual-resolution participation is granted. Reads use ACT-001 when permitted.

**Related FRs:** FR-021, FR-022; FR-019 for evidence context, FR-023 for important changes/evidence, FR-024 for conflict policy, FR-025 and FR-026 for applicable outcomes.

**Permissions needed:** Scoped independent Verifier responsibility; audit reading requires separate G authority, and actual recipients remain U01. No automatic content editing, removal or user administration.

**Trust boundaries:** Verification authority is distinct from authorship and broad administration. Source access does not grant sensitive audit access. Same-principal authorship/material modification denies self-verification. Assessments bind to claim meaning/version; material changes do not inherit them. Broader organizational separation is not adopted.

## ACT-004 — Access-Control Maintainer

**Kind:** Human operational responsibility; no mandatory administrator role or administration API.

**Description:** A responsible operator maintaining permitted access assignments under the adopted bounded operational responsibility. Managed configuration or another reviewed provisioning process are alternatives.

**Responsibilities:** Under D14 execute only independently human-approved grants within separate delegation. Grant Approval Authority and assignment execution are distinct responsibilities; assignment responsibility alone cannot approve arbitrary/self-privileged grants or widen approved scope. The [approved U01 allocation](PHASE_2_EXIT_REVIEW.md#u01-responsibility-allocation) assigns approval responsibility to the Project Owner or explicit owner delegate, execution to a delegated Maintainer and escalation review to a designated security reviewer. Actual appointments/evidence remain pending; provisioning/revocation mechanisms remain Phase 3. No new product role, queue or endpoint is introduced.

**Goals:** Keep protected access consistent with accepted policy.

**Interactions:** UC-010 and UC-015. Audit inspection UC-014 is pending, not automatic. A maintainer seeking content performs a separately authorized actor responsibility.

**Related FRs:** FR-021 and FR-022 provide the access-control need, not a user-management feature mandate; FR-025 and FR-026 apply if an API interaction is adopted. FR-023 concerns important village-information modifications, not an invented mandatory security-audit subsystem.

**Permissions needed:** Authenticated scoped operational access-assignment responsibility only. No implicit village write, verify, remove or unrestricted audit-read rights.

**Trust boundaries:** Privileged assignment is a sensitive boundary. Enforce least privilege, explicit delegation and no unauthorized escalation. D14 authority separation is approved; actual approver/executor appointments, recipients/scopes and trustworthy approval/assignment evidence remain U01. Provisioning and credential mechanisms remain OQ-016 Phase 3 work. Do not infer root powers from “administrator.”

## ACT-005 — External Village Information Provider

**Kind:** External software/system supporting Qaryati. Not a human actor or local authorization role.

**Description:** At least one useful external API supplies village-enrichment information (FR-020). Geolocation/geocoding/mapping are examples; no provider or exact enrichment has been selected.

**Responsibilities:** Under its eventual contract, return information or an external failure response; Qaryati must not assume availability or correctness.

**Goals:** Support the integration request. The user-value goal belongs to the initiating consumer/contributor.

**Interactions:** Supporting actor in UC-009 only. The chosen integration may be embedded in another operation; there is no mandatory standalone enrichment endpoint or scheduled job.

**Related FRs:** FR-020; FR-007/FR-008 only if geographic enrichment is later selected. NFR-001 through NFR-005 govern reliability and isolation.

**Permissions needed:** No direct local content or account privileges. A trusted local action must govern any persistence of returned data; credentials for the external service do not grant local authorization.

**Trust boundaries:** External network, responses, rate limits and provider credentials. Validate returned data, contain failures/timeouts, respect limits, justify retries/no retries and caching when useful. Provider abstraction is required, but its implementation is deferred.

## Adopted authorization responsibilities

| ID | Grouping | Adopted responsibility and limits | Remaining matter |
|---|---|---|---|
| ROL-001 | Knowledge Contributor | Explicit operation/type/object or village-scoped content creation/editing and attached attribution (W). No verification by role alone; retirement additionally requires T_C. | Actual scope assignments and retirement issuer/recipient authority, U01. |
| ROL-002 | Information Verifier | Scoped independent assessment (V); same-principal authored/materially modified claims denied. No automatic editing, retirement or audit reading. | Actual scope assignments; assessment mechanism remains Phase 3. |
| ROL-003 | Access-Control Maintainer | Bounded access assignment responsibility (S); no automatic content, verification, retirement or audit powers. No administration API mandate. | Delegated assignment authority/recipients and provisioning mechanism. |

Consumer is a public-read profile, not a fourth role. ACT-005 is external and never a local role. Multiple separately approved responsibilities do not imply inheritance, self-escalation or exemption from self-verification denial. Responsibilities are adopted policy, not appointments of real people.

## Canonical permission policy

The sole authoritative **14-operation × 4-profile (56-cell) matrix** and its code definitions are in [Step 2.3 decisions](domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md#canonical-permission-matrix). [All 56 PM specifications](domain/STEP_2_3_POLICY_ACCEPTANCE_CASES.md#permission-test-specifications) derive from it. No competing pending matrix is retained here.

Public eligible reading (R) is equal across profiles. Contributor W and Verifier V require authentication and explicit operation/type/object scope. Maintainer S executes independently human-approved assignments within separate D14 delegation, never self-approving privileged grants. T_C requires Contributor responsibility **plus** a real separately issued retirement grant; Verifier/Maintainer alone do not qualify. G needs independently authorized recipient, evidence scope and permitted fields; no profile alone grants audit access or all-recipient eligibility. Actual recipients/issuers remain U01. N means no standalone manual-conflict or enrichment operation, while UC-012 host handling and FR-020 useful integration remain required. D15 classification/publication is human-authorized and distinct from retirement lifecycle; concrete U02 inventory/evidence remains pending, and unknown fields are not public. D16 requires sufficient traceable origin for new/materially revised important historical claims under applicable W scope, without automatic verification/publication or changes to D08 population exceptions.

## Assumptions and decision status

Actor decomposition remains conceptual analysis. D01–D16 and S23-F01–F05 are owner-approved domain semantics; model decomposition/cardinalities and application mechanisms are not blanket-approved. U01/U02 retain actual appointment/inventory/evidence dependencies under approved D14/D15; U03 core policy is resolved through D16 (former P01 adopted), with implementation/formal review pending. U04/U05 actual rights/governance evidence remains incomplete. Actual team owners/reviewers and formal question closure remain pending; no real assignments are created by this document. [Analysis traceability](ANALYSIS_TRACEABILITY.md) preserves the historical extraction ledger, while [domain traceability](domain/DOMAIN_TRACEABILITY.md) links current policy/cases. The proposed roadmap dates remain proposals.
