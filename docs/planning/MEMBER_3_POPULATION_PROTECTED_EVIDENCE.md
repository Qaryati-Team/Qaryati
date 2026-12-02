# Member 3 — bounded Population protected evidence

**UNREGISTERED / SYNTHETIC-ONLY / NOT OPERATIONALLY EFFECTIVE.**
Refs [#71](https://github.com/Qaryati-Team/Qaryati/issues/71) and
[#28](https://github.com/Qaryati-Team/Qaryati/issues/28). Neither #71 nor #27 is
closed. This is an evidence provider, not an authoritative assessor or admission
host. No real source content, grants, provider registration or migration.

## Verified baseline and authority

Branch `feature/member3-population-protected-evidence` began with a clean tree at
`5cb35ac3ce043e2a0b40cb77a87ebc36e6474aff`; local HEAD, origin/main and live
remote main matched. No branch creation/switch, merge, cherry-pick or fetch into
existing task branches was performed by this task.

Read the original [D08 record](https://github.com/Qaryati-Team/Qaryati/issues/71#issuecomment-7235388900),
the [Member 3 proposal](https://github.com/Qaryati-Team/Qaryati/issues/71#issuecomment-7238286308),
and the binding [Project Lead decision](https://github.com/Qaryati-Team/Qaryati/issues/71#issuecomment-7238438071)
in full. The last decision takes precedence: D08-A is DECIDED; D08-B/C are
ACCEPTED WITH CONDITIONS. In particular, absence assertions need an inspected
extent, a source-known/candidate-unknown period discrepancy cannot be ignored,
no extra evidence lock is accepted, and durable Citation/version linkage is
required before production acceptance.

PR [#131](https://github.com/Qaryati-Team/Qaryati/pull/131) was independently
checked as OPEN / NOT MERGED at
`c32d1e49d20bfcbda9557fb94fd583b1c7c13f3e`. Its implementation and 171-test gate
are not on this baseline and are not imported/copied. PR #128 also remains open
at `22934729ba0f7074500a5ae5e16de33bf2fcd3c1` at preflight.

Both stashes and their untracked trees are preserved without application:

- `fc85cf403b69e053f21e2325b3d2b4c97d70e4f5` (Material Revision Writer).
- `b24c9d20fbea2bc518fb9751988fbb781ea32c5c` (old preflight).

## Exact implementation and contracts

- [Application contracts](../../src/modules/sources/application/population-protected-evidence.ports.ts).
- [Infrastructure provider](../../src/modules/sources/infrastructure/initial-population-protected-evidence.ts).
- [Unit tests](../../test/initial-population-protected-evidence.spec.ts).
- [PostgreSQL tests](../../test/initial-population-protected-evidence.integration.ts).
- [Existing strict CI gate](../../.github/workflows/ci.yml), extended by this slice.
- This document.

Reuse the merged [PreparedPopulationEvidence / PopulationAssessmentRequest](../../src/modules/population/application/population-contextual-evidence-assessment.ports.ts)
and [InitialPopulationBinding](../../src/modules/population/application/initial-population-admission.ports.ts).
No Population domain or orchestration contract changes. Infrastructure depends
on narrow injected content/rights/identity-selection ports, Identity Application
authentication/policy and a structural transaction-manager contract; there is
no cross-module concrete infrastructure import.

`InitialPopulationProtectedEvidence` implements:

- `prepare(binding, tx, plannedCitationEventId?)`: captures permitted synthetic
  evidence into a native protected envelope in the existing owning transaction.
- `inspect(invokingTransaction, request)`: pins the original assessment request/candidate and returns
  only `available` or `clarification-required`, NEVER `sufficient`.
- `recheckPrepared(invokingTransaction, evidence)` and
  `recheckAssessmentEvidence(invokingTransaction, request)`: pure
  original-evidence/rights recognition, NOT full assessment/receipt approval.

An `available` inspection means the authorized evidence can be inspected. It is
not a verdict that its Village/count/units/definition/coverage support the
candidate. Tests intentionally use an evidence count different from the candidate
to prove evidence extraction is independent; Member 2 must integrate and validate
the separate trusted human assessor's disposition of that mismatch.
No scoring, evidence-form approval or automatic human disposition is introduced.

## Lead conditions: compliance and deferred boundaries

| Condition                         | Implemented now                                                                                                                                | Remaining production/integration gate                                                                             |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| 1. Authenticity/immutable content | Native IDs, original binding/actor/owner, private snapshot registry, original record/version/proof recognition; copied/forged snapshots denied | Actual operational immutable-content/integrity/custody provider                                                   |
| 2. Traceable assertions           | Every `stated` has version + locator + typed value; every `not-stated` has version + inspected extent                                          | Real original source and absence-inspection evidence                                                              |
| 3. No invented period             | Native unknown preserved; inconsistent stated period surfaces clarification and blocks commit                                                  | Member 2 clarification workflow; no candidate rewrite                                                             |
| 4. Independent rights             | Actual Source Attribution W + original Citation-use decision, independent assessor protected-read decision; no G/V inheritance                 | Real U01/U04 rights, assessor identity/assignment and full independence                                           |
| 5. Final revalidation             | Pure registered original content/rights/candidate checks after deferred constraints on the owning physical transaction                         | Actual assessment authority/proof, reservation lifecycle, persisted Citation/Observation/head recognition in host |
| 6. Existing lock order            | No new locks or upgrades; existing IAM policy participation only; no new evidence-lock segment                                                 | Joint agreement before any different revocation protocol                                                          |
| 7. Durable provenance             | Transaction-bound recognition only; proposed durable design below                                                                              | Separately reviewed schema/linkage and mandatory Audit semantics                                                  |

## Protected data and authenticity model

`PopulationEvidenceRecord` is a trusted content-reader result, not an HTTP input.
It identifies a synthetic evidence ID, opaque immutable content version,
protected original-content reference, original record, existing Source origin
type, integrity/custody handles, known authors/preparers and six assertions.
Existing `information_source` does NOT contain these new content/version fields.

Assertions cover Village designation, count, counting unit, definition, coverage
and reference period. Values use existing Population factories; count remains
exact `bigint`. There is no new Population taxonomy or count/date limit. The
selected assessor must be a trusted authenticated human distinct from the
submitter and the identified source authors/preparers. Complete candidate/editor
independence and the exact reservation-scoped V authority remain Member 1/2 work.

The provider copies own data descriptors, validates factory identities, captures
dense data-only arrays and freezes its OWN captured structures. External records,
proof objects, options and providers are not frozen or mutated. A private
WeakMap recognizes exact snapshots and original ownership. Original external
integrity/custody handles are kept private; snapshots expose provider-minted
frozen recognition handles. A local serialization fingerprint detects changes
in captured typed assertions/metadata; it is NOT a cryptographic content digest.
The content provider must recognize the same original record/version and proofs.
Structural typing cannot authenticate a dishonest injected provider.

The provider pins dependency identities at construction. Replacing fields on
the caller's options cannot replace an original rights issuer. Trusted providers
must still honor their pure recognition contracts; this is not arbitrary-code
isolation or universal protection against JavaScript Proxy traps.

Snapshot data is protected internal data, not a public DTO, permission or durable
receipt. No raw proof, protected locator or private metadata is logged. Already
disclosed immutable data cannot be revoked from process memory; reuse through
provider APIs after transaction closure fails closed. Public serialization and
operational exposure are not supported.

## Independent authorization and finalization

All external dependencies are mandatory, without an allow fallback:

1. `PopulationEvidenceAssessor` selects an authenticated principal from trusted
   server context and rechecks it. It is explicitly NOT a V grant provider or
   authoritative human assessor. Caller-authored IDs/roles are not accepted.
2. The merged `TransactionalCitationSourceUse.permits()` enforces independent
   exact-object Source Attribution W before identity-only Source lookup. The
   wrapper retains its original `CitationSourceUseBinding`, decision and expiry.
3. `PopulationEvidenceReadRights` independently authorizes the selected assessor
   for `population-context-assessment`, binding the original reservation/native
   target and transaction. Neither Source existence, Source-use, V nor G implies
   these rights.
4. Only then may `PopulationEvidenceContent.read()` access content. It receives
   the same original frozen read-authorization envelope used by `recognize()`.
   The reader must recognize the original decision and access ONLY immutable
   artifacts/versions that it covers. If version coverage is unavailable, reject
   before lookup; do not silently assume Source-wide access.

Initial Source-use is rechecked and sampled again before content access; original
read rights/expiry, selected identity and content recognition are checked before
returning evidence. Original expiries use PostgreSQL `clock_timestamp()`.

The provider pins the actual EntityManager, QueryRunner, connection, backend PID
and transaction ID, and probes SQL liveness after external callbacks. The owner
is supplied; the provider never opens its own transaction. Required failures
poison only the independently verified invoking owner on caught required failures.
An envelope transaction never selects the failure owner. Errors/results are sanitized.

Checks register during preparation only. Final revalidation does not call
`permits()`, issue replacement decisions, register callbacks, fetch external
content, acquire authority or add locks. Existing SEC-02 runs it after deferred
constraints. A candidate snapshot is captured at inspection and compared on
recheck; request/snapshot substitution fails closed.

No new advisory lock, evidence row lock, revocation mechanism or lock segment
was added. Existing IAM -> reservation -> observation -> head coordination must
be established by the eventual host. External rights/content providers must use
immutable versions and already accepted coordination; if they cannot safely
recognize validity without a new protocol, they must deny/unavailable. Synthetic
revocation fixtures do not prove system-wide operational revocation safety.

## Deferred #131 and assessor composition

This provider does NOT implement `InitialPopulationCitation`, append events,
consume reservations, issue V dispositions, append Audit or verify a persisted
Citation receipt. Its APIs intentionally cannot masquerade as
`PopulationContextualEvidenceAssessmentPort.assess/recheck`.

After #131 merges, a reviewed Member 3 adapter can hand its planned server event
identity and original binding to this evidence boundary. That composition must
reuse the ORIGINAL #131 Source-use participation rather than silently replacing
it with another decision; the current independent capture uses main's boolean
`permits()` API, which exposes no participation handle. No unmerged handle type
or implementation is copied here.

The future final adapter must compare the real receipt event ID, persisted
Observation/Village/Source/actor, exact candidate values and initial event/head
version 1. This provider's optional planned event ID is not a stored event, and
`recheckAssessmentEvidence()` alone MUST NOT authorize admission/commit. Member 2
owns Population-side consumption/orchestration, exact binding/candidate checks,
validation of the separate trusted human assessor's original disposition/proof,
final Citation receipt revalidation and acceptance/rollback tests. Member 2 does
not issue the authoritative human sufficiency verdict. That verdict is issued by
a separate trusted human Information Verifier appointed through U01/D14; the
Project Lead decision appoints neither Ahmad nor any current team member. Member 1
owns IAM enforcement of the exact reservation-scoped PA-08 V grant and
reservation/original-grant authority. Member 4 owns the applicable mandatory Audit
integration; Member 3 owns the protected evidence and recognition boundary.
Current content version identity is separate from initial head 0 -> 1.

## Future durable linkage — PROPOSED, no migration

Before production acceptance, propose an immutable protected evidence-version
catalog keyed by `(source_id, evidence_id, content_version_id)`, with a restrictive
Source FK, immutable original reference and reviewed integrity/custody evidence.
Opaque version identity need not be a numeric counter or hash of Source metadata.

Propose an append-only Citation/version link retaining event, native Observation,
Source and exact evidence/version. Restrictive references must enforce that the
event's actual Source/Observation match the linked evidence, not merely check
independent existence. A composite event reference may need a separately reviewed
unique key on existing event columns; no such key or schema is assumed today.

Retain links and evidence versions against UPDATE/DELETE/TRUNCATE, with no
destructive rollback/backfill. Event, version link, required content and typed
Audit must commit/rollback in one physical transaction. Member 4 must accept how
Audit attests the durable link and its exact ordering; existing Citation Audit
must not be falsely claimed to attest a link that did not yet exist. No duplicate
Admission/Citation event or new canonical Audit action is invented here.

Artifacts, locators, proofs and version links remain protected under D15/U02/U04;
retention is not publication permission. Review migration order, exact FKs,
relationship guards, Audit sequencing and concurrent failure tests separately.

## Tests and evidence

Unit tests execute the real provider, native factories, AuthenticationService,
PolicyDecision and UnitOfWork with synthetic SQL/rights/content/identity selection.
They are not real PostgreSQL or operational authority evidence.

The PostgreSQL suite uses the existing safe Citation database helper and real
IAM/Policy/IdentityUnitOfWork on `127.0.0.1:5432/qaryati_src02_test`. It requires
the restricted `qaryati_test_user`, explicit opt-in and runtime credentials;
rejects elevated/public-CREATE roles; uses validated random owned schemas with
safe cleanup; and preserves `synchronize=false`, `migrationsRun=false`.

The test-only marker table proves actual commit/durable rollback. Content is a
synthetic record plus synthetic SQL literal, NOT an operational evidence table
or copied parent fixture implementation. Rights and identity-selection decisions
remain synthetic. No fake full Population/Citation/Audit host is built. Tests
cover same physical identity, protected access ordering, copied/substituted
records, revocation after capture, swallowed final SQL errors, cross/closed-owner
rejection, period discrepancy and callback/lock restrictions.

Previously executed implementation validation (not rerun during the critical review):

- `npm.cmd run typecheck`: PASS.
- `npm.cmd run build`: PASS.
- `npm.cmd run lint`: PASS.
- Focused Unit: **55/55 PASS**, 1 suite, 16.531 seconds.
- Full `npm.cmd test -- --json --outputFile=<temporary-report>`: **1903/1903 PASS,
  49 suites**, 95.545 seconds.
- Changed-file Prettier: PASS after formatting only the new integration file.
- Git whitespace and local document references: PASS.
- Architecture AST import and transaction/lock boundary checks: PASS.
- Workflow YAML, 9 Bash blocks and 2 embedded JavaScript blocks: PASS.
- Strict CI verifier: **1 positive + 19 negative cases PASS**; original jobs and
  named assertions preserved; all 15 new titles match discovery.
- Historical assistant discovery: **15 SKIPPED / 1 skipped suite, zero executed**,
  24.803 seconds; explicit opt-in/runtime credentials were unavailable then.
- Historical operator-executed local PostgreSQL evidence, BEFORE targeted corrections: **15/15 PASS, 1/1 suite,
  zero failures and zero skips**, suite 16.865 seconds, total **17.816 seconds**.
  Reported against this bounded implementation on baseline
  `5cb35ac3ce043e2a0b40cb77a87ebc36e6474aff`. No execution-time file fingerprint
  was supplied, so exact content correspondence is operator-reported, not
  independently established by this review.

At this historical checkpoint, no independent exact-head CI had run. No skipped test is PASS.
The historical critical review below identified findings corrected in the final
section. Its 15/15 result does not verify the corrected 17-case implementation.
The subsequent 17/17 operator result is recorded below; combined-tree execution
and independent exact-head CI remain pending.

Secure operator command:

```powershell
$env:CITATION_TEST_ALLOW_SCHEMA = 'true'
$env:CITATION_TEST_DB_USER = 'qaryati_test_user'
$credential = Get-Credential -UserName 'qaryati_test_user' -Message 'Authorized local qaryati_src02_test only'
try {
  $env:CITATION_TEST_DB_PASSWORD = $credential.GetNetworkCredential().Password
  npm.cmd run test:integration -- --runTestsByPath test/initial-population-protected-evidence.integration.ts --verbose
} finally {
  Remove-Item Env:CITATION_TEST_DB_PASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:CITATION_TEST_ALLOW_SCHEMA -ErrorAction SilentlyContinue
  Remove-Item Env:CITATION_TEST_DB_USER -ErrorAction SilentlyContinue
  $credential = $null
}
```

For the synchronized #132 baseline 5af34d5, the dedicated target is
**122 SEC-02 + 54 Reservation + 16 Initial Admission + 7 Village Read = 199**.
This provider adds **17**, giving **139 SEC-02 + 54 Reservation + 16 Initial
Admission + 7 Village Read = 216**. Existing named regressions, exact-head
verification, restricted roles, masking and cleanup remain. All 17 exact provider
titles must pass once, with zero failures/skips/pending/todo.

If #131's reviewed 26-case addition is integrated unchanged, the conditional
target is **165 SEC-02 + 54 + 16 + 7 = 242**. Recount actual suites/required titles
at integration; do not import its unmerged workflow. Writer #138 is separate.

## Remaining owners and checkpoint

- Member 3: reviewed bridge after #131 merge, actual immutable-content and
  rights-provider wiring, durable link proposal/implementation after authorization.
- Member 1: real scoped PA-08 V, trusted identity/revocation participation and
  original-grant/reservation integration; no provider here grants that authority.
- Member 2: Population-side consumer/orchestration, exact binding/candidate
  checks, integration and validation of the separate trusted human assessor's
  disposition/proof, final Citation receipt revalidation and acceptance/rollback
  tests. Engineering ownership does not grant assessor authority.
- PA-08 assessor: a separate trusted human Information Verifier appointed through
  U01/D14 issues the authoritative sufficiency disposition; no current team member
  is appointed by the existing decision. Unknown-period admission stays fail-closed
  while the required authority and participants are unavailable.
- Member 4: same-transaction typed Audit/lifecycle and accepted durable-link
  evidence semantics.
- Governance/rights owners: actual U01 appointments, U04 rights, U02 field review,
  and separate activation decision; technical acceptance is not an appointment.

Local implementation only. No staging, commit, push, PR, merge, runtime activation
or issue closure. The two other task branches and both stashes are preserved.

## Historical critical pre-commit review checkpoint (before corrections)

Remote main was rechecked through GitHub and remains the implementation baseline.
PR #131 remains OPEN at `c32d1e49d20bfcbda9557fb94fd583b1c7c13f3e`;
PR #128 remains OPEN at `22934729ba0f7074500a5ae5e16de33bf2fcd3c1`.
No implementation or test corrections were made during this review.

**MEDIUM ? cross-owner failure isolation is incomplete.** In
`initial-population-protected-evidence.ts:576-595`, rejection selects only the
original snapshot owner when one is recognized, ignoring the supplied alternate
transaction. The PostgreSQL case at lines 451-469 explicitly allows a second
`IdentityUnitOfWork` to finish successfully after the protected operation returns
false, while rolling back only the original owner. This does not expose evidence
or prove a production exploit, but it fails to establish rollback-only behavior
for effects staged by the rejected calling transaction and permits a holder of
an original snapshot to abort its original owner from another context. The public
recheck methods have no independently supplied calling-owner context, so the
boundary cannot reliably distinguish legitimate original-owner checks from
cross-owner attempts. Before commit, define the calling-owner contract explicitly,
then test two staged markers and both durable outcomes. Do not blindly poison an
arbitrary caller-supplied context or broaden cross-owner cancellation authority.

**LOW ? candidate-content mutation coverage is not isolated.** The Unit test at
`initial-population-protected-evidence.spec.ts:702-724` creates a new request as
well as changing its candidate. It is rejected by original-request identity at
provider lines 660-661 before testing the candidate fingerprint at lines 355-356.
Keep that request-substitution regression, and add a distinct same-request,
mutable-candidate regression to prove the intended content check. This is a test
gap, not evidence that the existing fingerprint comparison is bypassed.

Snapshot registry/captured immutable structures, native factories, separate
original rights decisions, SQL liveness, pure final callbacks and the absence of
new locks are supported by source review. External proof handles are recognized
by identity plus the trusted content provider; mutation inside the same external
proof object requires that provider's recognition and is not independently proved
by the current handle-replacement tests. Structural typing is not cryptographic
integrity or authority. Add such a recognition regression when composing a real
content provider.

Conditions 1-4 and 6 are implemented for the bounded synthetic provider, subject
to the cross-owner finding for condition 1. Condition 5 is partial: original
content/rights/candidate checks exist, but real V/delegation, persisted receipt,
Observation/head and reservation lifecycle recognition await their owners and
host. Condition 7 remains a proposal, not durable implemented provenance.

Historical pre-#132 checkpoint on 5cb35ac3 only: the then-existing
122 SEC-02 + 16 Initial Admission + 7 Village Read = 145 cases were preserved.
The original 15-case provider target was 160, conditional 186 with #131; these
excluded the later 54-case Reservation gate and are not current totals or CI evidence. Marker rollback tests prove the isolated
transaction mechanism, not complete Population/Citation/Audit host atomicity.

**Historical verdict: NOT READY FOR COMMIT** pending the cross-owner correction
and verification. See the targeted correction checkpoint below. No successful Unit/PostgreSQL suites were repeated in
this documentation-only review; only document formatting, links and whitespace
were revalidated. All runtime and operational gates remain closed.

## Targeted review corrections

The independently supplied `TransactionContext` is now mandatory on inspect and
both explicit recheck methods. Trusted server composition obtains it from the
owning UnitOfWork callback, independently of evidence/request/envelope fields.
The existing `work.manager(tx)` private owner registry authenticates active owner
membership; it is NOT proof of an ambient calling stack or authority derivable
from a caller-supplied JSON transaction ID. Only this verified invoking context
may be poisoned through the existing `deny(tx)`. A recognized snapshot cannot
select or cancel an unrelated original owner. Foreign/forged/closed contexts
fail closed but convey no cancellation authority. Required calls MUST be composed
inside the same injected owning UnitOfWork; there is no fallback into a foreign
owner and no new transaction/authority/lock mechanism. No API is exposed to clients.

The rewritten PostgreSQL cross-owner regression uses two active contexts of the
same owning UnitOfWork on distinct PostgreSQL backend connections. A captures a
valid original snapshot and stages its marker. B stages a distinguishable marker,
uses its independently supplied context with A's original envelope, ignores the
false result and must still reject at owner finalization. Expected durable state:
A marker COMMITTED, B marker ABSENT. A's snapshot must recheck successfully before
A commits. Assertion/SQL failures cannot count as the expected B rejection: the
test requires the sanitized AuthorizationDeniedError, the actual rejection flag,
A's successful recheck and both durable-state assertions. Unit coverage exercises
verified B failure plus forged invocation without cancelling A. Genuine same-owner
failures, forged envelope and closed-owner regressions remain.

The substituted-request Unit regression is retained. Four separate regressions
retain the original request/evidence/snapshot and modify an otherwise mutable
candidate's native count, definition, coverage or period. Each replacement is a
valid native factory value, so unchanged binding and rights cannot supply an
unrelated rejection reason. This isolates the existing candidate fingerprint.
No domain value or production immutability is weakened.

Two new PostgreSQL scenarios and two Unit cases retain the exact external
integrity/custody object reference but invalidate its internal state. Only the
synthetic trusted content issuer reads that private state in its recognize()
implementation; Sources still treats the proof as opaque. Final original
recognition must reject and roll back the staged marker. Object identity and
Object.freeze alone do not establish integrity. A real issuer remains responsible
for actual immutable content/proof authenticity and existing agreed coordination.

Correction validation results are recorded at the final local checkpoint below.
Historical 55 Unit / 1903 full Jest / 15 PostgreSQL evidence above is preserved
and must not be reused for corrected code. No independent CI has run here.
Historical corrected-provider target on pre-#132 5cb35ac3 only:
139 SEC-02 + 16 Initial Admission + 7 Village Read = 162, against the original
145-case baseline; conditional 188 with #131. These historical counts omit the
not-yet-merged Reservation gate and are superseded by 216/242 after #132.
No migration, registration, PA-08 V provider, new evidence lock or operational
rights was introduced. The actual Citation/Observation/head/receipt and durable
provenance composition gates remain deferred.

## Corrected local validation checkpoint

Baseline/HEAD remains `5cb35ac3ce043e2a0b40cb77a87ebc36e6474aff`.
The MEDIUM failure-ownership and LOW fingerprint-test findings are corrected in
source and focused Unit verification. The later operator-executed corrected
PostgreSQL result is recorded in the synchronization checkpoint below. The two added opaque-proof scenarios test issuer responsibility,
not cryptographic integrity supplied by this consumer.

- `npm.cmd test -- --runTestsByPath test/initial-population-protected-evidence.spec.ts`:
  **63/63 PASS**, one suite, 15.676 seconds.
- `npm.cmd test -- --json --outputFile=<temporary corrected report>`:
  **1911/1911 PASS**, 49 suites, 91.914 seconds.
- `npm.cmd run typecheck`, `npm.cmd run build`, `npm.cmd run lint`: **PASS**.
- Corrected focused integration discovery via
  `npm.cmd run test:integration -- --runTestsByPath test/initial-population-protected-evidence.integration.ts --json --outputFile=<temporary report>`:
  **17 SKIPPED / one skipped suite, zero executed**, 16.259 seconds. Explicit
  opt-in, restricted-role environment and password were absent. This was historical discovery only, before the later operator execution. Use the secure operator command above.
- Workflow YAML, nine Bash blocks and two embedded JavaScript blocks: **PASS**.
  Strict verifier: **one positive + 19 negative cases PASS**; all 17 exact new
  titles and existing jobs/named requirements preserved. The temporary validation
  harness initially selected Knowledge Creation by its now-shared count of 17;
  corrected it to select the exact evidence-suite path, then reran successfully.
  The workflow verifier itself already selects exact paths and was not weakened.
- Dependency AST and no-new-lock/transaction boundary checks: **PASS**.
- Changed-file Prettier, Git/untracked whitespace and local links: **PASS**.

No source or tests outside the existing six-path scope were modified. No staging,
commit, branch changes, stash changes or publication. Both preserved stash trees
are unchanged. Implementation remains UNREGISTERED/SYNTHETIC-ONLY.

**Historical correction checkpoint: READY FOR LOCAL REVIEW.** At that point
corrected PostgreSQL was pending; the subsequent 17/17 operator result below
supersedes that local execution status. Combined-tree and independent exact-head
CI evidence remain pending. Historical 15/15 does not verify the corrected version.

## Remote advancement discovered at final checkpoint

A final read-only GitHub check found remote main advanced to
`5af34d5cf13fdf2e5576f77a0b168e96eefc85ed` (human merge #132), two commits
beyond this implementation baseline. No fetch/merge/rebase/switch or import of
those changes was performed. All corrected validation above applies ONLY to
`5cb35ac3ce043e2a0b40cb77a87ebc36e6474aff` plus local corrections.

The reviewed incoming diff affects IAM Policy, reservation ports/store/migration,
Audit contracts, UnitOfWork and CI. UnitOfWork adds a final SELECT 1 after all
authorization callbacks; our provider's physical/liveness checks do not replace
that hardening. The incoming workflow adds a separate restricted reservation
database/profile and a strict **54-case reservation gate**. None of it is silently
claimed as locally tested or preserved in this old-baseline workflow.

The post-#132 remote dedicated target is **122 + 54 + 16 + 7 = 199**. A synchronized
version preserving #132 and adding this 17-case provider must target **216**;
conditional inclusion of unchanged #131's 26-case addition would target **242**.
At that historical pre-sync checkpoint the local branch targeted 162;
its conditional 188 applies only to the old pre-#132 baseline. Reconcile rather than overwrite the new
reservation gate after authorized human synchronization, then rerun combined-tree
validation and the strict verifier. Exact CI execution remains unverified.

Publication/commit readiness remains pending synchronized-tree validation and
human review; corrected old-baseline local execution is recorded below. No automatic history
changes or workflow import was attempted.

## Corrected PostgreSQL and main synchronization readiness

The operator reports the corrected
`test/initial-population-protected-evidence.integration.ts` executed successfully:
**17/17 PASS, 1/1 suite PASS, zero failures or skips**, suite **17.724 seconds**,
total **19.037 seconds**, on baseline
`5cb35ac3ce043e2a0b40cb77a87ebc36e6474aff` plus the corrected local files.
This is operator-executed local evidence, not an assistant rerun, independent CI,
or verification against incoming main. No execution-time content fingerprint was
provided. Historical 15/15 in 17.816 seconds remains separate earlier evidence.

Source review confirms invoking-owner denial at provider lines 576-589; all three
explicit inspection/recheck methods require the independently supplied invoking
context. The two-transaction regression at integration lines 451-498 retains A's
original envelope and passes B's actual owner context, asserts distinct backends,
checks B's staged marker, requires AuthorizationDeniedError after ignored failure,
rechecks A successfully, and asserts A's committed marker and B's absent marker.
Forged contexts do not cancel A (Unit line 782). Same-request native candidate
mutations (Unit line 735) isolate content fingerprint checks. Opaque proof
invalidation (integration line 500) is recognized by the original synthetic
content issuer, with original references retained and durable marker rollback.
No substantive correction finding remains from this review. This does not prove
actual host/Citation/Audit atomicity or operational authority.

A fresh GitHub read confirms main is still
`5af34d5cf13fdf2e5576f77a0b168e96eefc85ed`. Incoming commits are
`327b178f2350c11dc308011a4a0cf71e834e58eb` (reservation approval provenance)
and its human merge #132. Local HEAD and stale local origin/main remain at the
implementation baseline; no fetch or history mutation was performed.

Contract/source compatibility assessment:

- TransactionContext and shared UnitOfWork interfaces are unchanged. The private
  active-context registry, manager identity and deny()/rollback-only semantics
  remain unchanged. A final SELECT 1 is added after authorization checks, so a
  swallowed SQL failure cannot reach apparent commit. This complements the
  evidence provider's own physical identity/liveness probes.
- Registration still closes before ordinary checks, deferred constraints and
  final authorization. Existing provider final callbacks do not register more
  work or issue replacement rights; no API adaptation is indicated.
- IdentityStore now caches IAM participation per EntityManager, reuses established
  locks and denies shared-to-exclusive upgrade. The evidence provider only uses
  the existing ordinary Policy/Source-use path and requests no exclusive lock.
- Policy.evaluate retains its signature and behavior while a new
  evaluateOriginalGrant seam pins the persisted reservation grant. The latter
  belongs to reservation ownership, not this evidence provider. Exact original
  approval expiry/provenance, fresh revoke approval and consumption history must
  remain enforced by the future reservation/host composition; Source-use and
  protected-read rights stay independent and do not replace them.
- Incoming reservation migration/providers remain unregistered. No evidence
  schema or Population binding change requires a local provider adaptation.
  Compatibility is source-level only until combined-tree checks actually run.

The only overlapping changed path is **.github/workflows/ci.yml**. None of the
five new local paths is introduced by #132. No content merge was attempted;
textual conflict outcome is therefore unverified. CI command/report/summary
neighborhoods overlap semantically and must retain both contributions.

Human synchronization procedure (recommendation only): preserve a verified,
restorable external backup of all six local paths, the workflow diff, current
HEAD and file fingerprints before any history operation. Do not use either
preserved stash. Because the tracked workflow is dirty and changes upstream,
a direct fast-forward may refuse; do not force it. After separately authorized
human handling of that backed-up tracked edit, fetch/recheck main and use only a
human-approved fast-forward if ancestry remains safe. Preserve the five untracked
files and stop if upstream starts tracking any same path. Reapply/reconcile the
small evidence-only workflow addition over the incoming workflow, not the old
whole file. Verify exact hashes of all provider/test files and stash trees.
No backup, cleanup, fast-forward or reapplication was executed by this task.

Workflow reconciliation must preserve the existing job name, exact-head checkout,
random masked credentials, loopback PostgreSQL 18, cleanup and all restricted
profiles. Preserve the added qaryati_pop_reservation_test database, grants/public
schema revocation and verification, reservation command opt-in/report/status,
verifyReport(1,54), all reservation named assertions and summary. Retain the
provider's 17 exact names once with zero skipped/failed/pending/todo and SEC-02
verifyReport(7,139). Preserve Initial Admission 16 and separate Village Read 7.
Thus synchronized target **139 + 54 + 16 + 7 = 216**; unchanged #131 adds 26 for
**242**, conditional only. Current remote without this provider is **199**.

Required AFTER human synchronization: fresh typecheck, build, lint, focused 63
Unit and full Jest (recalculate the total), changed-file formatting/whitespace,
YAML/Bash/JavaScript, strict verifier positive/negative checks including reservation
54 and evidence 17 reports plus exact paths/SHA/names/zero skips; real isolated
provider 17, existing SEC-02 122, reservation 54, Initial Admission 16 and Village
Read 7. Exercise swallowed final SQL, caught-failure poisoning, A/B ownership,
proof invalidation and existing Source-use/expiry/revocation gates. Any real
reservation-to-evidence host composition remains a separate reviewed dependency;
do not present independent suites as that composition.

**Verdict: READY FOR SYNCHRONIZATION by an authorized human**, not ready for
publication/activation. This checkpoint modifies only this document and reruns
only document formatting, whitespace and link checks. No successful application
or PostgreSQL tests were repeated. UNREGISTERED/SYNTHETIC-ONLY and all operational
U01/U04, human PA-08, real Audit and durable-link gates remain unchanged.

## Post-synchronization combined-tree validation

Human fast-forward completed to 5af34d5cf13fdf2e5576f77a0b168e96eefc85ed
(#132). HEAD, origin/main and live main matched at this checkpoint. This section
supersedes earlier pending-synchronization language; previous baseline/results
remain historical.

Before editing, SHA256 comparisons of all five new files against the external
member3-protected-evidence-20261128-161459 backup matched exactly. Saved patch:
5016 bytes. The backed-up workflow/patch were read only; no backup was modified.
Provider and test files remain byte-for-byte identical. Only current CI and this
document changed in this task.

Reintroduced only the provider path, 17 exact required titles, SEC-02 count
7 suites/139 tests and summary. Removing precisely those additions reconstructs
HEAD's workflow exactly: the complete new reservation database, restricted grants,
54-case execution/report/status/names/summary and every other job/check remain.
The separate Village Read workflow is untouched. Expected dedicated target:
139 + 54 + 16 + 7 = 216; conditional after unchanged #131: 242, not executed totals.

Compatibility: TransactionContext, active-owner registry, manager()/deny() and
registration closure are unchanged. New final SELECT 1 complements the provider
physical/liveness probe, which rejects a swallowed SQL error before the owner
can reach that additional probe. The regression requires successful capture,
staging, actual final SQL failure and durable rollback, not just an arbitrary
owner rejection. A still commits and B alone rolls back on invalid snapshot reuse.
IAM participation reuse is manager-scoped; no exclusive upgrade is requested.
Ordinary Policy.evaluate retains its signature; original-grant/provenance checks
remain reservation-owned. No implementation/test adaptation was necessary.
This is not complete reservation/PA-08 host composition.

Fresh combined-tree results:

- Typecheck / build / ESLint: PASS.
- Focused provider + Identity/original-grant/reservation-Audit Unit:
  201/201 PASS, 4 suites, 22.908 seconds. Breakdown: provider 63, Identity 104,
  original grant 15, reservation Audit 19.
- Full Jest: 1945/1945 PASS, 51 suites, 67.409 seconds.
- Provider PostgreSQL discovery: 17 SKIPPED, one skipped suite, zero executed,
  23.620 seconds. Opt-in/role/password were absent; real post-sync execution:
  NOT EXECUTED.
- YAML, 9 Bash blocks, 2 embedded JavaScript blocks: PASS.
- Strict verifier: one positive + 24 negative fixtures PASS, including reservation
  count/path/title/status/skips. All 17 new titles match discovery.
- Exact baseline workflow preservation, dependency AST and no-new-lock/transaction
  checks: PASS.
- Changed-file Prettier, whitespace and local links: PASS.

Historical operator 15/15 (17.816 seconds) and corrected 17/17 (19.037 seconds)
apply only to 5cb35ac3, not this tree or independent CI.
The four provider/test files are unchanged from their verified backup.

### Operator PostgreSQL commands

Run from repository root. Required databases must ALREADY be explicitly approved
disposable local databases with the restricted qaryati_test_user. This script
does not provision databases/roles or change privileges. If any approved profile
is absent, stop rather than redirect or elevate. Credentials stay in process
memory/environment and are restored afterward. Reports contain no credentials.
The complete procedure executes the 216 target assertions once. The 139 group
includes the provider 17; do not count a separate focused rerun twice.

```powershell
$variables = @(
  'DB_HOST','DB_PORT','DB_NAME','DB_USER','DB_PASSWORD',
  'CITATION_TEST_ALLOW_SCHEMA','CITATION_TEST_DB_USER','CITATION_TEST_DB_PASSWORD',
  'KNOWLEDGE_TEST_ALLOW_SCHEMA','IDENTITY_TEST_ALLOW_SCHEMA',
  'POPULATION_INITIAL_TEST_ALLOW_SCHEMA','POPULATION_RESERVATION_TEST_ALLOW_SCHEMA',
  'VILLAGE_READ_TEST_ALLOW_SCHEMA','SEC02_JEST_REPORT','SEC02_JEST_STATUS',
  'POP_INITIAL_JEST_REPORT','POP_INITIAL_JEST_STATUS',
  'RESERVATION_JEST_REPORT','RESERVATION_JEST_STATUS',
  'VILLAGE_READ_JEST_REPORT','VILLAGE_READ_JEST_STATUS',
  'EXECUTED_SHA','REVIEW_HEAD_SHA','GITHUB_STEP_SUMMARY'
)
$savedEnvironment = @{}
foreach ($name in $variables) {
  $savedEnvironment[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
}
$credential = Get-Credential -UserName 'qaryati_test_user' -Message 'Authorized disposable loopback test databases only'
$reports = Join-Path $env:TEMP ('qaryati-postsync-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $reports | Out-Null
try {
  $env:DB_HOST = '127.0.0.1'
  $env:DB_PORT = '5432'
  $env:DB_USER = 'qaryati_test_user'
  $env:CITATION_TEST_DB_USER = 'qaryati_test_user'
  $env:DB_PASSWORD = $credential.GetNetworkCredential().Password
  $env:CITATION_TEST_DB_PASSWORD = $env:DB_PASSWORD
  $env:CITATION_TEST_ALLOW_SCHEMA = 'true'
  $env:KNOWLEDGE_TEST_ALLOW_SCHEMA = 'true'
  $env:IDENTITY_TEST_ALLOW_SCHEMA = 'true'
  $env:EXECUTED_SHA = (git rev-parse HEAD).Trim()
  if ($LASTEXITCODE -ne 0) { throw 'HEAD verification failed' }
  $env:REVIEW_HEAD_SHA = $env:EXECUTED_SHA
  $env:GITHUB_STEP_SUMMARY = Join-Path $reports 'local-summary.md'

  # 139: mixed approved helpers; Source/Knowledge helper pins qaryati_src02_test.
  $env:DB_NAME = 'qaryati_sec02_test'
  $env:SEC02_JEST_REPORT = Join-Path $reports 'sec02.json'
  $paths = @(
    'test/knowledge-creation-integration.integration.ts',
    'test/population-authorization.integration.ts',
    'test/population-citation-integration.integration.ts',
    'test/knowledge-citation-cross-component.integration.ts',
    'test/current-meaning-provider.integration.ts',
    'test/knowledge-material-revision-preparation.integration.ts',
    'test/initial-population-protected-evidence.integration.ts'
  )
  npm.cmd run test:integration -- --runTestsByPath @paths --verbose --json --outputFile="$env:SEC02_JEST_REPORT"
  $env:SEC02_JEST_STATUS = [string]$LASTEXITCODE
  if ($LASTEXITCODE -ne 0) { throw 'SEC-02 execution failed' }

  # 54 reservation cases.
  $env:DB_NAME = 'qaryati_pop_reservation_test'
  $env:POPULATION_RESERVATION_TEST_ALLOW_SCHEMA = 'true'
  $env:RESERVATION_JEST_REPORT = Join-Path $reports 'reservation.json'
  npm.cmd run test:integration -- --runTestsByPath test/population-reservation.integration.ts --verbose --json --outputFile="$env:RESERVATION_JEST_REPORT"
  $env:RESERVATION_JEST_STATUS = [string]$LASTEXITCODE
  if ($LASTEXITCODE -ne 0) { throw 'Reservation execution failed' }

  # 16 Initial Admission cases.
  $env:DB_NAME = 'qaryati_pop_initial_test'
  $env:POPULATION_INITIAL_TEST_ALLOW_SCHEMA = 'true'
  $env:POP_INITIAL_JEST_REPORT = Join-Path $reports 'initial.json'
  npm.cmd run test:integration -- --runTestsByPath test/population-initial-admission.integration.ts --verbose --json --outputFile="$env:POP_INITIAL_JEST_REPORT"
  $env:POP_INITIAL_JEST_STATUS = [string]$LASTEXITCODE
  if ($LASTEXITCODE -ne 0) { throw 'Initial Admission execution failed' }

  # 7 Village Read cases.
  $env:DB_NAME = 'qaryati_village_read_test'
  $env:VILLAGE_READ_TEST_ALLOW_SCHEMA = 'true'
  $env:VILLAGE_READ_JEST_REPORT = Join-Path $reports 'village.json'
  npm.cmd run test:integration -- --runTestsByPath test/village-read.integration.ts --verbose --json --outputFile="$env:VILLAGE_READ_JEST_REPORT"
  $env:VILLAGE_READ_JEST_STATUS = [string]$LASTEXITCODE
  if ($LASTEXITCODE -ne 0) { throw 'Village Read execution failed' }

  # Reuse ACTUAL workflow JSON verifiers: exact paths, titles, counts and no skips.
  $verify = @'
const fs = require('fs'), yaml = require('js-yaml'), vm = require('vm');
for (const [file, marker] of [
  ['.github/workflows/ci.yml', 'function verifyReport'],
  ['.github/workflows/village-read-postgres.yml', 'VILLAGE_READ_JEST_REPORT']
]) {
  const workflow = yaml.load(fs.readFileSync(file, 'utf8'));
  const blocks = Object.values(workflow.jobs).flatMap(job =>
    (job.steps || []).flatMap(step =>
      [...(step.run || '').matchAll(/node <<'NODE'\r?\n([\s\S]*?)\r?\nNODE/g)].map(m => m[1])));
  const selected = blocks.filter(block => block.includes(marker));
  if (selected.length !== 1) throw Error('Verifier not unique');
  vm.runInNewContext(selected[0], {require, process, console});
}
const reports = ['SEC02_JEST_REPORT','RESERVATION_JEST_REPORT','POP_INITIAL_JEST_REPORT','VILLAGE_READ_JEST_REPORT'];
const count = reports.reduce((n,key) => n + JSON.parse(fs.readFileSync(process.env[key],'utf8')).numPassedTests, 0);
require('assert/strict').equal(count, 216);
console.log('216 local target assertions passed strict workflow verification.');
'@
  $verify | node
  if ($LASTEXITCODE -ne 0) { throw 'Strict report verification failed' }
} finally {
  foreach ($name in $variables) {
    [Environment]::SetEnvironmentVariable($name, $savedEnvironment[$name], 'Process')
  }
  $credential = $null
  $savedEnvironment = $null
}
```

The locally equal executed/review SHA records local HEAD only; it is NOT GitHub
exact-head evidence. Uncommitted source still needs its content fingerprint.
For ONLY provider 17, use the earlier secure Source/Citation command and its
qaryati_src02_test helper. For ONLY reservation 54, use the same secure setup and
the reservation profile/command above. Both standalone results need count/skip
verification; neither proves the other groups passed.

Both stashes and their untracked trees remain unchanged. No runtime activation,
migrations, grants, branch modifications, staging, commit or push.
PR #131, real Member 1 V/IAM enforcement, Member 2 integration/validation of the
separate appointed human Verifier's disposition/proof, Member 4 Audit, U04 rights
and durable Citation/version linkage remain outstanding.
**Verdict: READY FOR POST-SYNC POSTGRESQL VERIFICATION**, not activated or published.

## Historical pre-commit sign-off before independent CI

Current source/contract review found no remaining substantive MEDIUM/LOW finding.
All seven Lead conditions retain their bounded implementation/deferred status:
authentic private snapshot and exact native binding; version/locator/inspected
extent assertions; no inferred period; independent original rights; pure final
checks within the same physical owner; unchanged lock order; durable provenance
proposal only. Full persisted receipt/head/Observation recognition, actual V and
human assessment remain future host responsibilities. No production acceptance
of condition 5 or durable implementation of condition 7 is implied.

Latest operator-executed evidence on PostgreSQL 18.7:
test/initial-population-protected-evidence.integration.ts:
17/17 PASS, 1/1 suite PASS, zero failures or skips, suite 7.587 seconds,
total 8.047 seconds. This applies to the synchronized local implementation on
5af34d5cf13fdf2e5576f77a0b168e96eefc85ed. It was not executed by the assistant,
and no execution-time source fingerprint was supplied or manufactured.
The 15/15 in 17.816 seconds and corrected 17/17 in 19.037 seconds above are
historical OLD-baseline evidence, distinct from this new post-sync execution.
Earlier post-sync skipped discovery is retained only as the preceding chronology,
not as the latest provider execution status.

The operator's read-only database inspection reports qaryati_src02_test exists
with CONNECT and CREATE permitted. Four expected local profiles are absent:
qaryati_sec02_test, qaryati_pop_reservation_test, qaryati_pop_initial_test and
qaryati_village_read_test. Consequently the complete 216-test local dedicated
run was NOT EXECUTED. Do not run the combined procedure above until all required
profiles are separately authorized and available; do not provision, redirect or
change privileges as part of this work. Independent exact-head GitHub Actions
must supply full 216-test evidence. Current status: NOT EXECUTED, not PASS.

Previously executed COMBINED-tree checks remain: provider Unit 63/63; focused
provider/IAM 201/201; full Jest 1945/1945 in 51 suites; typecheck/build/lint,
dependency/transaction boundary checks, YAML/Bash/JavaScript, changed-file format,
whitespace/links and strict verifier 1 positive + 24 negative cases PASS.
They were not needlessly rerun at sign-off. This checkpoint only rechecked source,
workflow preservation, hashes/Git state and document syntax/format/links.

Fresh GitHub reads confirm main still 5af34d5cf13fdf2e5576f77a0b168e96eefc85ed;
#131 remains OPEN/NOT MERGED at c32d1e49d20bfcbda9557fb94fd583b1c7c13f3e.
No new dependency advancement. Exact-head checkout and strict exact paths/names,
unique assertions, counts and zero-skip enforcement are preserved:
139 SEC-02 + 54 reservation + 16 Initial Admission + 7 Village Read = 216.
Conditional future target with unchanged #131: 242. Neither is a CI result.

The documented operator script is now fenced explicitly; its here-string closing
delimiter is at column one in the copied PowerShell source. PowerShell syntax was
parsed without executing commands or accessing credentials.

Recorded hashes for all five backup files still match the pre-sync record;
the four current provider/test files match their backups exactly. The saved
patch remains 5016 bytes. The external backup was not written to.
Both stashes and their untracked tree hashes remain unchanged. Six intended paths,
no staged files, no commit/push/merge/history mutation, no migration or activation.

**Verdict: READY FOR COMMIT of this bounded UNREGISTERED/SYNTHETIC-ONLY slice.**
This is not READY FOR MERGE: complete independent 216-test CI remains pending.
It is not operational readiness or full PA-08 host integration. Preserve #131,
real IAM/V authority, human assessment, Member 4 Audit, U04 and durable-link gates.
Keep Issues #71 and #27 OPEN.

Recommended commit message:
feat(sources): add bounded Population protected evidence provider

## Historical evidence record before the final-authorization correction

This record separates historical checkpoints, latest verified published CI,
current local synchronization and future hosted verification. Earlier pending
or skipped results describe their original checkpoints only; skipped tests are
not passes. The post-#132 baseline is **122 SEC-02 + 54 Reservation + 16 Initial
Admission + 7 Village Read = 199**. This provider adds 17, yielding **216**.

### Historical checkpoints

Earlier independently tested head `4945ba4eb47a0cdb11fb94ffff1e4ace7f63e10f`
passed the same 216-test inventory in
[Backend run 46162330723](https://github.com/Qaryati-Team/Qaryati/actions/runs/46162330723)
and [Village run 46162330680](https://github.com/Qaryati-Team/Qaryati/actions/runs/46162330680).
The earlier 15/15 and corrected 17/17 operator results remain historical local
evidence at their recorded baselines. Local checks on
`64f2efb6d1e04ad75517138351ddb1f0a23316f9` passed typecheck, build, lint
and full Jest (1948 tests, 52 suites). None verifies a later synchronized tree.

### Latest verified published CI evidence

Tested PR head: **`9fbc9c70acd902822f43324d9d209c142eea9a46`**.

- [Backend run 46170942233](https://github.com/Qaryati-Team/Qaryati/actions/runs/46170942233)
- [Village run 46170942230](https://github.com/Qaryati-Team/Qaryati/actions/runs/46170942230)

Read-only job metadata and execution logs confirm all four jobs succeeded:
quality, integration, knowledge-creation-postgres and village-read-postgres.

| Evidence                               | Executed result                                |
| -------------------------------------- | ---------------------------------------------- |
| Full Jest                              | 1948/1948 PASS, 52 suites                      |
| SEC-02 PostgreSQL                      | 139/139 PASS                                   |
| Protected Evidence, included in SEC-02 | 17/17 PASS                                     |
| Population Reservation                 | 54/54 PASS                                     |
| Initial Population Admission           | 16/16 PASS                                     |
| Village Read                           | 7/7 PASS                                       |
| Dedicated PostgreSQL total             | 216/216 PASS; zero dedicated failures or skips |

Do not count provider 17 twice. Dedicated PostgreSQL jobs checked out and verified
the exact tested PR head. Quality ran associated synthetic merge tree
`913b7d85371b19ed8766fd919b91bf1d4e7c7757`, combining that PR head with
`404ba1f6229a6d934613a799775fcdb8626c735a`; full Jest is associated
merge-tree evidence, not an exact-head quality checkout claim. The general
integration profile's 293 skipped tests are not dedicated passes.

### Current synchronized local tree and future hosted verification

Human synchronization produced **`b9fdc53914044c92ef6befdb874c6e531354a47f`**,
with parents `9fbc9c70acd902822f43324d9d209c142eea9a46` and
`e16266b6b720fc1bd42ddbcbe07a7301eb97ccb8`. Main ancestry preserves
merged #134 (PA-08 decision record), #136 (Population Audit SourceId correction),
#139 (Nominatim lookup) and #140 (D08-C final assessment rollback coverage).
The published CI above does **not** validate this synchronized HEAD, this
correction or a future published commit. Complete local execution of all 216
dedicated tests remains NOT EXECUTED on this checkpoint.

The final published head and subsequent CI results must be verified through
GitHub checks and the PR description. Editing a committed document creates
another SHA; this stable evidence record identifies already verified runs
without claiming they tested its future publication. This convention is not
claimed to have reviewer acceptance. Fresh hosted CI and re-review remain
required after publication.

### Shared CI coordination (conditional targets, not executed evidence)

Standalone #135 remains **139 + 54 + 16 + 7 = 216**. Starting from main's
122-case SEC-02 gate, the conditional integration sequence is:

| Integrated contribution                      | SEC-02 target | Dedicated total, retaining 54 + 16 + 7 |
| -------------------------------------------- | ------------- | -------------------------------------- |
| #131: 27 Initial Citation cases              | 149           | 226                                    |
| Then #135: 17 Protected Evidence cases       | 166           | 243                                    |
| Then #138: 38 Material Revision Writer cases | 204           | 281                                    |

The earlier 280 estimate used 26 Initial Citation cases. The additional exact
SourceId mismatch regression proves rollback despite a caught Audit failure,
raising #131 to 27 and the combined conditional total to 281. Recount actual
suite paths, every mandatory title and counts after integration. Preserve
Reservation 54, Initial Admission 16 and Village Read 7. Never overwrite another
branch's gate. No unmerged #131/#138 implementation or workflow is imported;
this correction changes no workflow. Earlier 242/26-case estimates above remain
historical checkpoints, superseded by this current sequence.

### Authority and activation boundaries

Member 2 consumes and validates the separate assessor's disposition; Member 2
does not issue the human verdict. The real assessor requires U01/D14 appointment.
The merged PA-08 decision record preserves independent scoped IAM/V, U04
Source-use and assessor protected-read rights, original-version recognition,
mandatory typed Audit, durable Citation/evidence linkage and host composition.
This provider grants no authority and remains **UNREGISTERED / SYNTHETIC-ONLY**.
Production activation and Issues #71/#27 closure remain blocked.

### Local documentation-correction validation

Fresh agent-executed checks on synchronized HEAD b9fdc539: typecheck, build and
ESLint PASS; full Jest **1974/1974 PASS across 54 suites**, zero failed or skipped,
56.946 seconds. Changed-document Prettier, Git whitespace and local documentation
links PASS. These checks are not fresh hosted CI or local PostgreSQL execution.
Only this document changed; stashes and recovery branches remain untouched.

Verdict: READY FOR COMMIT of this documentation correction only. Fresh exact-head
hosted CI and reviewer re-review remain required before merge; no activation.

## Historical final authorization correction - December 1, 2026

This historical section superseded earlier checkpoints at that time; the
completed synchronization and hosted evidence below now govern current status. Reviewed implementation base and published head:
`c24b22e5273a7bd9494385eb17d56e4e29e221fb`, containing main
`e16266b6b720fc1bd42ddbcbe07a7301eb97ccb8`. Ahmad's November 30 re-review
requires post-recognition authorization checks and regression coverage. No new
operational authority or host integration is authorized by this repair.

### Latest completed hosted evidence (before this code correction)

Read-only job metadata and logs for
[Backend run 46178124766](https://github.com/Qaryati-Team/Qaryati/actions/runs/46178124766)
and [Village run 46178124940](https://github.com/Qaryati-Team/Qaryati/actions/runs/46178124940)
confirm all four jobs succeeded for published head `c24b22e...`:

- Dedicated exact-head PostgreSQL: SEC-02 139/139, including Protected Evidence
  17/17; Reservation 54/54; Initial Admission 16/16; Village Read 7/7.
  Total 216/216, zero dedicated failures/skips.
- Quality: 1974/1974 Jest tests, 54 suites, on the associated synthetic merge
  tree (checkout log `ddd5f7d`, merging c24b22e into e16266b), not a claim of
  exact-head quality checkout.

These successful historical runs did not exercise revocation during recognition
and do not validate this uncommitted correction or any future publication.

### Root cause, correction and preserved contracts

`InitialPopulationProtectedEvidence.check()` previously sampled assessor,
Source-use and protected-read authorization before awaiting content recognition.
A revocation during that callback could therefore escape the final check.
The method now retains those initial checks and, after recognition succeeds:

1. Recaptures the original record and validates its fingerprint, integrity and
   custody identities, then validates the original candidate fingerprint.
2. Rechecks trusted actor attribution, the same assessor/principal/binding,
   original Source-use decision/binding and original protected-read
   request/decision. It issues no replacement decisions.
3. Performs physical manager/runner/connection/backend/transaction and database
   expiry probes after all external callbacks.

False, unavailable, thrown or invalid rechecks reject the operation. Public
recheck APIs retain sanitized failure and poison the verified invoking owner;
finalization rejects and rolls back. Cross-owner isolation remains unchanged.
No new locks, lock upgrades, transactions or callback registrations are added.
The existing IAM-first lock protocol and closed-registration SEC-02 behavior
are preserved. The provider remains **UNREGISTERED / SYNTHETIC-ONLY**.

### Regression and local execution evidence

Three new unit cases and three new PostgreSQL cases independently revoke
assessor, Source-use and protected-read authority during successful recognition.
Each case exercises two separate owner invocations: a sanitized recheck failure
ignored by the caller, and revocation during the actual final authorization
phase. They verify successful preparation/inspection, recognition and the
intended post-recognition recheck; original issuers/decisions are retained.
PostgreSQL cases stage a visible in-transaction marker and inspect durable
absence after rejection. Assertions outside the rejected operation prevent setup
or assertion failures from masquerading as the intended rejection. Decisions
are synthetic; database ownership, staging and rollback use the actual owner.
All previous 17 PostgreSQL cases are retained.

| Check on corrected working tree                           | Actual result                                                        |
| --------------------------------------------------------- | -------------------------------------------------------------------- |
| Focused Jest                                              | 66/66 PASS, 1 suite                                                  |
| Full Jest                                                 | 1977/1977 PASS, 54 suites; zero failures/skips; 44.955 seconds       |
| Typecheck, build, ESLint                                  | PASS                                                                 |
| Workflow YAML / Bash / embedded JavaScript                | PASS: 9 Bash scripts, 2 JavaScript scripts                           |
| Strict CI verifier                                        | 1 positive + 35 rejection fixtures PASS; prior jobs/titles preserved |
| Original-defect mutation check                            | All three new unit regressions reject the original implementation    |
| Focused PostgreSQL (operator-executed local working tree) | 20/20 PASS, 1/1 suite; zero failed/skipped; 12.287 seconds           |

The mutation check supplies the original committed provider through a temporary
Jest transformer without changing repository source. Skips in the deliberately
filtered mutation run are not passing tests. The agent's earlier PostgreSQL
discovery skipped all 20 cases because credentials/opt-in were unavailable in
that session; this is historical discovery, not executed database evidence.
The operator subsequently reported actual isolated PostgreSQL execution of
`test/initial-population-protected-evidence.integration.ts`: **20/20 PASS,
1/1 suite PASS, zero failures or skips, 12.287 seconds total**. All three new
TOCTOU authorization revocation and rollback regressions passed, together with
the previous 17 scenarios. This is operator-reported local working-tree evidence,
not an agent rerun, committed-HEAD verification or independent hosted CI.
No execution-time content fingerprint was supplied. Implementation, regression
tests and workflow were left unchanged during this evidence-only finalization.
Fresh exact-head hosted CI remains pending. Existing 17-case local/hosted results
remain historical only.

### Updated CI inventory and coordination

Standalone #135 now requires **20** Protected Evidence cases and **142 SEC-02**
cases across the same seven suites. Together with Reservation 54, Initial
Admission 16 and Village Read 7, the dedicated target is **219**. The strict
verifier requires each new regression title exactly once and passing, retaining
all prior titles, paths, zero-failure/skip/pending/todo checks, exact-head
verification, loopback PostgreSQL 18, restricted roles, masking and cleanup.
Other jobs and isolation/provisioning steps are unchanged.

PR #131 remains unmerged at this checkpoint. Do not import its implementation
or workflow. After its merge, human synchronization and explicit reconciliation
must retain its actual 27 Initial Citation cases: 149 + 20 = 169 SEC-02 and
246 dedicated. Conditional inclusion of unchanged #138's 38 cases gives
207 SEC-02 and **284** dedicated. The previous 281 projection and 17-case provider
are historical baselines, not fixed targets. Recount actual suites and titles
at integration; successful hosted evidence must identify its tested head.

### Consolidated secure operator rerun

Use only the already configured local `127.0.0.1:5432/qaryati_src02_test` database
and restricted `qaryati_test_user`; this sequence creates no databases or grants.

```powershell
$testCredential = Get-Credential -UserName 'qaryati_test_user' -Message 'Existing isolated PostgreSQL test role'
try {
  $env:CITATION_TEST_ALLOW_SCHEMA = 'true'
  $env:CITATION_TEST_DB_USER = 'qaryati_test_user'
  $env:CITATION_TEST_DB_PASSWORD = $testCredential.GetNetworkCredential().Password
  npm.cmd run test:integration -- --runTestsByPath test/initial-population-protected-evidence.integration.ts --verbose
} finally {
  Remove-Item Env:CITATION_TEST_DB_PASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:CITATION_TEST_ALLOW_SCHEMA -ErrorAction SilentlyContinue
  Remove-Item Env:CITATION_TEST_DB_USER -ErrorAction SilentlyContinue
  $testCredential = $null
}
```

No runtime activation, real U04 rights, PA-08 assessor authority, durable
Citation/artifact linkage, Member 1/4 lifecycle composition or issue closure is
implied. Member 2 consumes the separate U01/D14-appointed assessor's verdict.
At this historical checkpoint, local PostgreSQL had passed, while synchronization
and hosted verification remained outstanding. Those steps are now complete as
recorded below; final human approval after this documentation correction and
its applicable checks remains.

## Completed post-#131 synchronization checkpoint - December 2, 2026

Human synchronization and publication are complete. Tested published HEAD
**41b5ec199bd06a95b22a66d8dd02e05c4113a8a4** contains reviewed main
**57cd381b3b9d1bb80a9fe61defd667f9efa8041c**, including #131 and Member 2 #142.
The workflow conflict is resolved. [Ahmad's latest review](https://github.com/Qaryati-Team/Qaryati/pull/135#pullrequestreview-6147949977)
confirms all three code/ownership threads resolved and all four hosted jobs
successful; approval is withheld only for this documentation correction.

### Historical hosted verification

[Backend 46661284489](https://github.com/Qaryati-Team/Qaryati/actions/runs/46661284489)
and [Village 46661284580](https://github.com/Qaryati-Team/Qaryati/actions/runs/46661284580)
both independently report completed/success for **d162c591339510f1018a75faf048475dcf23e978**.
Recorded results: **1977/1977 Jest, 54 suites; 219/219 dedicated PostgreSQL**,
including **20/20 Protected Evidence**. This is pre-synchronization evidence,
not verification of the subsequently synchronized tree. Earlier 17-case and 216-case
records remain historical. The committed document is an implementation checkpoint;
subsequent published SHA and hosted results belong in the PR description and
GitHub checks, without recursive documentation commits to update the document's
own SHA. This convention is not claimed as accepted by the reviewer.

### Explicit CI reconciliation

Both sides were retained: main's Initial Citation path and all **27** required
titles, and this branch's Protected Evidence path and all **20** required titles,
including the three independent post-recognition authorization revocation/rollback
cases. SEC-02 now requires **8 suites / 169 passing tests**:
17 Knowledge Creation + 34 Population Authorization + 22 Population Citation +
5 cross-component + 34 Current Meaning + 10 Revision Preparation +
27 Initial Citation + 20 Protected Evidence. Add **54 Reservation**, **16 Initial
Admission** and **7 Village Read** for **246 dedicated tests**. Member 4's
11 Population D11 Audit cases remain in general integration, outside this total.

Existing verifier functions, named regressions from both branches, other CI jobs,
exact-head checks, process exit validation, restricted roles, disposable schemas,
masked credentials and cleanup remain unchanged. Every report must still reject
failures, skips, pending and todo cases; a zero Jest exit alone is insufficient.
No unmerged #138/#144/#145 implementation or workflow is imported.

### Historical pre-publication local validation and bounded review

- Full Jest: **2052/2052 PASS, 56 suites**, zero failures/skips, **101.88 seconds**.
- Typecheck, build and ESLint: **PASS**.
- Workflow YAML, **9 Bash scripts / 2 embedded JavaScript scripts: PASS**.
- Strict verifier: **1 positive / 17 negative fixtures PASS**, covering stale
  counts, missing suites/reports/titles, duplicate titles, failures/skips/pending/
  todo, failed process status and incorrect SHA; original suite titles from both
  sides were compared and retained. All 20 Protected Evidence titles match Jest
  discovery exactly.
- Focused PostgreSQL discovery: **20 SKIPPED, zero executed**, one skipped suite;
  authorized credentials/opt-in were unavailable in that agent invocation. This
  historical discovery is superseded by the operator-executed local 20/20 PASS
  and hosted 20/20 PASS recorded below; skips were not counted as passes.

Protected Evidence implementation/tests are unchanged from the published head.
Original Source-use/read decisions and issuer identities remain retained. After
asynchronous recognition, the provider recaptures content invariants, validates
candidate/fingerprint, repeats assessor/Source-use/protected-read checks, then
probes physical owner and original expiries. Required caught failures poison only
the authenticated invoking owner. The provider itself does not append Audit or
Citation records: #131 supplies mandatory typed Audit/Citation participation in
their owning transaction; no complete admission-host integration is claimed.
Merged Population and Audit files match main, retaining SourceId correlation,
the application-owned actor-binding port and #142 history collection behavior.

Synchronization, workflow reconciliation and publication have completed. Four
stashes remain unchanged. The provider remains **UNREGISTERED / SYNTHETIC-ONLY**:
no operational U04 rights, PA-08 assessor appointment, runtime registration or
issue closure. The remaining acceptance requirement is final human approval
after this documentation correction and its applicable checks.

### Verified synchronized implementation evidence

Tested published implementation HEAD: **41b5ec199bd06a95b22a66d8dd02e05c4113a8a4**.
Reviewed main: **57cd381b3b9d1bb80a9fe61defd667f9efa8041c**.
[Backend run 46848686989](https://github.com/Qaryati-Team/Qaryati/actions/runs/46848686989)
and [Village run 46848686817](https://github.com/Qaryati-Team/Qaryati/actions/runs/46848686817)
are completed/successful for that published head. Ahmad's review confirms
**4/4 hosted jobs successful** and the following executed evidence:

| Hosted check                            | Passed               |
| --------------------------------------- | -------------------- |
| Full Jest                               | 2052/2052, 56 suites |
| SEC-02 PostgreSQL                       | 169/169              |
| Initial Citation (included in SEC-02)   | 27/27                |
| Protected Evidence (included in SEC-02) | 20/20                |
| Initial Admission                       | 16/16                |
| Reservation                             | 54/54                |
| Village Read                            | 7/7                  |
| **Dedicated PostgreSQL total**          | **246/246**          |

Dedicated execution reported **zero failures and zero skips**. Separately, the
operator reports focused local PostgreSQL **20/20 PASS in 17.243 seconds**; this
is local execution evidence, distinct from hosted verification and the earlier
skipped discovery. No database or application tests were rerun for this
documentation-only correction.

These results validate the implementation at the exact published head above,
not a subsequent documentation-only commit. This document records that
implementation checkpoint; the PR description and GitHub checks identify the
subsequent documentation commit and its applicable checks. No recursive SHA
update or reviewer acceptance of this convention is implied. Completed
synchronization, publication and hosted CI are no longer pending. Final human
approval remains outstanding; implementation activation boundaries are unchanged.
