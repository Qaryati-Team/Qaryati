# ADR-001 — Backend Architecture and Framework Selection

- **Status:** **ACCEPTED — TECHNICAL DIRECTION ONLY (E13, November 8, 2026)**. Modular Monolith + NestJS + TypeScript selected; partial runtime implementation is present, while detailed cross-module design and final M3 acceptance remain pending.
- **Date proposed:** November 6, 2026
- **Phase:** Phase 3 architecture decision; later assignment-aligned implementation is active under E17-A2.
- **Authority:** [E12 restricted Phase 3 authorization](../../planning/PHASE_3_DESIGN_AUTHORIZATION.md), human-merged as [PR #10](https://github.com/Qaryati-Team/Qaryati/pull/10)
- **Decision authority:** Project Owner's actual [E13 direction approval](../../planning/PHASE_3_M3_OWNER_TECHNICAL_APPROVAL_E13.md); separate human independent review and final M3 acceptance not yet supplied.
- **Related:** CON-001/002/003/004/005/006/007/014; NFR-005–NFR-015/017; OQ-015/OQ-016/OQ-017; D01–D16.

## Current implementation checkpoint — 2026-12-04

E13 accepted this architecture as a technical direction. Subsequent E17-A2 authorization enabled implementation. Current `main` composes a partial modular monolith: Identity, Village and Audit are registered; Population HTTP, Sources, Knowledge and Verification are not registered. See the [runtime implementation status](../RUNTIME_IMPLEMENTATION_STATUS.md). The original E12 “design-only” statement below records the historical authorization boundary at that time; it is not the current coding policy. Formal M3/Phase 2 acceptance and U01/U02/U04/U05 remain separate.

## 1. Context and decision drivers

Qaryati needs one versioned REST backend for village identity, names and geographic context; multiple historical population observations; historical, cultural, economic and public-facility information; claim-level source attribution; scoped access and independent assessment; important-change audit; and a useful external provider. These capabilities are backed by [26 functional requirements](../../requirements/FUNCTIONAL_REQUIREMENTS.md) and [15 use cases](../../analysis/USE_CASES.md). It is not a municipal service platform or a required frontend.

The assignment permits **Spring Boot (Java), Express.js or NestJS (Node.js), Django REST Framework or FastAPI (Python)** (CON-001), and requires relational persistence, an ORM with some justified native SQL, `/api/v1`, authentication/authorization, Docker, at least one external API and at least three ADRs. Framework selection must be justified by **maintainability, security, testability, scalability and development efficiency**.

The team has expressed a JavaScript preference in the project discussion. **This was originally a preference; the Project Owner subsequently selected NestJS + TypeScript as the technical direction in E13.** Time to a working, testable university backend and clear parallel team ownership are important. The conceptual domain model is not a physical table inventory, and policy decisions D01–D16 must not be diluted by technical convenience.

## 2. E13-accepted technical direction; detailed design for review

**E13 selects a modular monolith in a single NestJS + TypeScript Node.js backend as the technical design direction**, organized by business capability and internal layers. Deploy the HTTP API as one application initially; keep module interfaces explicit and keep persistence and external services behind application-owned ports.

- **Architectural style:** modular monolith with layers inside modules (HTTP/interface → application/use cases → domain rules; infrastructure implements declared ports).
- **HTTP contract:** REST with base path `/api/v1`; contract-first resource/DTO/error design. HTTP handlers do not implement policy or database transactions themselves.
- **Persistence:** E13 separately selects PostgreSQL + TypeORM direction in ADR-002. This ADR does **not** approve exact table schema, indexes, migrations or version pins; those remain under detailed design review. CON-003 still requires ORM use and appropriate selected native SQL.
- **Security:** design central authenticated-principal resolution and authorization-policy interfaces, but enforce permissions in each protected use case. Scope by operation, information type and object/village context; default deny.
- **External API:** one replaceable outbound adapter and timeout/failure boundary; provider and rate/retry/cache rules remain a later reviewed decision.
- **Deployment:** at E13, one API container and a relational database were planned for a later phase; this design ADR itself did not authorize deployment. E17-A2 later enabled assignment-aligned implementation, and local Docker Compose now exists. Production deployment remains unverified.

**Historical E13/E12 boundary:** E13 accepted the architecture/framework direction only; at that time it did not authorize scaffolding or deployment. Later E17-A2 authorized assignment-aligned implementation. This ADR still does not establish production readiness, operational grants or full M3 PASS.

## 3. Alternatives evaluated

| Alternative | Strengths | Risks/trade-offs for Qaryati | Disposition |
|---|---|---|---|
| **A — NestJS + TypeScript modular monolith** | Built-in modules and dependency injection, TypeScript contracts, clear test seams, aligned with stated JavaScript preference; one deployment and straightforward cross-module transactions | Framework conventions/decorators have an initial learning cost; module boundaries need discipline to avoid tightly coupled services | **Recommended** for team decision |
| **B — Express.js + TypeScript modular monolith** | Minimal framework, flexible routing and middleware, smaller initial conceptual surface | Team must design consistent dependency injection, validation, guards, module conventions and error handling; divergence across contributors becomes more likely | Viable fallback if NestJS proficiency is low |
| **C — Django REST Framework / FastAPI (Python)** | Mature Python ecosystem; DRF has extensive API tools, FastAPI has typed validation patterns | Different language from expressed team preference; training/coordination cost during the project deadline | Not recommended for current team preference, but permitted |
| **D — Spring Boot (Java)** | Established DI, security and persistence ecosystem | Language/tooling switch from stated preference; higher initial onboarding risk for this team | Permitted but not preferred |
| **E — Microservices with NestJS** | Independent scaling and deployment boundaries if clearly required later | Introduces network authorization, deployment, data consistency and cross-service failure overhead before a demonstrated need; makes small-team integration harder | **Reject for the initial system**, reconsider only on measured need |

Trade-offs are engineering judgments; they are not benchmark results. No framework is declared universally safer or faster. Security depends on validated design, configuration and tests.

## 4. Candidate modular boundaries

The following names are **logical ownership boundaries**, not a command to create one table or physical service per domain concept.

| Module / boundary | Business responsibilities | Public contract toward other modules |
|---|---|---|
| **Village & Geography** | Stable village identity, typed name uses, administrative affiliation and geographic relationships; village discovery and context validation | Resolve village identity/context and eligible query criteria; never merge solely by name (D01/D02/D07) |
| **Population** | Population observations, competing evidence, historical precision, corrections and revision decisions | Observation read/write use cases with D03/D08 validation, including incomplete/competing observations |
| **Historical & Community Knowledge** | Historical overviews/events, naming origin, landmarks/heritage, economic characteristics and selected facilities | Village-relevant claim operations; D16 evidence requirements for important new/materially revised historical claims |
| **Sources & Provenance** | Reusable source identity, claim-specific citation evidence and permitted citation projections | Source/citation port usable by Population and Knowledge without sharing their internal repositories (D04/D10) |
| **Identity, Access & Classification** | Trusted principal context, scoped policy decisions, human-authorized grant boundary and eligible public-field policy | Explicit authorization and projection-policy interfaces, with D09/D14/D15 default-deny semantics |
| **Verification & Audit** | Independent assessment of identified claim meaning/version and trusted important-change evidence; restricted retirement/inspection semantics | Assessment and audit ports; no direct public audit disclosure, no same-principal self-verification (D09/D11) |
| **External Integration** | Replaceable third-party adapter, normalized proposals, timeout/rate-limit/retry/failure handling | Adapters return candidate data, **never** automatically verified, admitted, attributed or published |

**Boundary rule:** A module must not access another module's database repository directly. Prefer explicit exported application interfaces or domain events whose consistency semantics are designed. Keep one transaction for an admitted important change **and its required audit evidence**, even if application orchestration crosses logical modules. Do not claim independent distributed transactions.

The above decomposition is intentionally provisional. Final sharing boundaries, exact source/citation ownership and object-reference mechanics belong to the component design and ADR-002. The conceptual `InformationTarget` is a reference role, **not** a mandatory universal superclass/table.

### Layer/dependency sketch (proposed)

```mermaid
flowchart TB
    Client[API clients] --> Http[REST /api/v1 controllers and DTOs]
    Http --> App[Application use cases]
    App --> Domain[Domain policies and invariants]
    App --> Ports[Repository / identity / citation / provider ports]
    Infra[Database and provider adapters] -.implements.-> Ports
    App --> Audit[Atomic audit / assessment policy port]
```

Within each capability module, application services orchestrate allowed operations; the domain layer does not depend on NestJS decorators, HTTP models or TypeORM entities. The sketch is a **design proposal**, not a deployed topology.

## 5. Non-negotiable behavior from Phase 2

- **D01/D02:** stable village identity independent of names, required identifiable creation context/current-common name; duplicate text is not identity.
- **D03/D08:** nonnegative exact integer population counts, accurate period precision, bounded incomplete cases, independent same-year observations, no silent winner and no accidental exact resubmission duplication.
- **D09:** scoped, default-deny access; self-verification prohibited for authors and material editors even when several responsibilities are held.
- **D11/D14:** important content changes require trustworthy actor/time/target/context and restricted evidence; grant approval and delegated execution are separate, with no automatic privileged grant.
- **D15:** apply classification/eligibility **before** public search/filter/sort/pagination and serialization; protected, unclassified and retired data are not publicly returned.
- **D16:** newly admitted or materially revised important non-population history requires adequate traceable origin; it does not change the D08 population exceptions.

Use the existing [policy decisions](../../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md) and [37 PA / 56 PM test specifications](../../analysis/domain/STEP_2_3_POLICY_ACCEPTANCE_CASES.md) as the source of truth. This ADR does not create new product roles, grant workflows, publication queues or mandatory frontend features.

## 6. Quality and verification plan

| Driver | Planned verification (no tests executed here) |
|---|---|
| Maintainability | Review module dependency graph for forbidden direct repository imports/cycles; keep source interfaces stable across teams |
| Security | HTTP and use-case tests for default deny, per-village/type scopes, no self-verification, protected-field non-disclosure and failed approvals |
| Testability | Unit-test domain policies without NestJS or database; integration-test transaction boundaries with a real relational DB; HTTP contract tests |
| Scalability / efficiency | Index/selectivity review and query plans in ADR-002; PERF-01 now has local synthetic k6 read-heavy and authenticated-write evidence with mixed results. Production-scale load and capacity evidence remain unverified; see the runtime status. |
| Development speed | One deployable backend, repeatable Docker startup only after implementation authorization, one reviewed PR per capability slice |
| External reliability | Substitute provider tests for timeout, rate limit, retry and unusable payload; no external provider call inside data write transaction |

Do not infer exact throughput, latency, cache TTL, deployment platform, token protocol or source provider before separate review.

## 7. Risks and follow-up decisions

- **NestJS learning curve / cross-module coupling:** agree module exports and code-review boundaries; avoid circular imports and shared mutable entities.
- **Database consistency:** design versioned claims, optimistic concurrency and atomic audit in ADR-002; choose actual ORM/transaction API only after comparison.
- **Access control:** define a single policy contract and security configuration in ADR-003; keep operations blocked unless U01 delegation and U02 classification are evidenced.
- **Publication/rights:** U04 source-rights work remains unresolved. Design only with synthetic fixtures and do not commit to importing external content.
- **Governance:** [Phase 2 formal Exit is NOT READY/FAIL](../../analysis/PHASE_2_EXIT_REVIEW.md), while E12 allows **only Phase 3 design documentation**. Full Exit closure, actual reviewer decisions and distinct implementation authorization remain required before application work.

## 8. Confirmed owner selections and remaining detailed-review questions

**E13 records the owner's actual Modular Monolith + NestJS/TypeScript direction selection**. Remaining technical design and human-review questions include:

1. **E13 selected Modular Monolith.** Confirm its exact module contracts, import boundaries and future review/test ownership.
2. **E13 selected NestJS + TypeScript.** Choose pinned versions and a practical team onboarding/test plan before implementation.
3. Are the proposed module boundaries and layered dependency rule acceptable for the component design, without prematurely selecting physical schemas?
4. Are the unresolved source, classification, operational grant and implementation gates acknowledged?

**Direction accepted by E13:** ADR-002 and ADR-003 now likewise record direction-only acceptance. The component/ERD/API/security *details* still require final M3 review. **No code is authorized by these ADR decisions alone.**

## 9. References

Project sources:
- [Requirements](../../requirements/FUNCTIONAL_REQUIREMENTS.md), [quality attributes](../../requirements/NON_FUNCTIONAL_REQUIREMENTS.md), [technical constraints](../../requirements/CONSTRAINTS.md)
- [Domain policies](../../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md), [Phase 2 Exit](../../analysis/PHASE_2_EXIT_REVIEW.md), [restricted E12 authorization](../../planning/PHASE_3_DESIGN_AUTHORIZATION.md)

Technology documentation consulted (capability references, **not** benchmark evidence):
- [NestJS modules, providers and testing](https://docs.nestjs.com/fundamentals)
- [Express routing and middleware](https://expressjs.com/en/guide/using-middleware/)
- [TypeORM features / transaction and migration support](https://typeorm.io/docs/getting-started/)
- [TypeORM PostgreSQL driver](https://typeorm.io/docs/drivers/postgres/)
