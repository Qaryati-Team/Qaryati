# M3 — Detailed Contract Conformance and Human Review Specification

- **Status:** **TECHNICAL DIRECTIONS ACCEPTED UNDER E13; DETAILED CONTRACT REVIEW PENDING**. This is a review specification, **not** final M3 PASS or implementation authorization.
- **Prepared:** November 8, 2026
- **Authority:** [E13 owner design choices](../planning/PHASE_3_M3_OWNER_TECHNICAL_APPROVAL_E13.md) within the [E12 design-only boundary](../planning/PHASE_3_DESIGN_AUTHORIZATION.md).
- **Canonical obligations:** [D01–D16 / 56-cell matrix](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md), [37 PA / 56 PM cases](../analysis/domain/STEP_2_3_POLICY_ACCEPTANCE_CASES.md).
- **Contracts reviewed:** [ADR-001](adr/ADR-001-BACKEND-ARCHITECTURE-AND-FRAMEWORK.md), [ADR-002](adr/ADR-002-PERSISTENCE-AND-TRANSACTIONS.md), [ERD](DATABASE_ERD_AND_DATA_INTEGRITY.md), [ADR-003](adr/ADR-003-AUTHENTICATION-AUTHORIZATION-AND-AUDIT.md), [REST contract](api/REST_API_CONTRACT.md), [OpenAPI proposal](api/openapi-proposal.json) and [F02–F05 refinements](M3_CONTRACT_INTEGRITY_REFINEMENT.md).
- **Actual reviewer/owner signoffs:** **UNASSIGNED / NOT RECORDED**. No executed app tests, migrations, real identity accounts, external provider calls or approved public-field releases.

## 1. Review decision boundary

E13 explicitly selected **Modular Monolith, NestJS/TypeScript, PostgreSQL/TypeORM, opaque bearer credentials with revocable server-side sessions, append-only citation evidence, typed audit-target references, API-Dog, k6, and future single-API-plus-DB Docker**. The external provider choice **alone** is deferred. The **identity provisioning protocol, complete FK mapping, schema, exact API contract, U02 field rules and numeric performance targets were not approved**.

This specification supplies precise **reviewable candidate rules** and falsifiable future test oracles. It does not change adopted D01–D16 or create operational grants. Human reviewers can **ACCEPT DETAILS / REQUEST CHANGES / DEFER WITH OWNER AND CHECKPOINT** for each section. Nothing here is automatically accepted by a merged documentation PR.

## 2. F02 — Citation and claim-version invariants

Candidate model: each independently identified `PopulationObservation` or `KnowledgeClaim` retains a *meaning revision head* (`revision_no`) and separately an *evidence head* (`evidence_version`). Both are nonnegative monotonic counters with distinct semantics. Claim/revision rows are never overwritten.

| ID | Candidate rule requiring human confirmation | Expected future oracle |
|---|---|---|
| **CV-01** | An initial observation/claim and each allowed initial citation event commit atomically; zero citations means evidence head 0 when domain admission permits, otherwise sequential event numbers 1..N | D08 incomplete exception supported, D16 important new/material history without adequate source rejected; no half-admitted source event |
| **CV-02** | Each added citation event binds one exact `population_revision_id` or `knowledge_revision_id`, one source and locator/context, trusted actor/time, and subject-wide `evidence_version` | Prior revisions and evidence-as-of version remain interpretable; new evidence never mutates old meaning |
| **CV-03** | POST citation requires both `expectedRevision` and `expectedEvidenceVersion`, evaluated against *current* heads inside one transaction | First writer may succeed; stale competitor receives safe 409, no orphan event or audit |
| **CV-04** | On successful evidence append, advance only the evidence head, record a protected D11 audit and commit together; content meaning revision remains unchanged | Audit failure rolls back evidence + head; an evidence event is not itself independent verification or publication |
| **CV-05** | On material claim meaning change, create a new immutable revision and preserve old source history. Whether source associations are reasserted for new meaning must be explicit; old citations never automatically satisfy D16 on materially new meaning | New important history with inadequate traceable origin rejected; old verified meaning not inherited |
| **CV-06** | A `VerificationAssessment` binds exact meaning revision and a considered evidence snapshot/version, without granting future updates verification by inheritance | Same-principal author/material-editor rejected under D09; later evidence does not silently rewrite assessment |
| **CV-07** | Exact duplicate/retry behavior is semantic and scoped, not keyed only on village+year+population count; if no stable idempotency guarantee is selected, document 409 vs equivalence response precisely | Competing/corroborating same-year independent reports remain distinct, exact unchanged retry need not create a new one |

