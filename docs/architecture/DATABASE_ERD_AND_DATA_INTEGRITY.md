# Phase 3 — Proposed Relational ERD and Data Integrity Design

- **Status:** The full ERD remains a design proposal; a partial PostgreSQL/TypeORM schema and explicit migrations are implemented for Identity, Village, Audit and Population.
- **E13 approved technical direction (November 8, 2026):** PostgreSQL + TypeORM, **append-only citation evidence and typed audit target FKs**. The current runtime has a partial implemented schema; the full proposed table definitions, cross-module FK coverage and complete migration set remain under review; [E13](../planning/PHASE_3_M3_OWNER_TECHNICAL_APPROVAL_E13.md).
- **Date:** November 6, 2026
- **Historical scope:** E12 originally restricted Phase 3 to design documentation. Later E17-A2 and subsequent task decisions enabled assignment-aligned implementation; this ERD remains a full-schema proposal.
- **Implemented technology direction:** PostgreSQL + TypeORM, as accepted at technical-direction level in ADR-002 and used by the current runtime.
- **Inputs:** [Component architecture](COMPONENT_AND_MODULE_ARCHITECTURE.md), [ADR-002](adr/ADR-002-PERSISTENCE-AND-TRANSACTIONS.md), [conceptual concepts](../analysis/domain/DOMAIN_MODEL.md), [relationships](../analysis/domain/DOMAIN_RELATIONSHIPS.md), [D01–D16](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md), [field inventory](../analysis/domain/FIELD_CLASSIFICATION_INVENTORY.md), [PA/PM specifications](../analysis/domain/STEP_2_3_POLICY_ACCEPTANCE_CASES.md).

## 1. Design interpretation and non-decisions

This proposed physical decomposition is **not** a one-to-one conversion of conceptual DC-001–DC-014. Table names, keys and cardinalities below are **database design candidates**, not new domain policy. The conceptual `InformationTarget`/VR-001 is a target **reference role**, not a universal content table. Source citation to a claim revision is not the same thing as a source being trustworthy, verified or public. No municipality workflows or frontend are added.

Possible physical grouping:

1. **Village/Geography:** village, village_name, village_name_role, place_reference, village_affiliation, geographic_relationship, village_coordinate.
2. **Population & Historical:** population_observation, population_revision, knowledge_claim, knowledge_claim_village, knowledge_revision.
3. **Provenance:** information_source, source_private_contact, population_citation, knowledge_citation.
4. **Security/Evidence:** principal, verification_assessment, change_audit_event, grant_approval, grant_execution, field_classification_decision.

All names and optional columns can change during review. No public ID exposure, CRS/coordinate precision, exact reference-period wire shape, user identity provider, grant recipient, provider, ORM or rights approval is selected here.

## 2. ERD — village, geography and population

```mermaid
erDiagram
    VILLAGE ||--o{ VILLAGE_NAME : has
    VILLAGE_NAME ||--o{ VILLAGE_NAME_ROLE : classified_as
    VILLAGE ||--o{ VILLAGE_AFFILIATION : associated_with
    PLACE_REFERENCE ||--o{ VILLAGE_AFFILIATION : affiliation_place
    VILLAGE ||--o{ GEOGRAPHIC_RELATIONSHIP : origin
    PLACE_REFERENCE ||--o{ GEOGRAPHIC_RELATIONSHIP : target
    VILLAGE ||--o{ VILLAGE_COORDINATE : described_by
    VILLAGE ||--o{ POPULATION_OBSERVATION : has_reports
    POPULATION_OBSERVATION ||--|{ POPULATION_REVISION : versions
```

**Village validity is an admission transaction rule:** at least one current/common name use and a distinguishing identity context are required (D01/D02/S23-F02), without forcing exactly one current name or requiring English, coordinates or a source. The diagram's optional name association describes an intermediate persistence state; **an admitted village must pass the stronger admission rule** before commit.

**Population:** zero or more observations per village; each admitted observation has at least one revision. Crucially, **the same village, same year and even same count may yield multiple independently evidenced observations**. No forced winner or unique `(village_id, reference_year)` constraint.

## 3. ERD — knowledge, claim-level citations and sources

```mermaid
erDiagram
    VILLAGE ||--o{ KNOWLEDGE_CLAIM_VILLAGE : relevant_to
    KNOWLEDGE_CLAIM ||--|{ KNOWLEDGE_CLAIM_VILLAGE : scoped_to
    KNOWLEDGE_CLAIM ||--|{ KNOWLEDGE_REVISION : has_versions
    KNOWLEDGE_REVISION ||--o{ KNOWLEDGE_CITATION : has_evidence
    INFORMATION_SOURCE ||--o{ KNOWLEDGE_CITATION : supports
    POPULATION_REVISION ||--o{ POPULATION_CITATION : has_evidence
    INFORMATION_SOURCE ||--o{ POPULATION_CITATION : supports
    INFORMATION_SOURCE ||--o{ SOURCE_PRIVATE_CONTACT : private_contacts
```

