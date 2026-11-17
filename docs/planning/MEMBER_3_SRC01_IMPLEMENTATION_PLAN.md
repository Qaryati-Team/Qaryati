# Member 3 — SRC-01 Sources and Provenance Implementation Plan

## M1 local implementation note — 2026-11-17

E17-A2 is effective through human-merged [PR #52](https://github.com/Qaryati-Team/Qaryati/pull/52)
(merge `f31b307c8e19bbbd7fb9ad2e3adcbb99f536149a`, 2026-11-15), an ancestor of
the verified implementation baseline `837784bef02c5025b1a96a7806853b0da4c6cb47`.
Its standing local/synthetic-development permission supersedes this historical
plan's recurring per-feature coding authorization and mandatory peer-review
conditions. It does not accept H03/H04, close Phase 2/M3, grant operational
authority, or authorize real-source use/publication. The task is limited to M1;
M2–M6 remain outside the requested implementation scope.

The following are **PROPOSED local implementation decisions**, not previously
accepted cross-module contracts:

- `SourceId.from` accepts a nonblank supplied opaque string and preserves it
  exactly, without normalization, generation, lookup or title-based matching.
- `SourceDescriptor` requires supported `originType` and nonblank
  `originContext`, with optional nonblank `title`, matching the existing draft's
  minimal descriptor shape. Absence stays `undefined`; no dates/authors are
  fabricated. A valid descriptor is not a D10/D16 adequacy decision.
- `Citation` captures a source identity separately from optional locator/use
  context and a copied, frozen typed target (`population-observation` or
  `knowledge-claim`, opaque subject ID, positive safe-integer meaning revision).
  These local reference types do not replace Member 2/Knowledge owner contracts
  or prove target existence. No source is required on every Population record;
  D08 admission remains with Member 2.
- `EvidenceEvent` captures an opaque supplied event ID, factory-created Citation,
  positive safe-integer evidence version, nonblank supplied actor reference and
  reason, and canonical UTC ISO timestamp string (including milliseconds).
  Immutable strings avoid retaining mutable Date objects. This is a local value
  representation, not an approved wire format or shared principal/clock contract.
  Version 0 remains possible for an empty future head; an actual event version
  starts above zero. No sequence assignment, head comparison/advance, retry,
  transaction, audit append or assessment behavior is implemented.
- Factories reject unsupported properties and accessor-backed/non-plain input;
  retained nested targets are copied and frozen. Composition checks require
  factory-created SourceId/Citation values, following Village conventions.
- Actor/time are captured, never authenticated or generated here. D11 trusted
  attribution and atomic audit, D15 projections/classification, U04 rights,
  source-metadata history, head ownership, material-revision reassertion and
  integration contracts remain future work. Source/evidence values have no
  verified/public/rights-approved state or public response serializer.

Focused synthetic tests accompany the local values. Their executed results
belong in the task report; the historical test plans below remain specifications,
not evidence that later application/DB/security scenarios have run.

### Historical plan status — 2026-11-15 (superseded authorization conditions)

- **Status: PROPOSED — DOCUMENTATION ONLY — IMPLEMENTATION BLOCKED.**
- Prepared: 2026-11-15.
- Developer / capability owner: `AmeerSawafta` (Member 3), [Issue #28](https://github.com/Qaryati-Team/Qaryati/issues/28).
- Branch: `docs/member3-src01-implementation-plan`.
- Verified baseline: `98a4c9097753035f92d563fe9e295768cf537273`, the merged [PR #46](https://github.com/Qaryati-Team/Qaryati/pull/46). HEAD, local origin/main and live remote main matched before writing; working tree was clean.
- Preparation is AI-assisted planning, not a completed independent human review, accepted contract or authorization issued by the developer.

This plan makes the future work explicit and reviewable. **It is not unconditionally code-ready:** unresolved decisions have named capability owners and checkpoints below. No milestone may start merely because its design is detailed. All future interfaces, filenames, algorithms, storage mappings, HTTP choices and milestones are **PROPOSED**, except facts expressly identified as adopted policy, accepted technical direction or scoped recorded acceptance.

## 1. Authorization, reviewed evidence and blockers

Read [AGENTS.md](../../AGENTS.md) and [CONTRIBUTING.md](../../CONTRIBUTING.md) as binding workflow rules. The [November 13 owner direction in #28](https://github.com/Qaryati-Team/Qaryati/issues/28#issuecomment-6848660033) confirms Member 3's ownership and permits **planning and contract review only**. This task creates only this local document; no commit, push, PR or merge is requested.

| Evidence / authority | Verified meaning for SRC-01 |
|---|---|
| [E13 technical approval](PHASE_3_M3_OWNER_TECHNICAL_APPROVAL_E13.md) and ADR-001/002/003 | Accepted technical direction: modular monolith, NestJS/TypeScript, PostgreSQL/TypeORM, opaque bearer/revocable sessions, scoped policy, append-only evidence and typed audit references. Not acceptance of detailed schema, ports or runtime security |
| [E14 setup](PHASE_4_SETUP_AUTHORIZATION_E14.md) | Restricted foundation/planning exception; no Sources, Citation or Knowledge business implementation |
| [E15 Village Domain Core](PHASE_4_VIL01_DOMAIN_IMPLEMENTATION_EXCEPTION_E15.md) | Narrow Village-only exception; Sources and Historical Knowledge remain excluded |
| [E16 CreateVillage proposal](PHASE_4_VIL01_CREATE_APPLICATION_EXCEPTION_E16.md) | **PROPOSED — NOT EFFECTIVE** at this baseline; explicitly excludes SRC-01. Merging its proposal does not satisfy all activation conditions |
| [Member 2 contract acceptance](MEMBER_2_CREATE_VILLAGE_CONTRACT_ACCEPTANCE.md), PR #46 | Exactly nine Member 2 CreateVillage contracts accepted. Shared identity/access, UnitOfWork and Member 4 audit contracts remain unaccepted; E16 remains ineffective. CreateVillage has no Source/Citation dependency |
| [Previous Member 3 review PR #43](https://github.com/Qaryati-Team/Qaryati/pull/43) | Live state checked: **OPEN, NOT MERGED**. `Ahmad501-ai` submitted independent **APPROVED** documentation-only review on 2026-11-14 at `20:47:47Z`, against head `778b06d1f953454795bf9193f68f2a6fe6ae0077`. This approves the proposed document only, not Q01–Q10, SRC-01/HIS-01 implementation, source rights, classification, final M3 or F05 activation. All detailed choices remain PROPOSED; human merge remains separate |
| [Member 4 handoff PR #42](https://github.com/Qaryati-Team/Qaryati/pull/42) | Live state checked: **OPEN, NOT MERGED**. Reviewed handoff at head `b757b46e220769a98685ca047fec33c655b1b82a`; proposed audit integration, not accepted implementation contracts |
| Formal gates | Phase 2 Exit remains **NOT READY / FAIL**; final M3 **NOT ACCEPTED / REVIEW REQUIRED**. U01/U02/U04/U05 evidence remains unresolved |

Pinned supporting drafts, absent from this main baseline:

- [Source/Citation contract review at PR #43 head](https://github.com/Qaryati-Team/Qaryati/blob/778b06d1f953454795bf9193f68f2a6fe6ae0077/docs/planning/MEMBER_3_SOURCE_CITATION_CONTRACT_REVIEW.md): Q01–Q10 and SC-01–SC-20 are review inputs, not passed tests or finalized decisions.
- [AUD-01 handoff at PR #42 head](https://github.com/Qaryati-Team/Qaryati/blob/b757b46e220769a98685ca047fec33c655b1b82a/docs/planning/MEMBER_4_AUDIT_FOUNDATION_HANDOFF.md): ImportantChangeEvidence, AUD-01-B rollback and typed citation-event targets remain proposals.

The [PR #43 submitted review](https://github.com/Qaryati-Team/Qaryati/pull/43), identified by reviewer and submission time above, is evidence of independent review of that documentation only. Its approval does not close Q01–Q10 or H01–H10, satisfy a future implementation PR's independent-review requirement, or constitute acceptance of this separate implementation plan.

**Start blockers:** separate explicit owner authorization for each SRC-01 implementation slice; accepted affected M3/ERD/REST/security contracts; accepted shared transaction and audit contracts; resolved PR #43 Q01–Q05 for dependent work; actual independent review and applicable gate disposition or explicit valid narrow exception. U02 approval is required before real public disclosure, U04 evidence before real-source use, and U01 before affected operational authority. Synthetic evidence never closes those gates. Administrative closure of #8/#23 is not formal PASS.

## 2. Exact SRC-01 scope and exclusions

Use the [SRC-01 backlog row](PHASE_3_IMPLEMENTATION_BACKLOG.md): reusable source references, revision-specific citation locator/context, multiple sources, protected contacts and no source-is-truth assumption. Its recorded dependencies are CORE-01 and DATA-01, with U04 before real-source use. IAM and AUD integration is additionally required for protected important writes.

### Planned responsibility — PROPOSED

- Opaque stable Source identity and narrow reusable source lookup.
- Source descriptors, traceability context and protected source-summary projection.
- Citation attribution to exactly one Population or Knowledge meaning revision, including several sources and source reuse across subjects.
- Append-only evidence events, separate subject-wide evidence sequencing, guarded evidence-head reads and transactional append integration.
- Revision/evidence snapshots consumable by Member 4 under actual scope; no assessment decision inside SRC-01.
- Synthetic fixtures and future unit/integration/concurrency/security tests owned by Member 3 for its behavior.

### Explicit exclusions

- HIS-01 historical claim creation/revision/business kinds; SRC-01 supplies evidence support but does not implement Knowledge workflows.
- POP-01 count/period validation, independent observation identity, correction/retry semantics or winning-value selection; these remain Member 2's ownership.
- Village identity, creation, matching or ResolveVillageContext implementation; E16's proposed CreateVillage does not provide that lookup.
- AUD-01 persistence, audit schema ownership, VER-01 assessments, retirement operations or protected audit API; these remain Member 4's ownership.
- IAM implementation, credentials, sessions, real grants or classification authority; these remain outside Member 3's capability.
- Standalone source-catalog CRUD, reliability scores, automatic source merging, automatic provider fetch/URL dereference, real import, publication, frontend #33 and production deployment.
- In this task: all code, DTOs, migrations, endpoints, executable tests, configuration changes and edits to another member's files.

## 3. Layered Architecture and module boundary — PROPOSED

Maintain Sources and Provenance as a capability separate from Historical and Community Knowledge within the E13 modular monolith. Proposed module root: `src/modules/sources/`. The name is a future layout choice, not a scaffold instruction.

| Layer | Responsibility | Allowed dependency |
|---|---|---|
| Domain | Immutable source/citation references, evidence context, exact revision association and provenance invariants | Plain language/runtime types only; no NestJS, TypeORM, HTTP or provider formats |
| Application | Lookup/append/snapshot use cases, authorization and eligibility orchestration, source resolution, UnitOfWork coordination | Domain and narrow application ports |
| Infrastructure | Implement source/evidence persistence and transaction-bound access after schema approval | Implement application ports; keep ORM entities/manager private |
| Interface | Future mapping of accepted existing host DTOs/results/errors | Application use cases; no domain policy or direct SQL in controllers |

Dependency direction is Interface → Application → Domain; Infrastructure implements Application ports. No cross-module entity/repository import and no Source service reaching into Population/Knowledge/Audit internals. Avoid a universal InformationTarget superclass/table. Public query composition must apply record/field eligibility before search/filter/sort/count/pagination, not just redact serialized objects.

Existing implementation inventory at baseline: NestJS/environment/DB health foundation and Village Domain Core. No Sources/Knowledge/Population business implementation was found under `src`; presence of shared foundation is not readiness of their adapters.

## 4. Source identity and reusable lookup — PROPOSED

Refine the existing `SourceRegistry` semantic contract rather than inventing a source API.

| Operation / value | Input intent | Result / invariant |
|---|---|---|
| Source identity | Opaque supplied/generated reference from an accepted supplier | Stable identity, independent of title, authoring Contributor and claim identity; UUID remains a candidate wire/storage mapping only |
| Resolve existing source | Source reference plus trusted purpose/access context | Permitted traceability context or bounded unresolved/denied/unavailable result; lookup performs no hidden write |
| Resolve descriptor for admitted write | Existing SourceDescriptor and citation-use context inside an accepted host operation | Explicitly selected existing identity or newly supplied identity; any insertion joins the caller's transaction |
| Read permitted summary | Resolved identity and approved audience/field policy | Positive allowlist; contacts, restricted locator/notes and unclassified metadata are omitted/denied |

The existing proposed OpenAPI SourceDescriptor requires `originType` and `originContext`, with optional `title`. Origin types are publication, archive, oral_testimony, official_record and other. Do not add mandatory author/date/URL fields to the wire contract in this plan. D10 adequacy may need contextual information beyond merely satisfying schema shape; exact representation requires decision H04 below.

Source matching recommendation: explicit sourceRef is authoritative only after trusted resolution; never match by title alone or automatically merge similar descriptors. For descriptor-only writes, identity reuse/equivalence must be explicitly accepted before implementation. No speculative deduplication index or source-merge workflow.

Historical metadata preservation recommendation: evidence must retain interpretable identification as it was considered. Existing source FK alone does not guarantee this if descriptors mutate. Choose immutable descriptor semantics or a reviewed preserved-context mechanism before metadata-change support or historical reproducibility can be signed off. This plan selects neither a new table nor an unapproved snapshot field.

## 5. Citation attribution and evidence lifecycle — PROPOSED

Adopted policies are unchanged:

- **D04:** attribution belongs to a particular assertion; support several sources and source reuse with separate citation-use context. Source is neither Contributor nor proof of truth.
- **D10:** source evidence must be sufficiently identifiable/locatable for important information. Vague labels alone are inadequate; no automatic numeric reliability score or books-only rule.
- **D08:** Member 2 decides Population admission. Known period/unknown source may be accepted incomplete; unknown period with traceable source requires sufficient contextual evidence; both unknown reject. Non-negative integer count includes zero; no fabricated period or unique village/year winner.
- **D16:** important new/materially changed non-population history requires adequate traceable origin at admission. Suitable lawful documented oral testimony can qualify. Do not apply Population exceptions to important history or automatically purge legacy accepted content.
- **D11:** important source/citation changes retain trusted actor/time/action/target/reason with mandatory audit atomicity and no destructive provenance cascade.
- **D15:** admission, verification, rights and publication are independent; retired or unclassified records/fields are not public by default.

Existing `CitationInput` requires exactly one of sourceRef/source; locator and usageContext are wire-optional, but adequate traceability is contextually required by the relevant domain policy. Reject both/neither and unsupported fields. The application supplies exact typed subject/revision, trusted actor/time and policy context separately; request values cannot establish actor, grant, verified state or public eligibility.

Initial admission and accepted material revision commit applicable evidence together with content and audit. Supplemental citations append immutable evidence events to an exact existing revision without overwriting its meaning or old events. A citation does not retroactively cure an invalid D16 initial admission, verify a claim or grant publication/source rights.

Assessment consumers receive exact revision plus considered evidence snapshot. Later evidence does not rewrite an old assessment, automatically invalidate it or extend it to new meaning. Member 4 retains D09 independence evaluation using relevant authors/material editors. Reassertion of old sources for materially new meaning requires fresh relevance/adequacy evaluation, not automatic carry-forward.

## 6. Revision and evidenceVersion concurrency — PROPOSED

These rules refine [CV-01–CV-07](../architecture/M3_DETAILED_CONTRACT_REVIEW.md); E13 accepted append-only direction, not every rule below.

| Condition | Candidate rule | Acceptance dependency |
|---|---|---|
| Initial content | Meaning revision starts at 1 under current API candidate; evidence head 0 where zero citations are admitted, otherwise initial events 1..N | H03; D08/D16 guards |
| Evidence stream | Monotonic subject-wide head, separate for each identified observation/claim; retain exact revision on every event | H01/H03; no universal physical subject table |
| Supplemental append | Require expectedRevision and expectedEvidenceVersion; compare both with current heads in one transaction | H01/H02; current CitationAttach |
| Successful append | Advance evidence head only, append event and required audit; meaning revision unchanged | H01/H06 |
| Stale head or revision | No committed mutation; stable application conflict mapped to proposed HTTP 409 only at Interface | H02/H07 |
| Material revision | Preserve old evidence; keep subject-wide sequence monotonic; evaluate/reassert sources explicitly for new meaning | H03; Member 2/Knowledge owner |
| Duplicate/retry | No automatic replay guarantee or new idempotency header. Recommend conflict on stale citation retry until scoped identity/equivalence and response rules are accepted | H02; independent Population retry policy unchanged |
| Concurrent material edit/append/assessment | Validate commit-critical meaning/evidence snapshot under the accepted locking/isolation strategy; old evidence/assessment never silently relabeled | H01/H03/H06 |

Proposed algorithm for citation-only writes:

1. Resolve trusted principal and exact Maintain Source Attribution W scope; resolve Village/subject relationship through its owner. Parse expected heads and citation intent.
2. Validate source/context and rights eligibility without network calls under DB locks. No real source use without actual U04 evidence.
3. Enter the accepted UnitOfWork; recheck commit-critical scope/eligibility and current typed subject/revision/head through transaction-aware ports.
4. Resolve/insert any new source within this unit, append immutable evidence, and perform an atomic compare-and-advance of the single authoritative head through its accepted owner port.
5. Append required Member 4 audit using the same opaque transaction capability; validate typed target after insertion and before commit.
6. Commit all or roll back all; return receipt only after successful commit. Failure at any step leaves no orphan source created by this unit, event, head advance or required audit.

Implementation must select lock or compare-and-swap ordering and isolation with the shared transaction owner. Deadlock/serialization handling must not introduce automatic business retries before idempotency is accepted. After a lost response, a head read provides current state but does not itself prove whether a particular prior request committed; exact replay remains a separate H02 decision.

## 7. Integration contracts and ownership — PROPOSED

The following are semantic contracts, not final TypeScript signatures or accepted shared files.

| Producer / owner | Contract required by SRC-01 | Consumer guarantee / boundary |
|---|---|---|
| Member 1 | Trusted principal, exact operation/type/village/object scope, policy denial and commit-consistent evaluation | Default deny; no authority from payload, role label or bearer presence alone; provisioning remains unapproved |
| Member 1 | PublicEligibility record predicate and field allowlist, including rights/lifecycle context | Apply before query selection/filter/count/page; no exposure merely because a schema lists a field |
| Member 2 | Stable Village/Population context, typed current revision, lifecycle and head coordination | Population remains Member 2's module; SRC-01 cannot create observations, mutate meaning, validate counts or select a winner |
| Member 3 Sources | SourceRegistry, citation validation/append, permitted summary, revision-specific evidence snapshot | Several citations and source reuse; privacy-safe references; no automatic truth/verification/publication |
| Member 3 Knowledge in later HIS-01 | Typed claim/revision relevance and important-history admission decision | SRC-01 supplies provenance evidence; HIS-01 determines D10/D16 admission and materiality |
| Member 4 | ImportantChangeEvidence action/typed target/actor/time/reason and rollback behavior | Same physical transaction; citation-event/source targets accepted by audit owner; no public audit inspection inferred |
| Member 4 | Assessment evidence-snapshot consumption | Exact revision/evidence considered; D09 independent verifier checks belong to Member 4 |
| Authorized shared transaction owner | UnitOfWork, opaque transaction context, lifecycle and failure propagation | No TypeORM EntityManager in domain/application consumer contracts; no independent nested commits |

**H01 remains explicitly unresolved:** PR #43 Q01 did not settle the head writer. Component design assigns claim-to-source orchestration to content use cases; team plan assigns evidence/head work to Member 3; ERD places candidate heads on content parents. Recommend content owners control meaning/revision and publish head compare-and-advance semantics, while Member 3 owns evidence append semantics/adapters. This is not final physical ownership. Human agreement must identify one authoritative writer per head, port ownership, transaction propagation and review responsibilities before any dependent code. Member 4 owns audit, never the content transaction's independent commit.

Member 2's accepted insert-only CreateVillage repository cannot be reused as a Population revision/head adapter. E16 excludes ResolveVillageContext and Sources; neither PR #46 nor a future activated E16 satisfies SRC-01's context dependencies.

## 8. Proposed files and responsibilities — planning inventory only

No listed file is created by this task. All paths/names and grouping are **PROPOSED**, to be accepted with each milestone. Plain interface declarations are code and also require separate authorization.

| Candidate future path | Responsibility | Stage / gate |
|---|---|---|
| `src/modules/sources/domain/source-id.ts` | Opaque source identity without storage encoding assumptions | M1 after G0 slice authorization |
| `src/modules/sources/domain/source-descriptor.ts` | Immutable supplied origin descriptors and truthful optional context | M1; H04 |
| `src/modules/sources/domain/citation.ts` | Source plus locator/use context bound to typed revision | M1; H03/H04 |
| `src/modules/sources/domain/evidence-event.ts` | Immutable event value, separate meaning/evidence semantics | M1; H03 |
| `src/modules/sources/application/ports/source-registry.ts` | Narrow reusable lookup and permitted resolution contracts | M2; H04/H05 |
| `src/modules/sources/application/ports/source-repository.ts` | Module-owned transactional source read/insert boundary; no generic CRUD | M2; H04 |
| `src/modules/sources/application/ports/evidence-store.ts` | Append and authorized revision-specific snapshot responsibility; head writer excluded until H01 resolves | M2; H01/H03 |
| `src/modules/sources/application/resolve-source.ts` | Explicit lookup/resolution orchestration, no hidden commit | M2; H04/H05 |
| `src/modules/sources/application/append-citation.ts` | Coordinate accepted scope, both heads, evidence and audit in caller-owned unit | M3; H01/H02/H05/H06 |
| `src/modules/sources/application/read-citation-state.ts` | Internal scoped read only if F05/helper contract is accepted | M3 or later M5; H07 |
| `src/modules/sources/infrastructure/persistence/` | Source and typed citation adapters; exact filenames/entities only after schema approval | M4; H08 |
| `test/source-domain.spec.ts`, `test/source-application.spec.ts` | Synthetic domain/application contract cases | M1–M3, only when tests are explicitly authorized |
| `test/source-persistence.integration.ts`, `test/source-concurrency.integration.ts` | Real isolated PostgreSQL atomicity and races; align future test discovery configuration | M4; H08 |
| `test/source-security.spec.ts` | Approved projection/scope/error contract tests; future HTTP coverage only under host API authority | M3/M5; H05/H07 |

Shared principal, policy, transaction, audit and content-context contracts belong in owner-accepted locations. Do not copy them into Sources or choose another member's filenames here. No package/config/lockfile changes, empty module boilerplate or migrations are authorized by this inventory. Future host controllers/DTOs stay with coordinated Population/Knowledge API owners; SRC-01 introduces no standalone source controller.

## 9. Database and REST dependencies — PROPOSED, separately gated

### Database

Use only the existing [ERD candidates](../architecture/DATABASE_ERD_AND_DATA_INTEGRITY.md) as dependencies, not approved DDL:

| Existing candidate | SRC-01 dependency / review obligation |
|---|---|
| information_source / source_private_contact | Reusable source reference with independently protected metadata; historic descriptor interpretation and metadata-change semantics unresolved |
| population_citation / knowledge_citation | Typed exact revision/source FK, immutable event identity, locator/context, evidence sequence, trusted actor/time and reason |
| population_observation / knowledge_claim heads | One authoritative evidence head coordinated with owning module; H01 unresolved; no duplicate head store |
| population_revision / knowledge_revision | Referenced immutable meaning from its owner; SRC-01 does not design content columns |
| change_audit_event and typed target association | Member 4-owned dependency; cover source and citation-only events with genuine typed integrity and no destructive cascade |

Review subject-wide sequence uniqueness, exact revision-to-subject correspondence, FK existence, no-cascade retention and transaction isolation before adapter work. These cross-record semantics cannot be guaranteed by a single row-local CHECK. Source privacy and rights need policy evidence, not a boolean from the request. No global village/year population uniqueness, new universal content table, new schema or executable migration is introduced. Cross-owner migrations require a separately authorized owner/coordinated task.

### REST / OpenAPI

Current [REST](../architecture/api/REST_API_CONTRACT.md) and [OpenAPI](../architecture/api/openapi-proposal.json) remain proposed detailed contracts. Reuse their two citation POST hosts under `/api/v1/villages/{villageId}` for population-observations/{observationId}/citations and knowledge-claims/{claimId}/citations; no new routes are proposed here.

- Existing CitationAttach: expectedRevision >= 1, expectedEvidenceVersion >= 0, citation and nonempty changeReason. Domain conflict is distinct from transport 409.
- Candidate successful new append: 201 with EvidenceEventReceipt containing eventId, subjectRevision, evidenceVersion and recordedAt; no actor/contact/audit fields. Do not promise 204 or 201 for an already-created event.
- Public KnowledgeView/PopulationView exclude evidenceVersion. Writer receipts are protected, not publication permission.
- **F05 recommendation remains PROPOSED ACCEPT WITH CONDITIONS:** existing optional GET `.../citation-state` helpers return only revision/evidenceVersion with no-store and exact Maintain Source Attribution W scope. They are not public R or G audit reads, nor new permission rows. H07 requires accept/modify/reject and safe recovery if rejected.
- Check subject-village association, especially multi-village Knowledge; use reviewed privacy-safe 401/403/404. Apply operation-specific status sets and structured errors without SQL/private scope leaks. No token endpoint or enrollment flow is invented.

An internal head-read use case does not itself authorize an HTTP route. Actual DTO/controller/API-Dog import and HTTP tests are a later separate host integration task after applicable contracts and implementation scope are approved.

## 10. SOLID, Dependency Injection and cohesion — PROPOSED application

| Principle | Implementation rule to verify later |
|---|---|
| SRP | Separate source resolution, evidence append, eligibility projection and audit orchestration responsibilities; no universal Sources/Population/Knowledge manager |
| OCP | Swap accepted persistence/policy adapters through narrow ports; introduce Strategy only for real accepted variation, not speculative source scoring |
| LSP | Fakes and real adapters preserve denial/conflict/rollback outcomes; a fake cannot claim atomicity solely because methods were called in order |
| ISP | Split lookup, mutation, head read and snapshot contracts; read consumers do not receive write/audit authority |
| DIP | Application depends on semantic ports and Domain; infrastructure implements ports without exporting ORM entities |
| Dependency Injection | Explicit constructor/function dependencies for registry, content context/head port, policy, UnitOfWork, audit, clock/ID supply; framework wiring later in composition root only |
| High Cohesion | Keep provenance invariants and storage translation in Sources; content admission stays in Population/Knowledge and audit semantics in Member 4 |
| Low Coupling | Immutable semantic inputs/results, minimal context, owner-published ports; no service locator, global repository, cross-module SQL or circular module calls |

Domain objects never accept NestJS decorators, HTTP request objects, ORM transactions or arbitrary provider payloads. Transaction context is an application integration capability. Keep shared technical helpers small; do not create a second shared domain or global mutable singleton to connect modules.

## 11. Test plan — PROPOSED / NOT EXECUTED

All fixtures are synthetic, including fictitious principal/rights/classification decisions used only as test doubles. They do not represent real authority. PR #43 SC-01–SC-20 remain the previous review oracles; the cases below organize future execution without replacing those IDs or claiming coverage has run.

| Plan ID / level | Scenarios and observable acceptance | Trace |
|---|---|---|
| S-U1 Domain | Opaque identity preserved, same source reused across claims, same title not an automatic identity merge, separate locator/use context | D04/D10; SC-01 |
| S-U2 Input/domain | Both/neither sourceRef/source and unknown wire properties reject; missing optional locator does not alone reject adequate context or approve inadequate evidence | CitationInput; FR-025; SC-02/03/04 |
| S-U3 Host contract | Incomplete Population known-period/unknown-source accepted when guards pass; both unknown reject; independent same-year reports preserved | D08; PA-07–09; SC-05–08; Member 2 owns admission assertions |
| S-U4 Host contract | Important new/material history with vague origin rejects; adequate lawful-context synthetic testimony eligible; old accepted history not purged | D10/D16; PA-19/36/37; SC-03/04/11/17 |
| S-A1 Application | No-scope denial invokes no writes; forged actor/time/role cannot supply authority; all adapters receive same opaque context; result only after commit | D09/D11/D13; AUTH-03/06; SC-10/14 |
| S-A2 Snapshot | Evidence append does not mutate meaning or old evidence; revision-specific considered evidence remains stable; metadata change follows accepted preservation mechanism | CV-02/05/06; SC-11/12/20 |
| S-I1 PostgreSQL | Successful initial/source/citation/head/audit write commits as a unit; force source, event, head and audit failures separately and read state from independent connection after rollback | D11; CV-01/04; SC-10; AUD-01-B |
| S-I2 Referential | Wrong subject type, revision belonging to another subject, missing source and missing/wrong audit target reject without partial rows; no destructive shared-source cascade | F03; exact revision FK; SC-10 |
| S-C1 Concurrent | Barrier-synchronized separate DB transactions submit distinct appends with same expected pair; exactly one succeeds, one conflicts; exactly one event/head advance and required audit remain | CV-03/04; SC-09; AUD-01-D |
| S-C2 Races/retry | Material revision versus append and assessment versus evidence update preserve accepted version binding; lost-response retries match accepted H02 behavior; no implicit automatic retry | CV-05–07; SC-11/12/18 |
| S-S1 Security | Anonymous/V-only/S-or-G-only/wrong-village head requests denied; only exact W succeeds if helper accepted; forged IDs and multi-village context do not leak existence | API-06/09/10; SC-13/14/19 |
| S-S2 Disclosure | Protected contact, sensitive locator, unclassified metadata and retired records absent before filter/sort/count/page; public DTO never leaks evidenceVersion, actor or audit | D15; PA-35; SC-15 |
| S-S3 Rights | Unknown/restricted real-source-use decision blocks affected action; plausible URL does not authorize fetch/import/publication; synthetic allow double grants no actual rights | U04; SC-16 |
| S-H1 HTTP later | Accepted existing host shape/201 receipt/conflict/errors/no-store, schema split and malformed input; no API-Dog import or live HTTP behavior claimed now | F05; FR-025/026; CON-008 |

Unit doubles verify orchestration and error propagation, not actual DB rollback. PostgreSQL tests must use real independent transactions/connections and deterministic barriers, not timing sleeps, to demonstrate concurrency. Member 2/4 coordinate their assertions and retain ownership; Member 3 supplies source/evidence fixtures and tests its contracts.

Future test evidence must record exact commit, tool versions, isolated synthetic fixture revision, command, environment, outcome/failures and actual reviewer. Follow existing repository check commands after checking configuration; candidate new integration filenames are not automatically discovered by current Jest configuration. Do not change test configuration until separately authorized. No arbitrary coverage threshold, timing SLA, performance gain or passing result is prescribed. **No application, database, concurrency, security, HTTP or performance tests were executed for this plan.**

## 12. Small milestones and acceptance gates — PROPOSED

Each stage requires its own authorized scope and a focused future PR with a different human reviewer, human-only merge and immediate agent stop after PR creation. No code or executable tests are permitted by this documentation task.

| Stage | Small deliverable / scope | Acceptance criteria before moving on |
|---|---|---|
| G0 — documentation / decisions | Review this plan and affected contracts; record exact accepted revisions, owners and allowed slice | H01–H10 disposition for the selected slice; separate explicit SRC-01 authorization; applicable gate evidence or valid narrow exception; independent reviewer identified |
| M1 — pure provenance values | Source identity/descriptors and revision-bound citation/event values with focused synthetic unit tests | Explicit acceptance of only the M1 value-contract subset of H03/H04 described below, plus G0/H10 slice authorization; no framework/storage/HTTP; D04/D10 semantics and policy exceptions preserved; no source-is-truth or public-by-default behavior |
| M2 — lookup application boundary | Narrow SourceRegistry and module-owned ports, explicit resolution using doubles | Accepted H04/H05; lookup has no hidden mutation; descriptor identity ambiguity not auto-merged; permitted summaries deny protected/unknown fields |
| M3 — citation application slice | Append coordinator plus accepted content-head, UnitOfWork and ImportantChangeEvidence consumer contracts using doubles | H01/H02/H03/H05/H06 resolved; both heads checked, no automatic retry; audit failure propagated; simulated transaction behavior not called proven PostgreSQL atomicity |
| M4 — persistence integration | Separately approved typed source/citation adapters and coordinated owner-approved schema work with PostgreSQL tests | H08 accepted; real rollback, typed integrity and deterministic same-head race demonstrated; no Population/Audit ownership takeover; migrate only in separately authorized task |
| M5 — existing host integration | Coordinate Population first or an independently authorized Knowledge host, then accepted head helper and API documentation | Host itself authorized/implemented; H07 accepted; scoped endpoints/receipts/errors/projection tested; no new routes or real public fields enabled by default |
| M6 — rights/publication checkpoint | Only if real-source use or disclosure is separately requested | Actual U04 rights and U02 field/record decisions, relevant U01 authority and final applicable governance evidence; no automatic activation by synthetic success |

### M1 essential contract decisions — PROPOSED, NOT ACCEPTED

For the narrow pure-value slice, obtain explicit acceptance of:

1. **Identity and descriptor value shape (H04 subset):** opaque Source identity supplied from outside the values; supported origin descriptor fields and truthful optional context; construction/validation outcomes and immutable value behavior. No identity generation, source matching, descriptor resolution or metadata-update workflow is included.
2. **Revision-bound citation shape (H03/H04 subset):** typed Population/Knowledge subject reference and exact meaning-revision reference, source reference and locator/use context, with no content lookup, admission decision or cross-module mutation. Shape validation must not claim contextual source adequacy, rights clearance or public eligibility.
3. **Evidence-event value shape (H03 subset):** explicit meaning-revision versus evidence-version representation, event reference, supplied trusted-context actor/time/reason representation and local validation. Values may capture supplied context but cannot authenticate its trust or assign/advance heads. Final shared principal/time/target types must be accepted for any representation actually exposed to other modules; otherwise that dependent value remains blocked.

These are acceptance requests, not decisions made by this plan. Full H03 initial sequencing, cross-revision source reassertion and assessment snapshot rules remain pending for their dependent lifecycle work; full H04 descriptor reuse and historical metadata-change mechanisms remain pending for resolution/persistence work. H01 head ownership, H02 retries, H05 operational policy, H06 transaction/audit integration, H07 F05 and H08 storage are not prerequisites for isolated immutable values that implement none of those behaviors. Their blockers remain fully binding before any dependent milestone. U01/U02/U04 restrictions remain unchanged; M1 uses synthetic values only and creates no real authority or disclosure.

G0 is the smallest next authorized activity: human decisions for the selected slice; broader evidence-head ownership and shared transaction/audit decisions remain necessary before dependent work. M1 is only a recommended first future coding slice, not currently permitted: it still requires separate explicit owner authorization, applicable gate disposition or valid narrow exception, accepted essential value contracts and an independent future implementation reviewer under H10. M4/M5 cannot be smuggled into a domain-only authorization. Do not create placeholders in another member's module to satisfy dependencies; remain blocked and report them.

## 13. Open decisions requiring human acceptance

All outcomes below are **PENDING**. Participants identify capability responsibility, not an appointment as operational authority or an invented approval. A decision record must include actual identity/date, exact artifact revision, accepted scope/deviations, evidence and next checkpoint.

| ID | Decision / proposed recommendation | Required participants / checkpoint |
|---|---|---|
| H01 (Q01) | Final evidence-head ownership and single writer, content-to-source association orchestration, transaction-context propagation and port locations remain unresolved; prefer owner-published content head port coordinated with Member 3 append | Members 2/3, Member 4 and authorized transaction owner; before M3 |
| H02 (Q02) | Citation duplicate identity, equivalence/replay status and stale retry; recommend conflict absent accepted replay guarantee; preserve independent Population retry rules | Members 2/3 and API/security reviewer; before M3 |
| H03 (Q03) | Initial 1..N numbering, subject-wide head across revisions, source reassertion/materiality and considered assessment snapshot | Members 2/3/4; before relevant M1/M3/M4 contract acceptance |
| H04 (Q04) | Descriptor resolution/reuse, adequacy representation, source metadata correction and historical preservation without silently changing evidence | Member 3 and qualified affected reviewers; before relevant M1/M2 and schema work |
| H05 (Q06/Q09) | Actual principal/scope, purpose-limited lookup, eligible field policy, safe denied/not-found distinction and commit-consistent authorization | Member 1/authorized access and transaction owners; before protected application slice; U01/U02 separately before operational use/disclosure |
| H06 (Q08) | Citation/source action, exact typed target, source-creation audit granularity, trusted actor/time and rollback; no independent audit commit | Member 4 and content/transaction owners; before M3/M4 |
| H07 (Q05) | Existing F05 citation-state Accept/Modify/Reject, exact HTTP errors/no-store and safe recovery alternative if rejected | Human technical/security reviewer and Project Owner; before M5/final API acceptance |
| H08 | Physical ERD/FK coverage, source historic context, sequence uniqueness/indexes, isolation/lock order, test discovery and migration owner | Authorized data/transaction owner plus Members 2/3/4; before M4 |
| H09 (Q07) | Real-source rights evidence or fully evidenced explicitly accepted bounded deferral; actual field-level classification | Authorized rights/classification humans and Project Owner; before affected real activity, never inferred from E13 provider deferral |
| H10 (Q10) | Applicable formal gates or valid explicit scoped exception, independent review and separate precise SRC-01 implementation authorization | Project Owner and actual qualified reviewer; before any code/tests/adapters |

PR #43 is supporting proposed design, not accepted final signatures. PR #42 cannot supply Member 4 acceptance by its mere existence. PR #46 accepts only Member 2 CreateVillage contracts. Do not equate informal agreement, CI, issue assignment, merged proposal or this plan with implementation authority.

## 14. Traceability, limitations and review disposition

| Planned concern | Existing requirement / policy | Review/test anchors |
|---|---|---|
| Reusable source identity and multi-source revision attribution | FR-019 Must; FR-018 Should; D04/D10; DI-004; UC-008 | SRC-01 backlog; S-U1/U2; CV-02 |
| Population evidence integration without owning admission | FR-010/012/024/025; FR-011 remains Should; D03/D08 | PA-04–13; S-U3; Member 2 boundary |
| Important history source support, not HIS-01 implementation | FR-004/013–019 as applicable; D10/D16; FR-018 remains Should | PA-19/36/37; S-U4; CV-05 |
| Important-change atomicity and version history | FR-023/024; D11/D13; NFR-009; ADR-002 | S-A1/I1/I2/C1/C2; CV-01–07; AUD-01-B/D |
| Scoped access and version-bound verification integration | FR-021/022; D09/D14; ADR-003 | Canonical PM guards; AUTH-01–07; S-S1; Member 4 owns independent assessment |
| Protected fields, retirement visibility and source rights | D15; U02/U04; D12; FR-019/022/026 | PA-35; SC-15/16/20; S-S2/S3 |
| REST shape, receipts and optional head reads | FR-025/026; CON-004/008; UC-008 | Existing OpenAPI schema names; API-01–10; S-H1 |
| Architecture and synthetic test seams | NFR-006/007/008/014; E13 direction | Sections 3/8/10/11; no framework or ORM in domain |

Reference set: [Scope](../requirements/SCOPE_BASELINE.md), [Constraints](../requirements/CONSTRAINTS.md), [Open Questions](../requirements/OPEN_QUESTIONS.md), [Functional Requirements](../requirements/FUNCTIONAL_REQUIREMENTS.md), [Non-functional Requirements](../requirements/NON_FUNCTIONAL_REQUIREMENTS.md), [Domain Policies](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md), [PA/PM Specifications](../analysis/domain/STEP_2_3_POLICY_ACCEPTANCE_CASES.md), [Component Architecture](../architecture/COMPONENT_AND_MODULE_ARCHITECTURE.md), [ADR-001](../architecture/adr/ADR-001-BACKEND-ARCHITECTURE-AND-FRAMEWORK.md), [ADR-002](../architecture/adr/ADR-002-PERSISTENCE-AND-TRANSACTIONS.md), [ADR-003](../architecture/adr/ADR-003-AUTHENTICATION-AUTHORIZATION-AND-AUDIT.md), [F02–F05 Refinement](../architecture/M3_CONTRACT_INTEGRITY_REFINEMENT.md), [Detailed M3 Review](../architecture/M3_DETAILED_CONTRACT_REVIEW.md), [Team Plan](TEAM_IMPLEMENTATION_PLAN.md), [Member 2 Plan](MEMBER_2_VILLAGE_POPULATION_IMPLEMENTATION_PLAN.md), [U02 Inventory](../analysis/domain/FIELD_CLASSIFICATION_INVENTORY.md), [Verification Plan](../architecture/VERIFICATION_AND_PERFORMANCE_PLAN.md), [Phase 2 Exit](../analysis/PHASE_2_EXIT_REVIEW.md), [M3 Gate](PHASE_3_M3_DESIGN_REVIEW.md).

Known reconciliation limits: historical documentation may still describe all ADRs as proposed, people as unassigned, #8/#23 as open, former 204 citation behavior or the pre-helper operation count. Preserve current explicit authority levels and actual administrative status; do not edit those documents in this task. Read E16's activation conditions, not just its merge, and PR #46's limited acceptance, not its title, as the authority boundary. Q01/head ownership and metadata/retry questions remain open rather than silently finalized here.

No code, APIs, DTOs, migrations, test scripts, schema changes, operational privileges, real source data or approvals are delivered. All future tests are **NOT EXECUTED — SPECIFICATION ONLY**. This is a local documentation draft, not an accepted implementation specification or a published change satisfying repository Definition of Done. No commit, push, PR or merge is performed. Later publication and any implementation require separate tasks under mandatory Git/human-review policy.
