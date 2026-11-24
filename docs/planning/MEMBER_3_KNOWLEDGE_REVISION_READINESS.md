# Member 3 — Knowledge Revision and Citation Integration Readiness

> **PROPOSED engineering review / NOT OPERATIONALLY EFFECTIVE.** No D01–D08 contract is accepted by this document. Merged storage, proposed interfaces, human contract acceptance, runtime registration and issue closure are distinct. No application/database tests were executed for this documentation task.

## 1. Purpose and verified baseline

Review date: 2026-11-24. Owner/coordinator: Member 3, AmeerSawafta. Issues [#28](https://github.com/Qaryati-Team/Qaryati/issues/28) and [#72](https://github.com/Qaryati-Team/Qaryati/issues/72) remain OPEN.

Branch: `docs/member3-knowledge-revision-readiness`. Initial working tree: clean. HEAD and `origin/main` were **`77471b987f5feee63f8f1c48d7ed3c2f0f1418a1`** before and after successful `git fetch origin`. No branch switch, main update, merge, rebase or reset was performed. GitHub PR metadata and full per-file patches were retrieved; exact head objects were also available after fetch for read-only inspection. Unmerged PR files were not imported into this branch.

This is a revision-specific delta to the [production integration contract packet](MEMBER_3_KNOWLEDGE_CITATION_PRODUCTION_INTEGRATION_PLAN.md), not a replacement for it. Its historical OPEN statuses for #86/#87/#88/#89/#90 are superseded by their presence on this baseline; their merge does not accept every detailed contract. In particular, #86 SEC-02 is now merged. The packet's no-`MAX` current-revision decision request remains unresolved in the reviewed sources.

Authority: [AGENTS](../../AGENTS.md), [CONTRIBUTING](../../CONTRIBUTING.md), [effective E17-A2](PHASE_4_STANDING_FEATURE_IMPLEMENTATION_POLICY_E17.md), [adopted D01–D16 policies](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md), [ADR-002](../architecture/adr/ADR-002-PERSISTENCE-AND-TRANSACTIONS.md) and [ADR-003](../architecture/adr/ADR-003-AUTHENTICATION-AUTHORIZATION-AND-AUDIT.md). ADR acceptance is technical-direction-only where stated. E17-A2 supersedes historical blanket coding restrictions; it does not issue operational authority. **D01–D08 below refer to integration-packet decision requests, not the differently numbered canonical domain policies.**

## 2. Actual merged implementation inventory

References in this section resolve to local files at the verified baseline; line references are source lines, not claims about execution.

- **Knowledge admission:** [KnowledgeAdmission][S01], L245–252 and L297–338: compares expected meaning, proposes initial 1 / next expected+1, invokes content, exact initial evidence and Audit in one owning unit. Framework-independent orchestration, not concrete current/head/lifecycle storage. Missing required dependencies fail closed.

- **Admission contracts:** [ports][S02], L30–33, L56–92: request has `expectedRevision`; prepared snapshot adds evidence version, Village set, author and editors; `content.revise(expected,next,...)` must guard the full snapshot. No caller `expectedEvidenceVersion` in material-revision command. Must decide server-captured evidence snapshot versus caller-observed snapshot; cannot claim both are already enforced.

- **Read core:** [KnowledgeReader.read][S03], L138–176, and [read ports][S04], L73–86. Authorize before eligible Village lookup, then controlled disclosure. Reader does not promise authoritative current/lifecycle/evidence state or latest-at-response consistency; it is not a write-snapshot source.

- **Knowledge storage:** [repository][S05], L81–138; [migration][S06], L11–39. Real `(claim_id,meaning_revision)` PK, immutable author/editor/history and explicit Village links. `insertRevision` stores supplied numbers; no admitted-current pointer, lifecycle, number allocator or current-head CAS.

- **Claim locking:** [KnowledgeClaimLock contract][S07], L5–20; [TypeOrmKnowledgeClaimLock.acquire][S08], L66–139. Uses actual caller manager, sorted/deduplicated IDs and `SELECT ... FOR UPDATE`; poisons failures. Supplies exclusion, not current selection or authorization. Lower-level revision insertion does not call this primitive.

- **Citation persistence:** [repository][S09], L149–240; [migration][S10], L17–61. Real revision/Village/Source/actor FKs, immutable events and claim-wide evidence head, increment-by-one CAS and deferred stream checks. Exact revision existence is checked; authoritative current meaning/lifecycle is not.

- **Citation application/security:** [evidence ports][S11], L24–87; [Identity policy bridge][S12]; [Source-use adapter][S13]. Generic host expects meaning+evidence heads; real source-use decision provider remains absent. Policy mapping remains PROPOSED. Decision binding is object/Village/purpose, not a revision-specific D16 review.

- **SEC-02:** [IdentityUnitOfWork][S14], L22–78; [PolicyDecision][S15], L49–106. One READ COMMITTED unit; closes registration, executes business checks, forces deferred constraints, then final IAM checks. Late registration poisons the unit. Does not establish content currentness or typed Knowledge Audit.

- **Verification consumers:** [assessment ports][S16], L16–106; [assessment handler][S17], L205–280. Requires locked current meaning/evidence and independence history, plus actual evidence review and typed Audit. `IdentityStore.materialEditors()` remains unavailable at L134 of [IdentityStore][S18].

- **Runtime and Audit:** [database options][S19], L19–42; [AppModule][S20], L18–21; [Audit migration][S21], L23. Source/Knowledge/Citation schemas are not centrally registered. Runtime wires Village creation only for these business capabilities. Existing Audit action/FK supports VillageCreated, not Knowledge/Citation/assessment/retirement.

Knowledge claim, revision and Village-link rows all reject UPDATE/DELETE/TRUNCATE. Therefore adding `active -> retired` by updating existing claim rows is incompatible with the present immutable storage; a separately reviewed lifecycle representation is needed. This is not a recommendation to remove immutability triggers.

## 3. Separate PR snapshots and exact interface expectations

All three PRs were **OPEN / NOT MERGED** at review. Base SHA in each live PR metadata was `77471b987f5feee63f8f1c48d7ed3c2f0f1418a1`. Full GitHub patch inventories: #92 seven files, #93 eight files, #96 seven files.

| PR / exact reviewed head                                                                           | Actual proposal                                                                                                                                                                                                                                                  | Compatibility disposition                                                                                                                                                                                    |
| -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [#92](https://github.com/Qaryati-Team/Qaryati/pull/92): `4b10040f34b2e62e6854c937b0fcb548622faa5e` | Creation-only composition, real Knowledge/Citation persistence, scoped policy/source lookup, freshly-created-claim capability, same-manager/backend/transaction checks and initial evidence versions 0→1→N; required external D16/eligibility/Audit participants | Separate dependency, not on main. No material-revision path, authoritative current pointer or lifecycle initialization. Does not resolve D01/D02/D03 or provide real rights/Audit authority                  |
| [#93](https://github.com/Qaryati-Team/Qaryati/pull/93): `f871acd9e0ffe17d814e099d45412c24e4ec9af0` | Protected assessment migration/writer; adds Village and trusted principal to writer call; locks claim and evidence head                                                                                                                                          | Concrete conflict with unresolved current selection: writer uses `MAX(meaning_revision)`. Assessment snapshot semantics and writer signature require coordinated agreement                                   |
| [#96](https://github.com/Qaryati-Team/Qaryati/pull/96): `24a3e0a7e64e0d6af71b80ec833fab34d836e82c` | Retirement application: exact T_C authorization, locked current target, active-to-retired CAS port, required Audit and precommit retired-state check                                                                                                             | Legitimate proposed consumer requirements, not implemented Knowledge lifecycle storage. No adapter/migration selects current meaning or changes lifecycle. Unknown lifecycle is rejected, not assumed active |

### 3.1 Confirmed #93 mismatches and boundaries

- **Current selection:** [PostgresVerificationAssessment.append L64–88](https://github.com/Qaryati-Team/Qaryati/blob/f871acd9e0ffe17d814e099d45412c24e4ec9af0/src/modules/verification/infrastructure/persistence/postgres-verification-assessment.ts#L64) locks the claim, selects `MAX(meaning_revision)` at L73, then checks `knowledge_citation_head`. Main storage can hold supplied, noncontiguous revisions and does not mark admission/currentness. A lock makes the read serialized against cooperating writers; it does not make MAX an accepted admitted-current definition. Replace this inference with the selected Knowledge-owned snapshot contract before protected integration; do not silently accept it here.
- **Evidence reference:** [assessment migration L27–38](https://github.com/Qaryati-Team/Qaryati/blob/f871acd9e0ffe17d814e099d45412c24e4ec9af0/src/modules/verification/infrastructure/persistence/verification-assessment.migration.ts#L27) independently references `(claim_id,meaning_revision)` and `(claim_id,evidence_version)`. These FKs prove two typed existences, not that the referenced evidence event belongs to the assessed meaning. Main head is claim-wide. Decide whether this is an aggregate watermark with revision-filtered evidence membership, or requires same-meaning event binding. The former is not inherently invalid; neither interpretation is accepted by this review. No adequacy guarantee follows from either FK.
- **Empty evidence:** writer L51–52 and migration L21–22 require assessment evidence version ≥1; Citation storage permits an empty head 0. This is a real representation difference requiring an assessment admission decision, not permission to weaken D16 or make a zero-evidence assessment succeed.
- **Call signature:** main `VerificationAssessmentWriter.append(candidate,reason,tx)` becomes `append(candidate,villageId,principal,reason,tx)` in [#93 ports L73–83](https://github.com/Qaryati-Team/Qaryati/blob/f871acd9e0ffe17d814e099d45412c24e4ec9af0/src/modules/verification/application/assess-knowledge.ports.ts#L73). #93 updates its handler call at L265–272. This is a deliberate coordinated port change, not an observed compile failure; consumers/test doubles outside its diff need reinspection before composition.
- The writer validates trusted human actor but is not a standalone V authorization/evidence/Audit service. Assessment independence still requires authoritative author/all-material-editor history; no real editor provider is supplied by this PR.

### 3.2 Confirmed #96 expectations, not fabricated implementations

[Retirement ports L25–62](https://github.com/Qaryati-Team/Qaryati/blob/24a3e0a7e64e0d6af71b80ec833fab34d836e82c/src/modules/retirement/application/retire-knowledge.ports.ts#L25) require `loadLocked()` returning meaning revision and lifecycle, plus `markRetired()` CAS. [Handler L184–213](https://github.com/Qaryati-Team/Qaryati/blob/24a3e0a7e64e0d6af71b80ec833fab34d836e82c/src/modules/retirement/application/retire-knowledge.ts#L184) checks expected meaning and active state, then requires the same meaning and retired state after writing and at precommit. No evidence version is in this target/intent: whether concurrent evidence changes should affect retirement is an explicit decision, not an implemented expected-evidence guard.

`checkRetired` is registered at L205 and calls `loadLocked` again. Its future adapter must support reentrant same-unit reads/locks without registering fresh policy checks after SEC-02 closes registration. The same constraint applies to Verification target rechecks. There is no existing retirement adapter on which to assert a late-registration bug or claim a passing PostgreSQL lifecycle test.

Runtime PolicyDecision defaults privileged T_C to deny without the special fixture mode; positive synthetic tests do not issue U01 authority. [Public exclusion guard](https://github.com/Qaryati-Team/Qaryati/blob/24a3e0a7e64e0d6af71b80ec833fab34d836e82c/src/modules/retirement/domain/retirement-lifecycle.ts#L7) is only a veto: `active` still does not grant classification/publication rights. Main KnowledgeReader has no lifecycle field; its real eligible-record/disclosure adapters must enforce retirement exclusion before public queries if later activated.

## 4. D01–D08 decision matrix

Owner names below identify coordination responsibility, not an invented approval or exclusive permission to code. Policy acceptance is separate from these technical questions.

| Packet decision                    | Status / current evidence                                                                                                                     | Owner coordination                                                         | Concrete unresolved decision                                                                                                                                                                                                        |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D01 current/lifecycle/numbering    | PROPOSED: admitted-current pointer, initial 1 and next+1. BLOCKED current/lifecycle integration; no persisted authoritative head or lifecycle | Member 3 Knowledge; Member 4 assessment/retirement; Member 2 Village scope | What is current, when does a revision become admitted, who updates it, how initialize existing rows, and how represent retirement without changing meaning/history? MAX must not substitute for this decision                       |
| D02 expected snapshot/CAS          | PROPOSED: full meaning/evidence/association guard in `content.revise`; actual storage uniqueness is not this CAS                              | Members 3/4; Member 1 commit timing                                        | Is expected evidence caller-supplied or captured during prepare? Which evidence changes invalidate admission/review, and how does retired state participate in CAS? Define safe-integer exhaustion and no implicit allocation/retry |
| D03 current vs historical Citation | ACCEPTED policy: retain exact provenance; PROPOSED intent/authority mapping; BLOCKED current-only guard                                       | Members 3/1; Member 4 snapshot consumer                                    | Which intents may append to old revisions, does that advance the aggregate head, and how are current evidence subsets reconstructed? Exact FK existence is not current-only authority                                               |
| D04 initial evidence / D16         | ACCEPTED canonical D10/D16 policy; PROPOSED review handle and snapshot semantics; BLOCKED real evaluator                                      | Member 3 with Members 1/4                                                  | Who provides trusted adequacy, what exact meaning/origin/rights decision is rechecked, and when must evidence changes cause reevaluation? No scoring or citation-count shortcut                                                     |
| D05 Source-use / scoped policy     | ACCEPTED exact default deny/trusted attribution; PROPOSED Knowledge W and attribution W scope mapping; UNKNOWN concrete rights/grants         | Members 1/3                                                                | How is initial attribution authorized for a new claim without Village-to-object escalation? Who issues exact principal/Source/target/purpose eligibility, including revision binding where needed?                                  |
| D06 typed Audit                    | ACCEPTED D11/D13 atomicity and typed-reference direction; BLOCKED real Knowledge/Citation/assessment/retirement actions/providers             | Member 4 with Members 1/2/3                                                | Agree action ownership, actual target FKs, per-event vs per-operation granularity, retained reason/time and same-physical-unit participation; VillageCreated is insufficient                                                        |
| D07 global writer ordering         | SEC-02 implementation is MERGED; shared claim primitive is MERGED; global content/current/lifecycle protocol remains PROPOSED                 | Members 1/3/4, Member 2 for Population                                     | Require all current/revision/Citation/assessment/retirement writers to use one protocol; define lifecycle/head order and pure precommit rechecks. No implicit trigger or parent-writer change is authorized here                    |
| D08 Population mapping             | ACCEPTED D08 population policy; actual immutable observation ID; PROPOSED application bridge                                                  | Member 2 Population with Members 3/1/4                                     | Map observation-native persistence without fabricating meaningRevision=1. Population correction/admission and its D08 exceptions remain separate from Knowledge lifecycle decisions                                                 |

UNKNOWN where evidence is absent: actual source rights, U02 classification, U01 grants/appointments and acceptance of the detailed engineering choices. No signatures or technical acceptance are inferred from PR text, CI success or GitHub Admin membership. The linked Issue #29 acceptance discussion is not independently adjudicated by this review.

## 5. Current meaning and evidence snapshot compatibility

| Producer / consumer                              | Actual snapshot                                                                                               | Compatible now?                                                                                                        |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Knowledge revision storage → admission host      | Exact stored key plus editor/reason/time; no current/lifecycle                                                | Only immutable identity/storage. Full current/evidence/association CAS adapter is absent                               |
| KnowledgeReader → write/assessment/retirement    | Eligible Village-scoped revision and optional disclosed statement                                             | No: this read result is not trusted currentness, lifecycle, evidence head or author/editor proof                       |
| Citation storage → Knowledge current-only append | Exact revision key + claim-wide evidence CAS                                                                  | Exact persistence yes; current/lifecycle check and historical authority remain unresolved                              |
| #92 → material revision / #96                    | Fresh single-Village creation and exact initial events only                                                   | No current/lifecycle initialization is supplied; the creation capability must not become a historical attachment route |
| Knowledge → #93 target/writer                    | Application expects current meaning + evidence + independence history; writer infers MAX and locks claim/head | BLOCKED until the current contract and evidence watermark meaning agree                                                |
| Knowledge → #96 target/writer                    | Current meaning + active/retired lifecycle, no evidence version                                               | BLOCKED: lifecycle storage/CAS is absent; evidence relevance and post-retirement writer behavior need decisions        |

## 6. Shared writer protocol — PROPOSED, not accepted

1. Use one existing IdentityUnitOfWork owner, READ COMMITTED as currently implemented. Authenticate trusted principal and acquire existing IAM authorization locks before protected content reads. No nested unit/independent Audit commit.
2. Lock affected Knowledge claims in the primitive's ordinal order, sequentially; then the selected current/lifecycle state and evidence heads in an agreed deterministic order. A new claim's own inserted row is a separate creation case, not a current-pointer initialization policy.
3. Under locks, validate actual Village association, accepted admitted-current identity/lifecycle and the applicable expected meaning/evidence snapshot. No MAX fallback, resetting evidence versions, silent number reallocation or stale-current-to-historical fallback.
4. Append immutable meaning/evidence and the agreed current/lifecycle CAS transition, preserving original author/all material-editor provenance and every old citation. Perform mandatory typed Audit in that same physical transaction. Denial/failure poisons the unit even when caught.
5. Register business/participation/D16/source-use rechecks and final IAM checks only during the business callback. Rechecks must be pure with respect to registration. SEC-02 then closes registration, executes business checks, forces deferred constraints and executes final authorization before physical commit. Expiry detected at final authorization must abort. This does not guarantee validity beyond the defined logical authorization boundary before physical commit.
6. Conflicts and deadlocks are bounded failures, not automatic retries/idempotent success. Lost commit acknowledgement remains indeterminate/unavailable. Historical Citation, retirement racing with evidence, and reassessment after meaning changes require their own accepted semantics/tests.

The existing `insertRevision` primitive does not explicitly acquire the shared claim lock or update an admitted-current head. PostgreSQL FK locks protect referential integrity but do not establish the missing business CAS/numbering contract. No specific deadlock/race result is claimed without the two-connection tests below. #93 takes raw single-claim/head locks rather than the shared batch-order primitive; compatible exclusion is plausible for one claim, but writer-wide ordering has not been demonstrated. Do not introduce a parent INSERT trigger or disable immutable history to bridge this gap.

## 7. Risks in priority order

1. **High — activation blocker:** #93 writer L73 uses MAX as current; main repository accepts supplied revisions, no admission/current marker. Required: Member 3-owned current contract and consistent target/writer implementation before assessment integration.

2. **High — activation blocker:** Main claim/history immutable; #96 ports L25–62 require current active→retired CAS with no storage adapter. Required: Agree lifecycle ownership/representation and concurrency with material revision; do not update protected history directly.

3. **High — activation blocker:** Real D16/source-use/typed Audit/author-editor providers remain missing; #92 still uses synthetic external participants in tests. Required: Supply reviewed real providers and same-unit failure evidence; no operational success from test fixtures.

4. **Medium — snapshot compatibility:** #93 independent meaning/event FKs and aggregate evidence head; empty-0 versus assessment ≥1. Required: Define watermark membership and zero-state semantics; test old/current/historical event combinations.

5. **Medium — cross-writer integration:** #93 raw locks, #96 repeated loadLocked, main revision primitive, SEC-02 closed registration. Required: Enforce common order and pure reentrant target reads; test caught errors and both concurrent outcomes.

6. **Medium — public projection:** Read ports expose no lifecycle/authoritative current snapshot; #96 exclusion helper is not query wiring. Required: Implement approved eligible record/field projection before lookup/count/page; unknown/retired remain concealed.

## 8. Test evidence and proposed PostgreSQL matrix

**No application, Jest, PostgreSQL, Docker or migration tests were run in this review.** Status vocabulary: PASS/FAIL describes an executed check at its stated scope; SKIPPED is not PASS; NOT EXECUTED means no run. Every proposed integrated scenario below is NOT EXECUTED here. Absence of an accepted contract is a readiness blocker, not a fabricated test failure.

**Externally verified CI evidence — PASS:** PR #92's dedicated `knowledge-creation-postgres` job in [GitHub Actions run 45486325975](https://github.com/Qaryati-Team/Qaryati/actions/runs/45486325975) executed **16/16 PostgreSQL integration tests successfully, with zero skipped**, including both SEC-02 final-authorization expiry/rollback cases. The inspected job logs confirm checkout and PR head **`4b10040f34b2e62e6854c937b0fcb548622faa5e`** and the 16/16 result. This is externally executed CI evidence verified during documentation review, not application/database tests executed by this documentation task. The new cross-PR revision/lifecycle/concurrency scenarios proposed below remain **NOT EXECUTED**; #92's creation-only evidence does not demonstrate them.

#92 body still describes head `9de5218` and author-reported local 16/16; the exact-head CI evidence above supersedes that independent-execution limitation. Successful workflow conclusions were also verified for [#93 run 45449273371](https://github.com/Qaryati-Team/Qaryati/actions/runs/45449273371) and [#96 run 45469026775](https://github.com/Qaryati-Team/Qaryati/actions/runs/45469026775), but their job logs/per-suite counts were not inspected. #93 reports 128 PostgreSQL PASS / 111 SKIPPED; #96 reports 118 PASS / 111 SKIPPED. Those counts remain attributed PR reports, not tests executed by this task or combined-tree acceptance.

| ID   | Existing coverage / proposed scenario                                                          | Review execution status and required result                                                                                                                                |
| ---- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RV01 | [claim-lock integration][S22], L141–150, L225–296                                              | NOT EXECUTED; existing tests cover independent connections, order, rollback/release and explicitly no current selection. Do not infer D01 acceptance                       |
| RV02 | [Knowledge storage integration][S23], L202–210 and L284                                        | NOT EXECUTED; duplicate supplied revision uniqueness is covered by test code, not guarded material-revision allocation                                                     |
| RV03 | Two material revisions with same expected meaning/evidence/lifecycle snapshot                  | NOT EXECUTED; exactly one full content/evidence/head/Audit transaction succeeds; loser has no fragments or renumber/retry                                                  |
| RV04 | Citation vs material revision, both lock acquisition outcomes                                  | NOT EXECUTED; current-only stale write fails; an explicitly authorized historical intent follows its separate rules without changing meaning                               |
| RV05 | Assessment vs revision/Citation/historical supplementation                                     | NOT EXECUTED; same accepted current definition and evidence membership at prepare/write/precommit; no inherited assessment on changed meaning                              |
| RV06 | Retirement vs material revision/Citation, duplicate retirement                                 | NOT EXECUTED; accepted lifecycle/version CAS, preserved history, permitted outcomes defined before assertions; never assume retired allows W                               |
| RV07 | Initial creation #92 with SEC-02 grant expiry after all writes                                 | NOT EXECUTED locally; PR test code checks both Knowledge W and attribution W expiry, complete rollback and no late registration; does not establish material/lifecycle CAS |
| RV08 | Mandatory typed Audit failure, wrong target/principal, denied D16/source use, caught SQL error | NOT EXECUTED; real production participants in one manager/backend/transaction; no receipt or surviving partial rows                                                        |
| RV09 | #93 evidence 0, old-revision head event, noncontiguous supplied meaning numbers                | NOT EXECUTED; enforce the selected snapshot contract rather than automatic MAX/event-identity assumptions                                                                  |
| RV10 | Foreign/closed unit, sorted multi-claim locks, pure repeated loadLocked at precommit           | NOT EXECUTED; no late register/registerAuthorization, lock release after commit/rollback, bounded contention and safe errors                                               |
| RV11 | Retirement/currentness-aware protected reads and public suppression                            | NOT EXECUTED; eligibility before query/count/pagination, no private statement/source/relationship leaks; active alone grants no publication                                |

Future local PostgreSQL execution must be explicit opt-in against only `127.0.0.1:5432/qaryati_src02_test`, with credentials supplied locally, validated owned disposable schemas, synthetic data, safe cleanup and independent connections. Keep synchronize/migrationsRun disabled. Never copy the broader environment profile of another PR as authorization to access a shared database. Missing opt-in means SKIPPED / database execution NOT EXECUTED, not PASS.

## 9. Recommended next independent slice and entry criteria

**Recommendation — PROPOSED:** a Knowledge-owned guarded material-revision content adapter for the existing `KnowledgeAdmission.reviseMaterialMeaning`, joining the merged repository and claim lock with the accepted current/lifecycle/evidence snapshot. It must deliver actual compare-and-append behavior and rollback tests, not another unrelated test-only storage model. It can be developed independently of merging #93/#96, but must publish one interoperable snapshot contract for those consumers. #92 remains the separate creation composition; do not duplicate it.

Entry criteria before that implementation:

- Record D01/D02 current identity, initialization/numbering and expected-evidence semantics; agree with Member 4 how lifecycle changes compete with revision and assessment. An explicit state row is a proposal, not an approved table or backfill algorithm.
- Resolve #93 MAX inference and watermark/zero-state choices against that contract. Agree #96 loadLocked/markRetired semantics and whether evidence affects retirement conflict.
- Agree D07 lock order, pure precommit behavior and ownership with Member 1/4; preserve existing SEC-02 final checks.
- Define actual typed Knowledge/Citation Audit and trusted D16/source-use participation requirements. Keep activation blocked while real providers are absent; synthetic acceptance fixtures are tests only.

Expected work areas after acceptance: `knowledge/application/knowledge-admission.ports.ts` if expected snapshot input changes; a concrete content/current snapshot adapter under `knowledge/infrastructure/persistence/`; a separately reviewed additive state migration only if selected; focused real PostgreSQL revision tests. Member 4 coordinates its target loaders/writers, Member 1 authority timing, Member 2 Village/Population constraints. No production file is changed by this review.

No material-revision endpoint, lifecycle migration, Source rights, operational grants, real-data import, public classification or Audit provider is activated. Issues #28/#72 remain incomplete until their actual integrated criteria pass; this readiness document neither closes them nor approves any open PR.

[S01]: ../../src/modules/knowledge/application/knowledge-admission.ts
[S02]: ../../src/modules/knowledge/application/knowledge-admission.ports.ts
[S03]: ../../src/modules/knowledge/application/knowledge-reader.ts
[S04]: ../../src/modules/knowledge/application/knowledge-read.ports.ts
[S05]: ../../src/modules/knowledge/infrastructure/persistence/typeorm-knowledge.repository.ts
[S06]: ../../src/modules/knowledge/infrastructure/persistence/knowledge.migration.ts
[S07]: ../../src/modules/knowledge/application/knowledge-claim-lock.ports.ts
[S08]: ../../src/modules/knowledge/infrastructure/persistence/typeorm-knowledge-claim-lock.ts
[S09]: ../../src/modules/sources/infrastructure/persistence/typeorm-citation-evidence.repository.ts
[S10]: ../../src/modules/sources/infrastructure/persistence/citation-evidence.migration.ts
[S11]: ../../src/modules/sources/application/citation-evidence.ports.ts
[S12]: ../../src/modules/sources/infrastructure/citation-identity-policy.ts
[S13]: ../../src/modules/sources/infrastructure/citation-source-use.ts
[S14]: ../../src/modules/identity/infrastructure/unit-of-work.ts
[S15]: ../../src/modules/identity/application/policy.ts
[S16]: ../../src/modules/verification/application/assess-knowledge.ports.ts
[S17]: ../../src/modules/verification/application/assess-knowledge.ts
[S18]: ../../src/modules/identity/infrastructure/identity-store.ts
[S19]: ../../src/database/database-options.ts
[S20]: ../../src/app.module.ts
[S21]: ../../src/modules/audit/infrastructure/change-audit.migration.ts
[S22]: ../../test/knowledge-claim-lock.integration.ts
[S23]: ../../test/knowledge-production-persistence.integration.ts
