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

## Historical final local engineering review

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

## Historical synchronization and lifecycle integration checkpoint - December 2, 2026

Evidence captured while reconciling the human-started merge of main
**ad9b9124457af2d7a2484aee6ed1e7fd4f4dd6f0** into published head
**d8003aa7ad39b0233a1a728f5979b17ba5b5f310**. This is a review of the resolved
working tree, not a fabricated resulting commit or continuously updated PR status.
[Ahmad's request](https://github.com/Qaryati-Team/Qaryati/pull/145#issuecomment-7339237979)
and [lifecycle review](https://github.com/Qaryati-Team/Qaryati/pull/145#pullrequestreview-6138084114)
require current-main synchronization and an atomic creation/current-meaning
integration. Successful synchronization alone does not make this PR merge-ready.

### Historical hosted evidence

[Backend run 46697290799](https://github.com/Qaryati-Team/Qaryati/actions/runs/46697290799)
and [Village run 46697290756](https://github.com/Qaryati-Team/Qaryati/actions/runs/46697290756)
independently report completed/successful for
**d8003aa7ad39b0233a1a728f5979b17ba5b5f310**. Recorded prior results:
**4/4 hosted jobs successful; Full Jest 1935/1935, 54 suites; dedicated
PostgreSQL 211/211, including Knowledge Create HTTP 12/12**. Dedicated jobs
verify exact PR head; quality uses its associated merge tree. These historical
results do not validate the synchronized tree or resolve the lifecycle gap.

### Reconciled CI and preserved implementation

Both sides of the workflow conflict were retained: separate invocation, process
status, JSON report and exact-title gates for Knowledge Read (13) and Knowledge
Create (12). The existing SEC-02 inventory remains **207**; Reservation **54**,
Initial Admission **16**, Village Read **7**. Combined dedicated target is
**309 = 207 + 54 + 16 + 7 + 13 + 12**. Both HTTP summary totals now report 309.
All source counts and mandatory titles were checked. Verifier functions,
zero-failure/skip/pending/todo checks, exact-head verification, restricted roles,
owned disposable schemas, masking, cleanup and other jobs remain unchanged.

Existing POST/controller, admission integration and tests are unchanged from the
published head. Authentication, native Village/Source identities, Knowledge W,
independent Source Attribution W/Source-use, D16 and mandatory typed Audit remain
application-owned. HTTP awaits the owning transaction before its minimal 201
receipt, sanitizes errors and uses no-store. Main's #131/#135/#138/#144, Member 2
Population History and incoming architecture files are preserved unchanged.
No runtime registration, operational authority or migration is introduced.

### Read-only integration plan and owner boundary

[Member 1's conditional acceptance](https://github.com/Qaryati-Team/Qaryati/issues/28#issuecomment-7338685481)
allows only original transaction-bound creation authority for the freshly inserted
exact claim/Village/revision 1. [The Lead's conditional Audit decision](https://github.com/Qaryati-Team/Qaryati/issues/28#issuecomment-7339076232)
requires Member 4 confirmation and implementation of same-transaction pointer
integrity checking before the combined contract may be implemented. This task
makes no such implementation or assumption of Member 4 acceptance.

The actual call path is KnowledgeCreateController.create() ->
createKnowledgeCreationIntegration().create() -> KnowledgeAdmission.create() ->
IdentityUnitOfWork.run(). Admission currently calls content.create(), evidence.attach(),
then audit.append(). TypeOrmKnowledgeCreationContent.create() inserts immutable
claim/revision/Village records, acquires the claim lock and privately retains
ownsCreation recognition; no current pointer is initialized. The explicit-current
reader joins knowledge_current_meaning, so HTTP success does not ensure a newly
created claim can be read. PostgresKnowledgeD11Audit.append() verifies retained
revision/Village/editor/author and writes KnowledgeClaimCreated, but its current
query does not verify the persisted pointer.

After Member 4 confirms the implementation contract, the smallest coordinated
change involves:

- src/modules/knowledge/infrastructure/knowledge-creation-integration.ts and
  persistence/typeorm-knowledge-creation-content.ts: adapt the original trusted
  creation authority to TypeOrmKnowledgeCurrentMeaning.initialize(), using private
  ownsCreation recognition of exact claim, Village, revision 1, original actor and
  physical owner. Reject copies/substitution, duplicates, foreign/stale handles,
  other revisions and advance/resolve use; no new IAM evaluation after claim lock.
- Preserve IAM -> claim -> current-pointer -> evidence-head ordering. Initialize
  before initial evidence takes its head and before mandatory KnowledgeClaimCreated
  append; retain original authorization final checks and closed-registration rules.
- Member 4 owns src/modules/audit/infrastructure/postgres-knowledge-d11-audit.ts:
  recognize exactly one persisted revision-1 pointer plus expected claim/Village/
  actor in the same physical transaction. Reuse KnowledgeClaimCreated, with no
  duplicate event. Missing/mismatched pointer or Audit failure must poison the owner.
- Reuse current-meaning.ports.ts, TypeOrmKnowledgeCurrentMeaning.initialize(),
  KnowledgeAdmissionContent/KnowledgeAdmissionAudit and existing claim lock;
  no parallel pointer mechanism, MAX fallback, backfill or new lock protocol.
- Tests: test/knowledge-creation-integration.integration.ts,
  test/knowledge-create-http.integration.ts and test/knowledge-read-http.integration.ts
  for create-then-read revision 1; test/knowledge-d11-audit.integration.ts for Member 4
  pointer-integrity rollback, with current-meaning-provider tests as the guard
  reference. Add exact target/actor/owner, duplicate/substitution, expiry/revocation,
  caught-failure and all-stream rollback cases before claiming lifecycle completion.

No pointer initialization or Audit adapter change was implemented in this task.
The existing 12 HTTP cases do not prove this future create/read lifecycle.

### Actual local validation at synchronization

- Full Jest: **2131/2131 PASS across 59 suites**, zero failures/skips,
  **50.819 seconds**.
- Typecheck, build and ESLint: **PASS**.
- YAML, **9 Bash / 2 embedded JavaScript scripts: PASS**.
- Strict verifier: **1 positive / 77 negative fixtures PASS**, preserving both
  inventories and rejecting missing reports/suites/titles, duplicates, incorrect
  counts, failed processes, failures/skips/pending/todo and SHA mismatches.
- Focused PostgreSQL discovery: **12 SKIPPED**, one skipped suite, **zero
  executed**, **13.75 seconds**; approved credentials/opt-in unavailable.
  Fresh PostgreSQL execution is **NOT EXECUTED** here. Historical hosted/operator
  results do not represent a run on this synchronized tree.

Use the existing isolated qaryati_src02_test helper with
CITATION_TEST_ALLOW_SCHEMA=true, CITATION_TEST_DB_USER=qaryati_test_user and a
securely supplied CITATION_TEST_DB_PASSWORD. No database/grant provisioning.
The committed document records this implementation checkpoint; subsequent exact
published-head results belong in the PR description and GitHub Actions, without
recursive SHA updates. No future hosted result or human approval is asserted.
The bounded route remains **UNREGISTERED / SYNTHETIC-ONLY**; the unresolved
Member 4 pointer-integrity contract and coordinated implementation keep this
PR **BLOCKED for lifecycle completion and merge**, independently of static/CI
success. Real D16, U01/U02/U04, rights and runtime activation remain separate.
All four stashes are preserved. Issue #28 remains open.

## Historical creation-side checkpoint before combined #148 validation

Implementation baseline: **0097c520d3cdbdef997af3d2288382537c2c27ec**, containing
main **ad9b9124457af2d7a2484aee6ed1e7fd4f4dd6f0**. The starting tree was clean.
This section supersedes the earlier statement that no creation-side pointer
integration exists. It records local implementation evidence, not human approval,
future exact-head CI or operational readiness.

### Accepted mapping and implemented sequence

The [Member 1 creation mapping](https://github.com/Qaryati-Team/Qaryati/issues/28#issuecomment-7338685481),
[Lead Audit coverage decision](https://github.com/Qaryati-Team/Qaryati/issues/28#issuecomment-7339076232)
and [Member 4 implementation confirmation](https://github.com/Qaryati-Team/Qaryati/issues/28#issuecomment-7343648845)
permit the bounded creation-side work. No duplicate Audit event is introduced.

TypeOrmKnowledgeCreationContent now initializes revision **1** through the existing
TypeOrmKnowledgeCurrentMeaning.initialize(), after immutable claim/revision/Village
persistence and the existing claim lock, before evidence-head/Citation persistence
and KnowledgeClaimCreated Audit. The same IdentityUnitOfWork owns all steps and
HTTP still awaits its physical commit before returning 201. No nested transaction,
MAX inference, historical backfill, pointer overwrite, new grant or migration.

The CurrentMeaningAuthority object and provider are private to one creation call.
Authorization recognizes the original prepared target, factory-created claim and
Village identities, trusted actor/principal and revision-1 fields via the existing
private creation record. It pins manager, QueryRunner, DataSource, backend PID and
physical transaction identity, probing before/after awaits. The new mapping does
not evaluate PolicyDecision or acquire an additional IAM lock. Original Knowledge W
and its final authority checks remain authoritative; independent Attribution W,
Source-use, D16, Village eligibility and mandatory Audit are preserved.

Order remains **IAM -> claim -> current pointer -> evidence head -> typed Audit**.
The initializer's original request is retained; its final recheck is pure and
registers nothing. Copies/substitutions, foreign/closed owners, other revisions,
duplicate initialization and advance/resolve use fail closed. Required failures
poison the owning unit even when caught. Claim/revision history remains immutable.
Equivalent immutable revision reconstruction used by the existing evidence adapter
is preserved; it does not replace the original target, actor or pointer request.

### Focused regression delta and actual local checks

The unit suite adds **11 cases**, including revision-1-before-evidence ordering,
closed-owner reuse, wrong/copied identities and actor/target participation,
foreign transaction, duplicate initialization, revision mismatch and forbidden
advance/resolve. Focused Creation integration/HTTP unit suites: **59/59 PASS**
(35 integration unit cases plus 24 transport cases), **7.146 seconds**.

The existing HTTP PostgreSQL success test now checks exact persisted revision-1
pointer and create-then-read through the merged protected collection/detail HTTP
adapter, using eligible synthetic disclosure authority. Mandatory Audit is real
merged D11 persistence, with a test assertion that its owner sees the staged pointer
before append; this assertion is not Member 4's production integrity check.
Durable snapshots, Audit/SQL failure and actual COMMIT-barrier tests now include
pointer state. Existing expiry and D16-final-rejection cases prove staged pointer
presence before rollback. Three added PostgreSQL cases cover:

- Original IAM grant revocation after pointer, Citation/head and typed Audit staging,
  with grant mutation and all creation effects rolled back.
- A caught SQL error at pointer INSERT, with no durable creation effects or receipt.
- A caught duplicate pointer INSERT SQL failure, with no overwrite or partial commit.

The existing 17-case creation integration suite now applies the real opt-in
Current Meaning migration and includes pointers in committed/staged/rollback
assertions, including original SEC-02 expiry tests. It retains all test titles.

Fresh agent checks on this working tree: **Full Jest 2142/2142 PASS across 59
suites**, zero failures/skips, **36.477 seconds**; typecheck, build and ESLint
**PASS**. Focused PostgreSQL discovery: **32 SKIPPED, zero executed**, two skipped
suites (HTTP **15**, creation integration **17**), **13.93 seconds**. Approved
credentials/opt-in are unavailable; new real database behavior is **NOT EXECUTED**.
Historical operator 12/12, earlier hosted results and the 2131-test synchronization
checkpoint do not verify these modified implementations/tests. A fresh isolated
PostgreSQL run is required; skipped discovery is not PASS.

### CI and remaining Audit integration dependency

All previous **309** dedicated cases/titles remain; the HTTP gate grows from
12 to **15**, adding the three exact regression titles. Current target:
**207 SEC-02 + 54 Reservation + 16 Initial Admission + 7 Village Read +
13 Knowledge Read HTTP + 15 Knowledge Create HTTP = 312**.
Separate report/process status, exact suite path and all 15 titles once, zero
failure/skip/pending/todo, exact-head checkout, restricted-role isolation, masking
and cleanup are preserved. Workflow YAML, **9 Bash scripts / 2 embedded JavaScript
scripts**, and strict verifier **1 positive / 83 negative fixtures PASS**.
Targets and synthetic verifier fixtures are not actual hosted PostgreSQL execution.

The request identified #148 as unmerged. During this review GitHub subsequently
reported it **merged**, merge commit **1d5251b3d7506d30b30c0574f6f77058395916df**,
published PR head **a5f7732a7c6e8e5ac648e45a1fb368ab94ba5f74**. This local
implementation stays on the original baseline; no #148 code was imported,
cherry-picked or duplicated and Audit infrastructure is unchanged. Therefore
Member 4's persisted-pointer integrity condition is **not verified in this local
combined tree**. Human synchronization with that merged dependency and fresh
combined quality/PostgreSQL evidence are required before merge readiness; recount
any affected suite totals at that point rather than assuming 312 applies unchanged.
The existing KnowledgeClaimCreated event remains the only creation event.

Run only against the established restricted local database, with no provisioning:

```powershell
$credential = [pscredential]::new('qaryati_test_user', (Read-Host 'Local test-role password' -AsSecureString))
try {
  $env:CITATION_TEST_ALLOW_SCHEMA = 'true'
  $env:CITATION_TEST_DB_USER = 'qaryati_test_user'
  $env:CITATION_TEST_DB_PASSWORD = $credential.GetNetworkCredential().Password
  npm.cmd run test:integration -- --runTestsByPath test/knowledge-create-http.integration.ts test/knowledge-creation-integration.integration.ts --verbose
} finally {
  Remove-Item Env:CITATION_TEST_ALLOW_SCHEMA, Env:CITATION_TEST_DB_USER, Env:CITATION_TEST_DB_PASSWORD -ErrorAction SilentlyContinue
  $credential = $null
}
```

The helper fixes 127.0.0.1:5432/qaryati_src02_test, qaryati_test_user and validated
owned schemas; synchronize=false and migrationsRun=false remain unchanged.
Four stashes are preserved. No runtime provider/migration registration, real
U01/U02/U04/D16 authority, public disclosure, new branch or Issue #28 closure.
The route and composition remain **UNREGISTERED / SYNTHETIC-ONLY**. This is a
bounded implementation checkpoint, not approval or complete lifecycle acceptance.

## Combined Member 3 / Member 4 engineering checkpoint - December 2, 2026

Verified synchronized HEAD **3d6e71c4947c1855d13c2def55d8e54460621829** includes
Member 3 implementation commit **02448bc** and main / #148 merge commit
**1d5251b3d7506d30b30c0574f6f77058395916df**. Main is an ancestor and the
starting working tree was clean. All four stash identities remain unchanged.
This section supersedes the earlier pre-combination dependency status; it records
source inspection and actual local validation, not approval or a future hosted run.

### Combined contract verification

The Member 4 adapter and its PostgreSQL tests are byte-identical to merged main;
Member 3 creation code/tests are unchanged by synchronization. No fixture or
implementation regression was found in the source review or executable unit checks,
so this follow-up changes only this planning document.

PostgresKnowledgeD11Audit.append() verifies the retained revision, expected Village,
claim author/editor and authenticated human creator, then, for create only, queries
exactly one persisted current pointer to that claim's retained revision 1 through
IdentityUnitOfWork.manager(tx). The existing PK provides one pointer per claim.
The mandatory KnowledgeClaimCreated append follows this check. Failure poisons
the owner and raises a sanitized error, including when a caller catches it.
No duplicate Audit action, fallback pointer, MAX query, extra lock or independent
transaction is introduced. The material-revision Audit path is unchanged.

The actual combined call path is controller -> creation integration ->
KnowledgeAdmission.create() -> the original physical IdentityUnitOfWork:
original IAM participation -> claim/revision/Village persistence -> claim
serialization -> TypeOrmKnowledgeCurrentMeaning.initialize(..., 1, tx) -> initial
Citation/evidence head -> typed Citation and KnowledgeClaimCreated Audit ->
deferred constraints -> original final authorization checks and SQL liveness ->
physical commit -> HTTP 201. The controller awaits the committed application result.

Creation-only CurrentMeaningAuthority still privately recognizes the original
target, native identities, actor, revision-1 fields, owning manager, QueryRunner,
connection, backend PID and physical transaction. It rejects substituted/copy,
foreign/closed, duplicate and non-initialize use; original authority rechecks are
retained, not replaced or registered during finalization. Lock order remains
IAM -> claim -> pointer -> evidence head. Independent Source Attribution W,
Source-use, D16, eligibility, immutable history and caught-failure rollback remain.

### Coverage and actual local outcomes

- Atomic pointer creation, staged pointer before real Audit, exact revision-1
  create-then-read collection/detail, original authority binding, copied/foreign/
  stale participation, forbidden advance/resolve and duplicate use are covered
  by the existing creation unit and HTTP PostgreSQL suites.
- Pointer SQL/duplicate errors, Audit failure, actual COMMIT barrier, final D16
  rejection, IAM expiry/revocation and rollback snapshots include pointer state.
- Member 4's real PostgreSQL suite retains **12 cases**, including successful
  creation and missing/wrong-revision/foreign-claim pointer rejection, caught
  duplicate SQL failure and durable all-stream rollback. Its synthetic fixture
  constructs the expected pointer explicitly; HTTP tests exercise the actual
  Member 3 initializer with this merged real Audit adapter.
- Fresh Full Jest: **2142/2142 PASS, 59 suites**, zero failures/skips,
  **49.678 seconds**. Typecheck, build and ESLint: **PASS**.
- Workflow YAML, **9 Bash scripts / 2 embedded JavaScript blocks: PASS**.
  Strict verifier **1 positive / 83 negative fixtures PASS**; all required
  paths/titles and source counts remain intact.
- Focused PostgreSQL discovery: **44 SKIPPED, zero executed**, **3 skipped
  suites**, **15.925 seconds**: HTTP **15**, creation integration **17**,
  Knowledge D11 Audit **12**. Approved credentials/opt-in were unavailable.
  Combined PostgreSQL runtime verification is **NOT EXECUTED** here. Historical
  pre-merge operator/hosted evidence does not verify this combined tree.

The dedicated CI inventory remains **312**, not 324:
**207 SEC-02 + 54 Reservation + 16 Initial Admission + 7 Village Read +
13 Knowledge Read HTTP + 15 Knowledge Create HTTP**. The **12 Knowledge D11
Audit cases run in general integration**, whose IDENTITY_TEST_ALLOW_SCHEMA and
DB_* configuration opts them in; they were not added to the dedicated report.
Existing exact-head SHA, process exit/report status, unique required titles,
zero-failure/skip/pending/todo, restricted-role isolation, masking and cleanup
are unchanged. No workflow or tests were changed in this combined review.

### Operator execution of the combined PostgreSQL cases

Use the established restricted loopback database only. Citation gates both
creation suites; Identity gates the Audit suite. This sequence provisions nothing
and neither displays nor persists the password:

```powershell
$credential = [pscredential]::new('qaryati_test_user', (Read-Host 'Local test-role password' -AsSecureString))
try {
  $env:CITATION_TEST_ALLOW_SCHEMA = 'true'
  $env:CITATION_TEST_DB_USER = 'qaryati_test_user'
  $env:CITATION_TEST_DB_PASSWORD = $credential.GetNetworkCredential().Password
  $env:IDENTITY_TEST_ALLOW_SCHEMA = 'true'
  $env:DB_HOST = '127.0.0.1'
  $env:DB_PORT = '5432'
  $env:DB_NAME = 'qaryati_src02_test'
  $env:DB_USER = 'qaryati_test_user'
  $env:DB_PASSWORD = $credential.GetNetworkCredential().Password
  npm.cmd run test:integration -- --runTestsByPath test/knowledge-create-http.integration.ts test/knowledge-creation-integration.integration.ts test/knowledge-d11-audit.integration.ts --verbose
} finally {
  @('CITATION_TEST_ALLOW_SCHEMA','CITATION_TEST_DB_USER','CITATION_TEST_DB_PASSWORD','IDENTITY_TEST_ALLOW_SCHEMA','DB_HOST','DB_PORT','DB_NAME','DB_USER','DB_PASSWORD') | ForEach-Object {
    Remove-Item "Env:$_" -ErrorAction SilentlyContinue
  }
  $credential = $null
}
```

Expected focused execution: **44 passed, zero failed/skipped**, after actual run.
The suites use isolated owned schemas and existing migrations with
synchronize=false/migrationsRun=false. Do not interpret this expected count as
execution evidence. Exact published-head hosted evidence belongs in GitHub
Actions and the PR description. Source integration is locally reviewable, but
fresh combined PostgreSQL execution and hosted checks are required before human
merge consideration. Routes/providers remain **UNREGISTERED / SYNTHETIC-ONLY**;
no runtime activation, operational U01/U02/U04/D16 authority, migrations, grants
or Issue #28 closure. No human approval or operational readiness is claimed.
