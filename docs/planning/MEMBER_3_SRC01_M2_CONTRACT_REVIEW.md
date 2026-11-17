# SRC-01 M2 — Source Lookup Application Boundary Contract Review

- **Status: PROPOSED — DOCUMENTATION ONLY; explicit technical acceptance pending.**
- Prepared: 2026-11-17.
- Developer: `AmeerSawafta`, Member 3; related [Issue #28](https://github.com/Qaryati-Team/Qaryati/issues/28).
- Branch: `docs/member3-src01-m2-contract-review`.
- Verified baseline: `837784bef02c5025b1a96a7806853b0da4c6cb47`. HEAD, origin/main and live remote main matched before writing; the working tree was clean.
- This draft records recommendations, not an approval by another member or completed human review. No M2 code, tests, endpoints or persistence are delivered.

## 1. Authority and source hierarchy

Apply [AGENTS.md](../../AGENTS.md) and [CONTRIBUTING.md](../../CONTRIBUTING.md), adopted [domain policies](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md), and effective [E17-A2](PHASE_4_STANDING_FEATURE_IMPLEMENTATION_POLICY_E17.md). E17-A2, activated by human-merged [PR #52](https://github.com/Qaryati-Team/Qaryati/pull/52), supersedes the older per-feature coding-permission and mandatory peer-review gates for covered local/synthetic development. This particular task nevertheless requests **documentation only**.

Missing contracts are technical integration work, not a new administrative ban on development. E17-A2 does not finalize H04/H05, create real rights/grants, authorize public disclosure of unknown fields, or mark Phase 2/M3 PASS. Safety-critical contract choices must be recorded with objective test evidence before dependent integrated behavior is merged or operated. No such acceptance or execution is claimed here.

Source documents:

- [SRC-01 implementation plan](MEMBER_3_SRC01_IMPLEMENTATION_PLAN.md), especially M2, H04 and H05. Its pre-E17 authorization wording is historical and superseded for covered development.
- [Source/Citation contract review](MEMBER_3_SOURCE_CITATION_CONTRACT_REVIEW.md), especially SourceRegistry, Q04 and Q06/Q09. Documentation approval does not accept outstanding contracts.
- [Component interfaces](../architecture/COMPONENT_AND_MODULE_ARCHITECTURE.md), [ADR-002](../architecture/adr/ADR-002-PERSISTENCE-AND-TRANSACTIONS.md), [ADR-003](../architecture/adr/ADR-003-AUTHENTICATION-AUTHORIZATION-AND-AUDIT.md), [ERD proposal](../architecture/DATABASE_ERD_AND_DATA_INTEGRITY.md), [REST proposal](../architecture/api/REST_API_CONTRACT.md) and [OpenAPI proposal](../architecture/api/openapi-proposal.json).
- [Member 4 audit handoff](MEMBER_4_AUDIT_FOUNDATION_HANDOFF.md) and [Member 2 plan](MEMBER_2_VILLAGE_POPULATION_IMPLEMENTATION_PLAN.md).

| Authority level         | Meaning preserved by this review                                                                                                                                                   |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Adopted D04/D10         | Reusable source identity, multiple sources per assertion, contextual traceability; no source-is-truth assumption or automatic reliability score                                    |
| Adopted D08/D16         | Population incomplete-source exceptions remain with Member 2; important new/material history requires adequate traceable origin; descriptor validity alone never decides admission |
| Adopted D09/D11/D13/D15 | Scoped default deny, trusted attribution and required atomic audit for important writes, protected/unclassified disclosure restrictions                                            |
| E13 technical direction | Modular Monolith, NestJS/TypeScript and PostgreSQL/TypeORM direction; not finalized domain/application signatures, schema or security contracts                                    |
| M2 choices below        | **PROPOSED** semantic operations, outcomes and allocations; not accepted TypeScript interfaces, DTOs, tables or routes                                                             |

All technical choices below are **PROPOSED** unless explicitly identified as adopted policy. No new product role, permission-matrix row, source-catalog CRUD or publication queue is introduced.

## 2. M2 scope and separation of responsibilities — PROPOSED

M2 defines a framework-independent lookup application boundary, narrow module-owned ports and future synthetic contract tests. It serves Population and Knowledge without duplicating their admission or identity rules.

| Included contract-review concern                  | Explicit boundary                                                                                                         |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Lookup of a supplied source reference             | No hidden insert, descriptor update, citation append, audit append or independent commit                                  |
| Purpose-limited source summary                    | No raw entity/Source serialization or automatic public source catalog                                                     |
| Descriptor resolution decision                    | Read-only candidate determination in M2; actual creation belongs to an explicitly mutating host transaction in later work |
| SourceRepository and EvidenceStore consumer needs | No ORM types, adapters, migrations, DB or application implementation in this task                                         |
| Stable failure outcomes                           | Application semantics only; no new HTTP mapping or endpoint                                                               |

M3 citation writes, M4 persistence, M5 HTTP integration, M6 real-source/publication decisions and HIS-01/POP-01 workflows stay outside this review's implementation scope. EvidenceStore's write responsibilities are described only to prevent accidental authority expansion.

## 3. SourceRegistry lookup contract — PROPOSED

SourceRegistry is an application-facing boundary owned by Sources and Provenance. Domain values describe identity/context; the registry coordinates policy and module-owned reads through Dependency Injection. It must not become a global repository or controller.

| Semantic operation          | Input intent                                                                                                                        | Result and constraints                                                                               |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Lookup existing reference   | Supplied opaque SourceId/reference plus server-derived purpose, target context and trusted audience/principal context as applicable | Permitted immutable source summary, or a bounded failure. No writes or source creation               |
| Resolve supplied descriptor | Structurally valid descriptor plus permitted resolution purpose and content context                                                 | Unique permitted identity, missing candidate, ambiguity or failure; no automatic allocation or merge |
| Project permitted summary   | Resolved source facts plus an effective record/field eligibility decision                                                           | Positive field projection only, independent from claim verification or public permission             |

Recommended flow:

1. Validate reference/descriptor shape at the appropriate boundary, using M1 values only after their dependency is available. Never treat supplied actor/role/rights flags as trusted context.
2. Obtain Member 1's policy decision for the exact purpose/operation, information type and applicable village/object/evidence scope. An opaque source ID alone grants no access.
3. Read through SourceRepository under an approved record/field selection. Do not fetch private contacts merely to discard them later. Where authorization requires resource context, use a bounded internal context read whose result is never serialized, then re-evaluate exact scope.
4. Validate returned identity corresponds to the requested reference. A wrong-ID response is a dependency failure, not permission to substitute a similarly titled source.
5. Return the permitted summary or privacy-safe outcome. No success may reveal fields outside the effective allowlist. Do not log raw descriptors, private locators, actor credentials or hidden candidate IDs.

Public eligible source metadata may be readable without login only after actual U02/U04 and record eligibility permit it; this draft does not require authentication for all public R reads. Protected resolution requires trusted identity and exact scope. Lookup for citation preparation does not itself authorize a later write: the write host must recheck commit-critical conditions.

## 4. SourceRepository and EvidenceStore ports — PROPOSED

Names below refine existing planning responsibilities, not new executable interfaces.

| Port responsibility                         | M2 consumer need                                                                                                                                             | Excluded or later behavior                                                                                                     |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| SourceRepository: read by identity          | Return a source reference and only the requested permitted traceability fields; distinguish storage missing from storage failure internally                  | No cross-module entities, query builders or raw DB errors                                                                      |
| SourceRepository: bounded candidate read    | Only if H04 accepts a descriptor equivalence strategy; apply authorized selection before matching candidates or returning ambiguity                          | No fuzzy auto-merge, unbounded catalog search or hidden candidate-count disclosure                                             |
| SourceRepository: explicit insert           | Declared later consumer need: insert a newly identified source inside the caller's accepted UnitOfWork with required audit                                   | Not called by lookup; no generic save/upsert or independent transaction. Mutating host integration belongs to later milestones |
| EvidenceStore: exact-revision snapshot read | Separate read seam only where a host needs permitted citation context; require typed subject, exact meaning revision and a defined evidence snapshot/version | Ordinary source lookup has no mandatory EvidenceStore dependency. No protected audit/assessment archive access                 |
| EvidenceStore: append immutable evidence    | Future M3 consumer need, coordinated with one accepted head owner and required atomic audit                                                                  | No append method exposed to a lookup-only consumer; H01/H03/H06 remain unresolved                                              |

Recommend separate reader and writer interfaces when implementation is later requested, rather than handing SourceRegistry a broad CRUD/evidence writer. SourceRepository owns source facts, not Population/Knowledge revisions. EvidenceStore owns neither content admission nor independent head assignment. H01 determines the authoritative head writer; M2 must not settle it by placing a mutable head in SourceRepository.

Read outcomes must come from the same defined read consistency context when composing a revision-specific evidence snapshot. Exact snapshot/version semantics are H03 work. Until accepted, M2 can propose a seam but cannot promise historically consistent combined Source/Evidence/Assessment views.

## 5. Source identity reuse and descriptor resolution — PROPOSED

D04 permits one Source to support several claims and several Sources to support one claim. Each Citation preserves its own locator/use context and exact meaning revision. Source identity is distinct from Contributor, source author, citation use and claim truth.

Recommendations for H04 review:

- Prefer explicit resolved SourceId reuse. Resolve reference visibility and relevance rather than inferring permission from possession of an identifier.
- Do not define identity by title alone. Same title can describe different editions/origins; different supplied text can describe the same origin. No trimming, case-folding, URL canonicalization or fuzzy matching becomes a source-identity policy here.
- The current proposed descriptor shape requires originType/originContext and allows optional title. Preserving supplied text and absent optional context does not establish evidence adequacy or source equivalence.
- Until a descriptor-equivalence strategy is explicitly accepted, recommend reference-based reuse for the first lookup slice. Descriptor-only resolution may report that no accepted resolution strategy is available; it must not pretend a repository failure or invent a unique match.
- If a later accepted candidate strategy finds more than one permissible identity, return bounded ambiguity, without selecting the first result or silently merging. Do not return hidden candidates or counts. Absence of visible candidates is not proof that the source does not exist globally.
- A missing descriptor candidate does not create a Source. A separately requested mutating host may explicitly choose a new supplied identity under accepted resolution rules; source insert, relevant citation/content changes and required D11 audit must then share its transaction. Concurrent descriptor submissions need accepted identity/retry semantics before any deduplication guarantee.

Historical source correction remains unresolved: later metadata changes must not silently rewrite what an earlier citation/assessment identified. M2 lookup of current facts must not claim an as-of historical descriptor unless an accepted preservation mechanism supplies it. No new snapshot field, source-version table or metadata-update API is selected.

## 6. Permission-aware summaries and protected metadata — PROPOSED

The summary is a purpose-specific immutable application result, not an ORM object or public DTO. Candidate content is the permitted source reference and approved subset of descriptor text; exact fields require H05 decisions. No universal list is approved by this document.

| Data concern                                         | Adopted restriction / proposed handling                                                                                         |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Title, origin type/context, source identifier        | Candidate fields only; classify actual field/value context, linkage and applicable rights before disclosure                     |
| Private source contact or testimony identity         | Exclude from ordinary summary; separate explicit purpose/field scope would be needed for any future protected access            |
| Sensitive locator or internal notes                  | No exposure through an otherwise eligible source/claim; locator generally belongs to citation use, not a blanket source summary |
| Unclassified fields                                  | Default non-public; do not auto-include because a parent record or schema is eligible                                           |
| Retired content                                      | Lifecycle visibility exclusion remains distinct from sensitivity; no lookup-based resurrection of retired public content        |
| Evidence heads, trusted actors, audit or assessments | Not part of a source summary. F05 head recovery and G audit inspection are separate proposed contracts                          |

Apply eligibility before public filtering, matching, sorting, counts and pagination; post-query redaction alone does not prevent existence leaks. U04 controls real source use independently from U02 field classification. A synthetic allow-policy fixture supplies no real permission or rights evidence. No summary method certifies a claim as verified, sufficiently sourced, public or historically true.

## 7. Resolution outcomes and failure semantics — PROPOSED

Recommended application outcomes are described semantically; exact discriminated result/error names remain H04/H05 decisions.

| Outcome             | Internal meaning                                                                                        | Safe consumer behavior                                                                                                                    |
| ------------------- | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Resolved            | Requested/uniquely selected identity is available for the exact approved purpose, with permitted fields | Return immutable allowed summary only; no implied write permission                                                                        |
| Denied              | Policy denies or cannot establish applicable authority/field scope                                      | No protected summary, candidate IDs/counts or rights details; fail closed                                                                 |
| Missing             | No record/candidate in the caller's authorized view                                                     | Distinguish internally from outage; do not assert global nonexistence where hidden records may exist                                      |
| Unavailable         | Required repository/policy dependency fails, times out or returns invalid identity/data                 | No fallback to privileged/raw data, auto-create or false missing result; safe diagnostic correlation only                                 |
| Ambiguous           | An accepted resolution strategy cannot select exactly one permitted source identity                     | No automatic selection/merge; disclose ambiguity only when permitted without revealing hidden candidates                                  |
| Invalid input       | Reference/descriptor shape is unusable                                                                  | Bounded validation failure without echoing private data                                                                                   |
| Unresolved strategy | Descriptor matching/equivalence has not been selected for the requested mode                            | Explicit technical outcome; recommend keeping descriptor matching outside the first lookup slice rather than pretending it is implemented |

Member 1 and the host must decide whether denied/missing/ambiguity are deliberately collapsed at an outward boundary. Their internal distinction must not become a public existence oracle. No 401/403/404/409 mapping or new endpoint is introduced here. Any later HTTP host follows its accepted operation-specific contract and concealment policy.

## 8. Dependencies and ownership — PROPOSED allocation

| Producer / coordination owner | Required contract                                                                                                                      | M2 boundary                                                                                                                           |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Member 1                      | Trusted principal/audience and purpose; exact operation/type/object/village scope, default deny and field projection; safe concealment | No principal or grant authority from request body or GitHub Admin role. Exact identifiers and evaluation/result types remain proposed |
| Member 2                      | Stable Village/Population context and authorized target relationship where citation preparation needs it                               | Population admission/count/period/retry remain Member 2-owned. Source lookup must not require creation or modification of Population  |
| Member 3 Sources              | SourceRegistry, source-specific repository consumer requirements and allowed source-summary semantics                                  | Retain provenance cohesion; no direct imports of another capability's infrastructure                                                  |
| Member 3 Knowledge host       | Importance/admission and exact claim context for later use                                                                             | D16 remains a host rule; descriptor construction/lookup does not approve history                                                      |
| Member 4                      | Permitted revision/evidence snapshot consumption and ImportantChangeEvidence for later mutating source/citation operations             | Plain lookup is read-only and does not append audit. Audit persistence and assessment independence stay Member 4-owned                |
| Shared transaction owner      | Opaque UnitOfWork and commit-critical recheck conventions for later writes                                                             | M2 cannot invent transaction ownership or turn lookup into independently committed source creation                                    |

Use Layered Architecture and explicit Dependency Injection. Application orchestration depends on narrow ports and Domain values; adapters implement ports later. SRP separates lookup, projection, resolution and mutation. ISP separates SourceRepository/EvidenceStore readers from future writers. DIP keeps NestJS/TypeORM outside contracts. LSP requires test doubles to preserve denied/missing/unavailable distinctions. High Cohesion keeps source semantics local; Low Coupling avoids universal repositories, service locators and cross-module ORM access.

## 9. H04/H05 decisions for explicit technical acceptance

All entries remain **PENDING / PROPOSED**. Record actual decision identity/date, exact artifact revision, rationale, accepted deviations and objective evidence. E17-A2 permits bounded development with proposed seams; it does not manufacture another member's acceptance or waive safety conditions before dependent integration.

| Review ID | Question / recommendation                                                                                                 | Required coordination and checkpoint                                                                                |
| --------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| M2-H04-A  | First slice reference-only versus descriptor resolution; recommend reference-only until equivalence is specified          | Member 3 with Population/Knowledge consumers; before claiming descriptor support                                    |
| M2-H04-B  | Exact source-equivalence inputs, identity reuse and ambiguity outcomes; no title-only matching                            | Member 3 and affected content owners; before candidate resolution integration                                       |
| M2-H04-C  | Who explicitly elects new identity on no match; source creation, conflicts and retry contract                             | Source/content and transaction owners plus Member 4; before any mutating resolution host                            |
| M2-H04-D  | Historical metadata preservation and meaning of current versus as-of lookup                                               | Member 3 and Member 4/affected consumers; before historical reproducibility or metadata-change claims               |
| M2-H04-E  | Descriptor/context sufficiency representation without confusing shape validation with D10/D16 admission                   | Member 3 and content owners; before protected admitted-content integration                                          |
| M2-H05-A  | Trusted execution context, exact lookup purpose/operation identifiers, target relation and policy evaluation/result shape | Member 1 with Member 3 and Member 2 where applicable; before protected integration                                  |
| M2-H05-B  | Permitted source fields, public identifier linkage, sensitive locators/testimony and query-time predicates                | Member 1/authorized classification responsibility with Member 3; actual U02/U04 evidence before real disclosure/use |
| M2-H05-C  | Internal versus outward denied/missing/ambiguous/unavailable results and diagnostic redaction                             | Member 1 and host owners with Member 3; before exposing outcomes                                                    |
| M2-H05-D  | Read consistency and write-time policy recheck; no assumption lookup authorizes a later write                             | Access/transaction owners and Member 4/content owners; before protected write integration                           |

H01 head ownership, H02 retry identity, H03 evidence snapshot/lifecycle, H06 audit typed targets and H07 F05 remain separate unresolved dependencies. Ordinary source-reference lookup need not depend on all of them; EvidenceStore snapshot or future source/citation writes must not bypass them. No real U01 grant, U02 authority or U04 clearance is appointed here.

## 10. Synthetic acceptance scenarios — PROPOSED / NOT EXECUTED

All identifiers, policy results, sources and rights/classification examples are fictional. Each positive example assumes only synthetic decisions for its stated scope. These cases are specifications, not executed tests or actual operational evidence.

| ID     | Given / When                                                                 | Expected observable outcome                                                                                               |
| ------ | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| M2-S01 | Exact permitted reference resolves to matching source identity               | Allowed immutable summary; no insert, evidence append, audit append or commit                                             |
| M2-S02 | Same permitted source used by two distinct claim/revision contexts           | Reusable identity; citation-use context remains separate, neither claim overwritten                                       |
| M2-S03 | Title matches two distinct origins under an accepted candidate strategy      | Ambiguity or unresolved result; no first-match selection or merge                                                         |
| M2-S04 | No matching permitted reference/candidate                                    | Missing in authorized view; no automatic creation or assertion of global absence                                          |
| M2-S05 | Hidden source exists but caller lacks scope                                  | No protected data or candidate-count/existence disclosure; outward concealment follows accepted H05 mapping               |
| M2-S06 | SourceRepository or required policy service fails/returns wrong identity     | Unavailable/fail closed; not missing, raw fallback or new source                                                          |
| M2-S07 | Caller supplies actor/role/public/rights flags in an untrusted request       | Cannot establish execution authority or widen projection                                                                  |
| M2-S08 | Source contains private contact, sensitive context or unknown field          | Exclude prohibited fields before matching/query disclosure; no raw object serialization                                   |
| M2-S09 | Public read has actual eligibility modeled only by synthetic policy double   | No mandatory login for eligible R; returned fields exactly match allowlist, with no real classification inferred          |
| M2-S10 | Descriptor has valid shape but vague “local history” origin                  | No claim of adequate important-history evidence, verification or public eligibility                                       |
| M2-S11 | Population source is explicitly unknown but period known                     | Lookup contract does not force a fabricated Source or reject Member 2's valid D08 incomplete path                         |
| M2-S12 | Descriptor mode has no accepted matching strategy                            | Explicit unresolved/unsupported resolution behavior; no fake unique match, outage claim or hidden write                   |
| M2-S13 | Future host explicitly chooses source creation after no match                | Outside lookup; proposed integration must commit source/content/citation/required audit together, rolling back on failure |
| M2-S14 | Evidence snapshot requested without exact target/version or permitted scope  | Reject/deny; no unrestricted evidence/audit access or fabricated snapshot                                                 |
| M2-S15 | Source metadata changed after an earlier citation/assessment                 | Current summary never presented as historical descriptor without accepted preservation semantics                          |
| M2-S16 | Permission changes between lookup and later citation write                   | Lookup result grants no standing authority; write host rechecks under accepted commit-consistency rule                    |
| M2-S17 | Caller-owned mutable/Proxy input changes during construction or after return | Capture validated values once; return immutable snapshots, reusing M1 regression conventions when available               |
| M2-S18 | Ordinary reference lookup has no EvidenceStore configured                    | Succeeds through permitted SourceRepository read; no unnecessary snapshot or audit dependency                             |

Review acceptance criteria: each outcome has an explicit semantic meaning; each field is purpose-limited; lookup has no write path; descriptor creation is visibly separate; repository/evidence reader ownership is clear; H04/H05 decisions remain identified rather than implied. Later executable tests must demonstrate these behaviors with narrow doubles and record actual results. Doubles cannot prove DB rollback, production policy correctness or source rights. Integration/concurrency tests belong to their later scoped tasks.

## 11. Dependency on unmerged M1 PR #56

[PR #56](https://github.com/Qaryati-Team/Qaryati/pull/56) is **OPEN / NOT MERGED**, verified during preparation. Its head is `c016df7b4ae1e67e3a624014d9a0a04378e9ead2`; it proposes SourceId, SourceDescriptor, Citation, EvidenceEvent, validation helpers, tests and a local implementation note. Those files are not in this branch's approved main baseline.

Consequences:

- Use M1 names only as dependency references; do not import absent files, copy their implementation, cherry-pick/merge the branch or treat a synthetic PR merge ref as a human merge.
- M1 may change after review, including factory/input validation and local H03/H04 representations. Before future M2 integration, verify its actual human merge, inspect accepted final public exports and reconcile this contract against that commit.
- Reported M1 test results belong to PR #56's commit; they are not M2 test execution or proof of shared principal/source-resolution acceptance.
- Existing Source/Citation documentation in main does not imply M1 runtime availability. This documentation can be reviewed independently while code dependency integration remains pending.
- If parallel implementation is later explicitly requested, use a clearly disclosed dependency strategy without presenting unmerged values as main. This task requests no such strategy or implementation.

## 12. Traceability and disposition

| Concern                                                     | Existing anchors                                                        |
| ----------------------------------------------------------- | ----------------------------------------------------------------------- |
| Source reuse and exact contextual attribution               | FR-019 Must; FR-018 Should; D04/D10; DI-004; UC-008                     |
| Incomplete Population versus important historical admission | D08/D16; PA-07–09 and PA-19/36/37; no POP-01/HIS-01 ownership expansion |
| Default deny and trusted context                            | FR-021/022; D09/D13/D14; ADR-003; H05                                   |
| Important mutating resolution and atomic audit              | FR-023/024; D11; ADR-002; Member 4 ImportantChangeEvidence; H06         |
| Protected summaries and privacy-safe outcomes               | D15; U02/U04; PA-35; H04/H05; field-classification inventory            |
| Maintainable application boundary and test seams            | NFR-006/007/008/014; component layers and ports                         |

References: [Functional Requirements](../requirements/FUNCTIONAL_REQUIREMENTS.md), [Non-functional Requirements](../requirements/NON_FUNCTIONAL_REQUIREMENTS.md), [Policy Acceptance Cases](../analysis/domain/STEP_2_3_POLICY_ACCEPTANCE_CASES.md), [U02 Field Inventory](../analysis/domain/FIELD_CLASSIFICATION_INVENTORY.md), [Detailed M3 Review](../architecture/M3_DETAILED_CONTRACT_REVIEW.md).

This is one local contract-review document. No accepted shared signature, rights approval, human appointment, Phase 2/M3 PASS or test execution is invented. No M2 application code, NestJS/TypeORM integration, entities, migrations, APIs or executable test files are added. No commit, push, merge or PR is performed. The document is a proposal for discussion, not a published change satisfying repository Definition of Done.
