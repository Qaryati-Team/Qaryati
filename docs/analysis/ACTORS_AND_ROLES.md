# Actors, responsibilities and proposed permissions

Step 2.1 identifies external participants and their goals. It does not approve an authorization model. The [approved functional requirements](../requirements/FUNCTIONAL_REQUIREMENTS.md), [business rules](../requirements/BUSINESS_RULES.md) and six-page assignment remain authoritative; the assignment does not prescribe public access, a role set, or a separate verification workflow.

## Interpretation

- An **actor** is a responsibility played by a human or external software interacting with Qaryati. A person can play several actors. Humans interact through API clients; no user interface is implied.
- A **principal** is the identity recognized under the future authentication policy. A software client is not automatically a separate human identity. Attribution/delegation must be resolved in OQ-007 and OQ-016.
- An **authorization role** is a candidate grouping of permissions. Actor associations in a diagram describe interactions, not grants. No role hierarchy, authentication protocol, or RBAC/attribute-based implementation is selected.
- A consumer may be a researcher using an API client or an integrating application. “Consumer” does not mean anonymous, publicly accessible, or read-authorized by default.
- Mandatory policy definition and enforcement are distinguished from candidate interaction groupings. Verification, removal and access administration below do not create mandatory queues, delete endpoints or user-management APIs.

## ACT-001 — Knowledge/API Consumer

**Kind:** External software/API consumer, or human using an API client. Not an authorization role.

**Description:** A participant seeking village knowledge. Public versus authenticated access remains pending.

**Responsibilities:** Supply supported query inputs; use the returned village context, source associations and historical observations without treating incomplete data as fabricated certainty.

**Goals:** Discover villages, understand village information and retrieve population history.

**Interactions:** UC-001, UC-002, UC-003; UC-009 if enrichment is consumer-facing; UC-010 when protected access is required.

**Related FRs:** FR-001 through FR-019 for reading represented information (FR-009 optional; FR-011 and FR-018 recommended); FR-020 for candidate enrichment; FR-021, FR-025, FR-026 for access and request outcomes. FR-006 also applies to other relevant lists.

**Permissions needed:** Read/search scope under OQ-006 and OQ-016. No content mutation, verification, audit inspection or access administration is granted by this actor identity.

**Trust boundaries:** Requests cross the API boundary; treat query input as untrusted. Do not expose private attribution/audit data or infer authenticated identity from caller-supplied names. Whether source attribution has restricted fields remains a policy question.

## ACT-002 — Knowledge Contributor

**Kind:** Human content responsibility, acting through an API client. A delegated software writer is an option requiring an attribution decision, not an assumed separate actor.

**Description:** A participant maintaining village information within an explicitly authorized information-type scope.

**Responsibilities:** Supply structured identity and names, geography, population observations, history/heritage, economy and facilities; associate sources; handle conflict and incomplete input under the agreed policy.

**Goals:** Create or maintain reliable village knowledge without silently losing prior information.

**Interactions:** UC-004 through UC-010; candidate UC-011 through UC-014 only if specifically permitted. A contributor can separately play ACT-001 for reading; this implies no role inheritance.

**Related FRs:** FR-001 through FR-005, FR-007 through FR-011, FR-013 through FR-026 as applicable to content operations; optional/recommended qualifiers are preserved. Discovery FR-006 and population retrieval FR-012 are exercised as ACT-001.

**Permissions needed:** Proposed scoped create/edit/source-reference permissions. Verification, removal, manual conflict resolution and audit reading remain pending. No account/permission administration is implied.

**Trust boundaries:** Authentication does not authorize an operation. Check operation, village/information type and any agreed scope on each protected action. Contributor-supplied origin, population values and provider results remain untrusted data. Capture the actual authenticated actor/time for important changes (FR-023); exact evidence policy is pending.

## ACT-003 — Information Verifier (candidate responsibility)

**Kind:** Human review responsibility. Its separation from ACT-002 is proposed, not required.

**Description:** A participant checking selected information against source evidence if a verification interaction is adopted. The mandatory obligation is to define verification authority and meaning (FR-022, BR-014).

**Responsibilities:** Examine the target and attributable evidence; act only within the adopted verification scope. Manual conflict resolution and audit inspection require separate grants.

**Goals:** Express the agreed verification outcome without implying guaranteed historical truth or an unrequired approval queue.

**Interactions:** UC-010, candidate UC-011, UC-012 and UC-014. Reads use ACT-001 when permitted.

