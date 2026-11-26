# Knowledge-owned Current Meaning Provider foundation

**PROPOSED / UNREGISTERED / SYNTHETIC-TEST-ONLY INITIALIZATION AND ADVANCEMENT.** Related [#28](https://github.com/Qaryati-Team/Qaryati/issues/28) and [#72](https://github.com/Qaryati-Team/Qaryati/issues/72). Verified base: `3dd04231f5531151669ccebeef619bbc185e0002`, after human merge of creation-only PR #92. This foundation does not approve D01–D08, admit a claim, enable Material Revision, Verification or Retirement, or grant operational authority.

## Evidence and contract status

E17-A2 permits assignment-aligned synthetic development; real D09/D11/D13/D15/D16, U01/U02/U04 and human-only merge remain binding. Existing Knowledge persistence accepts supplied immutable revision numbers in any numerical order. The merged claim-row lock deliberately does not define authoritative current meaning. Neither highest number, insertion order nor timestamp is authority.

| Reviewed dependency                                                            | Exact head / state at inspection                   | Consequence                                                                                                                                                 |
| ------------------------------------------------------------------------------ | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [#102](https://github.com/Qaryati-Team/Qaryati/pull/102)                       | `9a66d6dc48e3457f07c1c2b49796e3d27cea8d32`, MERGED | Verification target requires `CurrentMeaningDecisionProvider.resolveLocked(villageId, claimId, tx)` and fails closed without a separately accepted provider |
| [#93](https://github.com/Qaryati-Team/Qaryati/pull/93)                         | `cc27c2a9644b1f80acd69e2095c260a3565fbae4`, OPEN   | Latest Member 4 comment reports replacing MAX with a required provider; branch reconciliation/validation still requested. No code imported                  |
| [#96](https://github.com/Qaryati-Team/Qaryati/pull/96)                         | `24a3e0a7e64e0d6af71b80ec833fab34d836e82c`, OPEN   | Retirement lifecycle/authority/Audit remain separate; current meaning cannot imply active status                                                            |
| [#97](https://github.com/Qaryati-Team/Qaryati/pull/97#issuecomment-7164194166) | `30b7bec8dad27425475e8efad53e2025de783777`, OPEN   | Explicit pointer, CAS, no backfill and separate lifecycle proposed by Member 3; no joint acceptance found in reviewed comments                              |
| [#100](https://github.com/Qaryati-Team/Qaryati/pull/100)                       | `6d5781acbefe90e59da83ee91d82f73bf5ee9770`, OPEN   | Latest comment reports required provider replacing MAX; revision INSERT trigger/lock interaction remains separate Member 3 review work. Not imported        |
| [#104](https://github.com/Qaryati-Team/Qaryati/pull/104)                       | `5810fb8f6fe76b21fd9d038d2dc1d42291a83474`, OPEN   | Population's native observation/citation integration is independent and unchanged                                                                           |

ACCEPTED: preserve immutable historical meaning, exact typed references, trusted scope, atomic important-change Audit, safe disclosure and fail-closed unknown authority. PROPOSED: this table, initialization/transition rules, authority seam, single-Village writer restriction and future orchestration. BLOCKED: runtime activation until actual authority/admission/typed Audit and cross-module writer contracts are accepted and tested. UNKNOWN: real grants, Source-use rights and field classifications where evidence is absent. A merged document or provider signature is not business-contract acceptance.

## Schema and proposed transition semantics

[Migration](../../src/modules/knowledge/infrastructure/persistence/current-meaning.migration.ts) adds only `knowledge_current_meaning`: one row per `knowledge_claim`, safe positive `meaning_revision`, and an immediate composite FK to `knowledge_revision(claim_id, meaning_revision)`. No lifecycle, source or evidence-version columns. No parent triggers or changes. No rows are backfilled. Reversal refuses populated pointers; DELETE/TRUNCATE and claim-key reassignment are rejected. The new [EntitySchema](../../src/modules/knowledge/infrastructure/persistence/current-meaning.entity.ts) and migration are absent from runtime/central registration. Apply only in opted-in disposable test schemas after the existing Knowledge migration.

[Knowledge-owned port](../../src/modules/knowledge/application/current-meaning.ports.ts) and [adapter](../../src/modules/knowledge/infrastructure/persistence/typeorm-current-meaning.ts):

- `resolveLocked(villageId, claimId, tx)` returns only the explicit retained pointer or `unavailable`; unavailable poisons the owner even if a caller ignores the result. Its shape is structurally compatible with merged #102, without importing Verification into Knowledge production code.
- `initialize(villageId, claimId, suppliedRevision, tx)` performs an explicit INSERT; duplicate initialization conflicts. Future operational initialization must occur only after actual successful admission, evidence and typed Audit in the same unit. This slice does not wire that operation.
- `advance(villageId, claimId, expectedCurrent, suppliedRevision, tx)` atomically compares the exact expected pointer, changes it to an explicitly supplied **different retained** revision, and conflicts on mismatch/missing head. No automatic retry, upsert, increment, numbering allocation or historical repair.
- Numerical direction is deliberately not admission chronology: the foundation can select a lower retained number by explicit CAS. This is a **PROPOSED synthetic fixture semantic**, not permission to revert production meaning. Joint policy must define actual permitted transitions before activation.
- Writes require exactly one stored Village association matching the request until shared-claim scope is accepted. Reads validate actual membership but never certify lifecycle/public eligibility. A per-claim pointer does not independently decide shared-Village admission.

## Trusted authority and physical transaction

There is no permissive/default authority implementation. The optional `CurrentMeaningAuthority` is a **PROPOSED trusted internal transaction-scoped seam**; a missing, denied, throwing or unevaluable dependency prevents protected pointer/association access and writes. No caller actor ID, permission flag or approval Boolean is accepted by the API. All positive implementations supplied by this slice are in tests only.

A future real implementation must establish trusted purpose/scope through Member 1's actual policy, then pure final revocation checks. It must coordinate D16/admission, initial evidence and mandatory typed Knowledge Audit for actual admitted writes. The seam alone does not prove those dependencies or issue authority; this is not an authorized business service. No fake production D16 or Audit provider is supplied.

The adapter uses the existing `IdentityUnitOfWork.manager(tx)` only. It validates the active unreleased QueryRunner and manager/connection identity, pins the runner for the transaction, revalidates after awaits, and acquires the real `TypeOrmKnowledgeClaimLock` before reading associations/pointers or doing CAS. It creates no DataSource, transaction or independent commit. Foreign/inactive handles reject; failures poison only the supplied owning unit (a foreign owner cannot be poisoned through an unrelated UnitOfWork).

Proposed order: trusted IAM scope/locks -> claims in ordinal order -> explicit pointer -> evidence heads -> mandatory typed Audit. The pointer adapter never takes evidence locks. SEC-02 normal callbacks are pure liveness/participation checks; final authorization callbacks recheck the same captured authority request without registering further callbacks. A caught failed operation cannot restore commit eligibility. Direct SQL writers are not magically made participants: complete writer-wide ordering, evidence snapshot CAS and lifecycle/Audit orchestration still require accepted integration. Do not roll back to savepoints and reuse the claim lock's tracked acquisition state.

### Verification nesting: pre-established IAM authority is required

The actual merged `PostgresVerificationTargetStore.loadLocked()` first takes `FOR UPDATE OF c` on the Village-associated claim, then calls `resolveLocked()`. The pointer provider subsequently calls `CurrentMeaningAuthority.authorize()` before reusing/reacquiring that **already-held claim lock on the same transaction**. Therefore the owner must establish trusted IAM authority, IAM locks and the exact transaction-bound participation **before entering Verification at all**. The nested `authorize` call must validate that existing participation reentrantly, not start a second authorization/lock phase. The same requirement applies when a trusted caller has already taken the claim lock directly.

Calling `PolicyDecision.evaluate()` from this nested callback is unsafe as an integration default: the real implementation calls `AuthorityState.lock()`, and the real IdentityStore acquires the shared IAM advisory lock. If IAM was not already established before the outer claim lock, this reverses the required IAM -> claim order. No such new lock or policy re-entry is introduced here. The primitive cannot prove that an arbitrary injected authority respects that order. A real pre-established/reentrant authority receipt adapter and shared writer acceptance remain **BLOCKED**, not supplied by the synthetic callback.

The added composition tests execute merged Verification target, the new provider, real Citation persistence/migrations and the actual evidence head on one physical transaction. They take the real IAM shared lock **before** Verification and use a synthetic transaction-bound receipt; the receipt callback acquires no IAM lock and makes no PolicyDecision call. They verify explicit revision 7 rather than retained maximum 13/latest insertion 2, all retained editor identities, evidence version 1, reentrant claim locking and no extra callback registration at finalization. A missing pointer rolls back a staged real revision while preserving prior Citation/head/synthetic Audit. This proves bounded composition mechanics only **when executed**; neither the synthetic receipt nor the real advisory-lock SQL proves actual scoped V authority, production lock-order safety, lifecycle eligibility or typed Verification Audit.

### ABA limitation — unresolved production contract

The proposed fixture transitions compare only the current revision **value**. If explicit transitions revisit an earlier retained identity (`7 -> 2 -> 7`), a stale client holding expected 7 can subsequently satisfy CAS again; the pointer row contains no evidence of that intervening roundtrip. Claim locking serializes each operation but does not detect ABA across committed transactions. New Unit/PostgreSQL regressions intentionally record this current behavior, and a direct PostgreSQL no-op UPDATE is tested separately against the existing trigger. Rejected no-op updates do **not** prevent ABA through different retained revisions.

No production restoration rule, revision numbering/monotonicity requirement or generation-counter solution is selected or implemented. Before history-sensitive admitted transitions are enabled, Members 1/3/4 must accept how intervening transitions are detected or constrained and what expected-current actually guarantees. Evidence version and retirement lifecycle remain separate; they are not silently used as an ABA fence. The synthetic roundtrip is not approval to restore historical production meaning.

## Tests and execution boundary

[Unit tests](../../test/current-meaning-provider.spec.ts) exercise the real provider, claim lock and SEC-02 with synthetic database/authority doubles. [PostgreSQL tests](../../test/current-meaning-provider.integration.ts) use the actual new migration/EntitySchema/provider and existing immutable Knowledge repository/parent migrations. Synthetic retained revisions 7, 13 and then 2 deliberately distinguish explicit current meaning from highest number and insertion order. No real historical data or operational authority.

Coverage targets: explicit initialization, absent pointer/no inference or backfill, exact retained revision FK, actual Village scope, unsafe versions, expected-current conflicts, duplicate initialization, shared physical manager/backend, caught SQL/logical failures, final synthetic authority loss, immutable history, independent-connection claim contention/CAS and migration replay/non-destructive reversal. Test-source existence is not execution evidence; PostgreSQL PASS/SKIPPED must be reported from actual runs separately. Synthetic authority loss is not proof of a production IAM adapter or operational Audit integration.

**Historical operator-reported local execution before these refinements:** 20 PostgreSQL tests passed, 0 failed, 0 skipped, in 12.269 seconds. This is local operator evidence for the previous file version, not an agent-executed run, final-head evidence or independent GitHub CI evidence. The revised composition/ABA/finalization tests require a fresh actual PostgreSQL run; their database behavior remains **NOT EXECUTED** until that run is recorded. Prior success must not be carried forward to the revised suite.

Reuse only the approved helper's `127.0.0.1:5432/qaryati_src02_test`, `qaryati_test_user`, validated random `knowledge_prod_test_*` owned schemas, `KNOWLEDGE_TEST_ALLOW_SCHEMA=true` and runtime `CITATION_TEST_DB_USER` / `CITATION_TEST_DB_PASSWORD`. Missing opt-in/credentials skips; no .env or unrelated secret is read, no fallback database is used. `synchronize=false`, `migrationsRun=false`, logging disabled. Explicit migration execution/cleanup belongs only to those disposable test schemas.

Focused command after secure runtime configuration:

```powershell
npm.cmd run test:integration -- --runTestsByPath test/current-meaning-provider.integration.ts --verbose
```

## PR #105 final-authorization SQL liveness refinement

The review of head `3c0c863ef0ef97080f5e6efcafc2e7c8070c8a23` identified that an authority callback could catch a SQL error and return true after SEC-02 had already forced deferred constraints. QueryRunner JavaScript flags alone do not prove PostgreSQL liveness. The provider now executes `SELECT 1` on the same owning manager after a successful final authority recheck and revalidates participation. A failed probe poisons the owner and returns only the existing sanitized persistence error. No new checks are registered during finalization; shared IdentityUnitOfWork and CI are unchanged.

One additional Unit regression covers the swallowed-error/probe/poison path. One additional deterministic PostgreSQL regression stages actual revision 17 and pointer advancement from 7, verifies their owning-manager visibility, and injects SQL division by zero during final authorization. The synthetic callback catches SQLSTATE `22012` and deliberately returns true. Explicit phase evidence and exact sanitized rejection prevent a failed assertion from satisfying the expected outcome; a durable snapshot must show complete rollback of revision, pointer, Village association and provenance. The original 24 PostgreSQL scenarios remain unchanged; the updated suite contains **25** tests.

The previous operator-reported 24/24 result remains historical evidence for the previous content. It is not evidence for this refinement. Current database execution requires fresh explicit opt-in and credentials; skipped tests are not passes. Independent exact-head PostgreSQL CI is deferred until the overlapping #104/#106 workflow work is reconciled. ABA, revision allocation, lifecycle, real authority and closed-registration Retirement reentry remain unresolved activation blockers; this fix accepts no new transition semantics.

**Subsequent operator-reported local verification of the SQL liveness refinement:** PostgreSQL **25 passed, 0 failed, 0 skipped, 38.349 seconds**. The new regression, `rolls back staged revision and pointer when final authority swallows an owning-manager SQL error and returns true`, passed in **764 ms**. This supersedes the credential-free agent invocation that discovered but skipped all 25 tests; it is not agent-executed PostgreSQL or independent exact-head CI evidence. No execution-time content fingerprint was supplied, so exact byte correspondence cannot be independently established. Implementation and tests are unchanged during this publication update.

The preceding refinement checkpoint actually executed focused Unit **38 PASS**, full Jest **1561 PASS / 39 suites**, typecheck/build/ESLint and changed-file Prettier/whitespace **PASS**. The requested code-level SQL liveness fix is implemented and locally verified, with PostgreSQL success attributed to the operator. Independent exact-head CI for **all 25 tests** remains **PENDING** coordinated #104/#106 workflow reconciliation; not all requested review changes are resolved. No CI, shared UnitOfWork, authority, runtime or transition semantics change is included.

## Remaining coordination

Member 3 must obtain/record actual current-pointer initialization, numbering, admitted transition and expected evidence-snapshot contracts before joining this primitive to KnowledgeAdmission. Member 1 supplies scoped authority and final checks; Member 4 supplies accepted typed Audit and independently reviewed Verification/Retirement participation. Retirement remains separate from meaning identity; no active/retired inference or Source/publication rights. No change to Citation heads, existing revision/admission behavior, runtime registrations, controllers, migrations owned by another slice, or open PR branches. Issues #28/#72 remain incomplete.

## Compatibility checkpoint status delta — updated main

This section supersedes only the earlier **repository-status snapshot**, not the original implementation baseline or evidence above. The feature branch was fast-forwarded from `3dd04231f5531151669ccebeef619bbc185e0002` to verified `origin/main` **`43fb57d276446a5418801c96434fb656e69afc02`**. Incoming paths were checked against all seven untracked files, including file/directory overlaps: none existed. SHA256 comparisons verified all seven files were preserved byte-for-byte across the fast-forward. Only this document is edited for this compatibility checkpoint; no implementation/test correction was required or made. No stash, deletion, overwrite, rebase, merge commit or main-branch update occurred.

### Incoming implementation and contract compatibility

| PR / current state                                                                                           | Verified change and effect on this foundation                                                                                                                                                                                                              |
| ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [#92](https://github.com/Qaryati-Team/Qaryati/pull/92), MERGED at `3dd04231f5531151669ccebeef619bbc185e0002` | Already included in the original implementation baseline. Creation remains separate from pointer initialization and does not accept a current-meaning or lifecycle rule                                                                                    |
| [#94](https://github.com/Qaryati-Team/Qaryati/pull/94), MERGED at `edb8a6ce1c0f29cbd49a50f465cfffaa751d51d1` | Adds governance/permission regression tests and documentation. No shared PolicyDecision, UnitOfWork, Knowledge schema or pointer code change                                                                                                               |
| [#96](https://github.com/Qaryati-Team/Qaryati/pull/96), MERGED at `846391939a1f51da0f08018d63581527ce4252d4` | Adds an unregistered controlled-retirement application/domain boundary. It requires a separate lifecycle target, writer and typed Audit; this pointer is not its complete target adapter                                                                   |
| [#97](https://github.com/Qaryati-Team/Qaryati/pull/97), MERGED at `43fb57d276446a5418801c96434fb656e69afc02` | Adds the [revision-readiness review](MEMBER_3_KNOWLEDGE_REVISION_READINESS.md). Its historical PR states are pinned snapshots; its explicit PROPOSED status and unresolved D01–D08 decisions remain. Merge is not current-pointer or ABA-policy acceptance |

Incoming changes add ten paths; they do not alter the existing Verification selector interface, claim lock, Knowledge persistence/admission, Citation migration/head semantics, IdentityUnitOfWork or PolicyDecision. There is no incoming file conflict with this seven-file foundation. Structural Verification compatibility and retained-history semantics remain unchanged; production integration remains blocked independently of successful compilation.

**Confirmed Retirement integration constraint, not a new runtime activation:** [RetirementTargetStore](../../src/modules/retirement/application/retire-knowledge.ports.ts) requires a target containing exact meaning **and lifecycle**. [RetireKnowledgeApplication.execute/checkRetired](../../src/modules/retirement/application/retire-knowledge.ts) checks active-to-retired state and re-enters `loadLocked()` through a normal precommit callback. The current provider registers normal/final checks on each `resolveLocked()` business-phase call. Therefore a future Retirement loader must not blindly invoke this registering method from `checkRetired` after SEC-02 closes registration: that composition would be rejected/poisoned. A reviewed, pure reentrant precommit read/participation contract is still required; no such adapter or mode is invented here. This limitation was already identified in section 3.2 of the now-merged readiness document. Keep pre-established IAM authority/lock ordering, lifecycle, expected evidence snapshot and mandatory typed Audit separate. No existing Retirement implementation is modified.

### Population dispositions are not Knowledge Current Meaning acceptance

The exact [Issue #71](https://github.com/Qaryati-Team/Qaryati/issues/71) decisions were reviewed:

- [Member 1 comment 7167461418](https://github.com/Qaryati-Team/Qaryati/issues/71#issuecomment-7167461418): ACCEPTED bounded Population IAM/SEC-02 and shared physical transaction contract; independent Population W and Source Attribution W, final failure mapped to unavailable, original grant identity retained and complete rollback.
- [Member 2 comment 7167666952](https://github.com/Qaryati-Team/Qaryati/issues/71#issuecomment-7167666952): ACCEPTED WITH CONDITIONS for Member 2-owned initial Population admission orchestration, immutable ObservationId/Village association, native initial Citation/head participation and separate Admission/Citation Audit.
- [Member 4 comment 7166352579](https://github.com/Qaryati-Team/Qaryati/issues/71#issuecomment-7166352579): ACCEPTED WITH CONDITIONS for typed `PopulationObservationAdmitted` targeting the actual observation; Citation Audit is distinct. Real typed providers, exact transaction/CI evidence and operational rights remain prerequisites.

These are bounded **Population** dispositions. They do not accept Knowledge current-pointer initialization/advancement, numbering, shared claims, D16 admission, a Knowledge lifecycle schema, authority seam, ABA behavior or typed Knowledge Audit. D08 unknown-period authority and operational Source-use/U04 remain blocked as stated in those decisions. No new authority or production adapter is inferred.

### CI reuse review and publication separation

The merged [CI workflow](../../.github/workflows/ci.yml), job `knowledge-creation-postgres`, provides a reusable **future pattern**, not Current Meaning execution evidence: checkout exact PR head with credentials disabled, assert actual HEAD, disposable PostgreSQL 18 with loopback-only binding, random masked runtime passwords, restricted `qaryati_test_user`/`qaryati_src02_test`, no shared volumes, owned schemas and strict Jest JSON file/count/no-skip assertions. Its existing gate requires exactly **16 Knowledge Creation tests** and both SEC-02 expiry cases; it does not run this Current Meaning suite. Future reuse must deliberately use this suite's actual count and `KNOWLEDGE_TEST_ALLOW_SCHEMA` opt-in without weakening the existing 16-test job or confusing PR-head execution with combined-tree evidence. **No CI file is changed or workflow dispatched here.**

PR [#104](https://github.com/Qaryati-Team/Qaryati/pull/104), head `5810fb8f6fe76b21fd9d038d2dc1d42291a83474`, and [#98](https://github.com/Qaryati-Team/Qaryati/pull/98), head `6dec4fd1418b4f9ad12fe95e9a422017d71cb47a`, remain OPEN with CHANGES REQUESTED for independent PostgreSQL execution evidence. Their branch/combined-tree remediation and any reported conflict-resolution requirement remain separate work; neither branch is updated or repaired by this checkpoint.

At this inspection GitHub metadata returned `mergeable=true` for both PRs. That indicates textual mergeability at the sampled moment, not passing combined-tree checks, independent PostgreSQL evidence or resolution of every reported branch/CI conflict requirement. No conflict remediation is claimed on either PR.

### Historical evidence and updated-base verification boundary

At the **original implementation base `3dd04231f5531151669ccebeef619bbc185e0002`**, the previous local checkpoint reported:

- Focused Unit: **37 PASS**.
- Full Jest: **1468 PASS / 37 suites**.
- Operator-reported actual PostgreSQL: **24 PASS, 0 failed, 0 skipped, 14.902 seconds**.

These are historical, pre-fast-forward results. The PostgreSQL result is operator-reported local evidence, not an agent-executed run or independent final-head CI evidence. It supersedes the earlier 20-test historical result for that old base only. None of these numbers is verification of main `43fb57d...`; updated-base static/Unit outcomes must be reported from this checkpoint's actual commands separately. A fresh actual **24-test PostgreSQL run on the updated base** remains required, with zero skips. The explicit ABA limitation and all non-activation/authority/Audit restrictions above remain unchanged.

Updated-base commands actually executed at this checkpoint on `43fb57d276446a5418801c96434fb656e69afc02` with the seven preserved uncommitted files:

- `npm.cmd run typecheck`: **PASS**.
- `npm.cmd run build`: **PASS**.
- `npm.cmd run lint`: **PASS**.
- `npm.cmd test`: **1560 PASS / 39 suites**, including the unchanged 37-test Current Meaning Unit suite.
- Changed-file Prettier and whitespace checks: **PASS** for all seven files; local documentation references verified.
- Updated-base PostgreSQL: **NOT EXECUTED**. The approved opt-in/user/password environment was absent; the previous 24/24 operator result is not reused as updated-base or independent CI evidence. No database was accessed for this checkpoint.

### Publication evidence delta — subsequent operator execution

After the compatibility checkpoint above, the operator reported a fresh actual run against the updated base **`43fb57d276446a5418801c96434fb656e69afc02`**: **24 passed, 0 failed, 0 skipped, 16.567 seconds**, using the focused `test/current-meaning-provider.integration.ts` suite. This supersedes the preceding checkpoint's updated-base **NOT EXECUTED** status for operator-reported local execution only; the preceding text is retained as historical evidence of what the agent executed at that checkpoint.

The **24/24 in 14.902 seconds** result remains historical evidence on original base `3dd04231f5531151669ccebeef619bbc185e0002`; it is not the updated-base run. The earlier 20-test result also remains historical. The latest static/Unit results remain typecheck/build/ESLint PASS, focused Unit **37 PASS**, full Jest **1560 PASS / 39 suites**, and changed-file Prettier/whitespace PASS.

The latest PostgreSQL result is **operator-reported local evidence, not agent-executed PostgreSQL or independent exact-head GitHub Actions evidence**. No execution-time file fingerprint or independently verifiable run artifact was supplied; exact correspondence to the operator-tested bytes cannot be independently established. No implementation/test changes are made during publication. Independent exact-head PostgreSQL CI remains **PENDING**; the existing 16-test creation job is not evidence that this 24-test suite executed.

This evidence update does not accept the proposed Current Meaning contract, resolve ABA, supply real trusted authority/Audit, enable Retirement precommit reload through a registering resolver, or authorize admission/runtime activation. All PROPOSED / UNREGISTERED / synthetic-test-only initialization and advancement limitations above remain.

References: [E17-A2](PHASE_4_STANDING_FEATURE_IMPLEMENTATION_POLICY_E17.md), [claim lock boundary](MEMBER_3_KNOWLEDGE_REVISION_CONCURRENCY.md), [integration plan](MEMBER_3_KNOWLEDGE_CITATION_PRODUCTION_INTEGRATION_PLAN.md), [ADR-002](../architecture/adr/ADR-002-PERSISTENCE-AND-TRANSACTIONS.md), [ADR-003](../architecture/adr/ADR-003-AUTHENTICATION-AUTHORIZATION-AND-AUDIT.md), [merged Verification provider interface](../../src/modules/verification/infrastructure/persistence/postgres-verification-target.ts).
