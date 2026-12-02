# Native Knowledge Material Revision Writer

**UNREGISTERED / NOT OPERATIONALLY EFFECTIVE.** Bounded synthetic development
under [E17-A2](PHASE_4_STANDING_FEATURE_IMPLEMENTATION_POLICY_E17.md), not acceptance
of operational rights or closure of [#28](https://github.com/Qaryati-Team/Qaryati/issues/28).

## Verified scope

Branch: `feature/member3-knowledge-material-revision-writer`.
HEAD, local origin/main and live remote main matched
`89ebcfcb7fc1170ea7be65bd4054dcba7a4bb4db` at preflight. Initial tree was clean.
The preserved stash `b24c9d20fbea2bc518fb9751988fbb781ea32c5c`, its untracked
third-parent commit `d5343945b1df4c664780c9c30119e30e30be3c33` and that commit's
tree `d8f1b9f0744e72ec56b2d350973183cad8aeef5d` are not applied or modified.

At the subsequent pre-commit review, live remote main was
`5cb35ac3ce043e2a0b40cb77a87ebc36e6474aff`, seven commits ahead of this
implementation baseline. The branch and local origin/main remain at `89ebcfc`;
neither was synchronized. The GitHub comparison shows PR #129's Verification D11
adapter, opt-in migration, development note and integration tests, plus the
Verification assessment reason constraint changing to PostgreSQL non-whitespace
validation. No changed path overlaps these nine paths, and remote CI still uses
the same six-suite 122-case gate. This is source compatibility review, NOT a
combined-tree build, test run or mechanical merge/conflict test.

Comparison: [baseline to reviewed main](https://github.com/Qaryati-Team/Qaryati/compare/89ebcfcb7fc1170ea7be65bd4054dcba7a4bb4db...5cb35ac3ce043e2a0b40cb77a87ebc36e6474aff).

Relevant decisions:

- [Material Revision request](https://github.com/Qaryati-Team/Qaryati/issues/28#issuecomment-7173368643)
  remains a request for allocation/ABA/evidence and historical-citation decisions.
- [Member 1 disposition](https://github.com/Qaryati-Team/Qaryati/issues/28#issuecomment-7218599637)
  accepts bounded preparation; writing additionally needs exact W, independent
  Source-use, D10/D16, lifecycle, atomic Audit and SEC-02 final checks.
- [U04 request](https://github.com/Qaryati-Team/Qaryati/issues/28#issuecomment-7109828630)
  does not establish a lawful operational Source-use provider.
- [Historical watermark disposition](https://github.com/Qaryati-Team/Qaryati/issues/29#issuecomment-7226865912)
  distinguishes exact revision membership from the claim-wide evidence watermark.

New files:

1. [Policy ports](../../src/modules/knowledge/application/knowledge-material-revision-policy.ports.ts).
2. [Native content adapter](../../src/modules/knowledge/infrastructure/persistence/typeorm-knowledge-material-revision-content.ts).
3. [Evidence continuation](../../src/modules/knowledge/infrastructure/knowledge-material-revision-evidence.ts).
4. [Writer composition](../../src/modules/knowledge/infrastructure/knowledge-material-revision-integration.ts).
5. [Unit tests](../../test/knowledge-material-revision-integration.spec.ts).
6. [PostgreSQL tests](../../test/knowledge-material-revision-integration.integration.ts).
7. This document.

Existing modifications:

- [Preparation](../../src/modules/knowledge/infrastructure/knowledge-material-revision-preparation.ts):
  justified additional Member 3 path. Optional trusted composition hooks let the
  writer reuse already-established W and inspect fresh lifecycle AFTER explicit
  current resolution and BEFORE the evidence-head lock. Otherwise the existing
  preparation would reevaluate IAM and take its head lock before the required
  lifecycle composition. Default constructor behavior is unchanged. The hook
  receives the same reentrant Current Meaning reader; no private member access.
- [CI](../../.github/workflows/ci.yml): one additional strict opt-in suite.

No application command/DTO, other member implementation, migration, runtime
module or endpoint changes. No unmerged PR #131 code, Source-use `participate()`
method, Initial Population provider or 168-test workflow is imported.

## Actual reuse and ownership

The entry point is `createKnowledgeMaterialRevisionIntegration(options)` exposing
`reviseMaterialMeaning(command, trustedContext)`. It delegates to the merged
`KnowledgeAdmission.reviseMaterialMeaning()`; no duplicate handler/domain model.

The content adapter implements the existing `KnowledgeAdmissionContent` port.
Its create operation is disabled. Preparation reuses
`KnowledgeMaterialRevisionPreparation`, `KnowledgeAuthorization`, the shared
claim lock and explicit Current Meaning Provider. Revision insertion uses
`TypeOrmKnowledgeRepository.insertRevision()`. Pointer advancement uses
`TypeOrmKnowledgeCurrentMeaning.advance()`, not an inferred MAX or timestamp.

Citation writes use the actual `TypeOrmCitationEvidenceRepository`, native
Knowledge targets and continued locked watermark. Each event retains its exact
NEW meaning revision, Source and trusted actor. Existing historical events and
competing accounts are neither removed nor moved to the new revision.

The composition constructs ONE actual `PostgresKnowledgeD11Audit` instance with
the same authentication and UnitOfWork. It binds the trusted actor before Citation
append and uses that instance for `KnowledgeCitationEvidenceAppended` and
`KnowledgeMeaningRevised`. It does not access private `manager()`, fake a public
Audit participation method, use VillageCreated or permit a no-op Audit fallback.
Member 4's provider/migration remain unchanged.

`PostgresRetirementStore.loadLocked()` is reused for protected, read-only lifecycle
eligibility and current reentry. The writer never calls `markRetired()` or grants
T_C. This readonly composition does not authorize retirement operations. Actual
Retirement migration/INSERT guard must exist in the isolated database; absence
fails closed. Lifecycle and transition decisions remain independent mandatory
trusted dependencies, not inference of permission from an active row.

## Explicit bounded policies and limits

All new policy shapes are **PROPOSED**. Transition and lifecycle providers must
echo the exact immutable binding, recognize the original opaque decision and
recheck it purely in the owning transaction. The binding contains the trusted
actor/principal, exact target, previous snapshot, proposed meaning and explicit
`locked-claim-watermark` policy. A captured trusted expiry is checked against
PostgreSQL `clock_timestamp()` before writing and during final authorization.
Missing, malformed, denied, unavailable, expired or substituted decisions reject.

The bounded writer follows the existing orchestration's expected-current + 1
candidate and rejects unsafe integers, overflow, backward candidates and
collisions without implicit retry/reallocation. Synthetic forward-only policies
in tests are NOT acceptance of global numbering. The generic current-pointer
primitive and its existing 7 → 2 → 7 ABA regression remain unchanged. This writer
does NOT establish system-wide ABA prevention against other pointer writers.

The evidence policy is explicitly the watermark captured under the claim/head
lock. No `expectedEvidenceVersion` is added to `ReviseKnowledgeCommand` or public
DTOs. Whether an eventual public command must carry a client expected-evidence
version remains unresolved. Exact new-revision Citation membership and the
aggregate watermark are distinct. Historical continuation authority is not added.

Shared-Village operations, missing pointers and unsupported associations fail
closed. No initialization, legacy repair or backfill is performed. Retained
revision storage does not prove currentness, admission or publication eligibility.

D16 review uses the existing mandatory `KnowledgeAdmissionReview`. The wrapper
retains its original review handle and exact evaluation context and installs a
pure final recheck. Neither nonempty origins nor Source persistence is an adequacy
algorithm. No operational D16 evaluator, Source-rights provider, taxonomy,
importance flag, U02 classification or public projection is introduced.

## One physical transaction and order

1. Capture native command data defensively; authenticate trusted context.
2. Establish exact Knowledge W and independent Source Attribution W BEFORE
   protected Source lookup or claim locking. Reuse actual `CitationIdentityPolicy`
   and merged `TransactionalCitationSourceUse.permits()` from #106. Its original
   decision, expiry, identity-only Source lookup and pure final check survive.
   Existing mayCite/permits defense-in-depth IAM checks occur in this initial
   phase only; repeated writer authorize calls validate private participation,
   not fresh policies or replacement Source-use decisions after the claim lock.
3. Take the shared claim lock, select explicit current, fresh lifecycle read,
   then lock the actual claim-wide evidence head. Preserve one Village scope and
   author/all retained material-editor identities (not an invented edit sequence).
4. Compare expected current, evaluate mandatory transition/lifecycle and D16.
5. Insert immutable revision through the real repository.
6. Append each new exact-revision Citation using sequential CAS from the captured
   watermark, with real mandatory Citation Audit per event.
7. Append real KnowledgeMeaningRevised Audit, then pointer CAS. This order respects
   the merged orchestration and FKs; any later failure rolls back every stage.
8. Run normal checks, deferred constraints, and pure final IAM/Source-use/current/
   transition/lifecycle/admission rechecks, then commit and return the receipt.

The owner is the existing `IdentityUnitOfWork`, exactly once per operation. There
are no nested units or independent protected lookups. Real repositories, Audit
and Retirement reader are constructed with that owner. External trusted providers
report the manager they ACTUALLY use; `KnowledgeCreationParticipation` pins the
manager, QueryRunner, connection, backend PID and transaction ID and probes SQL
liveness. Arbitrary dishonest external providers cannot be proven honest by a
structural manager method; actual integration must be reviewed and tested.

Final callbacks never invoke `authorize()`, `permits()` or register new checks.
Current Meaning reads reuse original transaction-bound participation and freshly
read pointer values. Final lifecycle reads expect the old pointer before advance
and the exact new pointer afterward, never a cached lifecycle or MAX inference.
Caught required failures poison the owner and cannot become successful receipts.

The existing prepare port has no conflict variant. A known expected-current
preparation conflict is mapped to `conflict` only after the owner has rejected
and rolled back. Other dependency/storage failures remain sanitized. Error and
receipt fields do not expose private Source metadata or protected statement text.

## Tests and actual evidence

All fixtures are synthetic. The Unit suite executes the actual writer and merged
adapters with synthetic SQL/authority doubles; it is not PostgreSQL evidence.
Existing preparation regressions continue to exercise its default constructor.

The PostgreSQL suite uses the actual production schemas/migrations, IdentityStore,
PolicyDecision, repositories, current pointer, Retirement persistence and real
Knowledge/Citation D11 Audit. It targets only the existing restricted disposable
`127.0.0.1:5432/qaryati_src02_test` profile, requires explicit opt-in and runtime
credentials, checks role/public-schema restrictions, creates a validated random
owned schema and cleans it up. `synchronize=false`, `migrationsRun=false`.

Its 38 discovered cases include successful atomic revision with preserved full
historical rows; independent IAM denials; missing policies; final Source-use,
grant, D16 and lifecycle failures; caught SQL including a D16 recheck swallowing
its SQL error and returning true; stale/missing/shared/incorrect targets; actual
Audit SQL failures; deferred stream-integrity rejection; explicit non-highest
pointer; overflow; competing sources; head-CAS conflict; replay; independent
revision writers; and both revision/retirement lock orders with observed blocker
PIDs and bounded coordination/finally cleanup.

The opposing Retirement transaction in the race tests uses actual storage and
current reader but SYNTHETIC T_C/Audit participation. Its dedicated synthetic
marker is not an operational Retirement Audit provider or a tested production
Retirement application host. Knowledge/Citation Audit inside the writer is real.

**Historical operator-executed local PostgreSQL evidence, BEFORE the targeted
regression corrections below:**
`test/knowledge-material-revision-integration.integration.ts` passed **38/38
tests, 1/1 suite, zero failed and zero skipped**, suite time **15.683 seconds**,
total time **16.46 seconds**, using `qaryati_src02_test` and restricted
`qaryati_test_user`. This evidence applies to the uncommitted writer on
`89ebcfcb7fc1170ea7be65bd4054dcba7a4bb4db`, not the newer remote main.
The operator supplied these results; no execution-time content fingerprint or
independent exact-head Actions log was provided. This result does NOT validate
the corrected integration test content. PostgreSQL was not rerun by the agent.

Historical agent discovery had missing authorized opt-in/credentials: **1 skipped
suite, 38 skipped cases, zero executed**. That was discovery, not a PASS; the later
operator execution above supersedes it as the latest reported local evidence.

Implementation-checkpoint validation (historical; not newer-main validation):

- `npm.cmd run typecheck`: PASS.
- `npm.cmd run build`: PASS.
- `npm.cmd run lint`: PASS.
- `npm.cmd test -- --runTestsByPath test/knowledge-material-revision-integration.spec.ts test/knowledge-material-revision-preparation.spec.ts`:
  PASS, 60 tests in 2 suites (28 new writer cases and 32 existing preparation cases).
- `npm.cmd test -- --json --outputFile=<temporary-report>`: PASS, 1876 tests in
  49 suites, zero failed/skipped, 26.227 seconds.
- Changed-file `npm.cmd exec -- prettier --check <nine-paths>`: PASS.
- `git diff --check`: PASS; new-file whitespace is checked separately.
- Workflow YAML: PASS; Bash syntax: 9 scripts PASS; embedded JavaScript:
  2 blocks PASS. Strict verifier: 1 positive and 19 negative cases PASS,
  including missing/duplicate titles, wrong path/SHA, disabled or failed runs,
  skips/todos, wrong counts and the obsolete 12-case Initial Admission count.
- All 38 new CI regression titles match Jest discovery. Existing named gates
  and the other CI jobs remain unchanged.

These local static/synthetic verifier results do not execute GitHub Actions or
prove actual PostgreSQL behavior. Independent exact-head CI remains pending.

The pre-commit review freshly reran the writer and preparation Unit suites:
**60/60 PASS in 2 suites, 15.925 seconds**. Passing tests do not eliminate the
following confirmed assertion-isolation gaps. Production code, tests and CI were
left unchanged rather than silently repaired.

Fresh review validation also passed typecheck, build, ESLint and Full Jest:
**1876/1876 tests in 49 suites, zero failed/skipped, 41.095 seconds**. Changed-file
Prettier, whitespace, nine local links, workflow syntax and the same strict
verifier positive/19 negative cases passed. These runs used the original local
baseline, not the newer main; PostgreSQL was not rerun during this review.

### Historical pre-commit findings

Line references in this subsection describe the reviewed version before the
targeted test corrections. The correction status and current evidence follow.

1. **MEDIUM — deferred-constraint regression can pass for the wrong reason.**
   In `test/knowledge-material-revision-integration.integration.ts:685–703`, the
   final callback throws unconditionally, while the test only requires a
   non-admitted result, staged injection and rollback. If the deferred check
   stops rejecting, the callback exception still produces that same outcome.
   Record callback entry without throwing, assert it was never reached, and
   separately observe the intended constraint failure/phase. Do not catch failed
   assertions as evidence of the expected transaction rejection.
2. **MEDIUM — final lifecycle denial is not isolated from transition denial.**
   The test double at lines 302–308 shares `state.policyValid` for both policies;
   the lifecycle case sets it false at line 591. Transition is registered first
   (`knowledge-material-revision-integration.ts:533–534`), so it rejects before
   lifecycle revalidation. Separate the decisions' validity controls and prove
   the original lifecycle callback is reached after staging, with transition
   still valid, followed by durable rollback.
3. **MEDIUM — mandatory Audit rejection tests do not prove the failing Audit was
   attempted.** At integration-test lines 664–682, the trigger is installed but
   no assertion proves it fired. The fixture's default final callback at lines
   457–459 asserts both Audits exist; omission of a required Audit could instead
   fail that assertion, be sanitized to non-admitted, and satisfy the test.
   Observe the actual owning-manager Audit INSERT/error for the selected action
   and assert its SQLSTATE/phase outside generic rejection handling. Retain the
   complete durable snapshot rollback assertion.

Lower-priority coverage qualification: the `backward` case at lines 283–294 and
657 creates a replacement policy binding, so exact binding-identity rejection
already explains the failure. It does not independently exercise the numeric
backward guard. Likewise the wrong-claim/Village cases change the target while
keeping the old scoped grants; they can reject at IAM before the association
check. These are not proof of a production backward-write or association defect.

The new Preparation authorization hook is trusted server composition, not a
non-forgeable authorization capability. The actual writer constructs its wrapper
privately after real authentication/exact W evaluation, pins principal/actor/
claim/Village on reuse, and retains final IAM callbacks. The default Preparation
constructor and existing 32 tests remain intact. An arbitrary replacement
`KnowledgeWriteAuthorization` must not be accepted from a request or advertised
as independently authenticated by Preparation: it is a trusted dependency whose
contract requires native provenance and same-unit policy callbacks. No direct
client path to substitute that dependency was found in this unregistered slice.

The review verdict was **NOT READY FOR COMMIT**. No confirmed production
authorization/atomicity bypass was established.

### Targeted corrections and current validation

Only the two writer test files, this evidence document and the new writer's CI
title list changed in the correction step. Production implementations, including
the additional Preparation hook, remain unchanged.

- The integration fixture records actual owning `EntityManager.query` attempts
  and original errors while delegating every call to the original real method.
  It neither replaces SQL results nor changes UnitOfWork finalization.
- Deferred rejection now requires the owning-manager `SET CONSTRAINTS ALL
IMMEDIATE` to raise `QueryFailedError` with PostgreSQL `P0001`, message
  `inconsistent citation stream` and `knowledge_citation_check_stream` function
  context. Final authorization only records entry and otherwise succeeds;
  the test requires that it was NOT reached. Durable rollback is still checked.
  The actual assertion helper was separately executed using synthetic
  observations: **1 positive / 6 negative PASS**, rejecting absent errors,
  reached finalization, wrong code/message/function and unrelated exceptions.
  This proves the assertion oracle rejects missing/ineffective-constraint
  observations; no real constraint was disabled and this is not PostgreSQL proof.
- Transition and lifecycle have independent validity controls and recheck traces.
  Lifecycle denial requires a successful final transition check followed by the
  original lifecycle rejection after all writes were staged. A separate final
  transition-denial case is retained.
- Each actual required Audit test observes exactly one targeted INSERT and its
  original `QueryFailedError`, `P0001`, exact synthetic trigger identity and
  message. Its final callback is non-throwing; failed assertions cannot substitute
  for the expected Audit SQL rejection. Real `PostgresKnowledgeD11Audit` and the
  complete durable snapshot rollback assertions are retained.
- The redundant backward-binding-substitution case was removed. A new Unit test
  proves the canonical command rejects a supplied backward candidate field and
  constructs only expected-current + 1 in an otherwise native immutable binding.
  The handler makes independent caller-selected backward numbers unreachable;
  this does not claim isolated numeric-guard or system-wide ABA coverage.
- Wrong-claim and wrong-Village tests now use genuine synthetic IAM grants with
  matching requested scopes, then prove successful identity-only Source access,
  entry into the exact claim lock and (for Village) association query, with no
  pointer read. Independent missing-grant denial cases remain unchanged.

Current local results on baseline `89ebcfcb7fc1170ea7be65bd4054dcba7a4bb4db`:

- Focused writer/preparation Unit tests: **61 PASS / 2 suites**, 7.18 seconds
  (29 writer and 32 existing preparation cases).
- Full Jest: **1877 PASS / 49 suites**, zero failed/skipped, 35.501 seconds.
- `npm.cmd run typecheck`, `npm.cmd run build`, `npm.cmd run lint`: PASS.
- Changed-file Prettier and Git/new-file whitespace validation: PASS.
- Workflow YAML, 9 Bash scripts and 2 embedded JavaScript blocks: PASS.
- Strict CI verifier: **1 positive / 19 negative PASS**; original named gates
  remain preserved and all 38 corrected discovery titles match the CI list.
- Historical corrected-suite agent discovery: **NOT EXECUTED**. Agent discovery reported
  **38 skipped cases / 1 skipped suite, zero executed**, due to missing authorized
  opt-in/credentials. No skipped case is PASS. The subsequent operator execution
  below supersedes this non-execution status as the latest local evidence;
  independent exact-head CI remains pending.

### Corrected-suite operator execution checkpoint

The operator subsequently reported **38/38 tests PASS, 1/1 suite PASS, zero
failed and zero skipped**, suite time **13.332 seconds**, total time **13.76
seconds**, for `test/knowledge-material-revision-integration.integration.ts`.
This applies to the corrected uncommitted implementation on baseline
`89ebcfcb7fc1170ea7be65bd4054dcba7a4bb4db`. The earlier **16.46-second 38/38**
execution remains historical pre-correction evidence only.

Source inspection confirms the three prior MEDIUM findings are resolved:
deferred rejection requires the exact SQL error and no final callback entry;
lifecycle denial is isolated after a successful transition recheck; and both
Audit failures require the attempted INSERT and exact trigger error. Durable
rollback assertions remain. Their corrected PostgreSQL execution is
operator-reported, not independently executed by the agent or GitHub Actions.
No execution-time content fingerprint was supplied; this checkpoint changes
only documentation and does not claim independent fingerprint verification.

No new implementation defect was identified in this focused checkpoint. Tests
were not rerun unnecessarily. Documentation formatting and whitespace are
validated separately. The implementation remains UNREGISTERED.

The corrected PostgreSQL count stays **38**: the independent final transition
case replaces the misleading backward-binding case. The dedicated target stays
**145 + 38 = 183**. No production policy, constraint or security check was weakened.
Remote main remains `5cb35ac3ce043e2a0b40cb77a87ebc36e6474aff` at this checkpoint;
no synchronization was performed and combined-tree validation remains pending.

**Historical verdict: READY FOR COMMIT for the bounded, unregistered slice on the
recorded baseline.** The three findings are resolved, supported by inspected
assertions and the operator's corrected-suite result. This is not publication,
merge or activation authorization. Synchronization with the latest approved main
and fresh combined-tree checks remain required before publication; independent
exact-head CI is pending. Do not silently merge/rebase this branch.

Secure operator rerun from a configured PowerShell session:

```powershell
$env:CITATION_TEST_ALLOW_SCHEMA = 'true'
$env:CITATION_TEST_DB_USER = 'qaryati_test_user'
$credential = Get-Credential -UserName 'qaryati_test_user' -Message 'Local disposable qaryati_src02_test only'
try {
  $env:CITATION_TEST_DB_PASSWORD = $credential.GetNetworkCredential().Password
  npm.cmd run test:integration -- --runTestsByPath test/knowledge-material-revision-integration.integration.ts --verbose
} finally {
  Remove-Item Env:CITATION_TEST_DB_PASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:CITATION_TEST_ALLOW_SCHEMA -ErrorAction SilentlyContinue
  Remove-Item Env:CITATION_TEST_DB_USER -ErrorAction SilentlyContinue
  $credential = $null
}
```

No role/database ownership, privileges or credentials are provisioned by this
slice. No secret files, production database or real historical sources are used.

## CI and remaining activation gates

Current merged baseline: **122 SEC-02 + 16 Initial Population Admission + 7 Village
Read = 145**. The new strict suite adds **38**, giving **160 SEC-02 + 16 + 7 =
183 dedicated tests**. Every existing suite/count/named regression, exact-head
checkout, restricted role, disposable loopback database, credential masking and
cleanup is preserved. All 38 new titles must appear exactly once and pass; failed,
skipped, pending and todo results are rejected. These are targets, not CI results.

Reviewed newer main `5cb35ac3` still has **145** dedicated cases; its PR #129 adds
Verification Audit coverage without adding a dedicated CI gate. Therefore this
writer's corresponding dedicated target remains **183**, not a newly increased
aggregate. General integration discovery is separate from dedicated strict-count
gates. Exact-head CI for this uncommitted writer has not run.

PR #131 remains independent/unmerged at implementation preflight. Its Source-use
files and 168-test target are NOT imported. If it merges first, reconcile both CI
additions explicitly (168 + 38 = 206 expected), retaining both suites.

Still unresolved before protected operational integration:

- Lead/Members 1/3/4: global allocation, ABA prevention across every writer,
  external expected-evidence and current-versus-historical Citation policy.
- Member 1: accepted real scoped/current-meaning authority and shared writer IAM
  participation/revocation protocol; no lock upgrades after claim acquisition.
- Member 4: lifecycle authority/composition acceptance and full Retirement/Assessment
  integration; actual Knowledge D11 provider already exists and is reused.
- Rights/evidence owners: operational U04 and D10/D16 review providers with genuine
  lawful evidence. Synthetic policies are not appointments, rights or approvals.
- Obtain independent exact-head CI, validate the synchronized combined tree and
  review cross-member composition, then separately decide runtime activation.
  The corrected local PostgreSQL execution is recorded above; #28 remains OPEN.

This is executable unregistered application/infrastructure integration, not a
fully activated business feature. No commit/publication is performed at this
local checkpoint; no issue is closed.

## Restored combined-tree checkpoint

Human synchronization and selective restoration completed on
feature/member3-knowledge-material-revision-writer at
8325737b49ae88c96f2d2fe0b6797640b85f0d5a, matching local origin/main and live
remote main at preflight. Recovery branch backup/member3-writer-before-sync-20261128
remains at original tested baseline 89ebcfcb7fc1170ea7be65bd4054dcba7a4bb4db.
The original nine-path stash is fc85cf403b69e053f21e2325b3d2b4c97d70e4f5.

BEFORE any edits, independently compared all eight restored files using Git
normalized blob IDs: all seven new files matched the stash's third-parent tree
and Preparation matched the stash's tracked tree. The current workflow matched
HEAD; index was empty and no unexpected paths existed. Thus restoration integrity
was verified, not inferred from truncated terminal output. Original saved scope
was nine files, 2917 insertions and 10 deletions.

CI was reconciled over the actual merged workflow, never replaced with the saved
old workflow: added only writer test path, seven-suite/160 SEC-02 total, all 38
exact required titles and summary. Removing precisely these additions reconstructs
HEAD's workflow exactly. Existing reservation database/profile/report/status and
54 required tests/names, Initial Admission 16, Village Read 7, exact-head checkout,
masked credentials, restricted PostgreSQL roles, disposable loopback schemas and
zero failed/skipped/pending/todo enforcement are preserved.
Dedicated target: 160 + 54 + 16 + 7 = 237, not an executed CI result.
No tests or code from open #131/#134/#135/#136 were imported.

Source compatibility review:

- #129 adds Verification D11 with exact retained revision and historical watermark;
  Writer still uses the existing Knowledge D11 provider, not Verification Audit.
  The whitespace-only Verification reason constraint change does not change writer
  revision storage or admission contracts.
- #132 preserves TransactionContext/private active owner and deny() semantics.
  Final SELECT 1 after final callbacks complements the writer participation SQL
  probes and deferred-constraint phase. Shared IAM is reused per manager and
  shared-to-exclusive upgrades are denied. Writer establishes Knowledge W and
  independent Citation W/Source-use before claim locking; final checks are pure.
- #133 adds k6 tooling and pure Jest safety wrappers, not new transaction or
  citation contracts. The fresh full Jest below includes the new merged tests.
- Current Meaning, immutable revision repository, Knowledge D11, Retirement store,
  Citation ports and existing Citation test helper are unchanged from the saved
  baseline. Preparation's trusted optional composition hook/default behavior is
  unchanged from the saved implementation.

No new writer behavior or production policy was introduced. Existing independent
transition/lifecycle validity, explicit expected-current, locked watermark CAS,
fresh lifecycle reentry, exact revision citations, mandatory real D11, caught
failure poisoning and claim serialization remain in the actual source and tests.
The race cases retain observed PostgreSQL blocker PIDs and cleanup.
Runtime registration remains absent.

### Inherited Knowledge D11 SourceId correlation finding

PostgresKnowledgeD11Audit.appendKnowledge(), at
src/modules/audit/infrastructure/postgres-knowledge-d11-audit.ts:114-149, recognizes
native claim/Village, revision, event identity and bound actor; its persisted
lookup does NOT validate event.sourceId or match e.source_id.
This is an inherited defense-in-depth gap, not an incoming regression.

In the bounded Writer path, TypeOrmCitationEvidenceRepository validates native
SourceId (line 138), constructs a frozen event using that same local SourceId
(lines 209-217), inserts sourceId.value (lines 218-233) and directly passes the
event to its privately constructed real Knowledge Audit (line 234). Writer does
not accept a client-supplied Audit event or replace that event between insertion
and Audit. Therefore no reachable differing-Source event or broken mandatory
Writer invariant was demonstrated in this bounded path. This is not a claim that
the Audit adapter itself rejects a direct mismatched caller.

Coordinate a separately reviewed Member 4 Knowledge Audit consistency correction
and regression: native SourceId, exact persisted Source correlation, durable
rollback even on caught failure. Do not silently modify Member 4's provider or
copy Population #136. The gap does not block isolated restoration/testing here,
but must remain explicit before broader reusable-provider/operational acceptance.
No Audit code was changed by this task.

### Fresh validation on synchronized main plus restored implementation

- Writer + Preparation Unit: 61/61 PASS, 2 suites, 30.279 seconds
  (29 writer, 32 preparation).
- Full Jest: 1914/1914 PASS, 52 suites, 120.668 seconds.
- npm.cmd run typecheck / build / lint: PASS.
- PostgreSQL discovery for writer: 38 SKIPPED, one skipped suite, zero executed,
  28.040 seconds. Explicit opt-in/restricted-role/password were not configured.
  Actual synchronized-tree PostgreSQL: NOT EXECUTED.
- YAML, 9 Bash blocks and 2 embedded JavaScript blocks: PASS.
- Strict workflow verifier: one positive + 29 negative fixtures PASS. Checks
  include wrong SHA/count, missing Writer, missing Writer title, skipped/failed
  assertions, wrong paths and missing/wrong reservation evidence. All 38 saved
  writer titles match actual discovery; old named gates/jobs remain.
- Dependency/application boundary and exact original workflow preservation: PASS.
- Changed-file Prettier, Git/new-file whitespace and local links: PASS.

The initial Prettier check rejected CRLF on the eight restored paths. Verified
every formatter difference was EOL-only before correcting those intended paths;
no logical code/test content changed, no other repository files were normalized.
Git-normalized implementation/test blobs remain identical to the stash.
Only the new CI reconciliation and this evidence update change authored content.
Historical 38/38 operator results above belong to the old baseline, not this one.
Independent exact-head CI for the restored writer has not executed.

Secure human PostgreSQL rerun from repository root, only the already authorized
127.0.0.1:5432/qaryati_src02_test and restricted qaryati_test_user:

    $credential = Get-Credential -UserName 'qaryati_test_user' -Message 'Authorized local disposable qaryati_src02_test only'
    $citationEnvironment = @{}
    $names = @('CITATION_TEST_ALLOW_SCHEMA','CITATION_TEST_DB_USER','CITATION_TEST_DB_PASSWORD')
    foreach ($name in $names) {
      $citationEnvironment[$name] = [Environment]::GetEnvironmentVariable($name,'Process')
    }
    try {
      $env:CITATION_TEST_ALLOW_SCHEMA = 'true'
      $env:CITATION_TEST_DB_USER = 'qaryati_test_user'
      $env:CITATION_TEST_DB_PASSWORD = $credential.GetNetworkCredential().Password
      npm.cmd run test:integration -- --runTestsByPath test/knowledge-material-revision-integration.integration.ts --verbose
      if ($LASTEXITCODE -ne 0) { throw 'Writer PostgreSQL execution failed' }
      # Require actual 38 passed, zero failed and zero skipped; exit zero alone is insufficient.
    } finally {
      foreach ($name in $names) {
        [Environment]::SetEnvironmentVariable($name,$citationEnvironment[$name],'Process')
      }
      $credential = $null
      $citationEnvironment = $null
    }

Do not create databases, alter grants/ownership or redirect profiles.
The complete 237 dedicated target remains independent hosted evidence to obtain.

The original three stashes and their trees, recovery branch and other PR branches
are preserved. No apply/pop/drop, stage/commit/push/merge/rebase, migration or
provider activation. Nine intended changed paths only.
No acceptance of global numbering, global ABA, client expected-evidence policy,
historical Citation eligibility, operational lifecycle authority or D16/U04
activation. Trusted policies remain mandatory, proposed and synthetic-test-only.

Verdict: PENDING HUMAN POSTGRESQL VALIDATION on this synchronized tree.
No newly demonstrated source incompatibility blocks the bounded slice; actual
38-case PostgreSQL, independent 237-case exact-head CI, Member 4 coordination and
review remain. This is not READY FOR MERGE, production activation or #28 closure.

## Historical local readiness review before independent CI

The human operator executed:
npm.cmd run test:integration -- --runTestsByPath test/knowledge-material-revision-integration.integration.ts --verbose

Observed result: 38/38 PASS, 1/1 suite PASS, zero failed, zero skipped, zero
snapshots; suite 28.1 seconds, total 28.959 seconds. This is FRESH combined-tree
local PostgreSQL evidence on 8325737b49ae88c96f2d2fe0b6797640b85f0d5a plus
this uncommitted Writer, not historical stash verification. It was executed by
the operator, not the agent. No execution-time content fingerprint was supplied;
no such fingerprint is invented. Earlier skipped discovery and old-baseline
38/38 executions remain chronological history, not the latest execution status.

Consolidated current evidence:

- Agent-executed writer/preparation Unit: 61/61 PASS.
- Agent-executed full Jest: 1914/1914 PASS, 52 suites.
- Human-executed real PostgreSQL Writer: 38/38 PASS, 28.959 seconds.
- Agent-executed typecheck/build/ESLint/changed-file Prettier: PASS.
- Agent-executed YAML/Bash/JavaScript and dependency/transaction checks: PASS.
- Agent-executed strict verifier: 1 positive + 29 negative fixtures PASS.
- Complete 237-case dedicated local execution: NOT EXECUTED.
- Independent CI was NOT EXECUTED at this historical checkpoint; superseded by
  the verified independent CI section below.

Final actual source review found no new defect invalidating this bounded slice.
The content adapter retains immutable insert then expected-current pointer CAS;
evidence continues locked claim-wide CAS with exact new-revision membership.
Independent original Source-use, transition/lifecycle, D16 and real typed D11
remain mandatory. Final callbacks are pure within one owning transaction.
Deferred rejection checks its actual SQL error before final authorization; caught
SQL/Audit failures retain rollback-only behavior. Tests preserve committed history
and observe real blocker PIDs for opposing retirement races and competing writers.
No source/test corrections were made at this readiness checkpoint.

Current provider/test Git-normalized contents still match the preserved saved
implementation (including Preparation), and Audit infrastructure has no local
changes. This establishes no unexpected logical source/test changes relative to
the reviewed restoration; it is not an independent execution-time fingerprint
of the operator's run. Only this evidence document changes in this final review.

Inherited Member 4 concern remains exactly as documented above:
appendKnowledge does not independently authenticate/correlate the supplied
event.sourceId with the persisted Citation source. The reviewed bounded Writer
uses the actual repository's same native SourceId for insertion and its frozen
Audit event, with no demonstrated reachable mismatch. Coordinate a separate
provider defense-in-depth correction and regression with Member 4/Project Lead;
do not represent the provider gap as already fixed or import Population #136.

Historical draft coordination comment (subsequently published in
[Issue #28 comment 7242580545](https://github.com/Qaryati-Team/Qaryati/issues/28#issuecomment-7242580545);
the linked posted text is authoritative):
Member 4 / Project Lead: Knowledge appendKnowledge currently validates event,
claim/revision, Village and trusted actor but omits native event.sourceId
recognition and equality with the persisted Citation source. The bounded Writer
passes the same repository-created native SourceId to insertion and Audit, so
no mismatch was demonstrated through that path. Please coordinate a separate
Knowledge Audit source-correlation correction plus a real mismatch/caught-failure
rollback regression. Population #136 does not repair this Knowledge provider.
This Writer leaves Audit unchanged and makes no operational activation claim.

Remote main still matches 8325737b49ae88c96f2d2fe0b6797640b85f0d5a at final
read-only check. Nine intended paths only, empty index, recovery and all three
stash commits/trees preserved. No stage, commit, push, merge, rebase or PR action.

## Evidence record and current synchronization checkpoint

This record separates historical checkpoints, latest verified hosted evidence,
current synchronization and subsequent verification. Earlier pending/skipped
entries describe their original checkpoints only and are superseded for the
published heads with completed hosted results below.

### Historical checkpoints

Previously tested published head
`faa8c4bef4d98bc0d7e57aa45384531d4fd3c060` passed 237 dedicated PostgreSQL
cases in [Backend run 46166828632](https://github.com/Qaryati-Team/Qaryati/actions/runs/46166828632)
and [Village run 46166828618](https://github.com/Qaryati-Team/Qaryati/actions/runs/46166828618).
Its associated quality merge tree was
`3c8a0c3eef5ffd9c25987333ac8482c5ebc409da`, merging that head with
`8325737b49ae88c96f2d2fe0b6797640b85f0d5a`; quality passed 1914 tests,
52 suites. Subsequent local synchronization
`9a0f7abdd5ff465d275d2a4f794fbc598ee0e5f7` with
`404ba1f6229a6d934613a799775fcdb8626c735a` passed typecheck, build, lint
and full Jest (1914 tests, 52 suites, 94.476 seconds). These historical results
are not verification of a later synchronized tree. Earlier operator PostgreSQL
38/38 results remain local evidence at their separately recorded baselines.

### Historical hosted CI evidence before synchronization

Tested PR head: **`82d4291417160e3006c23705bc28d780890a1190`**.

- [Backend run 46170232888](https://github.com/Qaryati-Team/Qaryati/actions/runs/46170232888)
- [Village run 46170232814](https://github.com/Qaryati-Team/Qaryati/actions/runs/46170232814)

Read-only job metadata and execution logs confirm all four jobs succeeded:
quality, integration, knowledge-creation-postgres and village-read-postgres.

| Evidence                                     | Executed result                                |
| -------------------------------------------- | ---------------------------------------------- |
| Full Jest                                    | 1914/1914 PASS, 52 suites                      |
| SEC-02 PostgreSQL                            | 160/160 PASS                                   |
| Material Revision Writer, included in SEC-02 | 38/38 PASS                                     |
| Population Reservation                       | 54/54 PASS                                     |
| Initial Population Admission                 | 16/16 PASS                                     |
| Village Read                                 | 7/7 PASS                                       |
| Dedicated PostgreSQL total                   | 237/237 PASS; zero dedicated failures or skips |

Do not count the Writer's 38 twice. Dedicated PostgreSQL jobs checked out and
verified the exact tested PR head; strict reports also reject pending/todo cases.
Quality ran the associated synthetic merge tree (checkout log: `4eb2a4a`,
merging 82d4291 with `404ba1f6229a6d934613a799775fcdb8626c735a`).
Its full Jest result is associated merge-tree evidence, not an exact-head quality
checkout claim. The general integration profile's 314 skipped tests are not
executed dedicated passes.

### Historical synchronization and local validation

Human synchronization produced **`e2a84b5c099455474c44cd4695bc3c700224ce7f`**,
with parents `82d4291417160e3006c23705bc28d780890a1190` and
`e16266b6b720fc1bd42ddbcbe07a7301eb97ccb8`. Main ancestry preserves
merged #134 (PA-08 decision record), #136 (Population Audit SourceId correction),
#139 (Nominatim lookup) and #140 (D08-C final assessment rollback tests).
The bounded Writer, preparation and Knowledge Audit provider had no changes
between the earlier tested head and the synchronization commit. Local validation
at `e2a84b5` passed typecheck, build, ESLint and full Jest (1940/1940 across 54
suites, zero failures or skips, 42.013 seconds). Changed-document Prettier, Git
whitespace and local links passed at that checkpoint. The local validation did
not include PostgreSQL execution. The hosted runs below verify the subsequent
published head.

### Historical published evidence checkpoint at ae034aa

PR #138 published head **`ae034aaeb7e7f454db1eb78aa8e652b57686074b`** was
independently verified against reviewed `main`
**`e16266b6b720fc1bd42ddbcbe07a7301eb97ccb8`**, which is an ancestor of that head.

- [Backend run 46178877508](https://github.com/Qaryati-Team/Qaryati/actions/runs/46178877508)
- [Village Read run 46178877554](https://github.com/Qaryati-Team/Qaryati/actions/runs/46178877554)

All four GitHub CI jobs succeeded: `quality`, `integration`,
`knowledge-creation-postgres` and `village-read-postgres`. Both dedicated
PostgreSQL jobs checked out the exact published head. The `quality` job ran on
the associated pull request synthetic merge tree, so the full Jest result
applies to that tree.

| Evidence                                     | Executed result             |
| -------------------------------------------- | --------------------------- |
| Full Jest                                    | 1940/1940 PASS in 54 suites |
| SEC-02 PostgreSQL                            | 160/160 PASS                |
| Material Revision Writer, included in SEC-02 | 38/38 PASS                  |
| Population Reservation                       | 54/54 PASS                  |
| Initial Population Admission                 | 16/16 PASS                  |
| Village Read                                 | 7/7 PASS                    |
| Dedicated PostgreSQL total                   | 237/237 PASS                |

The dedicated PostgreSQL gates reported zero failures and zero skips. The
237 total already includes the 38 Writer cases through SEC-02.

Reviewer approval remains outstanding. After publication of the documentation
correction, fresh hosted CI for the resulting commit will be verified and
recorded in the GitHub PR body, as required by Ahmad's review.

The Knowledge Audit SourceId concern is now published in
[Issue #28 comment 7242580545](https://github.com/Qaryati-Team/Qaryati/issues/28#issuecomment-7242580545).
It reports the missing provider-level equality check, no demonstrated reachable
mismatch in the bounded Writer, and requests Member 4/Project Lead coordination.
Population #136 does not repair Knowledge Audit. No Audit implementation changes
are made by this documentation correction.

### Shared CI coordination (conditional, not executed evidence)

Standalone #138 remains **160 SEC-02 + 54 Reservation + 16 Initial Admission +
7 Village Read = 237**. The conditional integration sequence is:

| Integrated contribution                | SEC-02 target | Dedicated total, retaining 54 + 16 + 7 |
| -------------------------------------- | ------------- | -------------------------------------- |
| Existing main                          | 122           | 199                                    |
| Then #131: 27 Initial Citation cases   | 149           | 226                                    |
| Then #135: 20 Protected Evidence cases | 169           | 246                                    |
| Then #138: 38 Writer cases             | 207           | 284                                    |

Final conditional SEC-02: **122 + 27 + 20 + 38 = 207**; dedicated total:
**207 + 54 + 16 + 7 = 284**. The earlier 280 estimate predates #131's additional
exact SourceId mismatch/rollback regression, which raised its suite from 26 to 27.
The subsequent 281 estimate also predates #135's three recognition-time TOCTOU
regressions, raising that suite from 17 to 20. These are conditional inventories,
not executed combined-tree results. Recount actual suites, mandatory titles and counts at integration; never
overwrite another branch's gate. No unmerged branches are imported and no
workflow is modified in this correction.

### Delivery boundaries

The Writer remains **UNREGISTERED / SYNTHETIC-ONLY**. Existing allocation/ABA,
expected-evidence policy, historical Citation eligibility, operational
lifecycle/D16/U04, Member 4 coordination and runtime activation gates remain.
No production activation or operational grants are in scope. Issue #28 remains
open.

## Bounded transition compliance review — December 1, 2026

Review base and unchanged implementation: published HEAD
`26df7bec1eae100c73f00b71e12af55810b70941`, containing reviewed main
`e16266b6b720fc1bd42ddbcbe07a7301eb97ccb8`. The
[Project Lead's authoritative disposition](https://github.com/Qaryati-Team/Qaryati/issues/28#issuecomment-7286951530)
accepts the five transition decisions **WITH CONDITIONS**, only for this
unregistered, synthetic-only boundary. Earlier descriptions of the bounded
allocation/evidence choices as entirely undecided are historical. Their
operational providers, system-wide enforcement and activation remain separate.

| Decision                               | Disposition                                    | Source and regression evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| -------------------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Monotonic allocation                | COMPLIANT in bounded application               | `knowledge-admission.ts:252` selects 1 for creation or expected-current + 1 for revision. `knowledge-material-revision-integration.ts:516` verifies the locked original snapshot, safe integer and exact successor. `typeorm-knowledge-material-revision-content.ts:34` retains insert-only history and pointer CAS. Unit regression at `knowledge-material-revision-integration.spec.ts:260`; PostgreSQL replay/stale, explicit-pointer and overflow cases at integration test lines 826, 833 and 847.                                                                                                                                                                                                                                                                                                                                                                                     |
| 2. Global ABA prevention               | PARTIAL; not a global guarantee                | Writer advance uses the shared `TypeOrmKnowledgeCurrentMeaning` and claim lock. All source pointer INSERT/UPDATE operations are in `typeorm-current-meaning.ts:113`; its initialize/advance guard at line 155 uses the same lock. Retirement locks the claim and reads the pointer; Verification is a reader, not another pointer writer. PostgreSQL opposing retirement orderings at writer integration test line 900 and competing writers at 1018 prove bounded serialization. `current-meaning-provider.integration.ts:688` deliberately demonstrates synthetic 7→2→7 restoration: the low-level unregistered foundation still allows it. Joint governance of every future initialization/restoration/write seam remains required; no extra lock or protocol is introduced here.                                                                                                        |
| 3. Authoritative watermark             | COMPLIANT in bounded Writer                    | Preparation selects the explicit current revision, verifies the single Village association and locks `knowledge_citation_head` at `knowledge-material-revision-preparation.ts:199`. Its transaction-bound immutable snapshot carries the separate evidenceVersion. Writer `sameSnapshot()` at line 70 checks claim/revision/Village/evidence/provenance; original policy bindings persist through final rechecks. Evidence baseline at line 510 is the retained snapshot, never caller-supplied meaning or evidence authority. Real head CAS and the database stream checks reject changes; PostgreSQL watermark conflict case at line 878. No client expected-evidence field exists in this revision command; a future field would require an exact concurrency precondition without replacing recognition.                                                                                |
| 4. Historical Citation preservation    | COMPLIANT in bounded Writer                    | `knowledge-material-revision-evidence.ts:31` uses the locked claim-wide baseline, exact next-revision Citation target and sequential evidence CAS, never resetting the head or moving old events. PostgreSQL success/history at line 525 and competing historical-source continuation at 852 inspect retained state. Immutable revision/event constraints remain unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 5. Lifecycle/final authorization/Audit | COMPLIANT within trusted participant contracts | Writer establishes independent Knowledge W and Attribution W before claim locking, checks original Source-use decisions at lines 191/243, original transition/lifecycle decisions at 479 and D10/D16 review at 551. These final authorization checks run after deferred constraints via the unchanged SEC-02 owner. Retirement's fresh locked lifecycle/pointer read is enforced at lines 363–383. Real `PostgresKnowledgeD11Audit` and pointer advancement share the owner at lines 562–567. PostgreSQL final authorization cases at 577, actual typed Audit SQL failures at 740, deferred rejection at 781 and both retirement races at 900 inspect durable rollback. No demonstrated new TOCTOU violation was established; trusted callbacks must remain pure, original-decision-bound and physically participating, not operational external authority inferred from synthetic doubles. |

References in the table use actual filenames under `src/modules/knowledge/`
and `test/`; line numbers describe this unchanged implementation checkpoint.
This review found no concrete violation warranting a Writer or test change.
The raw pointer foundation does not become a production allocation/restoration
policy simply because the bounded Writer enforces monotonic successors.
The authoritative initialization seam, all future pointer writers and global ABA
enforcement need coordinated integration before activation. Any change to the
lock protocol requires the Project Lead's specified joint agreement among
Members 1, 2 and 3. Member 4 separately owns typed Audit and its integration;
that ownership does not replace the required lock-protocol agreement.

### Historical verified published CI at 26df7be

Independently inspected read-only job metadata and logs:

- [Backend run 46182568981](https://github.com/Qaryati-Team/Qaryati/actions/runs/46182568981)
- [Village Read run 46182568925](https://github.com/Qaryati-Team/Qaryati/actions/runs/46182568925)

All four pull_request jobs succeeded. Dedicated jobs checked out and verified
exact head `26df7bec1eae100c73f00b71e12af55810b70941`: SEC-02 **160/160**,
including Writer **38/38**; Reservation **54/54**; Initial Admission **16/16**;
Village Read **7/7**; total **237/237**, zero dedicated failures/skips. The
associated quality merge tree (checkout log `cb14615`, merging 26df7be with
e16266b) passed **1940/1940 Jest tests across 54 suites**. This is not an
exact-head checkout claim for quality; general-profile skips are not passes.

These results verify the published implementation. This local review changes
only the evidence document; the old runs do not validate its future commit SHA.
Verify subsequent publication through GitHub checks and the PR description;
no reviewer acceptance of that evidence-record convention is implied.

Fresh agent checks during this review: focused Writer/Preparation **61/61 PASS**
in two suites; full Jest **1940/1940 PASS** in 54 suites, zero failures/skips,
35.011 seconds; typecheck, build and ESLint PASS. No implementation or
PostgreSQL regression changed, so the real PostgreSQL suites were not rerun.
Standalone CI stays **237**, with no workflow changes; conditional shared total
is **284**, requiring actual reconciliation after #131/#135 integration.

The Knowledge D11 SourceId equality concern remains separately owned by Member 4
under #28/#29: provider-level hardening is missing, but no reachable mismatch was
demonstrated in this bounded repository-controlled Writer path. Population #136
does not fix Knowledge Audit. No Audit code was changed or duplicated.

The Writer remains **UNREGISTERED / SYNTHETIC-ONLY**. Real U01/U02/U04, D16,
lifecycle/Audit provider composition, global pointer protocol, cross-member
integration, fresh published checks and reviewer approval remain delivery or
activation gates. Issue #28 stays open. No commit, push, merge or remote action.

## Post-#131/#135 integration checkpoint - December 2, 2026

Evidence captured during the human-started synchronization of published head
**70435dd1c1dfc67f26db88e48b8b7221f67a86f3** with reviewed main
**4fd80a78026c81dd0079b935d7867930c8c03352**. This records the resolved
working tree, not a fabricated resulting commit SHA or a continuously updated
PR status. It supersedes earlier current-status statements for this checkpoint.
[Ahmad's synchronization request](https://github.com/Qaryati-Team/Qaryati/pull/138#issuecomment-7339177198)
and [evidence review](https://github.com/Qaryati-Team/Qaryati/pull/138#pullrequestreview-6145692112)
require preservation/recounting of the combined gates and exact-head validation.
No human approval or operational readiness is claimed.

### Historical hosted evidence at the previous published head

[Backend run 46669027768](https://github.com/Qaryati-Team/Qaryati/actions/runs/46669027768)
and [Village run 46669028431](https://github.com/Qaryati-Team/Qaryati/actions/runs/46669028431)
independently report completed/successful for
**70435dd1c1dfc67f26db88e48b8b7221f67a86f3**. The reviewer confirms **4/4
successful jobs**, **1940/1940 Jest across 54 suites**, **237/237 dedicated
PostgreSQL**, including **38/38 Writer** (SEC-02 160, Reservation 54,
Initial Admission 16, Village Read 7). Dedicated jobs verify the exact head;
quality uses its associated merge tree. These historical results do not validate
the resolved synchronized tree or a subsequent documentation commit.

### CI reconciliation and source verification

The workflow resolution combines both sides rather than choosing one: all
main suite paths/titles and Writer's complete 38-title gate are retained.
SEC-02 requires **9 suites / 207 passing tests**:
17 Knowledge Creation + 34 Population Authorization + 22 Population Citation +
5 cross-component + 34 Current Meaning + 10 Revision Preparation +
27 Initial Citation + 20 Protected Evidence + 38 Material Revision Writer.
Add **54 Reservation**, **16 Initial Admission**, **7 Village Read**:
**284 dedicated PostgreSQL tests**. Member 4's general Population D11 Audit
profile remains separate. All suite counts and required titles were compared
against actual Jest discovery; both pre-merge verifier title inventories were
preserved. Existing exact-head verification, process/report status validation,
zero-failure/skip/pending/todo enforcement, restricted-role isolation, masked
credentials, cleanup and other jobs remain intact. No #144/#145 code is imported.

### Preserved bounded implementation

Writer code/tests are unchanged from the previous published head. The Writer
retains original authority decisions and the same owning IdentityUnitOfWork,
shared claim locking, fresh locked lifecycle/current-pointer validation,
expected-current CAS and safe monotonic successor allocation. The claim-wide
locked evidence watermark is separate from meaning revision/assessment snapshot;
Citation events keep exact retained revision membership and sequential head CAS.
Typed Knowledge/Citation Audit and pointer advancement share the transaction;
SEC-02 final checks and caught-failure poisoning preserve atomic rollback.
No new lock protocol is introduced. Merged #131/#135, Audit and Member 2
Population History files match main. The five-decision matrix above is retained;
global ABA remains **PARTIAL**, not a system-wide guarantee.

The separate Knowledge D11 provider-level SourceId equality concern remains
Member 4/#28/#29 coordination; no reachable mismatch was demonstrated in this
bounded Writer path. Population Audit hardening does not fix Knowledge Audit.
No Audit provider or other member's implementation was modified here.

### Validation captured for the resolved working tree

Full Jest: **2081/2081 PASS across 57 suites**, zero failures/skips,
**117.257 seconds**. Typecheck, build and ESLint: **PASS**. Workflow YAML, **9 Bash / 2 embedded
JavaScript blocks: PASS**. Strict verifier **1 positive / 17 negative fixtures
PASS**: missing suites/reports, incorrect counts, failed status, missing/duplicate
titles, SHA mismatch and regression gates are enforced. No production providers
or authorities are supplied by these synthetic verifier fixtures.

Focused PostgreSQL discovery found **38 SKIPPED, zero executed**, one skipped
suite, **29.817 seconds**, because authorized credentials/opt-in were unavailable.
Fresh PostgreSQL behavior is **NOT EXECUTED** here; historical 38/38 results are
not a rerun of this synchronized tree. The operator can execute the unchanged
suite with CITATION_TEST_ALLOW_SCHEMA=true, CITATION_TEST_DB_USER=qaryati_test_user
and securely supplied CITATION_TEST_DB_PASSWORD against the existing isolated
127.0.0.1:5432/qaryati_src02_test database only.

The committed document records this implementation checkpoint. Exact resulting
published-head hosted results belong in the PR description and GitHub Actions;
they are not inferred from older checks and do not require recursive document
updates solely to chase its own SHA. Human approval is a separate decision.
Keep the Writer **UNREGISTERED / SYNTHETIC-ONLY**; real U01/U02/U04, trusted D16,
full lifecycle/Audit composition, global pointer/ABA protocol and cross-member
activation conditions remain unchanged. No runtime registration, migration,
operational grants or Issue #28 closure. Four stashes remain preserved.
