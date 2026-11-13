# Member 3 — Source and Citation Contract Review

- **Document status: PROPOSED — first design draft; human review pending.**
- Prepared: 2026-11-14.
- Work-package owner: `AmeerSawafta` (Member 3), confirmed in [Issue #28 owner direction](https://github.com/Qaryati-Team/Qaryati/issues/28#issuecomment-6848660033).
- Preparation: AI-assisted drafting requested by the developer; this is not AmeerSawafta's completed human review, independent review, or approval.
- Branch: `docs/member3-source-contract-review`, explicitly authorized for this documentation task.
- Reviewed baseline: `705e2ef4109fba56efd1480d645d02e85536519e`. Before writing, HEAD and local origin/main matched live `refs/heads/main`; the working tree was clean. [PR #40](https://github.com/Qaryati-Team/Qaryati/pull/40) is merged to main with this merge commit (November 13, 2026).
- Related packages: [Member 3 #28](https://github.com/Qaryati-Team/Qaryati/issues/28), [Member 2 #27](https://github.com/Qaryati-Team/Qaryati/issues/27), [Member 4 #29](https://github.com/Qaryati-Team/Qaryati/issues/29). Frontend [#33](https://github.com/Qaryati-Team/Qaryati/issues/33) is outside this document's implementation scope.

## 1. Scope and authorization

The current task permits one local Markdown design document only, without commit, push or PR. [AGENTS.md](../../AGENTS.md) and [CONTRIBUTING.md](../../CONTRIBUTING.md) govern subsequent repository work. The November 13 owner comment in #28 explicitly authorizes **PLANNING AND CONTRACT REVIEW ONLY**, including source identity, citation integration, append-only evidence and audit coordination.

Historical and Community Knowledge and Sources and Provenance remain two capability boundaries. This review refines their contracts with Population and Verification/Audit; it does not implement these capabilities, duplicate Village identity, or change Population ownership.

Authority levels must remain distinct:

| Level | Current meaning |
|---|---|
| Adopted domain policy | D04, D08, D09, D10, D11, D13, D14, D15 and D16 remain authoritative; this draft does not reopen them |
| E13 accepted technical direction | Modular Monolith, NestJS/TypeScript, PostgreSQL/TypeORM, append-only evidence, typed audit references and opaque bearer/revocable sessions; detailed contracts remain subject to review |
| Detailed design in this document | **PROPOSED**, including interface shapes, ownership reconciliation, lifecycle mechanics and F05 recommendation |
| Implementation permission | **NOT GRANTED** for Source, Citation or Knowledge; E14 foundation and E15 Village-only exceptions do not cover these features |
| Formal gates | Phase 2 Exit **NOT READY / FAIL**; final M3 **NOT ACCEPTED / REVIEW REQUIRED**; U01/U02/U04/U05 evidence remains unresolved |

[Issue #8 administrative closure](https://github.com/Qaryati-Team/Qaryati/issues/8#issuecomment-6850316173) and [Issue #23 administrative closure](https://github.com/Qaryati-Team/Qaryati/issues/23#issuecomment-6850313418) discontinued tracking, not the underlying gates. Checked tasks or closed tickets do not supply missing approvals. No real grants, credentials, publication rights or source-rights clearance are created here.

**Interpretation rule:** every interface, field mapping, algorithm, HTTP choice and scenario below is **PROPOSED** unless explicitly identified as an adopted policy or E13 direction. Names describe semantic responsibilities, not executable signatures, new endpoints or new database tables.

## 2. Source Identity contract — PROPOSED

Refine the existing `SourceRegistry` candidate from [Component Architecture §4](../architecture/COMPONENT_AND_MODULE_ARCHITECTURE.md). A Source identifies an origin reusable across claims; it is not a Contributor, a Citation, a truth score or an authorization decision (D04/D10).

| Contract aspect | PROPOSED semantics |
|---|---|
| Lookup input | Existing opaque source reference and trusted application access context; domain types do not prescribe UUID encoding |
| Lookup result | Resolved source identity and only the traceability context permitted for the caller's purpose; otherwise a bounded unresolved/denied outcome |
| Descriptor resolution | An existing `CitationInput.source` descriptor may be considered within an authorized content use case; lookup alone performs no hidden write |
| Source reuse | The same reference can support several subjects/revisions, each with its own citation-use context |
| Identity safety | Never equate sources solely by title or infer a shared identity from superficially similar descriptors; ambiguous reuse needs explicit resolution |
| Failure boundary | Application maps internal resolution failure to privacy-safe API outcomes; do not expose a restricted source's existence through detailed lookup errors |
| Metadata change | Stable identity does not mean mutable metadata can silently rewrite historical evidence meaning; exact preservation mechanism needs Q04 below |

Existing OpenAPI describes `sourceRef` as UUID. That is a **PROPOSED transport mapping**, not a domain dependency or public identifier approval. The current `SourceDescriptor` permits optional `title` and requires `originType` and `originContext`; its candidate origin types are publication, archive, oral_testimony, official_record and other. These fields do not by themselves demonstrate adequate origin or lawful use.

No standalone source-catalog CRUD, source merge service, external lookup provider or automatic URL fetch is added. How a newly supplied descriptor receives/reuses an identity remains a human design decision; do not silently create a deduplication algorithm.

## 3. Citation Input and Attribution contracts — PROPOSED

Align with existing [OpenAPI schemas](../architecture/api/openapi-proposal.json), without extending their field sets:

| Existing candidate schema | PROPOSED contract interpretation |
|---|---|
| `CitationInput` | Exactly one of `sourceRef` or `source`; optional `locator` and `usageContext` in the wire schema; reject both/neither and unknown properties |
| `CitationAttach` | Required `expectedRevision` (minimum 1), `expectedEvidenceVersion` (minimum 0), `citation` and nonempty `changeReason` |
| `EvidenceEventReceipt` | `eventId`, `subjectRevision`, `evidenceVersion`, `recordedAt`; protected writer result, without private contacts or actor identity |
| `CitationHeadView` | Only `revision` and `evidenceVersion`; protected concurrency metadata, not citation content or source count |

The domain attribution operation receives an explicit subject type (Population observation or Knowledge claim), exact subject/revision reference, resolved source and actual citation context. Trusted actor and time come from application services, never request fields. These are internal semantics, not additions to HTTP DTOs.

Mandatory adopted constraints:

- **D04:** several citations per claim and source reuse across claims; preserve the particular assertion each source supports. Contradictory evidence is not collapsed into an automatic winner.
- **D10:** traceability depends on usable context, not presence of an arbitrary source ID or every bibliographic field. A vague label is inadequate for important assertions. Importance is determined by domain policy, not a caller's bypass flag.
- **D16:** new/materially revised important non-population history needs sufficient identifiable, traceable origin before admission. Suitable lawful documented oral testimony may qualify; books-only evidence is not required. Do not automatically purge or retire existing accepted content.
- **D08:** Population keeps its own admission policy. Known date/unknown source can be accepted incomplete if other guards pass; unknown date/traceable source requires sufficient context; both unknown reject. Count must be an actual non-negative integer, including zero. No invented period or village/year uniqueness.

Optional `locator`/`usageContext` at schema level does not waive contextual evidence adequacy. An ordinary descriptive field does not acquire a universal academic-citation requirement. Admission, verification, rights and public disclosure remain separate decisions.

## 4. Revision-specific and append-only evidence — PROPOSED details

E13 accepts the append-only evidence direction; [CV-01–CV-07](../architecture/M3_DETAILED_CONTRACT_REVIEW.md) still require detailed review.

- `revision` identifies immutable claim meaning. `evidenceVersion` orders the subject's evidence stream independently; it is not the number of sources or a verified flag.
- Each evidence event references exactly one typed subject revision and source, with actual locator/use context, trusted actor/time and reason. No universal InformationTarget class/table is assumed.
- Supplemental citations preserve previous meaning and evidence history. They do not automatically verify, invalidate an assessment, publish, or cure an originally invalid D16 admission retroactively.
- Material meaning changes use the existing content revision contract. Previous citations are not silently treated as sufficient evidence for the new meaning; their relevance must be evaluated and explicitly reasserted if the final contract permits it.
- A verifier's assessment remains bound to exact meaning and considered evidence. Later evidence cannot rewrite that assessment or extend it to new meaning. Member 4 still checks original author and all relevant material editors under D09.
- Historical evidence can be interpreted as-of a defined evidence version internally, under applicable access restrictions. A history-read port is not a public archive or a new audit endpoint.
- Retirement excludes ordinary public display but preserves necessary provenance/audit. No shared-source cascade, destructive correction or retention duration is selected.

**PROPOSED review constraint:** source metadata edits must not change what an earlier citation was understood to identify. Existing ERD source references alone do not settle whether historical descriptors are retained through immutable context, controlled metadata semantics or another reviewed mechanism. Q04 remains blocking for claims of complete historical reproducibility.

## 5. F02 lifecycle and concurrency — PROPOSED

| Event | PROPOSED head transition and disposition |
|---|---|
| Initial admission with no citations | Evidence head 0 only when domain admission allows it, notably the D08 bounded incomplete case; not an exception to D16 |
| Initial admission with N citations | First meaning revision and initial evidence events commit together; sequence 1..N and evidence head N, subject to human acceptance of CV-01 |
| Supplemental citation | Compare both expected heads inside one transaction; append one immutable event, advance evidence head by one, keep meaning revision unchanged |
| Two distinct writers with the same heads | At most one append commits for those heads; stale competitor receives safe conflict, with no event/head/audit partial state |
| Meaning changed after heads were read | Reject stale attachment even if its evidence head happens to match; reload authorized heads and reconsider relevance |
| Material revision | New immutable meaning; preserve old events; do not reset the subject-wide evidence sequence or inherit old verification; exact new-revision source reassertion needs Q03 |
| Lost response / retry | Do not promise successful replay without a selected identity/equivalence contract. Recommend safe 409 for stale-head retries until exact replay semantics are accepted; no new idempotency header/endpoint is introduced |

The last row is a **PROPOSED baseline**, not a change to D08 exact unchanged population resubmission semantics. Independent or corroborating population reports must not be deduplicated by year/count. An accepted replay mechanism must define identity, scope, result/status and retry ordering explicitly; never return 201 for an event that was not newly created.

**Synthetic walkthrough, not execution:** claim K has revision 1 and evidence head 2. Two authorized requests both expect (1,2). One commits event 3 and its audit, receiving the candidate 201 receipt. The other conflicts and writes nothing. A subsequent material revision 2 does not relabel the old revision-1 events as evidence of revision 2. All reference labels here are fictional and not wire-format UUID fixtures.

## 6. F05 citation-state recommendation — PROPOSED ACCEPT WITH CONDITIONS

Recommend accepting the **two already proposed** optional helpers, subject to human M3/security decision. They solve lost-receipt recovery without placing internal evidence heads in public DTOs:

- `GET /api/v1/villages/{villageId}/population-observations/{observationId}/citation-state`
- `GET /api/v1/villages/{villageId}/knowledge-claims/{claimId}/citation-state`

These paths already exist in OpenAPI; this document invents no endpoint. Conditions remain **PROPOSED**:

1. Require trusted authentication and exact existing **Maintain Source Attribution W** operation/type/village/object scope; no new permission-matrix row. Public R, V-only and S/G-only profiles are insufficient.
2. Validate subject-village association; a multi-village claim never reveals another village's protected context.
3. Return only `CitationHeadView`, with `Cache-Control: no-store`; exclude sources, locators, contacts, actor IDs, assessments and audit.
4. Apply privacy-safe 401/403/404 and operation-specific error sets from the current draft; no cross-scope existence oracle. Authentication provisioning and exact error policy still need acceptance.
5. Treat returned heads as a snapshot, not a reservation: a subsequent append must recheck both heads transactionally and can still conflict.
6. Retain Public View / Authenticated Write Receipt separation; public `KnowledgeView` and `PopulationView` never acquire `evidenceVersion` through schema reuse.

Trade-off: protected metadata reads add a scoped authorization surface, but avoid blind resubmission and broad public disclosure. If humans reject these helpers, they must select an equally safe authorized recovery contract before citation attachment is implementation-ready. Retaining an old receipt is not a complete lost-receipt solution. No alternative route is invented here.

## 7. Cross-module responsibilities — PROPOSED interface allocation

| Responsibility / existing candidate port | Producer / accountable capability | Consumer and boundary |
|---|---|---|
| `VillageContextLookup` | Member 2 | Member 3 resolves stable Village context; never duplicates identity logic or imports Village repositories |
| Population meaning/revision and current-head validation | Member 2 | Supplies typed Population context to attribution orchestration; retains D08, correction and observation identity ownership |
| `SourceRegistry` | Member 3 Sources and Provenance | Population and Knowledge resolve reusable source identity and permitted traceability context |
| Citation validation and evidence append | Member 3 Sources and Provenance | Content use cases supply exact subject/revision, policy context and transaction capability; this contract does not authorize rewriting Population meaning |
| Knowledge meaning/revision and D16 admission | Member 3 Knowledge | Coordinates Sources and Audit through ports, while preserving a separate capability boundary |
| Evidence head and revision-specific snapshot | Members 2 and 3 coordinate; one writer per head | Member 4 obtains only authorized exact revision/evidence context for assessment; not direct cross-module ORM reads |
| `ImportantChangeEvidence` | Member 4 | Population/Knowledge/citation write coordinator invokes atomic audit; Member 4 controls protected audit persistence and typed-target interpretation |
| `AssessmentPolicy` | Member 4 | Receives original/material authors and exact meaning/evidence context from owning content contracts; never treats a Source as a principal |
| `ActorAndPolicy`, `PublicEligibility` | Member 1 dependency | All participants receive trusted scope and approved record/field restrictions; Member 3 does not appoint classification/grant authorities |

**Ownership reconciliation — PROPOSED:** content modules own admission, subject identity, revision relevance and use-case coordination; Member 3 owns Source/Citation semantics and evidence append adapters; Member 4 owns audit semantics/adapters. The use-case coordinator retains control of one transaction. An evidence append must coordinate with the owning content adapter for an atomic compare-and-advance of its head; no independent second head or direct import of its repository is allowed.

The [team plan](TEAM_IMPLEMENTATION_PLAN.md) assigns citation evidence/heads to Member 3, while component design says claim-to-source association belongs to the content use case and ERD locates heads on parent subjects. The semantic split above is a recommendation, not permission to edit another member's files. Exact head storage writer/port and transaction propagation require Q01 acceptance by affected owners.

## 8. Transaction and audit coordination — PROPOSED

Use the [ADR-002](../architecture/adr/ADR-002-PERSISTENCE-AND-TRANSACTIONS.md) application-owned UnitOfWork direction. Logical transaction context is an opaque application capability, not a TypeORM EntityManager in domain interfaces.

1. Resolve trusted principal, exact operation/type/village/object authority and Village context. Validate input and evaluate evidence adequacy under the correct content policy. Real-source rights require actual evidence; no provider calls or rights discovery network work under DB locks.
2. Begin one physical transaction controlled by the content/citation application use case. Recheck commit-critical scope, current revision, evidence head, target-village association and source eligibility using participating adapters. Exact isolation/locking strategy is still PROPOSED.
3. For initial admission/material change, persist accepted meaning and initial/reasserted evidence together. For supplementation, append only the exact revision-bound evidence event and advance its head.
4. Invoke Member 4's `ImportantChangeEvidence` in the same transaction with trusted actor/time, action, explanation and typed target. A citation-only append targets its citation evidence event; admission/revision audit targeting needs final F03 acceptance.
5. Commit all required work together. Failure of source persistence, citation append, head update, typed-target validation or audit rolls back the entire unit, including any newly resolved source written by this unit. No success before commit; no independently committed audit or best-effort post-commit substitute.
6. Map committed outcome to the existing candidate writer receipt; unexpected failures disclose no SQL, private source data or protected scope details.

**PROPOSED adapter discipline:** all participating persistence adapters use the same transaction-scoped connection/manager internally. Reject accidental global-repository writes. Do not expose ORM entities/query builders through module contracts or use nested independent transactions to simulate atomicity. A generic kind/ID pair is not an enforced typed FK. This document adds no table, constraint DDL, migration or runnable infrastructure.

## 9. Privacy, classification and source rights

Adopted D15 and U04 restrictions apply independently of proposed DTOs:

- Public source titles/locators are candidates only; [U02 inventory](../analysis/domain/FIELD_CLASSIFICATION_INVENTORY.md) is not an approved field allowlist. Private source contacts, source-sensitive locators, internal notes, principal identity, grants and protected audit remain non-public.
- Record AND field eligibility must precede search/filter/sort/count/pagination and serialization. Restricted existence must not leak through totals, cursor positions, error details or source references.
- Incomplete, disputed or unverified content can be public only where actual admission/disclosure/rights rules permit it. Verification is neither a universal publication prerequisite nor publication authority.
- Retirement is lifecycle visibility, not a sensitivity class. It overrides ordinary public presentation without authorizing erasure or broader archive access.
- U04 requires reviewed provenance/rights evidence or an explicitly evidenced bounded deferral with accountable humans, exclusions and checkpoint. Deferring provider selection alone is not U04 closure.
- No real import, redistribution, publication, live provider commitment, private testimony collection or operational grant is authorized by these fictional design scenarios.

**PROPOSED handling:** source summaries are positive projections for a specific purpose; deny unknown fields rather than serializing an entire Source object. Rights evaluation returns only the decision context necessary to the use case, not a public rights boolean that a caller can forge. No new rights API, authority appointment or permanent retention policy is introduced.

## 10. Design principles — PROPOSED application

| Principle | Concrete design consequence |
|---|---|
| SRP | Source resolution, claim admission, evidence append, public projection and audit have separate reasons to change; avoid a combined Knowledge/Population/Audit service |
| OCP | Replace an adapter or refine an accepted evidence policy through a narrow port without changing Population internals; add strategies only for demonstrated variation |
| LSP | Real and synthetic adapters obey identical success/conflict/denial/rollback semantics; a fake cannot return success where atomic audit failed |
| ISP | Separate lookup, evidence mutation, head read and assessment snapshot responsibilities; a reader does not receive mutation or protected audit access |
| DIP | Application use cases depend on declared ports; persistence/security adapters implement them. Domain types depend on neither NestJS nor TypeORM nor HTTP |
| Layered Architecture | Interface handles wire shape; Application handles scope/orchestration/UnitOfWork; Domain handles meaning/adequacy; Infrastructure handles ORM/SQL and external boundaries |
| Dependency Injection | Composition root supplies policy, source, transaction, audit and clock adapters through explicit dependencies; no service locator or global repository |
| High Cohesion | Keep provenance rules together and Population/Knowledge admission in their owning capabilities; avoid a generic universal content superclass |
| Low Coupling | Exchange immutable semantic references/results through ports; no cross-module entity/repository imports or controller-to-controller calls |

Ports and candidate responsibility names are documentation, not DTO classes or framework modules. Separate lookup from mutation to prevent hidden commits. Shared technical types must not become a second domain model or permission bypass.

## 11. Synthetic acceptance scenarios — PROPOSED, NOT EXECUTED

All labels, source descriptions and actors below are fictional semantic fixtures, not actual credentials, rights decisions, HTTP-valid UUID samples or real historical data. Positive cases assume applicable authorization and other validity guards pass. Public positive cases assume a future real classification/rights decision; none is supplied here.

| ID | Given / When | Expected outcome | Trace |
|---|---|---|---|
| SC-01 | A resolved synthetic Source S is cited by two claims with different locators | Reuse S; preserve each claim/revision's context; no automatic truth status | D04; CV-02 |
| SC-02 | CitationInput contains both sourceRef and source, or neither | Reject shape; no source/event/head/audit mutation | Existing CitationInput oneOf; FR-025 |
| SC-03 | New important naming-origin claim cites only “local history” | Reject admission without modifying accepted content | D10/D16; PA-19/36 |
| SC-04 | Important history has suitable synthetic attributable oral-testimony origin/context, with all lawful-use assumptions satisfied for the scenario | Eligible for admission; no automatic verification/publication; no books-only restriction | D16; PA-36/37 |
| SC-05 | Population count is valid, date known, source unknown | Accept incomplete when other guards pass; head 0; not verified | D08; PA-07; CV-01 |
| SC-06 | Population date and source both unknown; or count negative/fractional/missing | Reject; never fabricate a date or count | D08; PA-09/10 |
| SC-07 | Population period unknown but source has sufficient contextual evidence | Conditional incomplete admission; preserve actual unknown precision | D08; PA-08 |
| SC-08 | Two independent same-year population reports carry different evidentiary bases | Preserve independent observations, even if values match; no winner/deduplication by year/count | D03/D08; CV-07 |
| SC-09 | Two different citation appends expect the same current revision/head | At most one commits; stale request conflicts without partial event/head/audit | CV-03/04; D11 |
| SC-10 | Source/event insertion or required audit/typed-target validation fails | Roll back all writes and head advance, including new source created by this unit | D11; CV-01/04; F03 |
| SC-11 | Materially revised important history only relies on unreassessed old citations | Do not inherit adequacy/verification; reject if adequate origin for new meaning is absent | D09/D16; CV-05/06 |
| SC-12 | Supplemental evidence is added after a verifier assessed an earlier snapshot | Preserve the earlier assessment and considered snapshot; no automatic extension/invalidation/verification | CV-06; F02 |
| SC-13 | Exact W scope requests a citation-state head, under accepted future F05 contract | Return only revision/evidenceVersion with no-store; subsequent append still compares heads | API-09; F05 |
| SC-14 | Anonymous, V-only, S/G-only or wrong-village caller requests citation-state | Deny with reviewed privacy-safe response; no heads or protected existence leak | D09; API-10 |
| SC-15 | Public query includes a source contact, sensitive locator or unclassified field, including a retired parent | Exclude prohibited fields/records before filtering/count/page; no leak through metadata | D15; PA-35 |
| SC-16 | Developer supplies a plausible real source URL without reviewed U04 evidence | No real import/publication authorization; source presence is not rights clearance | U04; D12/D15 |
| SC-17 | An old accepted historical claim lacks evidence required for new admissions | Do not automatically purge/retire/rewrite it; separate authorized review required | D16; PA-37 |
| SC-18 | Retry uses stale heads after a lost receipt, with no accepted replay guarantee | Candidate safe 409; no duplicate event or false 201; recover heads only through authorized accepted mechanism | CV-07; Q02/F05 |
| SC-19 | A nested Knowledge route names a village not associated with that claim | Deny safely; do not reveal another village's context | API-06; D09/D15 |
| SC-20 | Source metadata is changed after an assessment/citation | Earlier evidence meaning remains interpretable; mechanism unresolved, so historical reproducibility cannot be signed off yet | D04/D11; Q04 |

These are review oracles, not executable fixtures or passed tests. Future authorized work must cover domain, transaction/concurrency, API/security and PostgreSQL integration as appropriate. No coverage number, benchmark or API-Dog import result is claimed.

## 12. Open human design decisions

All recommendations in this table are **PROPOSED**. Listed people/capabilities are requested decision participants based on #28, not invented approvals or operational appointments.

| Question | Decision needed / proposed participants | Checkpoint |
|---|---|---|
| Q01 | Members 2/3/4 reconcile association/head ownership, one head writer, typed target validation and opaque transaction propagation | Before accepting dependent interfaces or implementation |
| Q02 | Members 2/3 plus API/security reviewer choose citation duplicate identity, equivalence/replay response and whether stale retries always conflict absent a guarantee | Before F02/API acceptance; do not alter D08 population retry semantics |
| Q03 | Members 2/3/4 confirm 1..N initial numbering, subject-wide sequence across revisions, explicit source reassertion and assessment snapshot representation | Before ERD/F02 acceptance |
| Q04 | Member 3 and affected reviewers decide historical source-metadata preservation, correction semantics and descriptor reuse/ambiguity handling | Before asserting immutable historical attribution is fully specified |
| Q05 | Human technical/security reviewers and Project Owner accept/modify/reject existing F05 helpers and exact privacy-safe errors; select safe recovery if rejected | Before final API/M3 acceptance |
| Q06 | Authorized classification humans decide actual source fields/locators, identity exposure and public query predicates | Before real public disclosure; U02 remains pending |
| Q07 | Accountable source-rights humans and Project Owner provide rights evidence or explicitly accepted bounded deferral and its restrictions | Before affected source-specific commitment or real import/use/publication |
| Q08 | Member 4 and content owners settle full F03 audit-target coverage, source creation/change audit granularity and same-transaction failure behavior | Before audit/schema acceptance |
| Q09 | Owner/team record actual trusted identity provisioning, scope lifecycle and applicable U01 evidence through Member 1 contracts | Before protected operational use and applicable security acceptance |
| Q10 | Distinct qualified human reviewer records dated findings against exact artifact revision; Project Owner records applicable final gate and separate implementation authorization | Before business implementation; this draft is not the human signoff |

Formal Phase 2 and M3 closure need evidence even though their old tracking issues are administratively closed. A later focused tracking action requires a separate authorized task; this step creates none.

## 13. Requirements and policy traceability

This draft introduces no new assignment requirement, changes no stable catalog IDs, and preserves Must/Should distinctions. Requirement source references remain in the existing catalogs; repository governance is not attributed to the assignment.

| Contract concern | Requirement / policy anchors | Existing review anchors / document sections |
|---|---|---|
| Reusable source and exact claim attribution | FR-019 Must; FR-018 Should; D04/D10; DI-004; UC-008 | SourceRegistry; CV-02; sections 2–4 |
| Historical/community scope and important history admission | FR-004, FR-013–017 Must; FR-018 Should; D10/D16; UC-007/008 | PA-19/36/37; sections 3–5 |
| Population evidence integration and incomplete admission | FR-010–012, FR-019, FR-024/025; FR-011 remains Should; D03/D08 | PA-04–13; CV-01/07; sections 3/5/11 |
| Scope, trusted attribution and independent verification | FR-021/022/023; D09/D13/D14; UC-010/011/015 | Canonical PM guards; CV-06; AUTH-01–07; sections 7–9 |
| Atomic important changes and preserved history | FR-023/024; D11; NFR-009; ADR-002 | CV-01–05; F03 target checklist; sections 4/5/8 |
| Public source fields and non-leaking retrieval | FR-019/022/026; D15; U02/U04 | PA-35; API-01/05/06/09/10; sections 6/9/11 |
| REST input/receipts/head recovery | FR-025/026; CON-004/008; UC-008 | Existing CitationInput/Attach/HeadView/Receipt; F05; sections 3/6 |
| Maintainable module boundaries and test seams | NFR-006/007/008; ADR-001/002/003; E13 direction | Component layers/ports; sections 7/8/10 |
| Synthetic verification design without execution claims | NFR-014; D08/D16; applicable PA/PM cases | Verification plan; sections 11/12 |
| Rights/governance and implementation gate | D12/D14/D15/D16; U01/U02/U04/U05; E12/E13/E14/E15 | Owner #28 direction; sections 1/9/12/14 |

References for validation: [Functional Requirements](../requirements/FUNCTIONAL_REQUIREMENTS.md), [Non-functional Requirements](../requirements/NON_FUNCTIONAL_REQUIREMENTS.md), [Constraints](../requirements/CONSTRAINTS.md), [Scope](../requirements/SCOPE_BASELINE.md), [Open Questions](../requirements/OPEN_QUESTIONS.md), [Domain Policies](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md), [PA/PM Specifications](../analysis/domain/STEP_2_3_POLICY_ACCEPTANCE_CASES.md), [ERD Proposal](../architecture/DATABASE_ERD_AND_DATA_INTEGRITY.md), [REST Proposal](../architecture/api/REST_API_CONTRACT.md), [F02–F05 Refinement](../architecture/M3_CONTRACT_INTEGRITY_REFINEMENT.md), [Detailed M3 Review](../architecture/M3_DETAILED_CONTRACT_REVIEW.md), [ADR-001](../architecture/adr/ADR-001-BACKEND-ARCHITECTURE-AND-FRAMEWORK.md), [ADR-003](../architecture/adr/ADR-003-AUTHENTICATION-AUTHORIZATION-AND-AUDIT.md), [Verification Plan](../architecture/VERIFICATION_AND_PERFORMANCE_PLAN.md).

## 14. Limitations, inconsistencies and disposition

| Existing inconsistency or incomplete detail | Treatment in this draft |
|---|---|
| #28 body/team plan still say identities are unassigned | Current #28 assignee and explicit owner comment establish AmeerSawafta's planning responsibility; no completed human review is inferred |
| Documents say #8/#23 must remain open, but both were administratively closed | Preserve substantive blockers and cite closure explanations; do not edit governance or reopen tickets here |
| Some architecture/REST prose still says stack/ADRs are wholly PROPOSED | Use E13 and ADR status headers for accepted technical direction; detailed contract/schema/security acceptance remains pending |
| Historical F02 assessment describes former 204 citation response | Current refinement/OpenAPI propose 201 EvidenceEventReceipt; preserve old finding as history, not current approved runtime behavior |
| REST prose refers to 16 operations despite two optional citation-state GETs now in OpenAPI | Treat helpers as explicit optional draft additions requiring F05 acceptance; do not infer acceptance from a count or add further routes |
| Content association ownership versus Member 3 evidence/head responsibility | Record Q01 and the PROPOSED semantic split; no silent cross-module persistence ownership change |
| ERD source FK does not settle historic metadata snapshots; retries and revision carry-forward are incomplete | Keep Q02–Q04 open; no invented tables, endpoints, replay guarantee or full immutability claim |
| Wire-optional citation context versus domain-required adequate traceability | Schema validity alone is insufficient; enforce D10/D16 with D08 exceptions intact; no blanket mandatory locator field introduced |

No Source/Citation/Knowledge implementation, DTO class, executable test, migration, schema modification, application infrastructure, real dataset, external provider selection, credential or operational grant is delivered. Domain interfaces remain framework-independent proposals. Existing Village Domain Core/foundation does not establish that the capabilities reviewed here exist.

All synthetic scenarios are **NOT EXECUTED — SPECIFICATION ONLY**. No human reviewer approval, source rights, U02 classification, U01 appointment, M3 PASS, Phase 2 PASS or implementation authorization is invented. This local draft is available for discussion; it is **not a published review-ready change under the repository Definition of Done**. This step deliberately performs no commit, push, PR or merge. Future publication requires a separate task and the mandatory branch/review workflow.
