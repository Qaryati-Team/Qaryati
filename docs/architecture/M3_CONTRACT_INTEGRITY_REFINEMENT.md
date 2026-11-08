# M3 — Focused Contract-Integrity Refinement (F02–F05)

- **Status:** **E13 ACCEPTED — TECHNICAL DIRECTION ONLY (November 8, 2026)** for append-only citation evidence, typed audit references, opaque revocable-session direction and focused REST amendments. Exact implementation contracts, tests and final M3 signoff remain pending.
- **Reviewed:** November 7, 2026.
- **Basis:** [M3 engineering assessment](../planning/PHASE_3_M3_ENGINEERING_ASSESSMENT.md), [owner decision slate](../planning/PHASE_3_M3_OWNER_DECISION_SLATE.md), [ADR-002](adr/ADR-002-PERSISTENCE-AND-TRANSACTIONS.md), [ERD](DATABASE_ERD_AND_DATA_INTEGRITY.md), [REST contract](api/REST_API_CONTRACT.md), [OpenAPI proposal](api/openapi-proposal.json), [ADR-003](adr/ADR-003-AUTHENTICATION-AUTHORIZATION-AND-AUDIT.md).
- **Gate:** [E12](../planning/PHASE_3_DESIGN_AUTHORIZATION.md) authorizes design documentation **only**; [Phase 2 Exit](../analysis/PHASE_2_EXIT_REVIEW.md) remains NOT READY / FAIL. U01, U02, U04 and U05 are still unresolved. The owner now selected the **technical direction in E13**, but the addendum does **not** approve final physical schema, runtime, release or code.

## 1. F02 — Immutable claim meaning and supplemental source evidence

**E13-accepted design direction (not final physical implementation):** Keep population and knowledge `revision` rows immutable and keep source citations as **append-only, versioned evidence events** related to an exact subject and revision. This separates *meaning revision* from *evidence history* without inventing a new product workflow.

- On initial claim admission, persist any admitted citation evidence and its provenance under the accepted revision in the **same** transaction. D08 permits specifically incomplete population cases; D16 still rejects an important new/material historical assertion without adequate traceable origin at admission.
- Additional supporting citations do **not** retroactively change the meaning or overwrite the original evidence set. Each new event records its source reference, locator/context, `subject_revision_id`, server-trusted actor/time, reason and monotonically increasing **evidenceVersion** for that observation/claim.
- The proposed citation request supplies **both** `expectedRevision` (still-current meaning) and `expectedEvidenceVersion` (evidence-head compare-and-swap); the latter begins at zero where there are no previous evidence events. Concurrent same-head attachments cannot both silently succeed; exact retries can return an existing event only if identity/equivalence has been established.
- Use an exclusive **database transaction-scoped manager** to validate current target, actor W scope, source attribution, U04 rights if real data, insert evidence event, increment evidence head and append mandatory D11 audit. A stale revision/evidence version returns a safe `409`; a failed audit/event insert rolls back all work.
- Citation-only additions are **non-material to claim meaning** by default, but do **not** turn an inadequate D16 historical claim into a valid originally admitted important claim, change verification outcome, publish content or provide legal rights. If evidence materially changes the assertion, require the ordinary content revision contract instead.
- A verifier's assessment remains anchored to the **meaning revision** and its considered evidence snapshot; supplemental evidence does not automatically verify, invalidate or extend an assessment. For any future reassessment, the application must read the current approved evidence state and check D09 independence. The precise `assessedEvidenceVersion` snapshot field is a **proposed** integrity enhancement for review.
- Historical provenance is queryable as-of evidence version/time internally (subject to G/privacy restrictions); public citation projections still require U02/U04. Retention and deletion are not inferred.

**Candidate storage impact (not migrations):** The existing `population_citation` and `knowledge_citation` tables can hold immutable append-only events with unique event identity, typed revision FKs, source FK, locator, evidence sequence, trusted actor/time and reason. Their parent observation/claim may track an `evidence_version` head independent of `revision_no`. This is an amendment to the candidate 22-table decomposition, **not** necessarily an extra table. Select precise uniqueness/indexes after model review, and never impose a global village-year population uniqueness constraint.

**Candidate HTTP impact:** The two existing citation POST paths remain **optional candidate hosts**, with a refined `CitationAttach` containing `expectedRevision`, `expectedEvidenceVersion`, `citation` and `changeReason`. A newly appended event proposes `201 Created` with `EvidenceEventReceipt` (event ID, subject revision and resulting evidence version), rather than the former 204 with no receipt. This makes concurrency and evidence attribution observable without exposing private source contacts. Actual actor and audit timestamps come from trusted backend context, not request fields.

## 2. F03 — Audit subject reference integrity