**Related FRs:** FR-021, FR-022; FR-019 for evidence context, FR-023 for important changes/evidence, FR-024 for conflict policy, FR-025 and FR-026 for applicable outcomes.

**Permissions needed:** Proposed verify permission if a separate interaction is adopted; conflict resolution and audit reading pending. No automatic content editing, removal or user administration.

**Trust boundaries:** Verification authority is distinct from authorship and broad administration. Source access does not grant sensitive audit access. Self-verification versus separation of duties is undecided; two-person review is not mandated.

## ACT-004 — Access-Control Maintainer (candidate operational responsibility)

**Kind:** Human operational responsibility; no mandatory administrator role or administration API.

**Description:** A responsible operator maintaining permitted access assignments if the team adopts this operational model. Managed configuration or another reviewed provisioning process are alternatives.

**Responsibilities:** Apply only reviewed access assignments; avoid granting unrelated content powers. Provisioning mechanism and who authorizes assignments remain pending.

**Goals:** Keep protected access consistent with accepted policy.

**Interactions:** UC-010 and candidate UC-015. Audit inspection UC-014 is pending, not automatic. A maintainer seeking content performs a separately authorized actor responsibility.

**Related FRs:** FR-021 and FR-022 provide the access-control need, not a user-management feature mandate; FR-025 and FR-026 apply if an API interaction is adopted. FR-023 concerns important village-information modifications, not an invented mandatory security-audit subsystem.

**Permissions needed:** Proposed operational access-assignment authority only. No implicit village write, verify, remove or unrestricted audit-read rights.

**Trust boundaries:** Privileged assignment is a sensitive boundary. Recommend least privilege and prevention of unauthorized escalation; approval process, bootstrap ownership and any credential handling remain OQ-006/OQ-016 design work. Do not infer root powers from “administrator.”

## ACT-005 — External Village Information Provider

**Kind:** External software/system supporting Qaryati. Not a human actor or local authorization role.

**Description:** At least one useful external API supplies village-enrichment information (FR-020). Geolocation/geocoding/mapping are examples; no provider or exact enrichment has been selected.

**Responsibilities:** Under its eventual contract, return information or an external failure response; Qaryati must not assume availability or correctness.

**Goals:** Support the integration request. The user-value goal belongs to the initiating consumer/contributor.

**Interactions:** Supporting actor in UC-009 only. The chosen integration may be embedded in another operation; there is no mandatory standalone enrichment endpoint or scheduled job.

**Related FRs:** FR-020; FR-007/FR-008 only if geographic enrichment is later selected. NFR-001 through NFR-005 govern reliability and isolation.

**Permissions needed:** No direct local content or account privileges. A trusted local action must govern any persistence of returned data; credentials for the external service do not grant local authorization.

**Trust boundaries:** External network, responses, rate limits and provider credentials. Validate returned data, contain failures/timeouts, respect limits, justify retries/no retries and caching when useful. Provider abstraction is required, but its implementation is deferred.

## Candidate authorization roles

| ID | Proposed grouping | Rationale and limits | Pending decision |
|---|---|---|---|
| ROL-001 | Knowledge Contributor | Group scoped content creation/editing and attribution. Does not imply verification, removal or access administration. | OQ-006: operation/type/scope grants; OQ-016: recognized principals. |
| ROL-002 | Information Verifier | Use only if separately assigning verification authority is useful. A contributor may also hold it if accepted; merging responsibilities is an alternative. | OQ-006: verification meaning, separation and self-verification. |
| ROL-003 | Access-Control Maintainer | Limited operational assignment responsibility; managed configuration can replace a product-facing role/API. | OQ-006/OQ-016: provisioning, assignment authority and mechanism. |

The consumer access profile is not a fourth proposed role: creating a “Public” or “Reader” role now would prejudge read accessibility. ACT-005 is never a local role. No super-administrator or role inheritance is proposed. Multiple assignments are possible only under the eventual policy; they do not silently union into approved grants today.

## Proposed role-permission matrix

**Notation:** `A` means allowed by accepted policy; `D` means denied by accepted policy; `P(...)` means proposed/pending. `P(A)` recommends a grant, `P(D)` recommends a denial, and `P(?)` leaves the outcome undecided. **Every cell below is pending; no A or D has been approved.** Missing/unapproved grants must not be treated as access authorization. The existing mandatory rule remains: forbidden protected actions must not change protected information (FR-022).

Columns describe candidate responsibilities, not a claim that all require authentication for reading. Any adopted grants must be refined by information type and agreed village/ownership scope; broad table rows are not global-write permissions.