A knowledge claim can be relevant to several villages (historical event, heritage, landmark or facility). **This join table is a reviewed candidate**, not a claim that the domain requires globally shared catalog entries. A claim-level citation points to the exact **revision** and carries source locator/use context; the same source may support several revisions or other claims. No mandatory source count is implied for ordinary descriptive fields, and D08 accepts certain incomplete population observations with unknown source.

## 4. ERD — authority, assessments and audit

```mermaid
erDiagram
    PRINCIPAL ||--o{ VERIFICATION_ASSESSMENT : performs
    POPULATION_REVISION o|--o{ VERIFICATION_ASSESSMENT : possible_target
    KNOWLEDGE_REVISION o|--o{ VERIFICATION_ASSESSMENT : possible_target
    PRINCIPAL ||--o{ CHANGE_AUDIT_EVENT : trusted_actor
    CHANGE_AUDIT_EVENT ||--|| CHANGE_AUDIT_EVENT_TARGET : identifies
    VILLAGE o|--o{ CHANGE_AUDIT_EVENT_TARGET : optional_village_target
    POPULATION_REVISION o|--o{ CHANGE_AUDIT_EVENT_TARGET : optional_population_target
    KNOWLEDGE_REVISION o|--o{ CHANGE_AUDIT_EVENT_TARGET : optional_knowledge_target
    INFORMATION_SOURCE o|--o{ CHANGE_AUDIT_EVENT_TARGET : optional_source_target
    POPULATION_CITATION o|--o{ CHANGE_AUDIT_EVENT_TARGET : optional_population_evidence_event
    KNOWLEDGE_CITATION o|--o{ CHANGE_AUDIT_EVENT_TARGET : optional_knowledge_evidence_event
    PRINCIPAL ||--o{ GRANT_APPROVAL : proposed_approver
    GRANT_APPROVAL ||--o{ GRANT_EXECUTION : executed_under
    PRINCIPAL ||--o{ GRANT_EXECUTION : proposed_executor
    PRINCIPAL ||--o{ FIELD_CLASSIFICATION_DECISION : decision_maker
```

**Assessment target:** only one of `population_revision_id` or `knowledge_revision_id` may be present in a proposed assessment row. The other is NULL; the ERD uses two optional links because each assessment must have **exactly one** typed target. Future assessment of other content types needs an explicit design extension, not a magically enforced polymorphic FK. D09 independence is verified using the full relevant authored/materially edited history, not a `verifier_id != last_editor_id` shortcut.

**Audit target (M3-F03 refinement, PROPOSED):** Prefer a protected `change_audit_event_target` typed association with exactly one supported target FK per audit event, an explicit mutually exclusive target constraint and same-transaction target validation. The diagram shows **only examples**; name/geography/source/assessment/retirement and grant-related important changes must receive explicit typed coverage and human review before adoption. Preserve server-trusted immutable target context and deny cascade deletion of required audit/source history. An open-ended `(target_kind, target_id)` pair **alone has no database FK** and is not the recommended default. See [focused M3 refinements](M3_CONTRACT_INTEGRITY_REFINEMENT.md).

**All U01 grants are hypothetical**; there are no appointed actual approvers/executors/recipients. The two grant tables illustrate D14 separation, not an authorization to issue or use privileges. Classification decisions likewise remain unapproved under U02.

**Focused M3-F02/F03 design refinement (PROPOSED, November 7):** [review the append-only citation evidence and typed audit-target proposal](M3_CONTRACT_INTEGRITY_REFINEMENT.md). The original 22-table candidate is amended with an optional typed audit-target association (23 candidate tables if chosen); the final schema and target types remain under human review. Citation event revisions are **evidence history**, not mutable claim-meaning revisions.

## 5. Candidate table catalog — primary/foreign fields

