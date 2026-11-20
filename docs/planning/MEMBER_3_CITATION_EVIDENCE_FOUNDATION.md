# Member 3 — Citation Evidence Foundation

- Related: [SRC-02 #72](https://github.com/Qaryati-Team/Qaryati/issues/72), parent [#28](https://github.com/Qaryati-Team/Qaryati/issues/28).
- Baseline: `938f32c02a0de3698ca5939c70f081c4fcc7bc8e`; branch `feature/member3-citation-evidence-persistence`.
- **PROPOSED foundation only.** The user approved this bounded implementation plan; this is not final F02/F05, API, ERD, production schema, source-rights or cross-module contract acceptance.
- Delivery checkpoint: implementation/checks only, then user review. No commit, push or PR before that checkpoint is approved.

## Existing dependencies and boundaries

PRs [#76](https://github.com/Qaryati-Team/Qaryati/pull/76) (protected Sources), [#67](https://github.com/Qaryati-Team/Qaryati/pull/67) (Knowledge reads) and [#75](https://github.com/Qaryati-Team/Qaryati/pull/75) (VillageCreated Audit) were verified **OPEN / NOT MERGED** when planning. Their code is not imported, copied, modified or assumed present. Even #75 supports no Citation audit target. No production Source, Knowledge revision or Population revision table exists at this baseline.

The merged Citation and EvidenceEvent values describe supplied exact-revision evidence, but do not establish target existence, scope, version allocation, source rights, adequate historical origin or a committed audit. KnowledgeRevision preserves structural meaning only; Population currently supplies domain observations without persisted revision rows. Existing shared opaque security handles and IdentityUnitOfWork are reused; no owner module is changed.

This slice implements **supplementation of an existing eligible revision** through new application-owned ports. It implements no initial claim admission, material revision, source registration/metadata maintenance, public archive, verification, endpoint or production citation migration. D10/D16 admission stays with the content owner; supplementation cannot retroactively authorize an invalid admission or transfer verification/publication rights. D08 Population exceptions remain unchanged.

## PROPOSED application contract

- AppendCitationEvidence has separate Knowledge and Population entry points using their existing factory-created identity values and VillageId. It builds the existing Citation against that exact subject and expected meaning revision; it accepts no caller actor, role, grant, event ID, server time or verification/public flag.
- EvidenceIdentity must authenticate runtime context provenance and provide the trusted principal/actor reference. CitationEvidencePolicy must establish exact operation/type/Village/object and existing-source-use scope, then register commit-critical revocation/expiry checks in the same unit. No permissive production implementation is supplied.
- KnowledgeEvidenceHost and PopulationEvidenceHost are separate owner ports, not a generic unenforced database target. They must restrict actual Village associations/eligible reads, use genuine typed revision FKs and atomically compare **both** heads plus insert the exact immutable event in the supplied transaction. There is no production host adapter until those tables/contracts exist.
- Evidence head zero means an empty stream; event versions are positive safe integers. Matching heads propose one increment, with explicit exhaustion at Number.MAX_SAFE_INTEGER. Meaning revision never changes in supplementation. Subject-wide numbering across meaning revisions is a **PROPOSED fixture/local direction**, not accepted H03 head ownership or assessment snapshot semantics.
- All required dependencies are present before writes. Exact authority/source eligibility is checked before protected head reads. Missing/restricted sources are concealed as denied. Missing targets mean absent in the authorized view; no other Village links, citation locators, source metadata, actor or evidence details appear in the bounded result.
- The coordinator owns one UnitOfWork for citation-only supplementation. Head compare/append and mandatory typed audit use that same opaque transaction. Any callback failure poisons the active unit before propagation, including a caught required-audit error. No success receipt is returned before UnitOfWork completes its commit checks/commit.
- CitationEvidenceAudit is a **PROPOSED** mandatory consumer seam with separate typed actions. It is not the VillageCreated-only implementation or acceptance by Member 4. Real adapters must bind actual typed event/actor targets, generate trusted audit time, preserve protected evidence and abort on failure.
- Stale meaning/evidence or a false CAS result conflicts, without retry or duplicate append/audit. No idempotency key, exact replay success, source equivalence algorithm, REST status mapping or F05 helper is introduced. A generated event-ID collision is a bounded dependency failure with rollback, not automatic replay.
- Inputs/head responses are captured from own data descriptors once; getters/unsupported fields/forged identity values fail. Events and receipts are immutable. Foreign failures become bounded unavailable, never raw SQL/private strings. Known failure codes are runtime-allowlisted before returning them.

## Test-only PostgreSQL relational prototype

`test/support/citation-evidence-postgres.ts` is **not production persistence**. It creates separate `ce_knowledge_*` and `ce_population_*` subject/revision/evidence/audit tables in one disposable schema. A key-only source fixture supplies synthetic IDs; it does not duplicate #76's source storage, metadata, policies or migration.

Each evidence table has a real composite `(subject_id, meaning_revision)` FK to its own typed revision table, a source fixture FK, per-subject evidence-version uniqueness and safe-integer constraints. Each audit table has a typed composite FK to its corresponding evidence event. A single authoritative fixture subject row supplies both heads. Deferred constraints verify the final evidence head equals the contiguous append stream; UPDATE/DELETE/TRUNCATE of fixture evidence/audit rows are rejected. Separate conditional UPDATE statements perform CAS under the supplied IdentityUnitOfWork manager. TypeORM stays inside test infrastructure, never domain/application interfaces.

These fixtures exercise a candidate algorithm and actual constraints only when run. Passing them would not prove that real owner revision tables, protected Source adapters, Audit integration, assessment snapshots or final schema exist. They are not production migrations and are never registered in application/CLI configuration.

Connection is fixed to **127.0.0.1:5432 / qaryati_src02_test**, with role **qaryati_test_user**. Only CITATION_TEST_DB_USER and CITATION_TEST_DB_PASSWORD provide credentials; `.env`, global DB_NAME/DB_HOST and alternate databases are not used. Missing credentials skip the suite without connecting; a different supplied role fails before connecting. synchronize=false, migrationsRun=false and logging=false are explicit. A generated `citation_test_<32 hex>` schema is created; cleanup validates that exact owned identifier before dropping it. No database is created/dropped, and no unrelated schema or production data is touched.

## Checks and secure local execution

From the repository root, the implementation checks are:

```powershell
npm.cmd run typecheck
npm.cmd run build
npm.cmd run lint
npm.cmd run format:check
npm.cmd test -- --runTestsByPath test/citation-evidence.spec.ts
npm.cmd test
npm.cmd run test:integration -- --runTestsByPath test/citation-evidence.integration.ts
git diff --check
```

To execute only the authorized PostgreSQL suite from your existing PowerShell session, enter the password securely at the local prompt. It is not printed, placed in shell history, written to a file or committed. The environment variable is removed in finally; no secret should be pasted into chat or test reports.

```powershell
$env:CITATION_TEST_DB_USER = 'qaryati_test_user'
$citationTestSecret = Read-Host 'Local citation test database password' -AsSecureString
$citationTestPointer = [IntPtr]::Zero
try {
    $citationTestPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($citationTestSecret)
    $env:CITATION_TEST_DB_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($citationTestPointer)
    npm.cmd run test:integration -- --runTestsByPath test/citation-evidence.integration.ts
} finally {
    Remove-Item Env:CITATION_TEST_DB_PASSWORD -ErrorAction SilentlyContinue
    if ($citationTestPointer -ne [IntPtr]::Zero) {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($citationTestPointer)
    }
    $citationTestSecret.Dispose()
}
```

Unit tests cover typed exact binding, both-head conflicts, overflow, trust/denial, mandatory dependencies, immutable inputs/events, hostile inputs/responses/errors, safe receipts, no automatic retry and commit-before-success. PostgreSQL cases cover separate typed/source/audit FKs, independent sources, old-revision retention, monotonic stream, deterministic two-connection contention, meaning races, head/stream consistency, atomic audit/post-insert/revocation rollback, caught-error poisoning, protected Village reads, append-only triggers and duplicate/replay failures.

**PostgreSQL validation remains NOT EXECUTED until that suite actually runs with credentials.** A SKIPPED suite is not database evidence. Report final commands and PASS/FAIL/SKIPPED separately; no CI/production integration result is claimed here.

Local checkpoint results: focused Jest **58/58 PASS**; full Jest **687/687 PASS in 15 suites**; typecheck/build/ESLint and changed-file Prettier **PASS**. PostgreSQL: **15 SKIPPED / NOT EXECUTED**, credentials unavailable in the agent process. Repository format:check **FAILS on 93 unchanged CRLF-only files**; none is reformatted by this slice. No commit, push or PR has been performed at this checkpoint.

## Remaining integration decisions

H01/H03/K06: owner-published revision mapping, one real head writer, sequencing, source reassertion and assessment snapshots. H02/K07: duplicate/retry/replay identity. H04/H05/K05/K08/K10: actual Source reuse, metadata history, protected projections and safe outward errors. H06/K09: typed Citation audit targets, granularity and physical transaction participation. H07: optional F05 helpers remain unaccepted. H08: genuine production owner tables/FKs, isolation/lock ordering and migrations. U01/U02/U04: real authority/classifications/rights remain independent and unresolved where evidence is absent.

See [SRC-01 implementation plan](MEMBER_3_SRC01_IMPLEMENTATION_PLAN.md), [M3 application design](MEMBER_3_SRC01_M3_APPLICATION_DESIGN.md), [HIS-01 application review](MEMBER_3_HIS01_APPLICATION_CONTRACT_REVIEW.md), [F02–F05 refinement](../architecture/M3_CONTRACT_INTEGRITY_REFINEMENT.md), [adopted D04/D08/D09/D10/D11/D13/D15/D16](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md) and [E17-A2](PHASE_4_STANDING_FEATURE_IMPLEMENTATION_POLICY_E17.md). All new technical seams remain PROPOSED, without fabricated human acceptance. Issues #72/#28 are not completed or closed by this foundation.