**Candidate relational integrity:** each evidence stream has `UNIQUE(subject_id, evidence_version)`, FK to the **exact** content revision and source, protected append-only event ID, and transactional optimistic compare-and-swap for the subject head. The `subject_id` in the uniqueness rule stands for the applicable population observation **or** knowledge claim, not a universal physical content table. Do not reuse a sequence in a way that collides across separate revision types. Decide whether an evidence-version snapshot is directly stored on the assessment and how multiple initial source events are numbered before final ERD signoff.

**Proposed data-flow diagram (no running service):**

```mermaid
sequenceDiagram
    participant W as Scoped contributor
    participant U as Application use case
    participant DB as Relational transaction
    W->>U: CitationAttach(expectedRevision, expectedEvidenceVersion)
    U->>U: Trusted principal + W object/type scope
    U->>DB: Begin; check current revision and evidence head
    alt Heads match and source is eligible
      U->>DB: Append immutable citation evidence event
      U->>DB: Advance evidence head and append protected audit
      DB-->>U: Atomic commit
      U-->>W: 201 EvidenceEventReceipt
    else Stale, out of scope, source invalid, or audit fails
      DB-->>U: No committed partial state
      U-->>W: Safe 4xx / failure as applicable
    end
```

## 3. F03 — Typed audit-target coverage and no-cascade integrity

E13 selected **typed audit-target references** as direction, not a finalized 23-table schema. A single audit event should have exactly one **primary supported target** with an actual typed FK or an explicitly reviewed equivalent association strategy. Additional affected objects can be represented via protected context or distinct audit events, not a falsely FK-protected generic ID. The target set below is a **review checklist**, not final DDL.

| Important change class | Proposed primary typed target candidate | Required review |
|---|---|---|
| Village identity/name/administrative or geographic context | `village` (including changed name/relationship identifiers in immutable protected context) | Every admitted change has a valid existing village target; no source/geography record leaked |
| Population admission and material correction | `population_revision` (or observation on initial admission, if accepted) | Exact committed revision FK, no village/year uniqueness or destructive cascade |
| Historical/community knowledge admission or revision | `knowledge_revision` (or claim on initial admission if accepted) | D16 source admission, exact revision and village context preserved |
| Citation-only source supplementation | `population_citation` or `knowledge_citation` evidence event | Event FK exists at commit; protected audit and event advance atomically |
| Source attribution/metadata change | `information_source` or specific citation event, as appropriate | Actual source FK, private contacts protected and no invented source-rights signoff |
| Independent verification assessment | `verification_assessment` | Typed target points to exact assessment/revision; no self-verification |
| Retirement | Typed `village`, `population_observation` or `knowledge_claim` subject per accepted lifecycle model | Preserve older revisions, citations and audit; T_C remains blocked under U01 |
| Privileged grant approval/execution or field-classification decision (if operations ever exist) | `grant_approval`, `grant_execution`, `field_classification_decision` | No synthetic record counts as U01/U02 authorization; approve relevant audit trigger/authority separately |

**FK and transaction checks for reviewer:** exactly one target type for an event, every typed target actually exists, no polymorphic FK claim, RESTRICT/no-cascade retention for protected evidence, no detached audit when a write fails, no false success when audit creation fails, and a clear policy for an important change affecting multiple domain records. Human review must decide whether initial admission targets the newly inserted revision or its owning aggregate and whether some operations require more than one audit event.

## 4. F04 — E13-selected bearer-session trust contract