| Operation / information scope | Consumer profile (not a role) | ROL-001 | ROL-002 | ROL-003 | Requirement/rule basis and decisions |
|---|---|---|---|---|---|
| View village identity, geography and contextual knowledge | P(?) | P(A) | P(A) | P(D) | FR-001–FR-005, FR-007–FR-009, FR-013–FR-019; OQ-006/OQ-016 public-read and sensitive-field scope. |
| Search villages; filter/sort/page villages and other relevant lists | P(?) | P(A) | P(A) | P(D) | FR-006; OQ-006/OQ-017. |
| Retrieve population history and associated permitted sources | P(?) | P(A) | P(A) | P(D) | FR-010–FR-012, FR-019; BR-003/BR-005; OQ-003–OQ-006. |
| Create structured village identity/name/location record | P(D) | P(A) | P(D) | P(D) | FR-001–FR-005, FR-007/FR-008, FR-022; BR-001/BR-002/BR-006/BR-009; OQ-001/OQ-002/OQ-006/OQ-009. |
| Edit identity/names, geography, economy and selected facilities | P(D) | P(A) | P(D) | P(D) | FR-001–FR-005, FR-007–FR-009, FR-016/FR-017/FR-022; BR-006/BR-010/BR-011; OQ-006/OQ-009/OQ-010. FR-009 stays optional. |
| Add/revise population observations | P(D) | P(A) | P(D) | P(D) | FR-010/FR-011/FR-022/FR-024/FR-025; BR-003/BR-004/BR-008; OQ-003/OQ-004/OQ-006/OQ-008. |
| Maintain historical overview/events, landmarks and heritage | P(D) | P(A) | P(D) | P(D) | FR-013–FR-015, FR-018/FR-022; BR-005/BR-012; OQ-005/OQ-006/OQ-010. |
| Add/revise source reference attached to permitted content | P(D) | P(A) | P(D) | P(D) | FR-019 (FR-011/FR-018 recommended); BR-005/BR-006; OQ-005/OQ-006. Not source-catalog administration. |
| Verify a specified information type (if interaction adopted) | P(D) | P(?) | P(A) | P(D) | FR-022; BR-006/BR-014; OQ-006. ROL-002 is conditional. |
| Manually resolve conflicting/incomplete records (if needed) | P(D) | P(?) | P(?) | P(D) | FR-024; BR-004/BR-008; OQ-004/OQ-006/OQ-008. Automated rejection/parallel attribution may need no separate grant. |
| Remove specified information (if operation adopted) | P(D) | P(?) | P(D) | P(D) | FR-022/FR-023/FR-024; BR-006/BR-007/BR-013; OQ-006/OQ-007/OQ-011. Mechanism pending. |
| Inspect important-change audit evidence | P(D) | P(?) | P(?) | P(?) | FR-023; BR-007; OQ-006/OQ-007. Auditing does not mandate public logs or an audit API. |
| Manage principals/access assignments through adopted process | P(D) | P(D) | P(D) | P(A) | FR-021/FR-022 support access control; BR-006; OQ-006/OQ-016. Proposed operational activity, not mandatory CRUD. |
| Request external enrichment | P(?) | P(?) | P(D) | P(D) | FR-020; OQ-006/OQ-012/OQ-013 decide initiating goal, cost exposure and read/write effect. |

### Policy refinements required before adoption

1. For **identity/names, geography, population, history/heritage, economy/facilities and attached references**, explicitly decide create/edit/verify/remove authority. A denial is a valid outcome where an operation is not exposed. “Verify information” cannot stand for an unreviewed global permission.
2. Decide public versus protected reading, object/type/ownership scope, delegated-client attribution, overlapping assignments and self-verification. Do not infer a JWT flow, public registration or account-recovery feature.
3. Define which modifications are important; preserve who/when auditability. Decide audit viewers and retention independently from content permissions.
4. Exercise allowed and forbidden cases per type: e.g., a proposed contributor population-edit grant does not imply a verification grant or permission to edit every village. A provider response alone never authorizes a write.

## Assumptions and decision status

All actor and role decompositions are analysis proposals for human review. OQ-006 is the central dependency, with OQ-001–OQ-011 governing domain scope, OQ-016 security, and OQ-012/OQ-013 integration. No real team owner is assigned, no domain policy is closed, and the proposed roadmap dates remain proposals. [Analysis traceability](ANALYSIS_TRACEABILITY.md) reviews all 21 questions while preserving the original ownership and closure-evidence requirements. [Use cases](USE_CASES.md) distinguish mandatory outcomes from candidate workflows.
