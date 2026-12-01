# Bounded Knowledge Creation HTTP

**PROPOSED / UNREGISTERED / SYNTHETIC-ONLY.** Issue #28 stays open.
Baseline: `e16266b6b720fc1bd42ddbcbe07a7301eb97ccb8` on
`feature/member3-knowledge-create-http`. No dependency on unmerged #131, #135,
#138 or #144 and no source copied from them.

## Endpoint and ownership

`POST /api/v1/villages/:villageId/knowledge-claims` delegates directly to the
merged #92 `createKnowledgeCreationIntegration(...).create` contract through a
trusted server-injected application token. It creates no nested UnitOfWork,
permissive provider or alternative business orchestration. The controller is
absent from AppModule. Existing global AuthenticationGuard and the private
authenticated-request registry supply the execution context; no actor is read
from payload or headers other than the existing authentication mechanism.

## Proposed transport contract

The merged #107 DTO/descriptor-based mapper supplies exactly `statement`,
`reason`, and nonempty `origins`, each containing an existing opaque `sourceId`
and optional nonblank `locator`/`usageContext`. Village comes only from the path.
The existing ValidationPipe rejects unsupported parsed body properties and
invalid types; native factories enforce domain values. PostgreSQL text NUL is
rejected before execution. Opaque non-UUID identities remain valid.
Authority, actor/principal/grant, generated claim ID, revision, importance,
classification, inline Source registration and invented kind/category fields
are not accepted. The mapper's Proxy/raw transformation limitations documented
in the merged HTTP contract foundation remain unchanged.

Receipt: `{ claimId, meaningRevision: 1 }`, using the actual committed admission
result only. No evidenceVersion, recordedAt, Source metadata, actor or public
eligibility is manufactured. The handler promise must complete its physical
transaction before a 201 response; the integration test pauses actual COMMIT
and checks the HTTP promise and outside-reader isolation.

Proposed mappings: invalid transport/native intent 400; denied 403; missing 404;
conflict 409; unsupported 422; unavailable/throwing dependencies 503. These map
actual application outcomes, not guessed internal denial causes: an Attribution
or Source-use persistence failure currently surfaces as unavailable (503).
All successful/error responses are no-store through a controller-local subclass
of the shared sanitized exception filter, including authentication failures.

The OpenAPI draft instead proposes kind/references/changeReason and a receipt
with Village/revision/evidenceVersion/result. Those fields do not all exist in
the actual application command/result. This implementation does not silently
alter the draft or claim approved REST semantics. API-Dog/OpenAPI alignment
requires review before activation.

## Security and transaction boundaries

Existing real AuthenticationService, PolicyDecision, Knowledge authorization,
Citation Identity/Policy, Source-use enforcement, protected Source identity
lookup, claim lock, immutable revision persistence, exact initial Citation
targets, head CAS and IdentityUnitOfWork/SEC-02 are reused. Knowledge W and exact
object Attribution W remain independent. Tests provision synthetic grants only;
server-preallocated claim scope is not an operational grant-issuance solution.

The real `PostgresKnowledgeD11Audit` and its merged opt-in migration are used in
the PostgreSQL tests. Test-only participant wrappers expose the actual owning
manager and bind an authenticated server principal before Citation Audit. They
delegate both KnowledgeClaimCreated and KnowledgeCitationEvidenceAppended to
the real provider, never VillageCreated or no-op Audit. Protected rows, two
Citation events, head and all three typed Audit records are inspected in tests.

The merged host rechecks admission during its ordinary precommit checks; it
does not itself register a D16 authorization-phase callback after deferred
constraints. A trusted evaluator must establish that final revalidation through
the supplied owning transaction. The synthetic evaluator in these tests does
so explicitly, retaining its review and adding no callback during finalization.
The final-D16 case changes test authority only after deferred checks and requires
rollback of staged real typed Audits. This is not an implemented real evaluator
or operational D16/U04 authority. Village eligibility and lifecycle composition
also remain required external providers, not inferred from Village existence.

