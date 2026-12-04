# Phase 3 Step 3.4 — REST API Design and Contract Review

- Use the [import-ready coursework OpenAPI](openapi-coursework.json) for functioning operations. Its server and operation metadata identify the standard and opt-in coursework compositions.
- The [Phase 3 OpenAPI proposal](openapi-proposal.json) preserves historical design candidates, including unregistered operations and proposed real-data projections.
- E13 selected API-Dog. The import instructions below use the implemented contract and preserve the scope of local tokens. [E13 decision](../../planning/PHASE_3_M3_OWNER_TECHNICAL_APPROVAL_E13.md).

- **Historical authority:** [E12 restricted Phase 3 design authorization](../../planning/PHASE_3_DESIGN_AUTHORIZATION.md), human-merged as PR #10. Later E17-A2 policy enabled assignment-aligned implementation; the remaining security and acceptance gates still apply.
- **Related designs:** [ADR-001/002/003](../adr/ADR-001-BACKEND-ARCHITECTURE-AND-FRAMEWORK.md) record accepted technical directions only; [Component architecture](../COMPONENT_AND_MODULE_ARCHITECTURE.md) and the full [ERD](../DATABASE_ERD_AND_DATA_INTEGRITY.md) remain detailed design documents and do not imply that every logical module is registered.
- **Domain authority and tooling.** CON-004 mandates `/api/v1`. CON-008 requires Apidog or an agreed equivalent. E13 selected Apidog, and the team confirmed import of the implemented contract. [D01–D16](../../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md) · [37 PA + 56 PM cases](../../analysis/domain/STEP_2_3_POLICY_ACCEPTANCE_CASES.md) · [15 UCs](../../analysis/USE_CASES.md) · [Apidog import record](#import-the-implemented-api-into-api-dog).

## 1. Architectural boundary and scope

This proposes REST contracts for the existing seven logical modules: village/geography, population, historical/community knowledge, sources/provenance, identity/access/classification, verification/audit, and external integration. No module or table is mechanically translated to a public endpoint. Controllers coordinate validated use cases through published module interfaces; the actual authorization, provenance and transaction rules remain enforced behind the interface.

**Critical constraints:** U01 actual scope/grant appointments are missing; U02 has no field-level public approval; U04 has no real-source rights clearance or accepted fully evidenced deferral; U05/full Phase 2 Exit remain incomplete. The Village routes use synthetic fixtures for positive verification. Operational G/T_C paths and real-content imports require their separate approval. The isolated coursework host composes a synthetic claim-scoped controlled-retirement participant.

An `R` cell in the canonical permission matrix denotes a potentially eligible public resource. Public list/detail responses require a narrowly approved D15 field-level projection and fail closed without one. Eligible public reads are anonymous. Protected `W/V/S/T_C/G` actions require independently authenticated and properly scoped authority. E13 selected opaque bearer credentials with revocable server-side sessions. The global `AuthenticationGuard` verifies protected requests. The local coursework seed command issues synthetic sessions with separate contributor, verifier, and retirement authorities. Operational identity provisioning and live grants require separate U01 authority.

## 2. Endpoint and permission matrix

Every path begins `/api/v1`. The table retains the Phase 3 operation map. The implemented contract below identifies the active subset and its coursework boundaries. Resource scope and applicable field and Source rights remain independent checks.

| Method | Route suffix after /api/v1 | Goal / major guard | Use Case |
|---|---|---|---|
| GET | `/villages` | [Fail-closed list](#22-fail-closed-village-reads). Search, exact name filter, ordering and pagination are available in the synthetic coursework demo. | UC-001 |
| POST | `/villages` | **IMPLEMENTED** ([§2.1](#21-implemented-post-apiv1villages)): `W` creation scope; D01/D02 identifiable context + name; D11 audit | UC-004 |
| GET | `/villages/{villageId}` | [Fail-closed detail](#22-fail-closed-village-reads) by opaque Village ID | UC-002 |
| PATCH | `/villages/{villageId}` | [Protected update](#23-protected-village-updates) with exact Village W, expected revision and atomic D11 audit | UC-005 |
| POST | `/villages/candidate-lookup` | **IMPLEMENTED — OPT-IN PROVIDER** ([§2.4](#24-implemented-bounded-village-candidate-lookup)): authenticated Create Village W; public-place-only query; unverified Nominatim suggestions; no persistence | UC-009 |
| GET | `/villages/{villageId}/population-observations` | [Authenticated coursework history](#25-authenticated-coursework-population-history). Real-data disclosure remains gated. | UC-003 |
| POST | `/villages/{villageId}/population-observations` | `W`; D08 admission and duplicate/evidence rule; atomic audit | UC-006/012 |
| GET | `/villages/{villageId}/population-observations/{observationId}` | Public-eligible single observation and permitted citations | UC-003 |
| POST | `/villages/{villageId}/population-observations/{observationId}/revisions` | `W`; expected revision; append correction; preserve prior evidence | UC-006 |
| GET | `/villages/{villageId}/knowledge-claims` | Eligible events, history, heritage, economy and facilities | UC-002/007 |
| POST | `/villages/{villageId}/knowledge-claims` | `W`; server applies D10 importance/D16 historical origin | UC-007/008 |
| GET | `/villages/{villageId}/knowledge-claims/{claimId}` | Eligible historical claim, no automatic publication from a citation | UC-002 |
| POST | `/villages/{villageId}/knowledge-claims/{claimId}/revisions` | `W`; expected revision; D16 material historical change | UC-007 |
| POST | `/villages/{villageId}/population-observations/{observationId}/citations` | `W`; candidate evidence attachment with revision/concurrency guard | UC-008 |
| POST | `/villages/{villageId}/knowledge-claims/{claimId}/citations` | `W`; citation context and D16 evidence, no automatic verification | UC-008 |
| GET | `/villages/{villageId}/population-observations/{observationId}/citation-state` | **PROPOSED auxiliary UC-008 W read**: current meaning revision + evidence head, exact Maintain Source Attribution W scope, no G audit/source data | UC-008 (scoped W host) |
| GET | `/villages/{villageId}/knowledge-claims/{claimId}/citation-state` | **PROPOSED auxiliary UC-008 W read**: current meaning revision + evidence head, exact claim/village/type W scope, no protected evidence inspection | UC-008 (scoped W host) |
| POST | `/assessments` | `V` + exact target/revision + D09 no self-verification | UC-011 |
| POST | `/retirements` | **BLOCKED U01:** Contributor + separately approved `T_C`, D11 audit | UC-013 |

The two citation-attachment routes remain **optional candidate hosts** rather than mandatory separate use cases. **M3-F02/F05 refinement (PROPOSED):** an attachment appends an immutable source-evidence event tied to the current content revision. It requires **both** `expectedRevision` and `expectedEvidenceVersion`, commits trusted actor/time and D11 protected audit atomically, and returns **201 Created** with an `EvidenceEventReceipt`. It does not mutate the claim's meaning or automatically re-verify/publish it. Stale meaning/evidence heads produce 409, with no successful partial write. The candidate details and alternate new-revision model still require actual owner/team approval; see [focused M3 contract refinement](../M3_CONTRACT_INTEGRITY_REFINEMENT.md).

No standalone `/conflict-resolutions` or `/enrichment` route: UC-012 conflict/incompleteness stays inside authorized writes and UC-009 external enrichment stays inside a selected host operation. The bounded external lookup is now implemented through OpenStreetMap Nominatim behind an opt-in provider. It returns unverified suggestions only and never persists or publishes them. U04 still governs any future source import, redistribution or public reuse. No public registration, mandatory `/login`, broad user CRUD or unapproved admin route is implied by UC-010/015.

**Deferred interface candidates (not in the OpenAPI draft):** bounded `G` audit inspection and D14 scoped `S` access assignment could use API endpoints **or** an authorized operational procedure. Neither requires a standalone public API by policy and neither can execute without U01 real evidence. Their actual interface, recipient scopes and auth design belong to ADR-003.

## 2.1 Implemented: `POST /api/v1/villages`

`VillageController` (`src/modules/village/interface/http/`) is a thin adapter over `CreateVillageHandler`. The handler coordinates admission, authorization, persistence and Audit.

### Request

The body is the `VillageCreate` schema, which mirrors the `CreateVillageCommand` application contract:
- `names[]`: `text`, `roles[]` and an optional `context` with `language`, `script` and `temporalContext`;
- `identityContext`: `status` `resolved` with `facts[]`, or `unresolved` with an optional `reason` and optional `facts[]`;
- `geography.administrativeAffiliation`: a `state`, plus `place` when the state is `known` or `not-verified`;
- `geography.proximity`: a `state`, plus `places[]` when the state is `known` or `not-verified`;
- `changeReason`.

### Response

| Status | When |
|---|---|
| `201` | The Village and its `VillageCreated` audit evidence committed together. Body `{ "villageId": "<opaque id>" }` only, with `Cache-Control: no-store`. |
| `400` | The body is malformed (the HTTP DTO validation listed below failed). |
| `401` | The bearer session is missing, unknown, expired or revoked, or several `Authorization` headers were sent. |
| `403` | The application returned `not-authorized`. |
| `409` | The application returned `village-id-conflict`. |
| `422` | The application returned `invalid-village`. |
| `503` | The application returned `unavailable` (persistence, authority or mandatory audit failed, and the transaction rolled back), or authentication was unavailable. |
| `500` | Anything else; the detail is generic. |

All error bodies are `application/problem+json` with `type`, `title`, `status` and `detail`, which is the `ProblemResponse` schema. The richer proposed `Problem` fields `code`, `invalidParams` and `requestId` are **not implemented**.

### Validation split

The HTTP DTOs (class-validator, global `ValidationPipe` with `whitelist` and `forbidNonWhitelisted`) check structure only. They reject with `400`:
- wrong types, unsupported enums and explicit `null`;
- missing required fields;
- arrays where an object is expected;
- unknown properties at any depth;
- fields a state does not allow: a `place` or `places` for `unknown`/`not-applicable`, a missing one for `known`/`not-verified`, and a `reason` on a `resolved` identity.

Domain invariants are not duplicated at the HTTP layer and return `422`:
- blank text;
- empty `names`, `roles`, `facts` or `places`;
- no `current-common` name (D02);
- an unresolved identity (D01).

### Security boundaries

- **Trusted context:** obtained only from the global `AuthenticationGuard`, through `authenticatedRequest(request).context`.
- **Nothing caller-supplied is trusted:** body fields such as `actorId`, `principalId`, `roles`, `permissions`, `scope`, `villageId` or timestamps are rejected as unknown properties. Headers such as `x-role` or `x-actor-id` are ignored.
- **Authorization:** the exact `Create Village Information` / `W` / `Village Information` grant with a trusted creation scope. It is evaluated inside the creation transaction and revalidated at commit (D09 default deny).
- **Order of checks:** authentication and request validation run before the handler. Inside the handler, authorization runs before domain admission. An unauthorized caller therefore never reaches persistence or audit, and gets `403` even for domain-invalid content.
- **Atomic audit:** the Village row and its `VillageCreated` audit commit atomically. A failed or missing audit rolls the transaction back (D11).

### Verification

- `test/village-http.spec.ts`: HTTP tests through the real route, guard, pipe and filter, using synthetic sessions and grants.
- `test/village-http.integration.ts`: the same route against real PostgreSQL, with the real policy, repository and `AuditModule`. It runs in the CI integration job.

### Limits that remain

- **Session provisioning:** there is no session issuance, login or provisioning endpoint. Sessions exist only through out-of-band provisioning, and the tests use synthetic ones. The `ProposedBearer` security scheme documents the bearer verification implemented by `AuthenticationGuard`; it does not imply that issuance or provisioning exists.
- **U01:** real grant appointments are still missing, so only synthetic grants exist.
- **U02 and U04:** unchanged. The receipt exposes only the generated ID.
- The Apidog import covers the implemented coursework contract. [Imported contract](#import-the-implemented-api-into-api-dog).

### 2.2 Fail-closed Village reads

- `GET /api/v1/villages` and `GET /api/v1/villages/{villageId}` use anonymous
  R with `Cache-Control: no-store`. Current composition returns a generic
  `503` for valid requests. The Identity registry reports `Unknown`, and
  there is no authoritative Village record and lifecycle visibility provider.
- A prepared field plan covers the identifier, display name, current/common
  name role predicate and the requested ordering for the list. The
  repository checks approved active record/value pairs and validates the
  exact current/common name against the Village schema in one read-only
  PostgreSQL snapshot.
- The synthetic coursework demo returns only `id` and `displayName`. The list
  returns `{ items, page: { nextCursor, hasMore } }`. A confirmed empty list is
  `200`. Missing and ineligible details share a generic `404`. Errors use
  the implemented `ProblemResponse` shape.
- See the [Village query controls](#4-listfiltersortpagination-contract).
  Both routes reject unsupported parameters with `400`. Detail accepts no
  query parameters. Geographic, identity-context and revision fields remain
  outside this projection.

**Future production activation gate — proposed, not implemented or approved.** A production visibility provider must return one authoritative, coherent decision snapshot covering field classification, each Village record's lifecycle/retirement state, the exact display-name value approved for disclosure, and all applicable source-use/publication rights. Those decisions must be bound to the same logical snapshot as the persisted Village data. A revocation committed before that snapshot is established must exclude the affected record or value; a revocation concurrent with or after snapshot establishment may be observed by the next request, but a response must never mix decisions and Village data from different snapshots. If an authority source cannot participate in the database snapshot, it must provide a versioned decision snapshot and a documented consistency/revalidation contract; missing, stale, contradictory or unverifiable authority must fail closed with the generic unavailable response. The owner must explicitly approve the revocation boundary and any propagation window before activation. The synthetic fixture test demonstrates PostgreSQL repeatable-read behavior only; it does not establish a production classification, lifecycle or source-rights provider, nor cross-system revocation consistency.

The PostgreSQL read suite opts in with `VILLAGE_READ_TEST_ALLOW_SCHEMA=true`
and the standard `DB_*` connection variables for a disposable loopback
`qaryati_village_read_test` database. It requires `qaryati_test_user` with
permission to create an isolated schema and no public schema creation
privilege. The suite skips without opt-in. Run it with
`npm run test:integration -- --runTestsByPath test/village-read.integration.ts`.

### 2.3 Protected Village updates

`PATCH /api/v1/villages/{villageId}` requires a valid bearer session,
`expectedRevision` from 1 to 2,147,483,647, and a nonblank `changeReason`.
Supply at least one semantic section. Omitted sections retain their current
values. When supplying `names`, send the ordered collection with existing
historical or temporally contextualized assertions preserved at their original
ordinals, including text, roles and context. When supplying `identityContext`,
include the existing ordered facts exactly, followed by any additions.
Administrative affiliation can be updated independently. Existing proximity
with supplied places retains its knowledge state and places in their original
order. Additional places may follow that prefix. No independent geographic
relationship collection is written by this endpoint.

The exact `Edit Village / Geography / Economy` W grant for `Village Information`
must match the path Village. Authorization runs inside the update transaction
and is rechecked before commit. An authorized material change returns
`200` with only `villageId` and the new `revision`. A semantic no-op has
the same receipt with the current revision and adds no Audit event.
Both responses use `Cache-Control: no-store`.

Errors use `application/problem+json`. Status `400` covers invalid request
shape or identifier, `401` covers authentication, and `403` covers policy
denial. An authorized missing target is `404`. A stale revision is `409`,
including when the supplied change would otherwise be a no-op. An invalid
resulting snapshot, destructive historical edit, blank reason or missing
semantic section is `422`.
An unavailable persistence, Audit or final authorization dependency
returns a generic `503`. Actor, grants, timestamps, verification,
classification and publication decisions are excluded from the DTO.

**Revision recovery after 409.** The conflict response carries only the
generic problem details. The revision in a successful protected PATCH
receipt is a concurrency token for that Village. It may become stale as soon
as another update commits. The merged public Village list and detail
projections expose neither that token nor history.

After a conflict, stop automatic retries, reconcile the intended change
against an authorized fresh view, and resubmit only with the revision
obtained through a reviewed protected recovery flow. Without that flow there
is no supported automatic discovery after 409 or for a client without a
usable receipt. Review requires an authenticated no-store recovery contract
bound to the exact Village and the applicable per-Village write authority.
Its disclosure, payload, errors and host remain subject to explicit review.
The conflict response, public GET and unclassified history are outside that
boundary. Never guess or increment a stale token or use a no-op as a probe.

**Historical correction boundary.** Ordinary PATCH preserves existing
historical assertions. A separately reviewed correction or retirement workflow
is needed to change or withdraw those assertions. The protected receipt records
concurrency only. See [Village persistence](../../development/VILLAGE_PERSISTENCE.md#historical-meaning-and-important-change-evidence).

This slice provides implementation evidence for Issue #27 using synthetic
sessions and grants. U01/F04 provisioning, U02 public field eligibility,
Phase 2 Exit and final M3 acceptance remain open.

## 2.4 Implemented: bounded Village candidate lookup

`POST /api/v1/villages/candidate-lookup` is registered by `VillageCandidateLookupController`. It requires an authenticated session and the exact Create Village Information / W / Village Information authority. The request must contain a query and `publicPlaceOnly: true`; the server normalizes and bounds the query before the external call.

| Field | Contract |
|---|---|
| Request | `{ "query": "Burqah, Nablus", "publicPlaceOnly": true }` |
| Success | HTTP `200`, provider identity, OpenStreetMap attribution, `verification: "unverified"`, and up to five candidates. The list may be empty. |
| Candidate | Display name and OpenStreetMap object reference; coordinates only when the provider returns valid coordinates. |
| Cache | `Cache-Control: no-store` on the HTTP response. |

| Status | Meaning |
|---|---|
| `200` | Candidate list, possibly empty. |
| `400` | Invalid query or `publicPlaceOnly` is not true. |
| `401` | Missing or invalid bearer session. |
| `403` | Exact Village creation W authority denied. |
| `429` | Local request gate or provider rate limit. |
| `503` | Provider disabled, authorization recheck unavailable, timeout, malformed response or other provider failure. |

`VILLAGE_NOMINATIM_ENABLED` defaults to `false`; `VILLAGE_NOMINATIM_BASE_URL` accepts HTTPS only. The provider enforces a three-second timeout, at most one request start per second, one in-flight request, a ten-minute in-memory cache capped at 128 entries, at most five candidates, and a 64 KiB response limit. It rejects redirects, honors a valid `Retry-After` on provider 429 and does not retry. Automated tests use stubs; the separate single-request live INT-01 demonstration returned HTTP 200 in 494 ms with an empty candidate list.

The route is a contributor aid, not a Village write operation. It does not save coordinates, create a Village, append a Citation, create Audit evidence, verify a candidate or publish external data. Any later import/republication remains subject to U04 and public disclosure to U02/D15. See the [external integration design](../EXTERNAL_API_INTEGRATION_DESIGN.md) and [INT-01 evidence](../INT01_LIVE_INTEGRATION_EVIDENCE.md).
### 2.5 Authenticated coursework Population History

The opt-in coursework Compose demo exposes
`GET /api/v1/villages/{villageId}/population-observations`. Send an existing
synthetic bearer session. The route uses read eligibility and requires no
Population write grant. The standard app leaves the route unregistered.

```http
GET /api/v1/villages/final01-demo-orchard/population-observations
Authorization: Bearer <demo-session>
```

A successful response has an `items` array. Each item contains an exact
decimal-string `populationCount`, a `referencePeriod` with its state and any
known value and precision, and, for the approved fixtures, a
`sourceAttribution: { "title": "Fictional Coursework Population Register" }`.
The fictional records demonstrate year and day precision and appear in
reference-period order. An eligible Village with no observations returns
`200` with an empty array. Internal IDs, revision numbers, Source references,
citation context, and rights evidence are excluded.

Requests accept no query parameters. Errors use `application/problem+json`:
`400` for invalid input, `401` for a missing or invalid session, `404` for a
missing or undisclosable Village, and sanitized `503` when required eligibility
or persisted revision/Source evidence cannot be established. The route uses
`Cache-Control: no-store`.

The demo applies the existing Sources and initial Population Revision migrations
through its explicit migration command. It reads each approved immutable
Revision 1 through its current head and requires the exact persisted synthetic
Source and title. A missing or changed head or Source denies the full result.
Population write, correction, Citation and detail routes remain proposals.
Operational U02 classification and U04 rights remain required for real data.

### 2.6 Coursework Knowledge, exact-revision Citation and lifecycle

These routes are present in the isolated Compose host. Each requires a valid synthetic bearer session. The standard runtime leaves them unregistered.

| Method and path after `/api/v1` | Behavior |
| --- | --- |
| `GET /villages/{villageId}/knowledge-claims` | Returns eligible current claims. Accepts `limit` (1–100, default 20), `cursor` from the previous page, and exact `claimId`. Eligibility and retirement are applied before pagination. |
| `GET /villages/{villageId}/knowledge-claims/{claimId}` | Returns the eligible current claim and approved Source metadata. Missing or retired claims yield 404. The detail route accepts no query controls. |
| `POST /villages/{villageId}/knowledge-claims` | Admits a claim with initial Source evidence and returns 201 with `claimId` and `meaningRevision`. Use the returned ID in follow-up requests. |
| `POST /villages/{villageId}/knowledge-claims/{claimId}/revisions` | Requires the expected meaning revision. Returns the committed successor on 201 and retains earlier revisions and Citations. |
| `POST /villages/{villageId}/knowledge-claims/{claimId}/citations` | Requires the current meaning revision, evidence version, and independent Source Attribution authority. Returns 201 with `eventId`, `subjectRevision`, and `evidenceVersion`. Denied or ineligible protected Source references yield 404. |
| `POST /assessments` | Records an independent assessment against the exact current meaning and evidence. The author and material editors receive 403 even with an otherwise eligible scope. |
| `POST /retirements` | Retires the exact current meaning under controlled authority. Historical revisions and evidence stay stored. The claim is excluded from ordinary Knowledge reads. |

The protected write handlers bind author, verifier or retirement actor to the trusted session. Required Audit participates in the owning transaction, and a required failure rolls it back. Known stale revisions yield 409. Confidential infrastructure failures surface as sanitized 503. See request bodies, receipt schemas, and synthetic examples in the [implemented OpenAPI](openapi-coursework.json).

Population admission/correction HTTP, standalone Source CRUD, generalized public Knowledge publication, external real-data import, and real grant provisioning remain outside these functioning routes.

### Import the implemented API into API-Dog

On December 4, 2026, the Qaryati team reported successful manual workspace verification.

| Item | Verified workspace result |
| --- | --- |
| Project | Qaryati |
| Module | Qaryati Coursework API |
| Endpoints | 14/14 |
| Schemas | 34/34 |
| Source | [`main/docs/architecture/api/openapi-coursework.json`](openapi-coursework.json) |

The workspace check verified imported API documentation. Live requests inside Apidog remain unverified. The separate merged-main Docker smoke and PostgreSQL suites provide runtime evidence. [Merged-main acceptance](../../development/IDENTITY_ACCESS.md#merged-main-acceptance).

To repeat the import and optionally send local requests, use these steps.

1. In the target API-Dog project, open **Settings → Import Data** and choose a local file. Select [`openapi-coursework.json`](openapi-coursework.json) and confirm **OpenAPI/Swagger** as the format.
2. Preview the operations and confirm import. Use `http://127.0.0.1:3300/api/v1` as the coursework environment. The standard local runtime uses port 3000.
3. Start the [local demo](../../development/IDENTITY_ACCESS.md#final-01-local-coursework-demo). In the API-Dog desktop client or local agent, request `GET /health` and `GET /villages`. For protected calls, paste the chosen synthetic session into a private Bearer Token setting. Keep the token out of shared variables and exports.
4. Request `GET /villages/final01-demo-orchard/population-observations` with that session and verify attributed results. Remove the private value after the demonstration.

See the [official local-file import procedure](https://docs.apidog.com/manual-import-633884m0).

## 3. Request and response schemas

The [OpenAPI schema catalog](openapi-proposal.json) is the machine-readable starting point. All field names/types below are **technical candidates**. Real public field eligibility, including the use of external/public village identifiers, requires U02 authority.

| Schema | Proposed fields and validation | Required semantic review |
|---|---|---|
| `VillageCreate` | `identityContext`, typed `names[]`, `changeReason`, optional affiliation/proximity descriptors | D01 avoids name-only merge; D02 requires at least one `current`/`common` role on new Village. English, coordinates and historical dates may be unknown |
| `VillageView` | Opaque `id`, `displayName`, optional approved names/geography, `revision` | Every field conditioned on D15/U02; do not return private identifier, sensitive coordinate, internal actor or protected source |
| `PopulationWrite` | Exact decimal **string** `populationCount`, discriminated `reference` (`year`/`date`/`unknown`), optional `citations[]`, `changeReason` | Count >=0 and integer, zero valid; known date + unknown source accepts **incomplete**; unknown period + sufficient source may accept incomplete; both unknown reject (D08) |
| `PopulationRevisionWrite` | Same meaning + required `expectedRevision` | Stale correction -> conflict; never overwrite prior meaning or merge same-year independent reports |
| `KnowledgeWrite` and `KnowledgeRevisionWrite` | `kind`, `statement`, references, `changeReason`, expected version on revision | Server determines importance, not caller; adequate D16 origin for important new/material historical meaning; material change does not inherit verification |
| `CitationInput` | **Exactly one** of `sourceRef` or `source` descriptor, plus locator/use context | Multiple citations per exact revision; ordinary metadata and U04 rights are independently checked; no source catalog CRUD is required |
| `CitationAttach` | `expectedRevision`, **`expectedEvidenceVersion`**, `citation`, `changeReason` | Proposal: two concurrency guards, exact revision target, append-only evidence history plus D11 audit; source/actor rights and current scope required |
| `EvidenceEventReceipt` | `eventId`, `subjectRevision`, `evidenceVersion`, `recordedAt` | Proposed **protected writer-facing** 201 receipt, not a public disclosure authorization; original content revision does not change |
| `CitationHeadView` | `revision`, `evidenceVersion` | **PROPOSED authenticated Maintain Source Attribution W-only** current concurrency head. Does not reveal source citations/contacts, audit/verification, actor or private field data; HTTP caching disabled under reviewed policy |
| `PopulationWriteReceipt` | `observationId`, `villageId`, `revision`, **`evidenceVersion`**, `result` | **Proposed authenticated W-only** receipt for population admission/correction/unchanged resubmission; a public `PopulationView` excludes evidenceVersion |
| `KnowledgeWriteReceipt` | `claimId`, `villageId`, `revision`, **`evidenceVersion`**, `result` | **Proposed authenticated W-only** receipt for knowledge create/material revision; a public `KnowledgeView` excludes evidenceVersion |
| `AssessmentWrite` | Discriminated target type/ID/village/revision, evidence context and outcome | Actual V scope and independent same-principal history; must be current meaning; no automatic truth/publication |
| `RetirementWrite` | Typed target, `expectedRevision`, `changeReason` | Valid separately authorized T_C only (U01); preserve provenance/audit, hide retired information; no DELETE shortcut |
| `Problem` | `type`, `title`, `status`, `detail`, `code`, optional `requestId`/`invalidParams` | Safe details only; no access scope, private provenance, existence or grant evidence disclosure |

**Precision rule:** Population values are transmitted as canonical decimal strings (example `"1200"`), not JavaScript `number`, to avoid loss of exact integer precision. The JSON Schema regex validates syntactic decimal integers; D08's mixed date/source evidence and retry equivalence require application-level domain validation. No arbitrary population maximum, time boundary, one-observation-per-year uniqueness, or mandatory source field for all records is introduced.

The `CitationInput` source descriptor represents **synthetic design**; an apparently supplied citation does not grant real import rights or automatically make it public, adequate, verified or true.

### Synthetic example: incomplete population admission

**Request body** for a hypothetical authorized `POST /api/v1/villages/{villageId}/population-observations`:

```json
{
  "populationCount": "1200",
  "reference": {"kind": "year", "year": 2000},
  "citations": [],
  "changeReason": "Synthetic historical observation for policy test"
}
```

**Expected domain disposition:** D08 **accept incomplete** when the real actor has valid `W` scope and all applicable guards pass. Unknown source is preserved and the observation is **not** marked verified. A versioned `201 Created` is an API-design proposal, **not** permission to persist this example today. An exact unchanged resubmission can instead return the existing observation as `200 OK`, without creating a duplicate; independently evidenced same-year observations are not deduplicated by year/value.

Change `reference` to `{"kind":"unknown"}` without adequate traceable evidence: **reject under D08** (PA-09). If the period is unknown but a suitable contextual source is provided, conditional incomplete acceptance is possible (PA-08); no fabricated year.

### Synthetic example: important historical claim

```json
{
  "kind": "naming_origin",
  "statement": "Synthetic historical naming explanation for Example Village.",
  "citations": [
    {
      "source": {
        "originType": "archive",
        "originContext": "Synthetic archive record A-1"
      },
      "locator": "synthetic item 3"
    }
  ],
  "changeReason": "Document hypothetical source evidence"
}
```

This is **not real historical content**. D16's adequate-traceable-origin check, object-scope guard, rights review and D15 publication eligibility are still distinct. The presence of a citation object alone does not make the example admissible.

## 4. List/filter/sort/pagination contract

**Implemented Village list controls** are exercised by the local coursework demo. Each value may be supplied once.

| Parameter | Behavior |
| --- | --- |
| `q` | Literal case-insensitive substring of the eligible current/common display name. PostgreSQL lowercasing applies. No wildcards, transliteration or matching historical names. |
| `name` | Exact, case-sensitive eligible display-name filter. If supplied with `q`, both must match. |
| `sort` | `id` ascending (default), `name` ascending or `-name` descending. PostgreSQL `C` collation provides a deterministic order, with ascending ID for equal names. |
| `limit` | Integer from 1 to 100, default 25. |
| `cursor` | Return the previous response's `nextCursor` with the same controls. Omit it on the first request. A malformed cursor or mismatched controls return `400`. |

Both text inputs are trimmed and accept up to 120 characters. For example, the demo accepts this request.
`GET /api/v1/villages?q=orch&name=Demo%20Orchard&sort=name&limit=1`.
A cursor is a position in the filtered eligible list. Each request uses a fresh eligible snapshot, so data or eligibility changes between requests can shift pages. The cursor carries no authorization or record identity. Geographic filters and public disclosure still depend on U02/U04 evidence.

**Additional list controls remain proposals.** The implemented Knowledge collection controls are described above.
- **Other lists:** `limit` (candidate range 1–100), opaque `cursor`; population can optionally filter by known `referenceYear`, knowledge by `kind`. Unknown-year observations are not silently assigned a fabricated year or dropped from unfiltered history.
- **Response:** `{ "items": [...], "page": { "nextCursor": null, "hasMore": false } }`. No unconditional `totalCount`; even the presence and count of protected/retired/unclassified records can be sensitive.
- **Information-flow ordering:** determine caller policy + approved record/field scope **first**; apply the authorized data predicate before query search/filter/sort/count/pagination; then shape the allowed response. Post-pagination redaction is **not** a substitute.
- **Cursor safety for future lists:** bind cursor to query filters, sort, scope and a consistent position/snapshot strategy. Define stable tie-breakers, safe validation and concurrent change behavior before activation.
- **List edge cases:** no matches -> `200` with empty items; unknown village in a nested request -> privacy-preserving 404; invalid controls -> structured 400/422 as reviewed. Empty history is not an error.

No actual response field becomes publishable simply because it appears in the OpenAPI proposal. The coursework host supplies fixture-only eligibility. Operational disclosure requires U02 and applicable Source rights.

## 5. HTTP statuses and common structured error

| HTTP status | Candidate meaning |
|---|---|
| `200 OK` | Eligible read; successful idempotent exact retry may return existing observation |
| `201 Created` | Guarded new village/observation/claim/revision/assessment/retirement resource, or **proposed append-only citation evidence event** |
| `204 No Content` | Reserved for a future agreed no-body operation, **not** the proposed new citation event (which returns 201 receipt) |
| `400 Bad Request` | Invalid JSON, parameters or unsupported query syntax |
| `401 Unauthorized` | Missing/unusable identity proof for a protected operation |
| `403 Forbidden` | Authenticated caller outside allowed operation/type/object/field scope, where disclosing forbidden status is safe |
| `404 Not Found` | Unknown target **or** privacy-preserving concealment of protected target existence under reviewed policy |
| `409 Conflict` | Stale `expectedRevision`, concurrent correction, or documented semantic duplicate/conflict where rejection is appropriate |
| `422 Unprocessable Content` | Domain validation/evidence failure such as negative/fractional count, missing D16 evidence, D08 both-unknown case |
| `429 Too Many Requests` | Candidate throttling/rate-limit decision (actual policy pending) |
| `502/503` | Candidate external-provider dependency failures if surfaced by the selected host operation |
| `500 Internal Server Error` | Unexpected internal failure; no database/query, private scope or protected audit payload leakage |

**Common error model** proposes the Problem Details JSON format with `Content-Type: application/problem+json` (RFC 9457 semantics), augmented by stable machine-readable `code` and optional `invalidParams`/correlation ID. Exact status mapping and which fields are safe per scope require ADR-003 review. For a protected non-existent target, avoid a behavior that reveals record presence or another village's private information.

Example synthetic validation response:

```json
{
  "type": "about:blank",
  "title": "Validation failed",
  "status": 422,
  "detail": "Population value must be a non-negative integer.",
  "code": "POPULATION_INVALID_COUNT",
  "invalidParams": [
    {"name": "populationCount", "reason": "Use a non-negative decimal integer string."}
  ]
}
```

This is a proposed response, **not a live API response or measured test**. Avoid returning stack traces, raw SQL constraints, internal principal IDs, private source contacts or privileged grant/evidence details.

### F05 — Operation-specific responses, cursors and claim scoping (PROPOSED)

- List **GET** paths now document 200/400/429/500 and, for nested village-scoped lists, 404 when a parent cannot be revealed/found; no meaningless write-conflict 409 on simple reads. Detail GET paths document 200/400/404/429/500. Mutation routes retain appropriate 400/401/403/404/409/422/429/500. These response sets remain subject to API acceptance and eventual automated OpenAPI validation.
- **429** means candidate inbound API throttling, not blanket forwarding of a provider's 429. A 502/503 is only appropriate on a specifically chosen host that exposes dependency failure; no such host is silently selected today.
- Cursor must be bound to the approved query, scope, stable tie-breaker and the selected consistency strategy. An invalid cursor has a safe validation failure; a protected item's existence is not disclosed through 403/404 distinctions.
- For a claim associated with several villages, any nested village route validates that the claim belongs to the selected village **and** that the caller is authorized for that exact context. No implication that rights granted for one village expose other village contexts.
- A writer who submits `expectedEvidenceVersion` must obtain it from an **authorized** operation/receipt. Existing `PopulationWriteReceipt`/`KnowledgeWriteReceipt` schemas carry heads after an accepted write, while public `PopulationView`/`KnowledgeView` never expose them. This refinement **proposes two OPTIONAL** authenticated `GET .../citation-state` helpers for a contributor who lost the prior receipt; both require the canonical **Maintain Source Attribution W** operation plus exact type/village/object scope. They return only `revision` and `evidenceVersion` with proposed `Cache-Control: no-store`, and **do not** implement G inspection of protected audit/evidence. No new mandatory domain role, standalone source-catalog workflow or real grant is created.
- **E13 selected opaque bearer + revocable server-side session as the technical direction.** `AuthenticationGuard` verifies bearer sessions for Village POST and PATCH. Actual principal provisioning, a session-issuance interface, credential policy and the security mapping of future operations still undergo detailed review.

The two proposed citation-state GETs require the E13-selected bearer session and the exact D09 **W Maintain Source Attribution** grant. U01/U02/U04 restrictions apply to the protected metadata. Responses must preserve privacy across Village boundaries. Record the team's disposition of these optional hosts before final API approval.

## 6. Authentication, scopes and sensitive operations

**E13 selected opaque bearer + revocable server-side sessions as the authentication direction.** Bearer-session verification is implemented (`AuthenticationGuard`, used by `POST /api/v1/villages`). Actual principal provisioning, any credential-issuance interface, operational session/token lifetimes and real grant provisioning remain **unavailable or unselected** (UC-010/OQ-016; ADR-003). Do not create a public sign-up/login/recovery requirement without a decision.

At minimum, future protected operations will need:

1. A trusted authenticated principal resolved by the selected mechanism.
2. D09 canonical **operation, information-type, village/object** grant validation and default denial, independent of route/controller role labels.
3. D14 independent human approval and separately delegated assignment execution for any privileged `T_C` retirement or `G` protected evidence access; **U01 evidence missing**.
4. D15 **field-level and record-level** eligibility prior to read selection/serialization; **U02 sign-off missing**.
5. D09 author/material-editor independence for version-specific verification, even if the principal holds several responsibilities.
6. D11 trusted actor/time/action/target/reason audit in the same DB transaction as an accepted important write; do not trust `principalId`, `verified` or `grant` values from the request body.
7. D16 adequate source on important newly admitted/materially changed non-population history. D08 population exceptions remain intact.

An otherwise valid authentication credential **grants zero protected permissions** without actual scoped authorizations. On U01-dependent routes no actual privileged execution is permitted.

## 7. Contract verification matrix (future tests, not executed)

| Contract test / condition | Source of truth | Expected outcome |
|---|---|---|
| Same village name, different identities | D01/PA-01–PA-03 | No name-only merge, ambiguous matching rejected or clarified |
| Create without current/common name role | D02/PA-30 | Reject even if English or other name supplied without required role |
| Zero count; negative/fractional/missing count | D08/PA-04/06/10 | Zero valid, other listed invalid values rejected |
| Same-year conflicting and corroborating sources | D03/D08/PA-05/11/12 | Preserve independent reports; no auto-winner, no unnecessary exact duplicate |
| Known year + unknown source; both unknown | D08/PA-07–09 | Conditional accept incomplete versus reject, exactly as adopted |
| Important history with vague vs adequate origin | D16/PA-19/36/37 | New/material inadequately sourced claim rejected, adequate eligible, no old-content purge |
| Self-verification and stale revision | D09/PA-17/18/20 | Deny same principal / stale meaning, maintain version-specific assessment |
| W/V/S/T_C/G matrix outcomes | 56 PM test specs | Scoped guards, no inherited privileges or arbitrary grant escalation |
| Protected/unclassified fields and retirement | D15/PA-15/35 | No disclosure, including through list totals, filters, cursors or source citation fields |
| Audit insert failure, concurrent writes | D11/ADR-002 | Transaction rollback, no last-write-wins or committed unaudited change |
| Invalid query and structured errors | FR-006/025/026 | Stable parameters/error format, no private-data leakage |
| External integration errors | FR-020/NFR-001–005 | Host behavior remains useful/controlled; no rights-blind automatic import |

All cases currently remain **NOT EXECUTED — SPECIFICATION ONLY**, except the `POST /api/v1/villages` HTTP cases recorded in [§2.1](#21-implemented-post-apiv1villages) (D02 creation without a current/common name, D11 audit failure and rollback, and caller-supplied authority). The implementation phase will turn approved contract examples into unit, HTTP/integration and security tests; actual measurements/k6 are later work.

## 8. Open decisions and M3 acceptance questions

- **ADR-001/ADR-002:** approve actual architecture/framework, relational database/ORM and proposed ERD; PR merges alone have not changed their `PROPOSED` status.
- **ADR-003:** approve real authentication strategy, how the API derives trusted principal/grants, protected audit and `T_C` interfaces, review independence and field classification enforcement.
- **Resource contract:** approve opaque IDs, claim kinds, optional citation-attachment routes, a revision representation, public-safe DTOs and whether `POST /assessments` / `POST /retirements` should remain concrete routes or alternative guarded hosts.
- **Data types:** accept exact decimal strings for count, a precise reference period union, version conflict behavior, validation/error semantics and safe cursor format.
- The proposed OpenAPI draft remains a Phase 3 design artifact. The implemented coursework specification has its own Apidog import record. [Implemented import evidence](#import-the-implemented-api-into-api-dog).
- **External provider:** choose a genuinely useful provider, host workflow, rate/retry/fallback design and actual U04 source-rights clearance before use.
- Formal Phase 2 Exit remains **NOT READY/FAIL**. U01/U02/U04/U05 operational evidence and final M3 acceptance are outstanding. The implemented Village operations are listed in section 2.

**Decision gate:** A reviewer checks the proposed operations (all except the implemented `POST /api/v1/villages`) against the adopted UCs/policies, confirms no new mandatory workflow or accidental disclosure, and explicitly accepts or revises the contract. **Do not treat the proposed operations as accepted until the required separate decisions are recorded; implementing them follows the E17-A2 process and the security and U01/U02/U04 constraints above.**

## References

- [Machine-readable proposed OpenAPI contract](openapi-proposal.json)
- [Phase 3 architecture](../COMPONENT_AND_MODULE_ARCHITECTURE.md), [database ERD](../DATABASE_ERD_AND_DATA_INTEGRITY.md)
- [Phase 2 domain policy decisions](../../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md), [acceptance cases](../../analysis/domain/STEP_2_3_POLICY_ACCEPTANCE_CASES.md)
- [Requirements](../../requirements/FUNCTIONAL_REQUIREMENTS.md), [constraints](../../requirements/CONSTRAINTS.md), [15 use cases](../../analysis/USE_CASES.md)
- [Phase 2 formal Exit](../../analysis/PHASE_2_EXIT_REVIEW.md), [E12 limited design authorization](../../planning/PHASE_3_DESIGN_AUTHORIZATION.md)
