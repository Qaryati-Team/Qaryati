# Member 3 — Restricted Knowledge Claim-Row Lock Infrastructure

## Approved scope and baseline

Branch `feature/member3-knowledge-revision-concurrency`; inspected clean HEAD/local and live remote main `4b7b1f0fbd7f1749ce344b97cccafd74cd94cba3`. Related [#28](https://github.com/Qaryati-Team/Qaryati/issues/28) and [#72](https://github.com/Qaryati-Team/Qaryati/issues/72).

The user approved a reusable transaction-scoped claim lock only, explicitly **not** an authoritative current-revision definition. [E17-A2](PHASE_4_STANDING_FEATURE_IMPLEMENTATION_POLICY_E17.md) permits this covered development; it does not confer operational rights, field classifications, source adequacy or Audit acceptance.

PR [#88](https://github.com/Qaryati-Team/Qaryati/pull/88), reviewed head `0a68eff225c180d7775db919024bbbfd0e61023e`, and [#89](https://github.com/Qaryati-Team/Qaryati/pull/89), reviewed head `e99b96cf17376fa8f13326c9ea3b5e8d19e90a5b`, remain OPEN / NOT MERGED at review. [#86](https://github.com/Qaryati-Team/Qaryati/pull/86), `f56e4920668f2ac56f1d94851e59cfbafec82b9b`, is also unmerged. No code from those branches is imported/duplicated or assumed on main.

## Actual primitive and bounded guarantees

KnowledgeClaimLock.acquire accepts a nonempty array of existing factory-created KnowledgeClaimId values and the caller's opaque TransactionContext. TypeOrmKnowledgeClaimLock uses the actual manager provided by existing IdentityUnitOfWork, validates an active unreleased QueryRunner and executes only parameterized `SELECT id FROM knowledge_claim WHERE id=$1 FOR UPDATE` for new lock targets. No DataSource, independent transaction, revision query, metadata projection, mutation, Audit substitute or runtime provider is introduced.

Input data values are captured before awaits, without invoking array accessors; forged IDs, holes, malformed results and throwing runtime inputs fail safely. IDs are deduplicated and sorted by explicit JavaScript ordinal string order, independent of locale and database collation. Manager/runner identity and active state are rechecked after each awaited lock query. Missing claims, inactive/foreign contexts and database failures all produce the same KnowledgeClaimLockError message, with no target identity, existence category, SQL detail or cause.

Shared weak state keyed by the actual transaction-scoped manager tracks acquired IDs and the highest new ID across primitive instances. Reacquisition of held claims is allowed; acquiring a previously unheld lower ID is rejected before another query. Overlapping acquire calls on the same manager are rejected/poisoned rather than racing the order tracker. Callers must await sequentially. Actual IdentityUnitOfWork creates a transaction-scoped manager; custom bridges must not reuse that manager as a new unit or substitute capabilities.

Every protected-operation failure calls the configured owner's deny(), including invalid inputs, missing rows, ordering errors and SQL failures. Catching the bounded error does not restore the owning transaction. A foreign/closed handle cannot be used to poison an unrelated UnitOfWork; the primitive rejects it and cannot commit through it. No success receipt is returned, only void. PostgreSQL releases its row locks with the owner's commit/rollback; the primitive has no independent unlock/commit method.

This primitive is **not authorization**: a future caller must establish trusted scope before protected locking. It is not wired into the existing repository, handlers, Citation implementation, or public/runtime graph. Therefore it currently changes no insertRevision/admission behavior and does not yet fix end-to-end stale-current writes or force arbitrary SQL writers to follow an application protocol.

The supported lifetime is one uninterrupted owning UnitOfWork. A caller must not roll back to a savepoint that unwinds acquired locks and then rely on the primitive's acquisition history; abort that unit instead. No nested transaction/savepoint protocol is added here.

## Required lock order

The proposed host protocol is:

1. Authenticate and acquire required IAM policy locks using existing contracts.
2. Acquire all needed Knowledge claims in the primitive's ordinal order, before revision/evidence writes or FK-induced lock upgrades.
3. Read/guard the authoritative current meaning **only after its contract is accepted**.
4. Acquire/update evidence heads, then append exact events and mandatory typed Audit on the same manager.
5. Run required source/admission/policy checks and finish the single owning UnitOfWork.

The primitive enforces only its claim-level ordering and participation; it cannot inspect whether an outer caller already took IAM/evidence locks in reverse order. Shared-Village/batch operations must identify all affected claims up front. No IAM mutation API opening an independent transaction should be called while holding claim locks. No claim of global deadlock freedom or automatic retry is made; timeout/deadlock/database errors abort the protected operation and poison the unit. Actual lock timeouts remain caller/test configuration, not a new production policy.

## Current-revision contract required before proceeding — BLOCKED

No MAX(meaning_revision), numbering allocation, current-head column/table, trigger or current-only append method is implemented. Existing insertRevision remains an insert-only supplied-value primitive and may store out-of-order numbers; the new lock does not reinterpret those rows as admitted/current meaning.

Before current-only citations or material revision admission can use this primitive, record an accepted technical contract specifying:

- The authoritative current meaning identity: an explicit admitted head or an explicitly accepted derivation, including lifecycle/admission status, initialization and legacy/out-of-order values. Highest stored number is not silently accepted.
- Which owner advances that identity, immutable revision key/number rules, and expected-revision conflict behavior. No idempotency/retry semantics are inferred.
- All actual meaning writers and Citation writers participating in the same lock/guard protocol, with validation after waiting for the lock and the agreed isolation assumptions. A lock on one side alone is insufficient.
- Which evidence snapshot/head guards a material admission decision and how initial exact-revision evidence is attached atomically without an independent nested UnitOfWork.
- Scope/actual Village association and shared-claim restrictions, complete author/material-editor provenance, trusted source-use/adequacy and mandatory typed Knowledge/Citation Audit.
- A separate explicitly authorized historical attachment operation, if required, rather than using historical storage as a fallback for stale current-only commands.

Those decisions remain PROPOSED/BLOCKED for integration. D10/D11/D13/D15/D16 remain ACCEPTED policies; source rights, real grants and classifications remain UNKNOWN where not evidenced. Member 3 coordinates current meaning and writer integration, Member 1 policy/final transaction boundaries, Member 4 Audit/assessment snapshots, and Member 2 affected Village/Population boundaries. No other member's approval is fabricated. Population mapping remains unchanged.

## Tests and safety

Unit tests execute the production primitive for ordinal/deduplicated/reentrant order, reverse-order and overlap rejection, missing/malformed rows, hostile runtime data, inactive/released/foreign capabilities and poisoning through actual UnitOfWork logic with a test manager.

The opt-in PostgreSQL suite reuses the existing safe KnowledgeProductionDatabase helper and actual Identity/Village/Knowledge migrations and repository. All seeded claims/statements/actors are synthetic. Two independent UnitOfWork connections coordinate using promise barriers and inspect their own pg_backend_pid/pg_blocking_pids to establish actual waiting, not an arbitrary sleep. Bounded polling waits for an observed lock state with a deadline; finally blocks release gates and await participants so cleanup cannot strand test units. Database statement_timeout and test lock_timeout bound failures.

Cases verify contention/release after commit and rollback, reverse multi-claim input ordering, independent claims, same actual manager/runner/backend, poisoned rollback of staged actual revision rows, closed/foreign/inactive handles, timeout recovery and unchanged supplied revision numbering. These do not prove Citation current-only behavior, two guarded meaning revisions, real operational authorization/Audit or a current-head definition; those tests remain blocked until the contract and actual adapters exist.

Only `127.0.0.1:5432/qaryati_src02_test`, `qaryati_test_user`, explicit KNOWLEDGE_TEST_ALLOW_SCHEMA=true and CITATION_TEST_DB_USER/CITATION_TEST_DB_PASSWORD are used. Missing opt-in/credentials skips; no fallback database or .env is loaded. The existing helper creates random validated owned schemas and cleans only them, keeping synchronize=false, migrationsRun=false and logging=false. No production/shared schema or real data is touched. Failed setup still attempts cleanup and releases initialized connections.

Run locally from the existing PowerShell session without sharing the secret:

```powershell
$env:KNOWLEDGE_TEST_ALLOW_SCHEMA = 'true'
$env:CITATION_TEST_DB_USER = 'qaryati_test_user'
$knowledgeSecret = Read-Host 'Local test database password' -AsSecureString
$knowledgeCredential = [System.Net.NetworkCredential]::new('', $knowledgeSecret)
try {
  $env:CITATION_TEST_DB_PASSWORD = $knowledgeCredential.Password
  npm.cmd run test:integration -- --runTestsByPath test/knowledge-claim-lock.integration.ts
} finally {
  Remove-Item Env:CITATION_TEST_DB_PASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:CITATION_TEST_DB_USER -ErrorAction SilentlyContinue
  Remove-Item Env:KNOWLEDGE_TEST_ALLOW_SCHEMA -ErrorAction SilentlyContinue
  $knowledgeCredential = $null
  $knowledgeSecret = $null
}
```

No password is logged/written to a file or literal command. The driver necessarily receives a transient process environment secret. Actual execution results are reported separately; a skipped PostgreSQL suite means lock/concurrency/rollback behavior is NOT EXECUTED, not passed.

References: [adopted policies](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md), [ADR-002](../architecture/adr/ADR-002-PERSISTENCE-AND-TRANSACTIONS.md), [F02–F05](../architecture/M3_CONTRACT_INTEGRITY_REFINEMENT.md), [Knowledge storage](MEMBER_3_KNOWLEDGE_PRODUCTION_PERSISTENCE.md), [Knowledge admission](MEMBER_3_KNOWLEDGE_ADMISSION.md). The earlier broad concurrency recommendation is narrowed by the user's explicit current-contract restriction.

Stop at the review checkpoint. No commit/push/PR/merge, new migration, current-definition assumption or runtime activation occurs here.
