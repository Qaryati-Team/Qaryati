# Member 3 — HIS-01 Application Contract Review

- **Status: PROPOSED — DOCUMENTATION ONLY; no application implementation.**
- Prepared: 2026-11-17; Member 3 / `AmeerSawafta`; [Issue #28](https://github.com/Qaryati-Team/Qaryati/issues/28).
- Branch: `docs/member3-his01-application-contract-review`.
- Baseline: `837784bef02c5025b1a96a7806853b0da4c6cb47` (human-merged PR #55). HEAD and origin/main match; the working tree was clean before writing.
- This is AI-assisted design preparation, not a human signoff or acceptance of another member's contracts.

## 1. Authority and reviewed evidence

[AGENTS.md](../../AGENTS.md) and [CONTRIBUTING.md](../../CONTRIBUTING.md) govern delivery. Effective [E17-A2](PHASE_4_STANDING_FEATURE_IMPLEMENTATION_POLICY_E17.md), through human-merged [PR #52](https://github.com/Qaryati-Team/Qaryati/pull/52), permits covered local/synthetic development without recurring per-feature authorization or mandatory peer review. It does not accept technical contracts, issue operational privileges or mark formal Phase 2/M3 PASS. This user task explicitly requests **one documentation file only**.

All interface names, input/result shapes, algorithms, workflows and decision recommendations below are **PROPOSED**, unless explicitly identified as adopted policy or E13 technical direction. Safety-critical choices need recorded technical decisions and objective evidence before dependent integrated behavior is merged or operated; no such evidence is manufactured here. Missing contracts are technical integration work, not an E17 administrative coding ban.

| Source                                                                                                                                                                                                                                            | Authority retained                                                                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [HIS-01 backlog](PHASE_3_IMPLEMENTATION_BACKLOG.md)                                                                                                                                                                                               | Historical overview/events/name-origin/heritage/economy/facilities where applicable; dependencies VIL-01, SRC-01, DATA-01, IAM-01 and AUD-01; FR-013–019, UC-007/008 |
| [D04/D10/D11/D15/D16](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md)                                                                                                                                                                     | Adopted attribution, adequacy, audit, disclosure and historical admission policy; not new proposals                                                                  |
| [E13](PHASE_3_M3_OWNER_TECHNICAL_APPROVAL_E13.md)                                                                                                                                                                                                 | Accepted modular-monolith, TypeScript/NestJS, PostgreSQL/TypeORM, append-only evidence and typed audit-reference directions; detailed contracts still proposed       |
| [Component architecture](../architecture/COMPONENT_AND_MODULE_ARCHITECTURE.md), [ERD](../architecture/DATABASE_ERD_AND_DATA_INTEGRITY.md), [REST](../architecture/api/REST_API_CONTRACT.md), [OpenAPI](../architecture/api/openapi-proposal.json) | Candidate responsibilities, associations, resources and DTOs; no approved category taxonomy, public fields or source adequacy algorithm inferred                     |
| [Member 3 SRC-01 plan](MEMBER_3_SRC01_IMPLEMENTATION_PLAN.md), [Source/Citation review](MEMBER_3_SOURCE_CITATION_CONTRACT_REVIEW.md)                                                                                                              | H01–H09/Q01–Q09 identify unresolved evidence, identity, policy, privacy and transaction decisions; old blanket authorization gates are superseded by E17-A2          |
| [Member 4 audit handoff](MEMBER_4_AUDIT_FOUNDATION_HANDOFF.md), [Member 2 plan](MEMBER_2_VILLAGE_POPULATION_IMPLEMENTATION_PLAN.md)                                                                                                               | Integration proposals, not acceptance of their ports merely because documented                                                                                       |

PR #56, #57 and #58 were verified **OPEN / NOT MERGED** during preparation. Section 10 records their exact reviewed heads. Their test reports and proposed value shapes are not implementation or test evidence for this application review.

## 2. Responsibilities and module boundaries — PROPOSED

Historical and Community Knowledge owns claim meaning, its relevance to Village context, importance/materiality evaluation under adopted policy and orchestration of accepted creation/revision. Sources and Provenance remains a separate Member 3 capability supplying reusable source identity, citation context and exact-revision evidence. Sharing a developer does not justify sharing internal repositories.

| Capability / owner                      | Supplies                                                                                  | HIS-01 must not assume or duplicate                                                             |
| --------------------------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Member 1 Identity/Access/Classification | Trusted actor/context, exact operation/type/village/object policy and allowed projections | Credentials, grants, public classification or authority derived from request fields             |
| Member 2 Village/Population             | Stable Village context and relationship checks                                            | Name-only Village matching, Population admission/count/period/retry semantics                   |
| Member 3 Knowledge                      | Meaning revision, contextual relevance and admission use cases                            | Approved historical kinds or adequate origin inferred from text shape                           |
| Member 3 Sources                        | Source lookup/resolution, citation validation and evidence interfaces                     | Source-as-truth, unrestricted source metadata or independent source commits during admission    |
| Member 4 Audit/Verification             | ImportantChangeEvidence, typed-target semantics, assessment snapshot consumption          | Audit persistence ownership, automatic verification, self-verification or public archive access |
| Shared transaction owner                | Opaque UnitOfWork and consistent participating adapters                                   | TypeORM EntityManager in domain contracts or several independent commits                        |

Application services use narrow injected ports; Domain has no HTTP/framework/ORM dependency. Controllers, adapters, database design and APIs are excluded from this task. No category enum, source-scoring strategy, editorial queue, role or permission-matrix row is introduced.

## 3. Claim intent, Village relevance and exact revision identity — PROPOSED

Candidate creation intent contains statement meaning, supplied Village reference(s), citation intent/context and a nonblank change reason. Candidate revision intent also identifies the claim and expected current meaning revision. These are semantic needs, not additions to existing OpenAPI fields. Unaccepted taxonomy and temporal/context fields must be resolved before a corresponding handler claims to support them.

Trusted actor, server time, authorization result, generated claim identity, verification and public eligibility do not come from command intent. No caller-supplied claim ID becomes authority to create or modify a target.

- Claim identity is stable and opaque, independent of statement text, title, Village name or any source identity. Equal text is not enough to merge claims or deduplicate retries.
- Logical exact meaning identity is the pair **(claimId, meaningRevision)**. A physical revision-row ID may map to that pair later; neither alone nor a generic target-kind/ID string is proof of referential integrity.
- Meaning revisions are immutable. The initial candidate revision is 1; a successful meaning change appends a new revision rather than overwriting the old one. Sequence allocation and uniqueness are transactional responsibilities, not properties of a standalone revision value.
- Proposed evidenceVersion is a separate subject-wide evidence head, never a meaning revision, source count or verified flag. No reset/carry-forward rule is finalized here.
- An admitted claim needs identifiable Village relevance. Whether the first slice permits one Village only or a shared claim associated with several Villages remains K02. The ERD join is a candidate, not blanket approval of shared editing semantics.
- A nested Village/claim host must check actual association AND applicable scope. Authority for one Village does not imply authority to revise shared meaning affecting other Villages. Until K02 is decided, fail closed for unevaluable shared-scope changes; do not silently unlink other Villages or duplicate shared meaning.

PR #58 values represent only structurally valid supplied meaning; their construction is not D16 admission, Village existence, allocation of a revision sequence or permission to persist.

## 4. D10/D16 admission and evidence adequacy

**Adopted policy:** important new or materially revised non-population history requires sufficient identifiable traceable origin before admission. Significant events, naming origin and consequential historical changes are important under D10; other content is assessed by significance. A caller cannot bypass the check by supplying `important=false` or labeling a substantive edit cosmetic.

SourceDescriptor/CitationInput shape validity, an existing source ID, citation count and a successful lookup do **not** prove adequate evidence for the particular assertion. A vague label alone is insufficient. Suitable lawful official/scholarly, archival, historical-publication or documented attributable oral evidence may qualify; do not require books only or every possible bibliographic field. Adequate origin is not proof of truth, independent verification or publication permission.

**PROPOSED evaluation boundary:** the Knowledge use case supplies old/new meaning when relevant, the server-determined importance/materiality context and resolved exact-use citation evidence to an admission-policy port. The result distinguishes sufficient, insufficient and unevaluable evidence with bounded internal reasons. No automatic scoring, title-only heuristic or actual adequacy decision is selected by this document. Unevaluable important-history admission must not succeed.

Do not apply D08 incomplete-Population exceptions to important history, nor force citations onto every ordinary descriptive field. Member 2 retains Population rules. Do not automatically purge, revise or retire old accepted unsupported content because D16 now governs new/material admission. An existing-content remediation requires its own documented scope.

K03 must specify cosmetic versus material behavior before implementing revision handling. It cannot be used to inherit verification onto materially new meaning. Rights review (U04), admission adequacy, authorization and public disclosure remain independent checks.

## 5. Creation and revision workflows — PROPOSED

### Creation

1. Validate intent shape and change reason; resolve trusted actor and exact Maintain Historical Knowledge W scope through Member 1.
2. Resolve existing Village identity/context through Member 2; do not create or match a Village by name as a side effect. Evaluate the association policy for every affected context.
3. Resolve supplied source references/descriptors through Sources without hidden writes; evaluate importance, evidence adequacy and lawful-use eligibility. Any new source creation is explicit within the later atomic unit, not a consequence of lookup.
4. Obtain a new opaque claim ID from a supplier. Enter one application-owned UnitOfWork and recheck commit-critical authority, Village eligibility/association and admission/evidence facts using the accepted consistency mechanism.
5. Persist claim/relevance and immutable revision 1, the admitted initial citation events/evidence head, and required D11 audit in the same unit. Source rows created by this unit must also roll back on failure.
6. Commit only after all mandatory work succeeds, then return a protected minimal receipt. No public disclosure is implied by success.

### Meaning revision

1. Resolve the actual claim/Village relationship and trusted scoped actor. Load exact current meaning, expected revision and relevant evidence state through owner ports.
2. Evaluate importance/materiality against the current meaning. Re-evaluate applicable D16 origin for materially new important history; old citations do not automatically satisfy it.
3. Inside one unit, compare expected current meaning and any evidence snapshot on which the admission decision depends. Recheck shared-Village scope and commit-critical policy. A stale decision must be reevaluated or rejected, never silently accepted.
4. Append a new immutable meaning revision and explicitly applicable citations, advance accepted heads and append required audit together. Preserve old meaning/citations and authorship/material-editor context for Member 4.
5. Prior verification stays attached to the old meaning/evidence considered; no transfer to materially changed meaning. Return success only after commit.

The exact revision request currently proposes expectedRevision, not an added expectedEvidenceVersion field. K06 must select a safe internal evidence-snapshot guard or explicitly refine the contract; this document does not silently add a request field. Nothing here implements a write, allocation algorithm or DB lock.

## 6. Source/Citation and audit transaction contracts — PROPOSED

Initial evidence belongs to the exact admitted revision. Sources may be reused across claims, with distinct locators/use context and competing evidence preserved under D04. Supplemental citation-only attachment is a separate existing proposed host: compare both meaning/evidence heads and append an immutable event without rewriting meaning. Do not use supplementation to retroactively cure an invalid D16 admission or materially change a claim.

| Coordination point          | Required invariant / pending detail                                                                                                                                                       |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SourceRegistry resolution   | Purpose-limited source context; distinguish missing, denied, unavailable and ambiguity without hidden creation. PR #57's proposals are not accepted implementations                       |
| Evidence append/snapshot    | Exact claim/revision/source association; considered evidence preserved; H01 head writer, H02 retries and H03 initial sequencing/reassertion remain pending                                |
| Required audit              | Trusted actor/time/action/typed target/reason; Member 4 controls event semantics and persistence; no client actor/time authority                                                          |
| Admission/revision target   | Candidate primary target is the new Knowledge revision, with protected claim/Village context; Member 4 must decide revision-versus-aggregate targeting and multi-record audit granularity |
| Source/citation-only target | Explicit actual source or citation-event target as applicable; no falsely FK-safe generic kind/ID pair                                                                                    |
| UnitOfWork                  | All participant adapters use the same opaque transaction capability and physical transaction; no global repository, independent nested commit or best-effort async required audit         |
| Failure                     | Source, content, relevance, citation, head or required audit/target-validation failure rolls back the whole unit; never return content-only success                                       |
| Network work                | No source fetch/provider/rights discovery while holding write locks; revalidate decision-relevant facts under the accepted consistency mechanism before commit                            |

Scoped authorization for evidence attachment is the canonical Maintain Source Attribution W operation; authorization to maintain Knowledge is not automatically that distinct operation. The permission mapping for initial citations bundled with Knowledge creation/revision must be explicitly decided under K04; do not assume blanket W or invent a new grant row.

## 7. Candidate ports, results and failures — PROPOSED

These are application responsibilities, not final TypeScript declarations or shared contract acceptance. No port exposes NestJS/TypeORM/HTTP types.

| Port / semantic need           | Inputs and outputs                                                                                                                                      | Owner / integration constraint                                                     |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Claim identity supplier        | Opaque new claim reference or bounded failure                                                                                                           | Knowledge consumer need; format and generator not selected                         |
| VillageContextLookup           | Existing stable Village identity/context and relationship eligibility                                                                                   | Member 2; no repository imports or name merge                                      |
| ActorAndPolicy                 | Trusted principal, exact operation/type/object/Village context, allow/deny and commit consistency                                                       | Member 1; no role-only authority or global admin bypass                            |
| KnowledgeAdmissionPolicy       | Old/new meaning where relevant, importance/materiality and resolved evidence context; sufficient/insufficient/unevaluable decision                      | Knowledge responsibility with Sources evidence contract; no adequacy rule invented |
| KnowledgeRepository            | Read exact/current meaning and association context; insert initial claim/revision; append revision with expected-head semantics in supplied transaction | Knowledge-owned, no update/upsert of old meaning; storage schema not decided       |
| SourceRegistry / EvidenceStore | Permitted resolved source-use context; exact revision-bound evidence operations and snapshots                                                           | Member 3 Sources; no hidden commits, head owner pending                            |
| UnitOfWork                     | Execute coordinated work using one opaque transaction context                                                                                           | Shared transaction owner; exact signatures/failure mechanics pending               |
| ImportantChangeEvidence        | Trusted action/target/actor/time/reason in same unit; required failure aborts                                                                           | Member 4; preserve protected evidence and typed target semantics                   |
| PublicEligibility              | Approved record predicate/field projection before query selection/filter/count/page                                                                     | Member 1; no new public allowlist inferred                                         |

Candidate application success is an immutable protected receipt identifying claim and exact meaning revision. The existing OpenAPI KnowledgeWriteReceipt additionally proposes villageId, evidenceVersion and result; those fields and encoding are transport candidates, not accepted public fields or shared application signatures. No verified/public/rights flag is returned as an admission side effect.

| Failure family                  | Proposed application meaning / safe behavior                                                                        |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Invalid intent                  | Unusable statement/reference/version/reason shape; no side effects                                                  |
| Not authorized                  | Exact operation or affected context cannot be authorized; deny without protected details                            |
| Target unavailable to caller    | Unknown or concealed Village/claim or invalid association; internal distinction must not become an existence oracle |
| Inadequate origin               | Important new/material history lacks adequate evidence; reject admission/revision without changing accepted content |
| Unevaluable policy/evidence     | Required importance/materiality/adequacy or rights decision unavailable; fail closed; not a fabricated approval     |
| Source missing/ambiguous/denied | Explicit resolution problem; no auto-selected source or blind source creation; outward concealment pending          |
| Conflict                        | Duplicate supplied claim identity or stale meaning/evidence snapshot; no overwrite or extra event                   |
| Dependency unavailable          | Repository, ID supplier, transaction or required audit fails; no partial success or false missing result            |

Exact discriminants and internal reasons require K08. No new HTTP status mapping is selected; later API integration follows accepted operation-specific REST/Problem contracts and privacy rules.

## 8. Concurrency and retry review — PROPOSED

- Current meaning comparison and revision append must be atomic. Two writers correcting the same head cannot both overwrite it; one may commit and the other must conflict/re-evaluate.
- Append-only revisions preserve prior meaning but do not alone guarantee database uniqueness or current-head consistency. Repository and transaction adapters must prove those properties later.
- Concurrent citation addition, meaning change, authority revocation or verification must not make an old evidence/authorization assessment silently apply to new meaning. Select lock/CAS/isolation and decision-snapshot semantics with shared owners under K06.
- Recommend no automatic business retry until identity/equivalence behavior is decided. A lost success response is not proof of failure. Same text, Village or source is not an idempotency key; do not silently merge independent claims.
- No new retry header, endpoint, universal claim table or unique Village/text constraint is introduced. Exact duplicate replay success versus conflict remains K07, including whether any extra audit/evidence is permitted.
- Future citation-state helpers remain F05 **PROPOSED**, W-scoped and limited to revision/evidenceVersion. They are not public R or G audit reads and do not prove which prior request committed.

## 9. Decisions requiring explicit technical acceptance

All rows remain **PENDING / PROPOSED**. Record actual decision identity/date, reviewed revision, rationale/deviations and objective evidence. Participants are coordination owners, not appointed classification/grant authorities. E17-A2 does not require a new feature authorization or mandatory peer reviewer; it still requires truthful acceptance/evidence before safety-critical integration.

| ID  | Decision                                                                                                                                                              | Coordination participants / checkpoint                                                                 |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| K01 | Supported statement/context shape and historical-kind handling; no approved taxonomy inferred from OpenAPI examples                                                   | Member 3 with affected consumers; before handler claims support                                        |
| K02 | One versus multiple Village associations; creation scope, shared-meaning edits and all affected authorization contexts                                                | Members 1/2/3; before creation/revision integration                                                    |
| K03 | Server importance/materiality and contextual adequacy result/evidence contract; cosmetic versus material revision behavior                                            | Member 3 Knowledge/Sources, with policy/security review as needed; before admission integration        |
| K04 | Exact operation/type/Village/object authorization, including bundled initial citations versus Maintain Source Attribution W; trusted actor and revocation consistency | Member 1 with Member 3 and transaction owner; before protected writes                                  |
| K05 | Source identity/descriptor reuse, H04 metadata history and H05 permitted lookup/projection; no vague-source admission shortcut                                        | Member 3 Sources/Knowledge and affected Members 1/2/4; before source integration                       |
| K06 | H01 head ownership, H03 initial events/reassertion/snapshots, current meaning/evidence race controls and immutable revision identity mapping                          | Members 2/3/4 and transaction owner; before dependent storage/write integration                        |
| K07 | Claim/citation duplicate identity, lost-response behavior and exact retry result/audit rules                                                                          | Member 3 with Member 4 and shared API/transaction owners; before replay guarantees                     |
| K08 | Port/result/failure shapes and privacy-safe missing/denied concealment                                                                                                | Members 1/3 plus affected consumers; before shared contract acceptance                                 |
| K09 | UnitOfWork propagation, audit action and revision/aggregate/event typed targets, multi-record granularity and rollback                                                | Member 4, Member 3 and shared transaction owner; before protected integrated writes                    |
| K10 | Actual public fields/record eligibility and real-source rights; no current inventory or synthetic fixture counts as approval                                          | Authorized classification/rights humans with relevant team owners; before affected real use/disclosure |

Formal Phase 2 Exit remains NOT READY / FAIL and final M3 NOT ACCEPTED / REVIEW REQUIRED. These statuses are not universal development bans after E17-A2; actual U01/U02/U04 and production/security safeguards remain binding for affected operations.

## 10. Unmerged dependency risks

| PR / verified state                                                                            | Reviewed head                              | Implication                                                                                                                                                   |
| ---------------------------------------------------------------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [#56 SRC-01 M1 — OPEN / NOT MERGED](https://github.com/Qaryati-Team/Qaryati/pull/56)           | `c016df7b4ae1e67e3a624014d9a0a04378e9ead2` | SourceId/Descriptor/Citation/Event are proposed local values, absent from approved main; no source adequacy, policy or repository service delivered           |
| [#57 SRC-01 M2 contracts — OPEN / NOT MERGED](https://github.com/Qaryati-Team/Qaryati/pull/57) | `93ce2d57d420aa9e760c5cfc4ae1fbffa405c074` | SourceRegistry/SourceRepository/EvidenceStore and resolution outcomes remain proposed documentation, not runtime ports/adapters or accepted H04/H05 decisions |
| [#58 HIS-01 Domain Core — OPEN / NOT MERGED](https://github.com/Qaryati-Team/Qaryati/pull/58)  | `851c453f17c7a9a48d8d8a4d837bfb8f84330bfc` | KnowledgeClaimId/Statement/Revision capture only structural values; absent from main and insufficient for admission, associations, audit or concurrency       |

Do not import, copy, merge or cherry-pick those branches in this documentation task. PR synthetic merge refs are not human merge evidence. Later implementation must reverify actual merged commits/public exports and reconcile changed shapes; a merged PR still does not automatically accept every unresolved shared contract. Tests reported by each PR apply only to its own revision, not to this unimplemented application layer. This review can proceed independently of those merges.

## 11. Focused synthetic scenarios — NOT EXECUTED

All scenarios are **PROPOSED / NOT EXECUTED — SPECIFICATION ONLY**. Claim K, Villages V1/V2, source S and principals are fictional labels, not wire UUIDs, real historical data, credentials or rights grants. Positive tests use bounded synthetic policy/evidence doubles only; these do not close real governance evidence.

| ID    | Given / action                                                                                         | Expected observable outcome                                                                                              |
| ----- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| HK-01 | Authorized creation for known V1 with adequate synthetic origin for important history                  | Exact claim/revision identity, relevance, initial evidence and required audit commit together; receipt only after commit |
| HK-02 | Descriptor is shape-valid but important naming-origin claim has only vague “local history” evidence    | Inadequate/unevaluable admission rejected; no claim/source/citation/head partial state                                   |
| HK-03 | Suitable lawful-context synthetic attributable oral origin is adequate under the accepted test policy  | Eligible for admission when all guards pass; no books-only restriction or automatic verification/publication             |
| HK-04 | Ordinary descriptive content lacks formal academic citation                                            | No blanket citation requirement; accepted importance/admission policy determines outcome                                 |
| HK-05 | Caller injects actor/time/grant/important=false/verified/public authority fields                       | Cannot establish authority, bypass server importance or enable disclosure; no protected write on denied scope            |
| HK-06 | Unknown Village, wrong claim/Village association or name-only match                                    | Safe missing/denied failure; no Village creation/merge or protected context leak                                         |
| HK-07 | W for V1 attempts shared claim edit affecting V2 without required evaluated scope                      | Fail closed under accepted association policy; no silent V2 edit/unlink/duplication                                      |
| HK-08 | Valid material revision with freshly evaluated evidence                                                | New immutable meaning and exact citations; old meaning/evidence remain unchanged; old verification does not transfer     |
| HK-09 | Material revision supplies only automatically inherited old citations                                  | Reject if current adequacy is not established; no materiality/verification shortcut                                      |
| HK-10 | Two corrections use the same expected meaning head                                                     | At most one accepted append commits for that head; stale writer conflicts without overwrite                              |
| HK-11 | Evidence changes between adequacy evaluation and meaning commit                                        | Accepted snapshot/concurrency guard rejects or reevaluates stale decision; no silent stale admission                     |
| HK-12 | Force source, relevance, revision, citation, head or mandatory audit/typed-target failure individually | Roll back whole unit, including a source created by it; no content-only success                                          |
| HK-13 | Repository and audit adapters are invoked by an admitted write                                         | Same opaque transaction capability; trusted actor/time from application context, genuine typed target before commit      |
| HK-14 | Supplemental evidence is attached to current exact revision                                            | Both expected heads checked; evidence append only, no changed meaning or automatic assessment/publication                |
| HK-15 | Lost receipt followed by repeated creation/revision or identical statement text                        | Outcome follows accepted retry identity rule; no automatic merge, duplicate event or false replay guarantee              |
| HK-16 | Read includes private source contact, sensitive locator, unknown field or retired record               | D15 restrictions applied before search/filter/count/page and serialization; no public evidenceVersion/audit/actor leak   |
| HK-17 | Legacy accepted important claim lacks today's admission evidence                                       | No automatic purge/retirement/rewrite; separate scoped review required                                                   |
| HK-18 | Source lookup is denied, ambiguous or unavailable; or real-source rights unknown                       | No first-match source choice or fabricated clearance; fail safely without revealing protected source context             |
| HK-19 | Domain value construction succeeds for unsupported important history                                   | Still not admitted; application admission guard rejects absent adequate origin                                           |
| HK-20 | Required contract or dependency from an open PR is absent                                              | No copy/import of unmerged implementation or placeholder success; expose explicit technical dependency gap               |

Future unit tests should verify orchestration, negative policy cases and immutable values with narrow doubles. Actual DB integration/concurrency tests must prove rollback, revision/evidence referential integrity and races with real independent transactions; mock call order alone is insufficient. No unit/integration/security/API test has been executed for this documentation task.

## 12. Traceability and limits

| Concern                                            | Existing anchors                                                    |
| -------------------------------------------------- | ------------------------------------------------------------------- |
| Historical/community meaning and relevance         | FR-013–017 Must; FR-004 where naming origin applies; HIS-01; UC-007 |
| Exact claim-level origin                           | FR-019 Must; FR-018 Should; D04/D10/D16; UC-008; PA-19/36/37        |
| Trusted scoped writes and version-bound assessment | FR-021/022; D09/D13/D14; canonical PM guards; PA-17/20              |
| Important-change atomicity and retained history    | FR-023/024; D11; ADR-002; CV-01–07; F03 target review               |
| Non-leaking fields and rights                      | D15; U02/U04; PA-35; source-classification inventory                |
| Maintainable/testable orchestration                | NFR-006/007/008/009/014; component layers/ports; ADR-001/003        |

References: [Functional Requirements](../requirements/FUNCTIONAL_REQUIREMENTS.md), [Non-functional Requirements](../requirements/NON_FUNCTIONAL_REQUIREMENTS.md), [PA/PM Specifications](../analysis/domain/STEP_2_3_POLICY_ACCEPTANCE_CASES.md), [U02 Field Inventory](../analysis/domain/FIELD_CLASSIFICATION_INVENTORY.md), [Detailed M3 Review](../architecture/M3_DETAILED_CONTRACT_REVIEW.md), [Contract Integrity Refinement](../architecture/M3_CONTRACT_INTEGRITY_REFINEMENT.md), [ADR-002](../architecture/adr/ADR-002-PERSISTENCE-AND-TRANSACTIONS.md), [ADR-003](../architecture/adr/ADR-003-AUTHENTICATION-AUTHORIZATION-AND-AUDIT.md).

This proposal adds no application code, DTO, framework integration, schema/table/migration, endpoint, frontend, real data or operational approval. It imports/copies no unmerged code and modifies no other document/module. No commit, push, merge or PR is performed. Local discussion readiness is not publication under repository Definition of Done and is not acceptance of K01–K10.