| Table | Key and proposed essential fields | Integrity and confidentiality notes |
|---|---|---|
| `village` | `id UUID PK`, `identity_context TEXT NOT NULL`, created actor/time, status/lifecycle | Stable technical key; **no global name uniqueness**; public identifier is a separate U02 decision; identity context cannot be fabricated |
| `village_name` | `id UUID PK`, `village_id FK`, `name_text`, language/script optional, temporal/uncertainty context | A name *use* belongs to one village; multiple uses/periods per text and across villages; no exactly-one-current-name constraint |
| `village_name_role` | `(name_use_id FK, role_code)` candidate composite PK | Multiple roles per name (current/common, English, historical, alternative, transliterated); unknown language/date remains allowed |
| `place_reference` | `id UUID PK`, place label/type and optional non-Qaryati external key | A city/nearby place need not be a managed village; no external identity guaranteed |
| `village_affiliation` | `id UUID PK`, `village_id FK`, `place_reference_id FK`, contextual period/basis | Separate administrative relationship from physical proximity; optional/multiple |
| `geographic_relationship` | `id UUID PK`, `origin_village_id FK`, `target_place_reference_id FK`, relation kind/context | Do not infer inverse/symmetric relationship, fabricated distance or global referential village status |
| `village_coordinate` | `id UUID PK`, `village_id FK`, coordinate representation/CRS/precision/status | Optional, rights/sensitivity controlled; choose numeric precision, projection and actual CRS **later**, no assumption of WGS84 for all data |
| `population_observation` | `id UUID PK`, `village_id FK`, `created_by_principal_id FK`, creation time | Independent report identity, **no village/year uniqueness**; no village `current_population` overwrite |
| `population_revision` | `id UUID PK`, `observation_id FK`, `revision_no`, `population_count NUMERIC NOT NULL`, reference period/precision/status, `changed_by_principal_id FK`, materiality, created time | `UNIQUE(observation_id, revision_no)`; exact integer `count >= 0` with row-local CHECK; retain previous versions; D08 cross-row sufficiency in application |
| `knowledge_claim` | `id UUID PK`, claim kind (event, origin, heritage, landmark, economy, facility, overview...), initial author FK, lifecycle | Important vs ordinary meaning judged by D10/D16; no mandatory shared catalog and no destructive retirement |
| `knowledge_claim_village` | `(knowledge_claim_id FK, village_id FK)` candidate PK, contextual relevance | One or more village contexts on **admitted** claims; application enforces presence transactionally |
| `knowledge_revision` | `id UUID PK`, `claim_id FK`, `revision_no`, claim meaning/context, `changed_by_principal_id FK`, materiality, created time | `UNIQUE(claim_id, revision_no)`; retain original+material editors for self-verification test; D16 applies to important new/material revision |
| `information_source` | `id UUID PK`, available title/issuer/date/URL/origin descriptors, uncertainty/rights-review references | No automatic trust, clearance, publication, globally public source metadata or standalone CRUD requirement |
| `source_private_contact` | `id UUID PK`, `source_id FK`, restricted contact details | **Protected** in all public projections; separate protection scope |
| `population_citation` | `event_id UUID PK`, `population_revision_id FK`, `source_id FK`, locator/context, per-observation `evidence_version`, trusted actor/time, reason | **Proposed append-only citation evidence event** tied to exact meaning revision; parent observation evidence head advances independently of content revision; multiple sources allowed and D08 incomplete remains valid |
| `knowledge_citation` | `event_id UUID PK`, `knowledge_revision_id FK`, `source_id FK`, locator/context, per-claim `evidence_version`, trusted actor/time, reason | **Proposed append-only citation evidence event**; preserve evidence as-of each revision and D16 initial important-source adequacy; no automatic verification |
| `principal` | `id UUID PK`, external identity subject/reference, minimal protected state | No token/password scheme selected, principal account fields non-public; recognized identity grants nothing |
| `verification_assessment` | `id UUID PK`, verifier FK, one typed revision FK, outcome/context/time | CHECK exactly one revision FK; verify current meaning, actual scope and all relevant authors/material editors; a revision does not inherit old assessment |
| `change_audit_event` | `id UUID PK`, trusted actor FK, server time/action/reason and protected immutable target context | Protected append-only evidence, same transaction as important change; never public by default, no cascading erase |
| `change_audit_event_target` (candidate) | `event_id UNIQUE FK`, exactly one typed target FK (village/population revision/knowledge revision/source or separately specified important type) | **PROPOSED** FK integrity alternative to unsafe generic target ID, review completeness for all D11 important changes and no-cascade retention |
| `grant_approval` | `id UUID PK`, approver FK, intended recipient FK, operation/type/object/evidence/field scope, decision/evidence/period | **U01 not appointed**; approval/issuer evidence must be actual before any privileged grant |
| `grant_execution` | `id UUID PK`, `grant_approval_id FK`, executor FK, recipient/scope snapshot, time/evidence | Only within separately delegated S authority and matching exact approval; deny self-approved or enlarged assignments |
| `field_classification_decision` | `id UUID PK`, field group, classification/allowed projection, authority/reviewer FK, evidence/scope/date | **U02 sign-off pending**; absent decision means **non-public**; retirement still a separate visibility condition |