Independent Member 4 concern: `PostgresKnowledgeD11Audit.appendKnowledge()`
correlates event/claim/revision/Village/actor but lacks provider-level SourceId
equality correlation. No reachable mismatch is demonstrated in this bounded
repository-controlled path. The provider is unchanged; Population #136 does
not fix Knowledge Audit. Coordination remains under #28/#29.

## Creation/current-meaning compatibility

Merged creation stores revision 1 but does **not** initialize
`knowledge_current_meaning`. No MAX fallback or implicit backfill is added here.
Consequently creation alone does not make the claim available through an
explicit-current-only reader. The authoritative initialization/authority/Audit
composition requires a separate coordinated change, not a hidden POST side
effect. This is a bounded transport/integration slice, not a complete activated
create/read lifecycle. Historical meaning/citation rows remain immutable.

The precise existing path is `KnowledgeCreateController.create()` → injected
`createKnowledgeCreationIntegration(...).create()` →
`KnowledgeAdmission.create()`/its owning UnitOfWork →
`TypeOrmKnowledgeCreationContent.prepare()` and `create()` →
`TypeOrmKnowledgeRepository.insertClaim()` (claim, revision 1, Village link) →
claim lock → `KnowledgeInitialCitationEvidence.attach()`/typed Citation
repository → mandatory Knowledge Audit → SEC-02 finalization and commit.
Neither the creation content adapter nor that composition calls
`TypeOrmKnowledgeCurrentMeaning.initialize()`. That separate pointer adapter
owns the explicit `INSERT INTO knowledge_current_meaning`; revision insertion
alone creates no pointer. Explicit-current readers cannot select the new claim
until authoritative initialization occurs.

A separate coordinated correction must bind the existing initialize operation
to the exact newly persisted claim, Village and revision 1 under the same owner.
Member 1/3 must establish trusted original initialization authority and pure
reentrant participation before protected claim locking; initialization must fit
the accepted IAM → claim → pointer → evidence-head ordering without a new lock
or upgrade. Member 4 must coordinate typed Audit coverage and rollback, while
the Knowledge owner integrates the existing persistence port and opt-in schema
dependencies. Required evidence includes atomic pointer/claim/revision/Citation/
Audit commit, complete rollback on failed authority/Audit, wrong or missing
association/revision rejection and successful resolution through the real
current-meaning provider. Actual production registration remains separately
gated. None of that correction is implemented in this controller or imported
from an unmerged branch.

## Tests and CI

The focused HTTP suite uses the real Nest validation, authentication registry
and problem filter with a synthetic session store. PostgreSQL tests use actual
merged migrations/repositories/composition, real IAM-backed PolicyDecision and
typed D11 Audit. D16, Source-use and Village eligibility remain synthetic.

Twelve PostgreSQL cases cover successful exact persistence; Knowledge W,
Attribution W and wrong Village denial; Source-use/D16 rejection; missing/failing
Audit; caught real SQL failure; real database-clock grant expiration with
authority rollback; final D16 rejection; and an observed actual-COMMIT barrier.
The prepared coverage was initially unexecuted; the successful operator execution
below now supplies local database evidence, not hosted verification.
Early fixture TypeScript errors were corrected before final validation.

The CI extension invokes this suite separately with
`CITATION_TEST_ALLOW_SCHEMA=true`, its own JSON report and actual Jest exit
status. It reuses existing loopback PostgreSQL 18/restricted credentials and
owned-schema cleanup. Strict validation requires one exact suite and all twelve
exact titles once, passing, with zero failures/skips/pending/todo and the checked
out PR head. Existing SEC-02 122, Reservation 54, Initial Admission 16 and Village
Read 7 gates remain unchanged: standalone dedicated target **199 + 12 = 211**.
No unmerged inventory is included. YAML, nine Bash scripts and two JavaScript
scripts pass syntax checks; strict verifier fixtures pass one valid and 54
negative cases, preserving all eight existing suite gates and other jobs.
Conditional reconciliation with #131, corrected #135, #138 and #144 would yield
**306** dedicated cases: their conditional 294 plus these 12. This is not an
executed combined-tree result; recount paths, titles and totals after actual
merges, preserving every gate. No unmerged tests are included here.

Final agent-executed validation on this working tree:

| Check                                                            | Result                                                               |
| ---------------------------------------------------------------- | -------------------------------------------------------------------- |
| Focused creation HTTP Jest                                       | 24/24 PASS, one suite                                                |
| Full Jest                                                        | 1935/1935 PASS across 54 suites; zero failures/skips; 94.128 seconds |
| Typecheck, build, ESLint                                         | PASS                                                                 |
| Changed-file Prettier, tracked/untracked whitespace, local links | PASS                                                                 |
| Workflow syntax / strict report fixtures                         | PASS; 1 positive + 54 rejection cases                                |

The agent's earlier discovery found **12 SKIPPED, one skipped suite, zero
executed**, because approved credentials were unavailable in that session.
That historical discovery was not a database pass and is superseded for local
verification by the operator's subsequent real isolated PostgreSQL execution:
**12/12 PASS, 1/1 suite PASS, zero failures and zero skips**, suite time
**30.887 seconds**, total **31.841 seconds**. All twelve cases passed, including
actual persistence, independent authorization failures, mandatory Audit failure,
caught SQL rollback, database-clock authorization expiry, final D16 rejection
and the actual PostgreSQL COMMIT barrier.

This is operator-reported validation of the local working tree, not an agent
rerun, independent hosted CI or a claim that committed HEAD alone includes these
uncommitted files. No execution-time content fingerprint was supplied. The final
review changes only this evidence document; implementation, tests and workflow
remain unchanged, so no new database execution is required for this update.
Fresh exact-head hosted CI remains pending after publication.

## Secure operator PostgreSQL rerun

Use only the existing `127.0.0.1:5432/qaryati_src02_test` database and restricted
`qaryati_test_user`. The reused helper pins that destination, validates owned
schema names and keeps synchronize/migrationsRun false. No database or grants
are provisioned by this sequence:

```powershell
$securePassword = Read-Host 'Password for local qaryati_test_user' -AsSecureString
$testCredential = [pscredential]::new('qaryati_test_user', $securePassword)
try {
  $env:CITATION_TEST_ALLOW_SCHEMA = 'true'
  $env:CITATION_TEST_DB_USER = 'qaryati_test_user'
  $env:CITATION_TEST_DB_PASSWORD = $testCredential.GetNetworkCredential().Password
  npm.cmd run test:integration -- --runTestsByPath test/knowledge-create-http.integration.ts --verbose
} finally {
  Remove-Item Env:CITATION_TEST_DB_PASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:CITATION_TEST_DB_USER -ErrorAction SilentlyContinue
  Remove-Item Env:CITATION_TEST_ALLOW_SCHEMA -ErrorAction SilentlyContinue
  $testCredential = $null
  $securePassword = $null
}
```

Remaining gates: exact-head hosted CI, human review,
original current-pointer initialization, real D16/eligibility/rights providers,
Member 4 integrity coordination, accepted HTTP contracts and explicit activation.
No U01 grant, U02 disclosure classification, U04 source right, migration/runtime
registration, read/revision/citation route, Source CRUD or Issue #28 closure.

- [REST contract](../architecture/api/REST_API_CONTRACT.md)
- [Merged request contract](MEMBER_3_KNOWLEDGE_CREATE_HTTP_CONTRACT.md)
- [Merged creation integration](../../src/modules/knowledge/infrastructure/knowledge-creation-integration.ts)

## Final local engineering review

Fresh focused Jest passed **24/24** (20.843 seconds); full Jest passed
**1935/1935 across 54 suites** (94.128 seconds), zero failures/skips. Typecheck,
build, ESLint, changed-file Prettier, tracked/untracked whitespace, local links,
workflow syntax and the **1 positive + 54 negative** strict verifier fixtures
passed. The six-file review found no new defect requiring implementation or test
changes. All four stashes and recovery branches remain intact; nothing staged.

**READY FOR BOUNDED PUBLICATION REVIEW**, not merge, runtime activation or
complete create/read lifecycle readiness. Corrected local PostgreSQL execution
is operator-reported and complete; independent exact-head hosted CI and human
review remain pending. Current-pointer initialization and operational provider
composition remain separate coordinated work. No new database run is required
for this document-only finalization.