**E13-accepted design direction (not final physical implementation):** For supported domain subject types, use a **typed audit-target association** with actual FKs from protected audit events to the correct subject table, plus server-trusted immutable context. The conceptual InformationTarget remains a reference role; it does **not** force a universal content supertable.

- A candidate `change_audit_event_target` association references `change_audit_event` and **exactly one** typed target FK (e.g., village, population revision, knowledge revision, source, verification assessment, **population/knowledge citation evidence events**, or other explicitly supported important change subject). Each type must have an applicable column/association definition before it can be audited under that type.
- Validate the typed target and relevant revision in the same transaction as the important change and audit append; prohibit missing targets and misleading cross-type IDs; use protected RESTRICT/no-cascade historical retention.
- The event retains trusted `actor_id`, time, action, target kind, explanation and stable target context. A separate association may add another row/table to the *candidate* physical ERD; the table count is **no longer claimed as finalized**. The specific set of typed targets and exact FK nullability must be reviewed against all important operations, including name/geography/source, verification and retirement.
- If a generic immutable context is ultimately selected instead, it must be explicitly justified and tested for referential consistency. Do not claim the generic pair `target_kind/target_id` is database-FK safe.

## 3. F04 — Authentication trust and authorization boundary

**E13-accepted technical direction, with provisioning unresolved:** A trusted principal resolver and **opaque bearer + revocable server-side session** for an API-oriented university backend, selected by the Project Owner under E13. Managed OIDC remains an evaluated alternative, not the selected direction.

- Future enrollment/provisioning is **controlled**, with no mandatory public self-registration. The owner/team must choose actual credential issuance and proof validation, session expiry/revocation, abuse controls, transport, secrets and recovery before any API/security acceptance.
- A recognized principal has **zero W/V/S/T_C/G permissions by default**. Each protected use case applies D09 exact operation/type/target scope. D14 privileged grant approval is independent human authorization and delegated S execution; **U01 appointments/evidence are absent**.
- The OpenAPI `ProposedBearer` security scheme remains explicitly **placeholder**; no JWT, OIDC issuer, token endpoint, login route, active server or grant is represented as chosen.
- Future test cases: missing/expired/revoked proof, role-spoofed headers, cross-village mutation, same-principal independent assessment, stale grant, and T_C/G denial without actual U01 evidence.

## 4. F05 — REST/OpenAPI consistency choices

- A list GET must not advertise unrelated semantic write-conflict statuses; define route-specific error sets. Typical list GET: 200/400/429/500; eligible detail GET: 200/400/404/429/500; nested list GET may also need 404 for unknown parent. Protected writes may add 401/403/404/409/422/429/500 as applicable.
- Proposed citation POST: 201 plus `EvidenceEventReceipt` on a newly created evidence event, with `409` for stale `expectedRevision` or `expectedEvidenceVersion`. **No** unconditional 204 silent success for new events.
- Public read schemas and IDs remain **conditional U02 projections**. Pagination uses a stable ordering/tie-breaker, query/scope-bound opaque cursors and before-query D15 eligibility. Invalid cursor → safe validation failure (400 or 422, explicitly decided later), never protected existence details.
- No standalone `/enrichment` or `/conflict-resolutions` is introduced. An external provider may be called only from a permitted host and only after applicable rights.
- Multi-village knowledge claim association stays a candidate internal model; the route's village scoping must validate the claim belongs to that village and must not disclose other villages' protected contexts.
- 429 is a candidate public/API rate-limit response, distinct from external-provider 429; do not add 502/503 to every route unless that specific host can surface a provider dependency failure.
- Actual API-Dog import, security authentication details, accepted OpenAPI lint and future executable contract tests remain separate requirements.

## 5. Formal decision status

| Finding | Current technical action | Still needed for closure |
|---|---|---|
| F02 | **E13 accepted append-only evidence-event direction**; evidence head and 201 receipt documented | Final ORM/ERD/API and concurrency/test details still need independent review |
| F03 | **E13 accepted typed audit-reference direction** | Verify exact target association/FKs across all important kinds and preserve audit history |
| F04 | **E13 selected opaque bearer + revocable sessions**; OpenAPI placeholder retained | Actual credential provisioning/lifecycle, security configs and API acceptance still pending |
| F05 | **E13 accepted focused API-refinement direction** | Final route semantics, API-Dog review and later tests still pending |

**Final M3 remains NOT ACCEPTED / REVIEW REQUIRED** despite E13 owner direction acceptance, until real independent technical reviewers and final detailed contract approval are recorded. U01/U02/U04/U05, full Phase 2 Exit and separate implementation authorization remain open. No code, migrations, Docker infrastructure, credentials, privileges, publication or real-source operations are authorized by this proposal.