All identifiers/columns are candidate storage details. No real people, grants, rights approvals, field approvals, provider outputs or sources are added by this document.

## 6. Core relationships and domain consistency

**Identity (D01/D02):** a Village is not merged by its displayed name. A new Village must enter with a suitable current/common name role and contextual disambiguation in the **same** admission transaction. A composite global name constraint would be wrong. English translation and historical date can remain unknown.

**Population (D03/D08):** a count is a **non-negative integer**, including zero; no fractional, missing or negative count. `NUMERIC` with CHECK `count = trunc(count)` preserves exact values without arbitrary maximum; serialize as decimal **string** across the JavaScript boundary. Known reference date/unknown source can be accepted **incomplete** when other guards pass; unknown date/traceable source may be accepted incomplete if contextual evidence is sufficient; both unknown reject. Store actual date/period precision and unknown/incomplete status; no invented dates. The source rule requires application evaluation of citation sufficiency, not merely a source ID.

**History/heritage (D16):** important new/materially revised historical meaning is only admitted with sufficiently traceable lawful origin; do not falsely apply D08 exceptions to history, do not force books-only evidence, and do not automatically purge previously accepted claims.

**Provenance (D04/D10):** citations are many-to-many **per revision** with locator/context; **supplemental evidence is proposed as append-only event history** with separate `evidence_version` per observation/claim and unchanged immutable content meaning. Source contacts remain Protected. Provenance is not a verification result. The source metadata/public citation projection is subject to U02/U04 approvals.

**Verification (D09):** a principal with a scoped Verifier grant cannot verify their own authored or materially modified information, even if holding multiple responsibilities. Evaluate the actual revision plus relevant history; store a version-specific assessment rather than a claim-level always-true `verified` flag.

**Retirement and audit (D11/D14/D15):** a lifecycle withdrawal hides ordinary public presentation but preserves necessary versions, citations and audit evidence. Retirement requires separate valid T_C; protected audit viewing requires G, neither of which exists operationally yet. Field sensitivity and retirement are distinct axes. Important changes and audit evidence commit atomically; no simple delete/cascade mechanism.

## 7. Proposed full-schema SQL constraints (examples; current runtime has a partial migration set)

```sql
-- Illustration of safe row-local count validation, not executable migration.
CHECK (population_count >= 0 AND population_count = trunc(population_count))

-- Version uniqueness, not village-year uniqueness.
UNIQUE (observation_id, revision_no)
UNIQUE (claim_id, revision_no)

-- If one combined assessment table is approved:
CHECK (
  (population_revision_id IS NOT NULL AND knowledge_revision_id IS NULL)
  OR
  (population_revision_id IS NULL AND knowledge_revision_id IS NOT NULL)
)
```

Cross-table rules **cannot** be guaranteed by a simple row-local CHECK: at-least-one-current-name, rights clearance, adequate D16 evidence, same-principal history, current-review scope and audit atomicity. Implement them through explicit application orchestration plus real relational transactions, or separately justify tested DB triggers if necessary. Store and test the actual accepted invariants, not arbitrary numeric/date thresholds.

## 8. Concurrency, transaction and integrity scenarios

| Scenario | Proposed strategy and expected outcome |
|---|---|
| Two reports: same village/year, different source/value | Both can be admitted as distinct observations and shown as competing evidence when eligible; no unique village/year constraint or auto-winner |
| Exact unchanged resubmission | Semantic equivalence / optional idempotency key suppresses unnecessary new report; new evidence/meaning is not suppressed |
| Concurrent correction of one observation | Require expected revision/version and serialized update or row lock; stale writer receives explicit conflict, never overwrites prior revision |
| New claim with missing important source | D16 rejects new/material claim admission; no audit or content mutation claimed successful |
| Accepted important write but audit insert fails | Entire transaction rollback, not content-committed/audit-missing partial success |
| Material edit and verifier racing | Assessment targets an exact revision and compares current version/history at commit; stale verification denied or remains attached only to old version |
| Source record later marked restricted | Never widen public source fields; preserve citation traceability internally and recompute public projection by U02/U04 policy |
| Two concurrent citation-only attachments to current meaning | Both supply `expectedRevision` and `expectedEvidenceVersion`; at most one succeeds for the same evidence head; surviving event receives server-trusted actor/time, citation source, and atomic D11 audit; stale request gets safe 409 |
| Audit typed target not found or wrong target kind | Reject and roll back the entire important change; never commit detached protected audit evidence |
| Retirement | Tombstone/visibility status excludes public results and search counts without cascading source/claim/audit deletion |
| External provider failure | No provider call during write transaction; normalize candidate separately, do not import or publish without U04 rights evidence |

