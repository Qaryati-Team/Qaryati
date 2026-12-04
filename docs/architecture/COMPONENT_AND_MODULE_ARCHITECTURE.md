# Phase 3 — Component and Module Architecture

- **Status:** E13 architecture direction accepted. The standard and isolated coursework compositions are shown below. Detailed design records preserve the Phase 3 decision history. [Runtime checkpoint](RUNTIME_IMPLEMENTATION_STATUS.md).
- **Date:** November 6, 2026
- **Scope:** Design documentation permitted under [E12](../planning/PHASE_3_DESIGN_AUTHORIZATION.md), merged in [PR #10](https://github.com/Qaryati-Team/Qaryati/pull/10).
- **Preceding decision:** [ADR-001 — Architecture and Framework](adr/ADR-001-BACKEND-ARCHITECTURE-AND-FRAMEWORK.md) is ACCEPTED at technical-direction level only; it does not claim every logical module is implemented.
- **Source of domain truth:** [D01–D16](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md), [Domain Model](../analysis/domain/DOMAIN_MODEL.md), [Relationships/DI](../analysis/domain/DOMAIN_RELATIONSHIPS.md), [15 Use Cases](../analysis/USE_CASES.md) and [37 PA + 56 PM specifications](../analysis/domain/STEP_2_3_POLICY_ACCEPTANCE_CASES.md).
- **Historical scope note:** E12 originally permitted design documentation only. Later E17-A2 authorization superseded that implementation restriction for assignment-aligned work. It did not waive U01/U02/U04/U05, security controls, or human-only merge policy.

## Implemented runtime and dependency boundaries

`AppModule` and the coursework root reuse `ApplicationRuntimeModule` for the NestJS application, readiness, Identity, Village, and Village Audit. The coursework root selects the expanded PostgreSQL migrations and composes the domain adapters below in the same process.

```mermaid
flowchart LR
    Client["Local API client"] --> HTTP["NestJS HTTP, validation, and global auth guard"]
    HTTP --> Core["Health and Village use cases"]
    HTTP --> Demo["Coursework-only Population, Knowledge, assessment and retirement"]
    Core --> Policy["Identity session and scoped policy"]
    Demo --> Policy
    Demo --> Evidence["Current meaning, Sources, Citation and eligibility ports"]
    Core --> Work["Shared UnitOfWork and required Audit"]
    Demo --> Work
    Work --> DB[("PostgreSQL")]
    Evidence --> DB
    Core --> External["Optional Nominatim provider"]
```

Controllers map DTOs and safe errors. Application handlers check policy and domain invariants and own transaction completion. Infrastructure participants resolve protected evidence and append typed Audit in that same transaction. Public Village reads allow only approved fixture names before applying list controls. Protected Knowledge views apply Village and claim eligibility and exclude retired records before pagination. The coursework root supplies fixture decisions and local sessions. Standard assembly supplies the default-deny behavior when operational decisions are unavailable. [Runtime and API matrix](RUNTIME_IMPLEMENTATION_STATUS.md) · [Persistence and consistency](adr/ADR-002-PERSISTENCE-AND-TRANSACTIONS.md).

## 1. Architectural intent

Propose **one deployable backend with independently owned capability modules**. Each module uses internal layers (HTTP/interface, application orchestration, domain rules, infrastructure adapters), while shared policy and evidence responsibilities are accessed through narrow **application-level contracts**. This allows a small team to work in parallel without distributing identity, audit and content consistency across network services.

This is a **logical component design**. No module name is a mandated NestJS `@Module` name, one-to-one table name or guarantee of separate deployments; the E13 architecture/framework direction is accepted in ADR-001; this logical design does not mean every module is registered or operational.

### C1-style context (logical)

```mermaid
flowchart LR
    Consumer[Public knowledge consumer]
    Contributor[Authorized contributor]
    Verifier[Scoped verifier]
    Maintainer[Delegated access maintainer]
    System[Qaryati versioned REST backend]
    Store[(Relational persistence candidate)]
    Provider[External information provider]
    Consumer -->|Eligible reads| System
    Contributor -->|Scoped content writes| System
    Verifier -->|Independent assessments| System
    Maintainer -->|Approved bounded assignments| System
    System -->|Transactions / queries| Store
    System -->|Bounded enrichment lookup| Provider
```

The labels indicate conceptual responsibilities, **not** active credentials, real grants, selected providers, publication authorization or a running deployment.

### C2-style components and permitted collaborations

```mermaid
flowchart TB
    API["REST /api/v1 boundary"]
    Village["Village and Geography"]
    Pop["Population"]
    Knowledge["Historical and Community Knowledge"]
    Provenance["Sources and Provenance"]
    Policy["Identity, Access and Classification"]
    Evidence["Verification and Audit"]
    Integration["External Integration"]
    API --> Village
    API --> Pop
    API --> Knowledge
    API --> Evidence
    API --> Policy
    Village --> Policy
    Pop --> Village
    Pop --> Policy
    Pop --> Provenance
    Pop --> Evidence
    Knowledge --> Village
    Knowledge --> Policy
    Knowledge --> Provenance
    Knowledge --> Evidence
    Evidence --> Policy
    Evidence --> Provenance
    Integration -.-> Village
    Integration -.-> Provenance
```

Arrows denote **approved-interface candidates**, not database imports or unconditional ability to invoke every operation. The External Integration dotted arrows mean it can **propose** normalized candidate context; *a guarded host use case* determines whether to accept an update. For important changes, the application boundary coordinating a use case must provide one transaction context shared with its audit writer; ordinary cross-module calls may not initiate uncontrolled independent commits.

## 2. Business capability ownership

| Logical module | Owns domain behavior | Explicitly does **not** own |
|---|---|---|
| **Village and Geography** | DC-001 Village, DC-002 VillageName, DC-003 PlaceReference and DC-004 GeographicRelationship semantics; identifiable context, name uses, affiliation versus proximity, relevant place lookup and identity ambiguity (D01/D02/D07; UC-001/002/004/005) | Population values; automatically merged names; universal place catalog; default public eligibility |
| **Population** | DC-005 PopulationObservation; period precision, observed counts, competing reports, semantic retry versus distinct evidence, corrections and historical retrieval (D03/D08; UC-003/006/012) | Source identity registry; global current population winner; verification authority |
| **Historical and Community Knowledge** | Village-relevant history/events, name origin, landmarks/heritage, agriculture/economy and selected facilities (DC-006–DC-010; UC-007, relevant UC-005/002); importance and D16 admission rules | Invented municipal services, all-region shared catalog or physical reuse assumption; source-rights clearance |
| **Sources and Provenance** | DC-011 InformationSource meaning; reusable source references, source metadata protection, traceability and allowed citation context (D04/D10; UC-008) | Automatic truth/verification of a claim; universal mandatory source minimum; publication authority |
| **Identity, Access and Classification** | DC-014 ActorIdentity context; authentication boundary proposal, scoped operations, deny-by-default policy, grant-approval versus assignment distinction, field-eligibility decisions (D09/D13/D14/D15; UC-010/015) | Granting real access from this document; treating login as permission; exposing unclassified fields |
| **Verification and Audit** | DC-012 InformationVerification and DC-013 ChangeAuditEvidence; current-meaning assessment, authorship/material-editor independence, trusted change evidence, controlled retirement and evidence inspection boundaries (D09/D11; UC-011/013/014) | Unrestricted audit archive; automatic publication, destructive delete or self-verification |
| **External Integration** | One replaceable provider-facing port, normalization of candidate village enrichment, timeout/failure/rate/retry/caching decisions (UC-009/FR-020; NFR-001–005) | Direct writes or auto-acceptance of source records; assumption of a provider license or source reliability |

A village-relevant heritage object or event **may** relate to multiple villages at the domain level. The proposed module boundary does **not** decide whether that information becomes one shared physical record or several village-scoped statements. Same for geography and facilities. The conceptual `InformationTarget` in DR-011/DR-016 is a **reference role**, not a required universal `information_target` table or class. Physical representation belongs to ADR-002/ERD review.

## 3. Layers inside a module

```mermaid
flowchart TD
    Controller["Interface: controllers, DTOs, OpenAPI mapping"]
    UseCase["Application: commands, queries, authorization orchestration"]
    Domain["Domain: immutable rules, semantic validation, meaning"]
    Ports["Application-owned interfaces: repositories, policy, transaction, audit"]
    Adapters["Infrastructure: ORM, identity adapter, HTTP provider, audit persistence"]
    Controller --> UseCase
    UseCase --> Domain
    UseCase --> Ports
    Adapters -.->|implements| Ports
```

- The **interface layer** validates shape, request limits and versioned routing; it does not decide D08/D16 admission, D15 disclosure or D09 authorization.
- The **application layer** resolves trusted actor/scope, coordinates domain checks, calls owned interfaces and commits required cross-record evidence atomically.
- The **domain layer** expresses policy and invariants with no dependency on HTTP, NestJS decorators, ORM entities or external-provider response formats.
- The **infrastructure layer** implements ports. ORM entities and raw SQL are adapter details, not public cross-module types.
- Technical helper libraries can hold generic result, clock or ID types only where justified; they must not become a hidden shared domain model or an authorization bypass.

A proposed folder convention is `src/modules/<capability>/{interface,application,domain,infrastructure}`, with `src/shared` limited to small technical utilities. Current `main` implements this pattern for selected modules only; other logical capabilities remain unregistered or incomplete. See the [runtime implementation status](RUNTIME_IMPLEMENTATION_STATUS.md). A different structure with the same boundaries is acceptable after review.

## 4. Candidate interface contracts between modules

The contracts below identify responsibilities and invariants, **not final TypeScript signatures, DTO fields, URL paths or physical IDs**.

| Port / consumer | Proposed operation and return meaning | Mandatory guard/consistency |
|---|---|---|
| `VillageContextLookup` / Population, Knowledge, Integration host | Resolve an existing village by stable identity and return known identity, scope and geography context | Reject fabricated village identity and ambiguous name-only matches; a place reference is not always a Qaryati village (D01/D07) |
| `ActorAndPolicy` / all protected use cases | Derive trusted principal and answer `canOperate(operation, informationType, targetScope)` | Explicit grant/operation/type/target check; default deny; no role inheritance (D09/D14) |
| `PublicEligibility` / read query composition | Build an approved record+field predicate and allowed projection for a given audience | **Before search, filter, sort, count, pagination and serialization**; unclassified or retired are not publicly eligible (D15) |
| `PopulationObservationService` / HTTP query/write host | Retrieve eligible history; admit independent report or revise a specified observation | D08 precision/count/source and retry rules; no unique Village/year or auto-winning value |
| `KnowledgeClaimService` / HTTP query/write host | Retrieve relevant knowledge and propose new/materially revised claims | D16 adequately traceable origin when important; explicit uncertainty and no automatic verification/publication |
| `SourceRegistry` / Population and Knowledge | Resolve reusable source identity and citation context; return permission-filtered summaries for reads | Citation relevance belongs to each claim/revision; protected source contacts never exposed by a public source ID (D04/D15) |
| `AssessmentPolicy` / verification use case | Evaluate current meaning/revision and allowed verifier independence | No same-principal authorship/material change assessment; material revision cannot silently inherit verification (D09) |
| `ImportantChangeEvidence` / important write host | Append trusted actor, time, action, target and explanation in the **same transaction** | If required audit write fails, domain change fails too; no destructive audit cascade (D11) |
| `GrantAssignment` / controlled access use case | Check independently approved recipient, scope and executor delegation for any approved assignment | **U01 not operational**; no new actual grant issue/assignment until appointments, approval and evidence exist |
| `ExternalVillageInformation` / guarded host use case | Return normalized *candidate* enrichment or a typed failure outcome | Provider outside DB transaction; timeout/rate-limit/retry decisions bounded; no auto-admit or rights assumption (FR-020/NFR-001–005) |

**Dependency ownership:** The owner of a port defines its semantic contract and supplies contract fixtures for consumers. Consumers cannot import another module's ORM repository, entity, query builder or controller. If a use case needs several modules, its application coordinator invokes their published ports; **write ordering and transactional manager propagation** must be designed in ADR-002. Do not fake atomicity with sequential independent commits.

## 5. Key interactions to validate in detailed design

### A. Add a historical population observation (UC-006)

1. Interface parses the proposed count/reference period and evidence descriptors; it never trusts client-supplied author/verification/grant metadata.
2. Application resolves trusted principal and existing village context; checks operation/type/object scope.
3. Population domain applies **D08**: integer count including zero, real period precision, compatible admission outcomes for partial evidence, semantic retry versus independent observations. An unknown period plus unknown source is rejected; known-year/unknown-source can be admitted **incomplete**.
4. Sources port resolves traceability for provided citations without converting them to verified claims.
5. Start an application-controlled transaction. Persist the accepted observation/revision and citation associations with required actor/context attribution. Write D11 audit evidence within **that same transaction**; commit together, otherwise roll back.
6. Public read uses D15 eligible-record/field restrictions *before* list filtering, sorting and pagination. Several conflicting same-year observations can be exposed **only if eligible**, with conflicts and incompleteness accurately represented.

**Race cases for later ADR-002/tests:** retry submitted concurrently, two independent reports with equal year/count but different evidentiary context, stale correction, audit-write failure and correction-versus-verification race.

### B. Material historical claim update (UC-007/008)

1. Require authenticated applicable Contributor scope and known village/claim meaning.
2. Determine whether a proposed edit is material (semantic) or cosmetic; use D16 source-admission policy only for new/materially revised important historical assertions.
3. Evaluate source traceability context; inadequate new important claims are rejected, without silently changing accepted content.
4. Recheck expected version and scope; commit new meaning/revision, citations and D11 audit in one transaction.
5. On material changes, previous verification does not silently transfer to new meaning; preserve previous source/audit history. Any new independent verification must evaluate the current meaning/version.

### C. Verification / retirement / protected audit (UC-011/013/014)

- Assessment use case checks trusted Verifier principal, exact claim meaning/version, explicit applicable scope and history of authors/material editors; self-verification denied even when the principal also has Contributor responsibility.
- Retirement requires **both** Contributor responsibility and a separate independently approved `T_C` scope, with D14 delegation evidence. Keep content/evidence; retirement is not ordinary deletion or a classification value.
- Protected audit inspection requires separately approved **G** recipient, target and field scope. None of the usual profiles automatically receives archive access.
- **U01 is unresolved**, so all such operational privileged pathways remain blocked until evidence exists. This design lists their future contracts but does not grant any permission.

### D. Enrich information using an external provider (UC-009)

- Authorized host use case requests normalized candidate data through a replaceable provider adapter; no external network call is made while holding the content write transaction.
- Apply provider failure containment, rate-limit policy, validated retry/caching logic and a provider response mapping that never becomes a trusted Qaryati assertion without normal admission and provenance rules.
- **U04 rights evidence is unresolved**. Provider candidates cannot be real-data-imported, redistributed or treated as public solely because a service returns them.

## 6. Dependency rules and cycle prevention

| Allowed dependency | Forbidden shortcut |
|---|---|
| Population/Knowledge ask Village about **stable context** through an exported read interface | Direct import of Village persistence entities, anonymous name-only matching or in-place village modification |
| Content modules call Sources for reference context, while owning the **claim-to-source association** in their use case | Sources directly rewriting historical/population revisions or asserting truth/public eligibility |
| Protected use cases call Identity/Policy and Audit ports | Controllers relying only on decorators for full object-level authorization; audit as a best-effort post-commit log |
| Read queries compose public-eligible projections from module-owned published read contracts | Query a broad unfiltered table then hide fields only during serialization; counts and cursors leaking protected rows |
| External integration sends candidate normalization through a host operation | Provider adapter directly mutating content in a separate transaction |
| Dependency injection resolves interfaces and module orchestration | Runtime cycles, global data repositories and cross-module direct ORM queries |

**Design review must draw the real import graph** before implementation; these arrows are intended constraints rather than proof that a future codebase has no cycles.

## 7. Quality checkpoints and test seams

| Concern | Design-to-test traceability |
|---|---|
| Domain admission | D01/D02 name/context uniqueness **semantics**; D08 population incomplete/conflicting/retry cases; D16 traceable history source admission using relevant PA cases |
| Authorization | All 56 PM matrix outcomes; D09 explicit operation/type/village scopes, no self-verification; D14 grant issuer/recipient/executor separation |
| Disclosure | D15 list/detail/public-source equality, no field/filter/count/sort/cursor leak, protected/unknown fields excluded, retired visibility |
| Consistency | Content+citation+audit atomic rollback; stale corrections, simultaneous submissions, verification/material-change races; required DB integration tests only **after** authorized implementation |
| Integration | Timeout, rate limits, 4xx/5xx, retry/negative cache and invalid payload via substitute provider; no unsupported automatic source acceptance |
| Performance/operability | Structured logging without protected evidence, query/index reviews, and measured local PERF-01 k6 read/write evidence. Results are mixed; see the [runtime status](RUNTIME_IMPLEMENTATION_STATUS.md). No production-scale load evidence is claimed. |

The documented [37 PA scenarios and 56 PM specifications](../analysis/domain/STEP_2_3_POLICY_ACCEPTANCE_CASES.md) remain the canonical acceptance oracles. Tests have been executed for selected integrated slices; that evidence does not establish full oracle coverage or blanket security compliance. See the [runtime implementation status](RUNTIME_IMPLEMENTATION_STATUS.md) and exact-head CI.

## 8. Open design questions / follow-up ownership

| Decision | Responsible design artifact and boundary |
|---|---|
| Review detailed module decomposition and final M3 signoff | E13 accepted ADR-001's technical direction; current runtime is partial. Review the remaining module contracts against the [runtime implementation status](RUNTIME_IMPLEMENTATION_STATUS.md). |
| Relational schema, claim revision persistence, cross-module transaction manager, locks and duplicate equivalence | **ADR-002** and proposed ERD. No constraints or tables selected by this document |
| Authentication protocol, token/session handling, scope storage/grant provisioning, public projection policy, audit visibility | **ADR-003** and security design; U01/U02 authorities/evidence still pending |
| REST routes, DTO field eligibility, page/cursor contracts, errors, expected version mechanism | Step 3.4 REST/OpenAPI contract review |
| Provider choice, licensing/rights, retry/cache policy, integration boundary | External-integration design; no real import while U04 blocked |
| Shared village/regional claims, coordinate standards, multilingual search and non-sensitive names | ADR-002 and relevant contract decision with explicit traceability |
| Who owns each team workstream and the implementing PR sequence | Development backlog **after** design review; no persons appointed by module labels |

## 9. Acceptance criteria for this document

Mark as **REVIEWED/ACCEPTED** only after a human/team design decision records: (a) module responsibilities including all 14 domain concepts, (b) allowed interfaces and forbidden shortcuts, (c) D08/D09/D11/D14/D15/D16 guards and atomic audit, (d) named follow-up design owners or explicit unassigned placeholders, and (e) honest unresolved Phase 2 and approval gates. Team review may request a smaller or different module split without changing approved domain outcomes.

**No code, migration, Docker artifact, production data, real grant or deployment is authorized by accepting this design document.**

## References

- [ADR-001](adr/ADR-001-BACKEND-ARCHITECTURE-AND-FRAMEWORK.md)
- [Owner restricted design authorization E12](../planning/PHASE_3_DESIGN_AUTHORIZATION.md)
- [Conceptual domain concepts](../analysis/domain/DOMAIN_MODEL.md) and [relationships](../analysis/domain/DOMAIN_RELATIONSHIPS.md)
- [Phase 2 domain policies](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md)
- [Use cases](../analysis/USE_CASES.md) and [policy acceptance specs](../analysis/domain/STEP_2_3_POLICY_ACCEPTANCE_CASES.md)
- [Formal Phase 2 Exit review](../analysis/PHASE_2_EXIT_REVIEW.md)
