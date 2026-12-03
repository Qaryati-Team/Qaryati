# Knowledge classification and course-domain coverage review

Review baseline: `8e5dfddc7c66e442f9383ddd944f70d3bcf6a934`. This is a
documentation-only assessment; Issue [#28](https://github.com/Qaryati-Team/Qaryati/issues/28)
remains open. The course specification itself is not present as a local PDF in
the repository; the reviewed [scope baseline](../requirements/SCOPE_BASELINE.md)
and [functional catalog](../requirements/FUNCTIONAL_REQUIREMENTS.md) trace the
requirements below to the course specification, page 2, sections 4–5. Their
selected examples are not mandatory per-village quotas.

## Requirements-to-implementation matrix

All six rows are **partially supported by generic statements**. A statement can
describe the subject and the stored claim can be linked to a Village, but the
model cannot identify the subject's category for filtering or automatically
distinguish an overview from an event. The protected read/write HTTP adapters
are **unregistered**, with synthetic-only authorities; their existence is not
operational course acceptance or proof that real content has been populated.

| Original requirement                      | Actual representation and retrieval                                                   | Remaining gap                                                                                                                                |
| ----------------------------------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Historical overview, FR-013               | Free-text statement and claim-to-Village link can carry an overview.                  | No overview designation, dedicated overview retrieval, or guarantee every Village has one.                                                   |
| Selected events/timeline, FR-013          | Separate claims can describe events and textual dates.                                | No event discriminator, structured temporal context or chronology filter/order. No exact date or exhaustive timeline is required.            |
| Cultural characteristics/heritage, FR-015 | Generic Village-linked statements can describe documented traditions, crafts or food. | No structured heritage category or category-based retrieval.                                                                                 |
| Applicable landmarks, FR-014              | A statement can identify and describe a place and associate it with a Village.        | No landmark designation or typed identifying/site data; selecting/identifying landmarks from generic claims requires interpretation of text. |
| Agriculture and economy, FR-016           | Statements can describe crops, products, crafts and economic characteristics.         | No classification or category filter for the selected characteristics.                                                                       |
| Selected public facilities, FR-017        | Statements can describe facility identity and relevance to a Village.                 | No facility designation or category filter; no service workflow is required.                                                                 |

The exact acceptance language is in [FR-013–FR-017](../requirements/FUNCTIONAL_REQUIREMENTS.md#fr-013---historical-overview-and-events),
and the distinction between overview and selected events is in
[DC-006](../analysis/domain/DOMAIN_MODEL.md#dc-006--historicalevent). The
requirements call for representation and retrieval, not a mandatory SQL enum,
separate category tables, exact event dates, exhaustive data or a quota of
examples. A reviewed demonstration could meet the representation requirement
with intelligible attributed text; whether unclassified collection output is
adequately usable for the course requires a Project Lead acceptance decision.

## Actual implementation and contract gap

- [`KnowledgeStatement`](../../src/modules/knowledge/domain/knowledge-statement.ts)
  validates nonblank text; [`KnowledgeRevision`](../../src/modules/knowledge/domain/knowledge-revision.ts)
  contains claim ID, positive meaning revision and statement only. The
  [`knowledge_claim`, `knowledge_revision` and `knowledge_claim_village` migration](../../src/modules/knowledge/infrastructure/persistence/knowledge.migration.ts)
  has no content category, event period, landmark or facility field. Revision
  history and associations are immutable.
- [`CreateKnowledgeCommand` and `ReviseKnowledgeCommand`](../../src/modules/knowledge/application/knowledge-admission.ports.ts)
  have no kind or temporal context. The existing
  [`CreateKnowledgeRequest`](../../src/modules/knowledge/interface/http/create-knowledge.request.ts)
  and [`ReviseKnowledgeRequest`](../../src/modules/knowledge/interface/http/revise-knowledge.request.ts)
  do not accept either. The [creation contract tests](../../test/knowledge-create-http-contract.spec.ts)
  explicitly reject `kind` and `category`; this is not an available hidden field.
- The [unregistered read controller](../../src/modules/knowledge/interface/http/knowledge-read.controller.ts)
  accepts only `limit`, `cursor` and `claimId` and projects claim ID, meaning
  revision and permitted statement. The [read adapter](../../src/modules/knowledge/infrastructure/persistence/typeorm-knowledge-read.ts)
  joins the explicit current pointer to the retained revision and Village;
  there is no category or event-time filter. Existing
  [PostgreSQL read tests](../../test/knowledge-read-http.integration.ts)
  cover current-pointer selection and claim/Village filtering, not category
  or chronology coverage. No tests are executed by this review.
- The [OpenAPI proposal](../architecture/api/openapi-proposal.json) proposes a
  required `KnowledgeWrite.kind` and a collection `kind` filter with
  `history_overview`, `event`, `naming_origin`, `landmark`, `heritage`,
  `economy`, `facility` and `other`; `KnowledgeView.kind` is also required.
  This is a **proposal**, not evidence of a merged or accepted runtime taxonomy.
  The draft revision input does not include kind or structured temporal context.
  Proposed UUID formats also differ from the native opaque identifier factories.
- The Village domain's place-reference kinds and proximity fields describe
  geographical identity/relationships; they are not a Knowledge landmark or
  facility classification. Population reference-period types describe
  Population observations; they are not automatically an accepted Knowledge
  event-date contract. See [Village geography](../../src/modules/village/domain/geography.ts),
  [Village schema](../../src/modules/village/infrastructure/persistence/village.migration.ts)
  and [Population reference period](../../src/modules/population/domain/population-context.ts).

## Smallest proposed contract

Recommend, subject to approval, a small **content kind** on the existing
Knowledge claim/revision path so a collection can distinguish and filter the
six course concepts. Start review from the draft's eight labels, including
`other`, rather than inventing separate entity modules, tables or endpoints.
Confirm whether one label is enough for overlapping heritage/economic or
landmark/facility descriptions; do not treat the draft enum as already accepted.
Unknown legacy kind must stay explicitly unknown until supported by reviewed
evidence; never infer it from text, a Citation or a Village name.

For event accounts, retain existing text-only descriptions as valid. If the
team needs an actual ordered timeline, propose an **optional known or unknown
temporal context** with explicit precision; do not fabricate exact dates or
equate an unknown period with not applicable. Whether structured time and an
ordering/filter are necessary is an acceptance choice, not an explicit demand
for mandatory date fields in FR-013. Existing domain analysis expects available
temporal context and explicitly rejects an exact-date requirement.

Content kind answers _what the statement describes_. D15/U02 classification
answers _which record and fields may be disclosed_. An `event` or `facility`
label, a current pointer or an attached Citation grants no read permission or
public eligibility. Category filtering and any projected time must be subject
to the same pre-query authorization, classification, rights and final recheck
as the statement; counts/cursors must not reveal ineligible categories.

## Revision, evidence and compatibility decisions

The storage placement of kind and time is not settled: a claim-level stable
identity is simpler only if category is immutable; revision-level values retain
the historical meaning when a category or event date is corrected. Before
implementation, agree which changes are material, how unknown-to-known and
corrections work, and whether an existing claim can change kind. If either
field changes material meaning, apply existing expected-current CAS, D10/D16
admission, immutable revision retention and typed same-transaction Audit;
do not silently mutate old revision rows. Do not introduce a parallel current
pointer, infer the current revision from MAX, or conflate meaning revisions
with the claim-wide evidence version. See the
[revision writer](../../src/modules/knowledge/infrastructure/knowledge-material-revision-integration.ts)
and [current meaning contract](../../src/modules/knowledge/application/current-meaning.ports.ts).

Existing [typed Citation storage](../../src/modules/sources/infrastructure/persistence/citation-evidence.migration.ts)
binds each Knowledge event to the exact retained revision and preserves an
independent claim-wide head. Preserve old membership and append new evidence
only under the accepted reassertion/authorization contract; kind or time alone
must not transfer or verify Citations. Any migration must preserve retained
revisions, links and Audit and explicitly define old-row compatibility. A
nullable/unknown legacy representation is a candidate, not approved backfill.
Member 4 must confirm whether existing revision and Citation Audit target
semantics cover any accepted change; no new Audit event is assumed here.

## Conflicts and incomplete knowledge

[FR-024](../requirements/FUNCTIONAL_REQUIREMENTS.md#fr-024---conflicting-and-incomplete-information)
requires a team strategy rather than silent overwrite, not a prescribed
reconciliation algorithm. Separate immutable claims and append-only Citation
events can preserve competing statements/sources; guarded revision history
retains prior meaning and rejects stale expected revisions. The
[writer integration tests](../../test/knowledge-material-revision-integration.integration.ts)
include competing source and stale-CAS scenarios. These capabilities do not
identify two claims as contradictory, select truth, expose uncertainty in the
current read DTO, or supply a complete conflict-resolution workflow.

Nonblank statements and important-creation/material-revision admission reject
missing required information; unknown dates can be expressed in text, but no
typed Knowledge uncertainty/date state is stored. The draft `KnowledgeView`
proposes `uncertainty`; it is not evidence that the real protected projection
contains it. Agree which incomplete submissions are rejected and which missing
facts are explicitly representable; do not interpret absence as verified false
or resolve competing sources automatically.

## Decisions, tests and remaining Issue #28 work

1. **Project Lead and Member 3:** decide whether generic tagged text suffices for
   course acceptance, or approve the minimal content kinds, overlap and optional
   temporal representation/filter. Identify any required overview guarantee
   without requiring unavailable real data.
2. **Members 1, 3 and 4:** agree materiality, immutable revision/backward
   compatibility, D16 and Audit consequences before implementing kind/time
   changes. Member 1 separately owns trusted IAM and D15/U02 field/record
   eligibility; Member 3 owns Knowledge/Sources and U04 permitted use; Member 4
   owns typed Audit/assessment. Member 2 owns Village context/integration.
3. If approved, focused tests should cover Village-scoped kind round trips and
   filters, overview versus event, optional unknown/known temporal precision,
   authorization and category non-disclosure, retained old revisions and exact
   Citation membership, stale writes/rollback/Audit, and old-row unknown
   compatibility. Include competing/incomplete cases without inventing a truth
   selector. Run real isolated PostgreSQL and HTTP/security tests when configured.
4. Issue #28 still requires accepted K01–K10/F02/F05 and D16 integration where
   unresolved; reviewed runtime composition and operational U01/U02/U04
   decisions; protected projections and Source rights; atomic real Audit and
   retained history; and executed PostgreSQL/API/security/concurrency evidence.
   Synthetic fixtures and merged unregistered controllers alone do not complete
   these acceptance items. See the [current Issue #28 checklist](https://github.com/Qaryati-Team/Qaryati/issues/28).