**Write sequence:** authenticate + authorize; perform input/source eligibility checks; start one transaction; check expected revision; persist revisions/citations; append mandatory audit; commit. All persistence adapters in one operation must share the **transaction-scoped manager**, even across module boundaries. The provider and slow remote calls are outside the transaction.

## 9. Indexing and privacy-aware queries

- Name discovery: review a case/diacritic-aware normalized search key **without unique global names**; indexing strategy depends on approved multilingual query semantics. Do not infer that coordinates or unknown fields are public.
- Population: candidate composite `(village_id, reference_year, observation_id)` and `(observation_id, revision_no DESC)` for complete historical retrieval; unknown period needs separate branch. Avoid unique village/year.
- Knowledge: `(claim_id, revision_no DESC)` and indexed relevance join from village. If knowledge is linked to multiple villages, do not use one village's rights to expose restricted content from another context.
- Source: indexing on source FK in both citation tables, without making private contacts joinable by ordinary public queries.
- Audit and verification: subject/version/time indexes accessible **only** under authorized paths; the existence/count of protected evidence must not leak.
- Public reading: apply approved **record-level and field-level eligibility before search, sort, filter, aggregate/count, cursor pagination and serialization**. Filtering after pagination can leak protected rows through counts, page gaps, sort keys and existence checks. U02 approvals are pending, so no automatic public projection can be claimed from this proposed schema.

Proposed native SQL for later CON-003: a **parameterized** PostgreSQL window function (or `DISTINCT ON`) to fetch the latest revision **per observation**, preserving multiple same-year observations. The index/query-plan must be reviewed against a **synthetic** workload; performance has not been measured. Do not use such a query to select a single winning observation for the village.

## 10. Unresolved decisions and checkpoints

| Question | Proposed decision owner / follow-up |
|---|---|
| Is PostgreSQL + TypeORM selected? What actual versions? | Team/Project Owner **ADR-002 approval**, then version pinning at implementation authorization |
| Which names, language search key, coordinate CRS/precision and shared-claim representation? | Architecture + data review; no fabricated domain precision or ownership |
| Should audit target be generic context or typed FKs? | Security/persistence review; document integrity trade-off and exact test |
| How is current revision chosen and concurrency enforced? | Database and REST API contract review; expected revision/ETag candidate |
| What authentication and grant storage protocol is chosen? | ADR-003; U01 appointments/evidence absent, no real privileged operations |
| What fields may be public? | U02 named authority and 15-group field-by-field sign-off; until then default non-public |
| What real information sources and rights? | U04 actual rights review or formally bounded approved deferral; no real imports/redistribution before clearance |
| What source-specific statuses/retention rules/exceptional deletion process? | Appropriate human governance review; no arbitrary deletion or rights assumption |
| Which response DTO/validation/error and cursor format? | Step 3.4 REST/OpenAPI contract proposal |

## 11. Exit criteria for the **design review**, not implementation

- [ ] Verify all 14 conceptual domain concepts map to appropriate storage responsibilities without declaring one table per concept.
- [ ] Validate D01/D02 identity and names, D03/D08 multiple observations, D04/D16 claim-scoped source admission, D09 versioned verification, D11 audit and D14/D15 protections.
- [ ] Inspect every proposed one-to-many / many-to-many relationship and its nullable/candidate attributes.
- [ ] Choose/check polymorphic audit FK strategy, verification target integrity and append-only revision/current-version approach.
- [x] PostgreSQL + TypeORM are selected and used in the current runtime; seven migrations are registered for the current Identity/Village/Audit/Population subset.
- [ ] Resolve U01/U02/U04/U05 and formal Phase 2/M3 acceptance. Later implementation authorization does not supply real grants, disclosure approval, or source rights.

## References

- [ADR-002 — Persistence and Transactions](adr/ADR-002-PERSISTENCE-AND-TRANSACTIONS.md)
- [Module architecture](COMPONENT_AND_MODULE_ARCHITECTURE.md)
- [PostgreSQL constraints](https://www.postgresql.org/docs/18/ddl-constraints.html)
- [TypeORM transaction manager](https://typeorm.io/docs/transactions/)
- [Phase 2 Exit ledger](../analysis/PHASE_2_EXIT_REVIEW.md)

