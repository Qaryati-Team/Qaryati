# Member 3 — Knowledge and Citation Production Integration Contract Packet

> **PROPOSED / NOT OPERATIONALLY EFFECTIVE.** This packet awaits review and explicit acceptance of its proposed contracts. Acceptance of the preceding read-only review as a planning baseline does not accept the decisions below, activate runtime writes, issue grants, approve source rights or close an issue.

## 1. Scope, evidence and status vocabulary

Prepared on 2026-11-23 for Member 3, AmeerSawafta, on `docs/member3-knowledge-citation-integration-plan`. Parent: [Issue #28](https://github.com/Qaryati-Team/Qaryati/issues/28); related: [Issue #72](https://github.com/Qaryati-Team/Qaryati/issues/72).

This is documentation only. The first planned executable vertical slice is actual **single-Village Knowledge creation with exact initial Citation Evidence and mandatory typed Knowledge/Citation Audit**, using existing Sources. No new disconnected storage foundation, Source CRUD, frontend, public source catalog or test-only replacement for production adapters is proposed.

| Label    | Meaning in this packet                                                                           |
| -------- | ------------------------------------------------------------------------------------------------ |
| ACCEPTED | An adopted policy/direction supported by the cited authority; scope is stated explicitly         |
| PROPOSED | A technical choice or interface awaiting acceptance, even if code already implements that choice |
| BLOCKED  | An integration/activation cannot proceed safely until its named prerequisites exist              |
| UNKNOWN  | Evidence of a concrete decision, right or operational authority is absent                        |

Contract acceptance, implementation availability, runtime activation and issue closure are separate states. A merged document or implementation is not blanket acceptance of its proposals. [E17-A2](PHASE_4_STANDING_FEATURE_IMPLEMENTATION_POLICY_E17.md) permits assignment-aligned synthetic development without recurring coding permission or mandatory independent peer review; it does not supply application authority. [Repository rules](../../AGENTS.md) and [CONTRIBUTING](../../CONTRIBUTING.md) still require human-only merge and truthful evidence.

## 2. Verified baseline and open dependencies

Before writing, the branch was correct and the working tree clean. HEAD, local `origin/main` and live remote `main` matched **`4b7b1f0fbd7f1749ce344b97cccafd74cd94cba3`**. Live PR metadata was rechecked on the preparation date. Recheck heads and merge status before implementation; the table is a snapshot, not a promise about future state.

| Dependency                                                                        | Exact reviewed head SHA                    | Verified status   | Available capability and limitation                                                                                                                    |
| --------------------------------------------------------------------------------- | ------------------------------------------ | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [#86 — Transaction hardening](https://github.com/Qaryati-Team/Qaryati/pull/86)    | `f56e4920668f2ac56f1d94851e59cfbafec82b9b` | OPEN / NOT MERGED | Business checks, deferred-constraint probe and final authorization phase; not available on main                                                        |
| [#87 — Verification application](https://github.com/Qaryati-Team/Qaryati/pull/87) | `fa71a5c276f380668b9d2643acc2c7d4225d7dfe` | OPEN / NOT MERGED | Assessment orchestration still needs actual target/history/admission/Audit adapters; parallel consumer, not a general Knowledge admission prerequisite |
| [#88 — Citation persistence](https://github.com/Qaryati-Team/Qaryati/pull/88)     | `0a68eff225c180d7775db919024bbbfd0e61023e` | OPEN / NOT MERGED | Production typed Knowledge/Population events, FKs and heads; no operational authorization/Audit composition or authoritative current revision          |
| [#89 — Citation security](https://github.com/Qaryati-Team/Qaryati/pull/89)        | `e99b96cf17376fa8f13326c9ea3b5e8d19e90a5b` | OPEN / NOT MERGED | Real Identity/Policy bridge and transaction-scoped Source identity lookup; actual source-use authority and typed Citation Audit remain absent          |
| [#90 — Claim-row lock](https://github.com/Qaryati-Team/Qaryati/pull/90)           | `f8155a79a3975741a4948226725a4cac742b895a` | OPEN / NOT MERGED | Sorted transaction-scoped claim locks; no current-revision selection, numbering change or writer integration                                           |

The reviewed changes remain separate from main. Do not copy, cherry-pick or duplicate their implementations. PR-reported test results establish only the reported scope at that head, not success of an assembled production system.

### 2.1 Merged implementation inventory

| Area       | Actual main implementation                                                                                                                                                                                                                                                                                                                           | Remaining gap                                                                                                                        |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Identity   | AuthenticationService, PolicyDecision, opaque trusted contexts and IdentityUnitOfWork                                                                                                                                                                                                                                                                | Knowledge/Citation integration mappings remain PROPOSED; #86 hardening is unmerged                                                   |
| Knowledge  | Domain values, [admission handler](../../src/modules/knowledge/application/knowledge-admission.ts), [authorization adapter](../../src/modules/knowledge/infrastructure/knowledge-authorization.ts), [repository](../../src/modules/knowledge/infrastructure/persistence/typeorm-knowledge.repository.ts), entities and migration from merged #82/#83 | No concrete content/current-head, trusted D16, initial-evidence, Knowledge Audit or participation composition; no runtime activation |
| Sources    | Protected storage from merged #76, SourceResolver and source-use/evidence ports                                                                                                                                                                                                                                                                      | No real source-use decision authority; protected reader is not proof of same-transaction write eligibility                           |
| Citation   | [AppendCitationEvidence](../../src/modules/sources/application/append-citation-evidence.ts) and evidence contracts from merged #77                                                                                                                                                                                                                   | No merged production event/head persistence or mandatory typed Audit adapter                                                         |
| Population | Actual immutable observation persistence and admission components from merged #84                                                                                                                                                                                                                                                                    | Native observation identity has no meaning revision; admission/Audit/runtime composition is incomplete                               |
| Audit      | Actual VillageCreated provider and Village FK                                                                                                                                                                                                                                                                                                        | Does not implement Knowledge or Citation Audit; action checks reject other event types                                               |
| Runtime    | [AppModule](../../src/app.module.ts) wires Identity and Village/Audit integration; Health and Village creation HTTP boundaries                                                                                                                                                                                                                       | No Knowledge, Citation or Population HTTP runtime integration                                                                        |

The [central database configuration](../../src/database/database-options.ts) registers Identity, Village, Village-name integrity, VillageCreated Audit and Population migrations. Source and Knowledge migrations/entities are not registered there. `synchronize=false` and `migrationsRun=false`; registration is not proof that a database has applied a migration. No database state was inspected or changed for this packet.

## 3. Production dependency graph — PROPOSED composition

```mermaid
flowchart TD
    R[Protected request and validated intent] --> I[Existing Identity authentication]
    I --> U[One IdentityUnitOfWork owner]
    U --> P[Exact Knowledge and attribution scope checks]
    P --> V[Eligible single Village and server-generated claim identity]
    V --> S[Explicit source-use authority before protected Source lookup]
    S --> D[Trusted D10 and D16 review of exact proposed meaning]
    D --> K[Persist claim, Village association and admitted meaning revision]
    K --> C[Attach initial exact-revision evidence and advance head]
    C --> A[Mandatory typed Knowledge and Citation Audit]
    A --> Q[Business and participation checks, constraints, final authorization]
    Q --> COMMIT[Physical PostgreSQL commit]
    COMMIT --> SAFE[Bounded receipt without protected metadata]
```

All persistence, evidence-head and Audit writes in this graph use the same active EntityManager/connection and physical transaction. The order of checks must be reconciled with the real D16 and source-use adapters before implementation. No network/provider call belongs inside the write transaction. Missing or unevaluable prerequisites fail closed; their absence must not be replaced by test decisions in production.

Knowledge admission owns the transaction. Initial evidence must use a narrow caller-owned transaction adapter over #88; it must not invoke the later-supplementation coordinator that opens its own UnitOfWork. Multiple initial citations must preserve each source/use context without destructive deduplication. Audit granularity and evidence-version allocation are decision requests below.

## 4. Decision register and traceability

Canonical policies take precedence over stale planning snapshots. See [adopted domain policies](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md), [policy acceptance cases](../analysis/domain/STEP_2_3_POLICY_ACCEPTANCE_CASES.md), [ADR-002](../architecture/adr/ADR-002-PERSISTENCE-AND-TRANSACTIONS.md), [ADR-003](../architecture/adr/ADR-003-AUTHENTICATION-AUTHORIZATION-AND-AUDIT.md), [F02/F05 refinement](../architecture/M3_CONTRACT_INTEGRITY_REFINEMENT.md) and [detailed contract review](../architecture/M3_DETAILED_CONTRACT_REVIEW.md).

| ID      | Disposition                 | Contract / evidence                                                                     | Integration consequence                                                                            |
| ------- | --------------------------- | --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| KCI-A01 | ACCEPTED policy             | D04/D10: reusable Source identity, per-use attribution and multiple/conflicting origins | Do not overwrite competing citations or treat identity reuse as evidence adequacy                  |
| KCI-A02 | ACCEPTED policy             | D09/D13: exact default-deny scope and trusted attribution                               | No actor, role, grant or approval authority from request fields                                    |
| KCI-A03 | ACCEPTED policy             | D10/D16: adequate traceable origin before important new/material historical admission   | No count/title/URL/shape heuristic; D08 Population exceptions stay bounded                         |
| KCI-A04 | ACCEPTED policy/direction   | D11/D13 and E13 typed Audit direction                                                   | Mandatory important writes and Audit share one transaction; concrete event schemas remain PROPOSED |
| KCI-A05 | ACCEPTED policy             | D15/U02/U04                                                                             | Unknown classification is not public; source existence is not source-use or publication rights     |
| KCI-P01 | PROPOSED                    | Explicit admitted-current Knowledge head and initial revision 1                         | Existing storage allocates neither current status nor numbering; see decision D01                  |
| KCI-P02 | PROPOSED                    | Expected meaning/evidence snapshot and revision allocation                              | Requires full CAS and coordinated writer behavior; uniqueness alone is insufficient                |
| KCI-P03 | PROPOSED                    | Current-only versus historical citation intent                                          | Historical exact storage is not automatic authority for stale-current writes                       |
| KCI-P04 | PROPOSED                    | D16 evaluator and source-use decision contracts                                         | Existing admission ports are not real evidence authority                                           |
| KCI-P05 | PROPOSED                    | Knowledge/Citation operation/type/object mapping                                        | Existing Identity implementations enforce their restrictions; no new grants inferred               |
| KCI-P06 | PROPOSED                    | Typed Audit actions, targets and event granularity                                      | VillageCreated cannot be reused or cast as Knowledge/Citation Audit                                |
| KCI-P07 | PROPOSED                    | Common IAM/claim/head lock protocol and F02/F05 recovery                                | #90 is only a primitive; all real writers must cooperate                                           |
| KCI-P08 | PROPOSED integration        | Native Population observation citation mapping                                          | #88 uses observation ID; merged generic evidence application still expects meaning revision        |
| KCI-B01 | BLOCKED activation          | Missing real D16/source-use/Audit/participation adapters and unresolved decisions       | No operational Knowledge/Citation writes or permissive fallback                                    |
| KCI-B02 | BLOCKED integration         | #86/#88/#89/#90 are unmerged                                                            | Reinspect and compose after human merge; do not duplicate them                                     |
| KCI-U01 | UNKNOWN where not evidenced | Actual grants, classifications and source rights                                        | Synthetic fixtures/admin membership do not supply operational authority                            |

Related local records: [Knowledge admission](MEMBER_3_KNOWLEDGE_ADMISSION.md), [Knowledge storage](MEMBER_3_KNOWLEDGE_PRODUCTION_PERSISTENCE.md), [Source/Citation review](MEMBER_3_SOURCE_CITATION_CONTRACT_REVIEW.md), [SRC-01 M2](MEMBER_3_SRC01_M2_CONTRACT_REVIEW.md), [SRC-01 M3](MEMBER_3_SRC01_M3_APPLICATION_DESIGN.md), [HIS application review](MEMBER_3_HIS01_APPLICATION_CONTRACT_REVIEW.md), [integration readiness](MEMBER_3_INTEGRATION_READINESS.md) and [Audit handoff](MEMBER_4_AUDIT_FOUNDATION_HANDOFF.md). Historical PR statuses and pre-E17 implementation restrictions in those records are not current merge evidence or new coding gates. Their unaccepted interface proposals remain proposals.

## 5. Concrete decision requests — all recommendations PROPOSED

Acceptance should record the exact selected behavior, rationale, decision authority/date and evidence. The coordination owners below are responsibility boundaries, not invented signatures or a new mandatory peer-review policy.

### D01 — Authoritative admitted-current revision and numbering

**Request to Members 3, 2 and 1:** Approve or reject an explicit admitted-current head referencing actual `(claim_id, meaning_revision)`, updated only after all admission/evidence/Audit requirements succeed in the same transaction. Approve initial numbering, allocation and any legacy initialization separately. Recommendation: initial 1 and guarded next number, with safe-integer exhaustion rejection. These are existing bounded implementation proposals, not adopted domain policy.

Do not use `MAX(meaning_revision)` as an accepted current contract or silently backfill current status from stored rows. Preserve immutable history and reject unsupported shared-Village writes. Schema shape, migration and existing-row treatment require a concrete reviewed decision before implementation.

### D02 — Expected meaning revision and evidence snapshot

**Request to Members 3 and 1, with Member 4 as consumer:** Define material revision preconditions using expected current meaning, evidence head and actual Village association under lock. Reject mismatch without allocation, evidence attachment or retry. Define how evidence changes after review invalidate/re-evaluate admission. Specify whether initial events allocate consecutive aggregate evidence versions and whether an empty head is represented by zero or absence. Do not reset claim-wide evidence version when meaning changes or assume those choices are approved.

### D03 — Current-only and historical citation intents

**Request to Members 3 and 1:** Make current-only attachment the narrowly scoped first operational path, requiring an exact current check under the shared claim lock. Historical attachment must be an explicitly authorized separate intent, not fallback after conflict. Preserve old citations unchanged. #88's exact old-revision FK capability does not grant historical-write authority. Choose safe missing/denied/conflict disclosure behavior without revealing protected revision existence.

### D04 — Initial evidence and trusted D16 adequacy

**Request to Member 3 with Members 1 and 4:** Identify the trusted evaluator, authenticated review provenance, exact meaning/origin binding, expiry/recheck and revocation behavior. A sufficient result must establish adequate traceable origin for the applicable important meaning; missing, denied, inadequate or unevaluable results reject admission. Suitable lawful oral origin is not categorically excluded. No evidence-scoring algorithm or actual reviewer appointment is invented here.

Initial evidence must bind the newly persisted exact revision and remain distinct from later supplementation. Later citations cannot retroactively cure invalid initial admission. Ordinary descriptive fields, existing accepted content and D08 Population admission must not be silently subjected to broader requirements.

### D05 — Source-use authority and scoped policy

**Request to Members 1 and 3:** Accept or revise `Maintain Source Attribution / W / Source Attribution` with exact Village and `knowledge-claim` or `population-observation` object scope. Village creation authority must not automatically match object authority. Resolve how a newly generated claim receives applicable initial-attribution authority without implicit grant creation.

Name the real source-use decision authority and the evidence it may evaluate. Bind its decision to trusted principal, Source, exact target, purpose and validity/recheck context; include exact Knowledge revision where required. #89's object binding alone does not establish revision-specific adequacy. Authorize before protected lookup using the supplied transaction manager; existence alone never permits use. No permissive provider, metadata leakage, rights grant or public field allowlist is proposed.

### D06 — Typed Audit and event ownership

**Request to Member 4 with Members 1, 2 and 3:** Agree actual actions for Knowledge creation/material revision and Knowledge/Population Citation attachment. Candidate action names are descriptive proposals, not new accepted enums. Recommendation: Knowledge changes reference the real composite revision key; Citation changes reference actual typed event rows, themselves constrained to the real Knowledge revision or Population observation. Decide whether each evidence event requires its own Audit row and whether initial admission additionally requires a Knowledge event.

Require actor FK to trusted principal, trusted time, protected reason/context, immutable history and no destructive cascade. Knowledge owns content/admission, Sources owns citation evidence, Member 4 owns Audit semantics/storage and Member 1 owns identity/transaction security. Audit uses the host manager, not a separate transaction or best-effort queue. VillageCreated schema/action/FK is insufficient. Review additive target FKs and migration dependencies before editing Audit-owned files.

### D07 — Shared locking and commit checks

**Request to Members 1, 3 and 4:** Adopt a common acquisition order: IAM shared authorization locks, sorted Knowledge claim rows, evidence heads, then event/Audit writes; any additional locks must be inventoried and ordered. Do not acquire an IAM exclusive mutation lock after content locks. New claim creation must define how its transaction-owned inserted row enters this protocol. Population head ordering needs explicit coordination with Member 2.

Recommendation: reuse #90 `SELECT ... FOR UPDATE` on existing claims and check the accepted current head while holding that lock; all material-revision and current-only Citation writers must participate. READ COMMITTED plus refreshed locked checks is the proposed isolation assumption. Do not add a Knowledge insert trigger or change `insertRevision` semantics without separate review. Reconcile existing admission rechecks with #86 business/final authorization phases; no late check registration. Poison on caught protected failures. Conflicts/deadlocks return a safe bounded failure, never automatic replay. Lost commit acknowledgement is unavailable/indeterminate, not evidence of rollback.

### D08 — Native Population observation identity

**Request to Members 2 and 3, with Members 1 and 4:** Accept an explicit adapter using immutable `population_observation.id` plus actual Village association and its observation-scoped evidence head. Do not fabricate `meaningRevision=1` or cast the old generic application event into the native storage target. Corrections/new observations and their authority remain Member 2's contract. Preserve D08 incompleteness and competing reports; typed Citation Audit must reference the actual Population event/observation chain.

## 6. Dependency-ordered roadmap — recommendation, not authorization

| Step / production capability                                                                                                                   | Prerequisites and blockers                                                                                              | Expected modules/files and owners                                                                                                                                                                                                              | Completion evidence                                                                                                                   |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| R0: Resolve D01–D08 and reconcile adapters                                                                                                     | Decision register remains open; no assumed acceptance                                                                   | Member 3 coordinates Knowledge/Sources contracts; Member 1 security, Member 2 Village/Population, Member 4 Audit                                                                                                                               | Recorded concrete choices and reviewed signatures/shapes; no operational claims                                                       |
| R1: Integrate merged dependencies without duplication                                                                                          | Human merge and reinspection of #86/#88/#89/#90; resolve changed-head compatibility                                     | Existing Identity UnitOfWork, Citation persistence/security and Knowledge lock modules; respective authors                                                                                                                                     | Compatibility tests with actual merged implementations; #87 remains a parallel consumer                                               |
| R2: First executable vertical slice: single-Village Knowledge creation with existing Sources, exact initial evidence and mandatory typed Audit | Accepted creation/current/initial evidence/source-use/Audit contracts; real trusted evaluator/provider; R1 dependencies | Member 3: `knowledge/application/`, `knowledge/infrastructure/` content/participation adapters, caller-owned initial-evidence bridge in `sources/`; Member 4: typed Audit; Member 1: trusted policy composition; Member 2: Village eligibility | Actual authenticated protected create operation, one physical commit, full rollback tests; no success if a required adapter is absent |
| R3: Material revisions and current-only Citation supplementation                                                                               | D01/D02/D03/D07 accepted; all writers use shared locks and expected snapshots                                           | Knowledge admission/current-head adapter, Sources target guard and existing #88/#89 bridges; Members 3/1/4                                                                                                                                     | Two-connection races, stale rejection, author/editor history, no automatic retry or destructive overwrite                             |
| R4: Population Citation integration                                                                                                            | D08 accepted; native application mapping and typed Audit; Population host coordination                                  | Sources native Population bridge, Member 2 Population admission boundaries, Member 4 Audit                                                                                                                                                     | Actual observation/Village FKs and denied/wrong-target rollback; no invented meaning revision                                         |
| R5: Protected reads and remaining required API coverage                                                                                        | Accepted wire contracts, D15 eligibility, real disclosure and rights evidence for any real material                     | KnowledgeReader record/disclosure adapters, protected Sources projections, HTTP boundaries; Members 3/1 with Member 2 integration                                                                                                              | Eligibility before query/count/page/serialization; safe errors and allowlisted outputs; no automatic public disclosure                |

R2 includes the runtime composition needed to make its accepted protected operation executable; it must not end as another unwired prototype. Candidate new files include a Knowledge admission content adapter, initial-evidence bridge, real participation verifier, Knowledge integration module and protected create HTTP mapper/controller. Exact names are to be settled against the merged APIs; no endpoint path or DTO contract is approved by this packet. Member 4 supplies the real typed Audit adapter, not a synthetic stand-in.

For R2, explicitly update [database options](../../src/database/database-options.ts), the migration composition and [AppModule](../../src/app.module.ts) only when required implementations and contracts are ready. Preserve `synchronize=false`, `migrationsRun=false` and deliberate migration execution. Order actual dependencies: IAM/Village before Knowledge/Source/Population; typed Citation after its targets; typed Audit target extensions after their referenced tables. A new current-head migration, if selected, must fit this graph and must not silently infer legacy admission. Test upgrade from the actual registered baseline and empty replay, plus refusal of destructive populated rollback.

Member 3 can independently prepare compatibility changes and tests for its own accepted boundaries after dependencies merge. Member 3 cannot supply Member 4's acceptance, real source rights, reviewer authority, grants or unmerged code. The next production coding task is **R2**, with an explicit start gate that its listed contracts and real dependencies exist. No independent foundation is substituted if that gate remains blocked.

## 7. PostgreSQL and security acceptance matrix

All scenarios below are **NOT EXECUTED — planned integrated acceptance tests**. Prior component/PR reports are separate evidence. Use real production migrations, entities, repositories, policy and Audit adapters once available, not fixture replacements for missing production behavior.

| ID   | Scenario                                                                    | Required observable result                                                                                                                               |
| ---- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| IT01 | Authorized single-Village create with adequate initial origins              | Claim, exact revision, association, all evidence/head and required typed Audit commit together; bounded receipt only after commit                        |
| IT02 | Missing/denied/unevaluable D16 or source-use decision                       | No content/evidence/head/Audit survives; no protected Source existence leakage                                                                           |
| IT03 | Wrong Village, principal, claim, scope or expired grant                     | Denial before protected lookup; no Village-to-object permission escalation                                                                               |
| IT04 | Knowledge and Population typed FK violations                                | Database rejects wrong revision, mismatched association, missing observation/Source/actor; no generic untyped target bypass                              |
| IT05 | UPDATE/DELETE/TRUNCATE of immutable history                                 | Actual database constraints/triggers reject mutation; multiple/conflicting sources remain intact                                                         |
| IT06 | Citation versus concurrent material revision on two independent connections | Deterministic lock coordination; old-current intent cannot commit after a newer admitted revision wins; historical intent follows its separate authority |
| IT07 | Two material revisions with same expected snapshot                          | Exactly one commits; loser has no revision/evidence/Audit fragments and no automatic renumber/retry                                                      |
| IT08 | Concurrent evidence-head CAS, duplicate event and stale version             | Correct winner/head, bounded conflicts, contiguous accepted history; duplicate is not automatically idempotent success                                   |
| IT09 | Evidence changes after admission review                                     | Accepted expected-head/review policy rejects or requires a fresh trusted review; no stale adequacy assumption                                            |
| IT10 | Audit failure, FK failure or persistence exception caught by caller         | Transaction is poisoned; complete rollback and no successful receipt                                                                                     |
| IT11 | Revocation/expiry before final commit boundary                              | Real policy recheck and IAM lock protocol prevent unauthorized success; test both observed lock orderings                                                |
| IT12 | Foreign/inactive transaction or substituted participant                     | Rejected; all actual content/evidence/Audit participants prove same manager and connection; no nested commit                                             |
| IT13 | Lock contention, rollback and deadlock handling                             | Deterministic barriers and bounded timeouts, locks released after commit/rollback; stable acquisition order across real writers                          |
| IT14 | Migration upgrade/replay and populated rollback                             | Actual dependency order works; ledger replay is safe; populated history is not destructively removed                                                     |
| IT15 | Protected Source/Knowledge read and safe response                           | No private metadata, statement, rights, verification or relationship leaks through errors/counts/receipts; only explicitly eligible projection           |
| IT16 | Connection failure or lost commit acknowledgement                           | No false success or automatic replay; outcome reported safely without pretending durable work was rolled back                                            |

Use synthetic data only. PostgreSQL execution requires explicit opt-in, credentials supplied locally through `CITATION_TEST_DB_USER` and `CITATION_TEST_DB_PASSWORD`, and only `127.0.0.1:5432/qaryati_src02_test`. No alternate database fallback, secrets in files/logs, production migration or real grants. Use validated uniquely owned disposable schemas, cleanup only owned schemas and release both connections even on setup failure. Retain `logging=false`, `synchronize=false`, `migrationsRun=false`. Test setup composes actual migrations explicitly; disposable cleanup is not a production rollback policy.

Future verification must record exact focused Jest paths, full `npm.cmd test`, `npm.cmd run test:integration`, `npm.cmd run typecheck`, `npm.cmd run build`, `npm.cmd run lint`, changed-file Prettier and `git diff --check` outcomes. Report PASS, FAIL, SKIPPED and NOT EXECUTED separately; missing opt-in/credentials means PostgreSQL execution is NOT EXECUTED, not PASS. No application or database tests were run for this documentation task.

## 8. Separate closure checklists

### Issue #72 — Protected Sources and Citation Evidence

- [ ] Actual merged and deliberately registered production Source/Citation persistence, typed Knowledge/Population target FKs and trusted actor FKs, with reviewed migration order.
- [ ] Protected Source-use authority and exact scoped authorization use real providers; existence alone never authorizes attribution.
- [ ] Immutable multiple/conflicting evidence, accepted head/CAS/current-versus-historical semantics and native Population mapping work together.
- [ ] Mandatory typed Citation Audit and all writes share one physical transaction; denial, revocation and caught errors roll back.
- [ ] Protected metadata, errors and receipts follow accepted disclosure/rights boundaries; unknown fields are not public.
- [ ] Integrated PostgreSQL, API, security and concurrency evidence meets actual issue criteria; infrastructure tests alone are insufficient.

### Issue #28 — Historical Knowledge and Source Provenance

- [ ] Single-Village creation and material revisions execute with trusted D16 admission, exact initial evidence and mandatory typed Knowledge Audit.
- [ ] Accepted current-revision, numbering, Village association and expected-head contracts are implemented; shared operations remain rejected unless separately supported.
- [ ] Immutable author/material-editor history and exact revision identity are preserved without inherited verification claims.
- [ ] Issue #72 acceptance is satisfied for required provenance workflows.
- [ ] Required protected Knowledge read/write/revision/citation APIs are implemented against accepted contracts; public fields require actual D15/U02/U04 evidence.
- [ ] Relevant PA/PM/security acceptance cases are traced to executed integrated tests and required performance evidence; unresolved decisions are recorded, not silently waived.
- [ ] Human issue review confirms remaining scope and evidence before closure; neither this packet nor passing storage tests marks the issue complete.

## 9. Review and activation boundary

This packet requests decisions, not approval by implication. No permissions, roles, classifications, source rights, evidence-adequacy algorithm, actual Audit provider or finalized API/ERD acceptance is created. The [ERD](../architecture/DATABASE_ERD_AND_DATA_INTEGRITY.md) and [REST proposal](../architecture/api/REST_API_CONTRACT.md) remain proposals where not separately accepted. F02/F05 and the listed integration contracts are not finalized by documentation merge.

After review, record accepted choices with precise scope, implement and test the assembled vertical slice, then separately review runtime activation and issue acceptance. This task stops at the local documentation review checkpoint: no application edits, migrations, database execution, staging, commit, push, PR creation or merge.