**Chosen direction:** opaque bearer access credential resolved to a **revocable server-side session** and a trusted principal. **Still unselected:** actual principal enrollment/provisioning, who can issue/reset credentials, session expiry/rotation, persistent session storage, recovery, abuse limits, exact identity provider and security runtime configuration. No public login or registration feature is implicitly required.

| Step | Proposed gate | Failure behavior to test in an authorized future runtime |
|---|---|---|
| **AUTH-01** | Validate structurally usable bearer proof over TLS, never from query string or client actor headers | Missing/invalid/expired/revoked token -> safe 401, no privileged call |
| **AUTH-02** | Look up protected server-side token digest/session; require active principal and valid revocation/expiry state | Revoked session or disabled principal denied immediately under agreed consistency rule |
| **AUTH-03** | Server resolves principal identity and effective grants, **not** claims supplied in a request body or unsigned header | Forged role, actor, village scope or verification decision has no effect |
| **AUTH-04** | PolicyDecision checks D09 operation/type/object/village/evidence/field scope, with U01 D14 governance for S/T_C/G | No actual U01 grant -> protected action denied, including to role-named maintainers |
| **AUTH-05** | Apply D09 author/material-editor independence and D15 per-field/per-record projection at use-case/query boundaries | Self V denied; R results exclude U02-unapproved fields before filters/count/page |
| **AUTH-06** | Use a trustable clock/actor to append D11 audit in the same DB transaction as accepted important mutation | No user-controlled audit actor/time, no data without audit |
| **AUTH-07** | Return safe Problem errors/metadata; never log credentials, private contacts or protected grants | No token, source private details, grant existence or SQL constraint leak |

The E13 selection supports OpenAPI HTTP bearer **transport description**, but the `ProposedBearer` security scheme remains a **documentation placeholder** until the issuing principal/session mechanism and tested authorization mappings are reviewed. Do not expose a fictitious OAuth/OIDC token URL or mandatory registration endpoint.

## 5. F05 — API visibility, error and cursor semantics

**Candidate contract separation:** OpenAPI read DTOs represent **future U02-approved public projections only**; ordinary public GET and search must never expose internal `evidenceVersion`, private IDs, grants, protected citation contacts or audit data merely because a generic schema contains those properties. To avoid ambiguous reuse, choose distinct **Public** and **AuthenticatedWriteReceipt** schemas before final API signoff. Write receipts need scoped authentication and may include concurrency heads that are not public.

| Contract check | Testable design expectation |
|---|---|
| **API-01** | Public GET response shape is a field-level positive allowlist (not a universal entity serializer); all real data unavailable until actual U02 and applicable U04 eligibility |
| **API-02** | Protected create/correct routes validate `expectedRevision` and trusted scope and return appropriate 201/200 or 409 on stale/equivalent changes; no false global uniqueness for population |
| **API-03** | Citation-only POST requires both expected heads and uses 201 `EvidenceEventReceipt` for new append; no 204 for new event and no automatic verification |
| **API-04** | GET statuses are limited to relevant 200/400/404/429/500 as appropriate; mutations add applicable 401/403/409/422, preserving privacy-sensitive non-disclosure |
| **API-05** | Cursor includes query/sort, approved policy/scope and stable tie-breaker; invalid or stale cursor fails safely without leaking protected count or existence |
| **API-06** | Multi-village claim nested route checks actual claim-village association and object scope; another village's protected context is not returned |
| **API-07** | Owner-selected **API-Dog** imports final reviewed OpenAPI contract in an authorized stage; lint/import status is **NOT EXECUTED** here |
| **API-08** | External provider unavailable/429/timeout is handled in a selected host, but no 502/503 is advertised on unrelated routes; provider selection and U04 rights remain blocked |
| **API-09 (NEW PROPOSAL)** | Scoped contributor with exact *Maintain Source Attribution W* on the target may read only `revision` and `evidenceVersion` at the optional `.../citation-state` host; no private source contacts/actor/audit content, and cache must not store response | 
| **API-10 (NEW PROPOSAL)** | Anonymous consumer, out-of-village Contributor, V-only Verifier or S/G-only Maintainer cannot read the protected citation-state head by profile alone; use privacy-safe 401/403/404 without existence leakage |

**Concrete proposed contract refinement:** [OpenAPI](api/openapi-proposal.json) preserves the prior public-vs-writer schema split: `PopulationView` and `KnowledgeView` never include `evidenceVersion`; authorized write receipts do. This design now additionally proposes **two OPTIONAL authenticated GET citation-state helpers**, one for population and one for knowledge, for an existing UC-008 `Maintain Source Attribution` W use case. They return only `CitationHeadView` (`revision`, `evidenceVersion`), require exact operation/type/village/object scope, and return neither private source citations nor G-protected audit evidence. This is an explicit contract option for safely recovering a lost/stale writer receipt, **not** a newly adopted product permission, approved credential mechanism or public field classification. E13's bearer transport direction is selected; actual provisioning remains pending.

### F05 option decision required before final M3 signoff

**Accept the proposed protected W-scoped citation-state read** (two optional GETs, not new matrix rows), **request changes**, or **reject and specify an equally safe concurrency-head recovery mechanism**. Reviewer must verify no extension of W beyond the canonical operation/type/village/object scope, no public `evidenceVersion`, no G/audit inspection leakage and no unapproved provider/source rights. The two new contracts are **design candidates**, not accepted APIs or implementation authorization.

## 6. Reviewer disposition sheet — no invented approvals

| Finding / area | Direction accepted by owner | Detailed design currently | Real reviewer / date / evidence |
|---|---|---|---|
| M3-F01 architecture/stack | **E13 ACCEPTED** | ADR-001/002/003 direction approved; versions and physical implementation pending | **UNASSIGNED / NOT REVIEWED** |
| M3-F02 citation history/concurrency | **E13 ACCEPTED** | CV-01–07 proposal; finalize snapshot/head and retry semantics | **UNASSIGNED / NOT REVIEWED** |
| M3-F03 audit typed targets | **E13 ACCEPTED** | Typed target matrix; final FK coverage/retirement semantics pending | **UNASSIGNED / NOT REVIEWED** |
| M3-F04 auth | **E13 ACCEPTED** | Opaque revocable-session direction; provisioning and exact lifecycle pending | **UNASSIGNED / NOT REVIEWED** |
| M3-F05 REST/API | **E13 ACCEPTED** | Public-vs-writer receipt schema split **drafted**; two optional guarded citation-head read hosts **proposed**, not signed off; U02 fields, cursor and final contract review pending | **UNASSIGNED / NOT REVIEWED** |
| M3-F06 provider/tools | **API-Dog + k6 E13 SELECTED; provider choice deferred** | Real rights U04, host choice and provider-specific settings unapproved | **UNASSIGNED / NOT REVIEWED** |

**Required human outcome:** reviewer records the exact document revision, unresolved questions, permitted deferrals, risks and own identity/date; Project Owner separately records the **final M3 verdict** after review. A PR merge is publication of this plan, not a reviewer signature or final design acceptance.

## 7. Hard implementation blockers unchanged

U01 real authority/delegation/recipient, U02 field-by-field public classifications, U04 source rights or formally evidenced bounded deferral, U05 independent human review, formal Phase 2 Exit **NOT READY / FAIL**, and distinct Phase 4/5 authorization all remain open. E12/E13 allow **design documents only**. Do not create backend scaffolding, DTO classes, migration SQL/files, Docker Compose, executable tests or real provider imports under this artifact.

### References

- [M3 review and signoff ledger](../planning/PHASE_3_M3_DESIGN_REVIEW.md)
- [Owner E13 technical direction record](../planning/PHASE_3_M3_OWNER_TECHNICAL_APPROVAL_E13.md)
- [Phase 2 Exit review](../analysis/PHASE_2_EXIT_REVIEW.md)
- [Focused design integrity amendments](M3_CONTRACT_INTEGRITY_REFINEMENT.md)
