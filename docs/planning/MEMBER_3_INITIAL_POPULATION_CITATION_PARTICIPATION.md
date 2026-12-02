# Member 3 Initial Population Citation Participation

Status: **UNREGISTERED / NOT OPERATIONALLY EFFECTIVE**. Local implementation for
[#28](https://github.com/Qaryati-Team/Qaryati/issues/28) and
[#71](https://github.com/Qaryati-Team/Qaryati/issues/71), not issue closure.

## Baseline and authority

Implementation baseline: `89ebcfcb7fc1170ea7be65bd4054dcba7a4bb4db`.
Branch: `feature/member3-initial-population-citation-integration`.
Remote main matched this baseline at the original implementation preflight.
The original published PR head is `bdbe396b96763f7698f395c5718a3f829d158ede`.
For the Dependency Inversion correction, the human-synchronized local HEAD is
`bd73ec20ee8fbaa3b11aba3ee27e82c85d948a3c`, whose parents are that PR head and
main `5cb35ac3ce043e2a0b40cb77a87ebc36e6474aff`. The working tree was clean.
Live main was verified at the same `5cb35ac3` before correction. No agent merge,
branch switch, staging, commit, publication, runtime or database provisioning
was performed in this correction task.

The original five-file preflight stash
`b24c9d20fbea2bc518fb9751988fbb781ea32c5c`, including untracked third-parent commit
`d5343945b1df4c664780c9c30119e30e30be3c33` and tree
`d8f1b9f0744e72ec56b2d350973183cad8aeef5d`, was inspected through Git objects.
It was not applied or modified. Its previous 22 unit / 15 PostgreSQL results
are historical evidence only. Its duplicate application contract is not revived.
The separate Material Revision Writer stash
`fc85cf403b69e053f21e2325b3d2b4c97d70e4f5` and its untracked tree
`c752aa42d2fed7e1092fe1cef792e88366dc7b70` are also preserved unchanged.

Applicable accepted boundaries:

- [E17-A2](PHASE_4_STANDING_FEATURE_IMPLEMENTATION_POLICY_E17.md) permits
  assignment-aligned development with synthetic fixtures, without issuing rights.
- [Lead authorization](https://github.com/Qaryati-Team/Qaryati/issues/71#issuecomment-7216124211)
  permits this bounded implementation; it does not activate protected operations.
- [Member 3 disposition](https://github.com/Qaryati-Team/Qaryati/issues/71#issuecomment-7202660228)
  requires independent Source-use, exact intended-target/reservation binding,
  same-transaction prepare/append and final authorization-phase revalidation.
- [Reservation lifecycle Audit decision](https://github.com/Qaryati-Team/Qaryati/issues/71#issuecomment-7226469825)
  remains distinct from Admission and Citation Audit.
- Merged [#104](https://github.com/Qaryati-Team/Qaryati/pull/104),
  [#106](https://github.com/Qaryati-Team/Qaryati/pull/106),
  [#115](https://github.com/Qaryati-Team/Qaryati/pull/115),
  [#121](https://github.com/Qaryati-Team/Qaryati/pull/121),
  [#122](https://github.com/Qaryati-Team/Qaryati/pull/122) and
  [#123](https://github.com/Qaryati-Team/Qaryati/pull/123) supply the reused
  contracts/infrastructure. Merged code is not operational U04 acceptance.
- [#128](https://github.com/Qaryati-Team/Qaryati/pull/128) is an unmerged,
  independent Member 1 dependency at inspection. Its code is not imported.

## Existing consumer and implementation

The factory implements the existing
[Population participation contract](../../src/modules/population/application/initial-population-admission.ports.ts).
It supplies a paired reservation wrapper and Citation participant for the merged
[admission handler](../../src/modules/population/application/admit-population-observation.handler.ts).
It creates neither a second handler nor a new Population application interface.

Changed paths:

1. [Source-use ports](../../src/modules/sources/application/citation-source-use.ports.ts):
   internal participation return type; not a transferable permission.
2. [Source-use adapter](../../src/modules/sources/infrastructure/citation-source-use.ts):
   `participate()` retains the original decision and pure recheck;
   `permits()` retains its existing registration/boolean behavior.
3. [Initial participant](../../src/modules/sources/infrastructure/initial-population-citation-participation.ts):
   exact binding, private transaction state, existing repository/Audit composition.
4. [Unit tests](../../test/initial-population-citation-participation.spec.ts).
5. [PostgreSQL tests](../../test/initial-population-citation-participation.integration.ts).
6. This evidence document.
7. [CI workflow](../../.github/workflows/ci.yml): additional strict suite gate.

`InitialPopulationSourceUseAuthority` and
`InitialCitationEvidencePreparation` are **PROPOSED narrow provider shapes**.
They do not represent accepted production authority, rights or adequacy policy.

## Participation sequence and failure boundary

1. Member 2 establishes independent Population W. Member 1 must establish IAM
   participation before locking the reservation, authorize its original exact
   grant and retain lifecycle identity. The wrapper delegates those obligations
   to the supplied reservation provider, never assigning a grant itself.
2. `prepare()` retains the exact frozen binding reference and validates native
   factory-created Observation, Village and Source identities plus trusted human
   principal. `TransactionalCitationSourceUse.participate()` independently invokes
   the existing exact-object Source Attribution W policy before Source lookup.
3. The provider receives both the original initial-admission binding (including
   reservation ID) and the original citation-attachment Source-use binding.
   It must recognize the same original opaque decision throughout its lifetime.
   PostgreSQL clock samples enforce expiry around identity-only Source lookup.
   A future observation ID, Population W or Village-only Attribution W confers
   no intended-target rights. Pre-insert semantics must be explicitly supported.
4. A planned event ID is allocated after Source-use. Optional trusted evidence
   preparation produces an immutable opaque snapshot bound to that event, Source,
   original reservation and owning transaction. No provider means no evidence
   envelope; merged PA-08 admission consequently fails closed when required.
   Evidence preparation is not Member 2's adequacy assessor.
5. Member 2 inserts the immutable observation. `appendInitial()` recognizes only
   the original prepared object in the original transaction, checks exact
   persisted Observation/Village identity, and requires expected version zero.
   It uses `TypeOrmCitationEvidenceRepository` to initialize/CAS head 0 → 1 and
   retain the actual native event. Population has no fabricated meaning revision.
6. The injected application-owned `AuthenticatedCitationPersistenceAudit` binds
   the authenticated actor and persists typed Citation Audit. Real server/test
   composition delegates to `PostgresPopulationD11Audit`; that same real provider serves Member 2's separate
   Admission Audit. Missing provider, target mismatch, duplicate append, stale
   head or required Audit failure poisons the owning transaction.
7. Member 2 stages reservation consumption and registers returned pure checks
   through `InitialPopulationUnitOfWork`. A normal completeness check rejects
   prepare-only or unconsumed operations. Final checks recognize the original
   Source-use decision and actual receipt; they do not call `permits()`, evaluate
   policy, reacquire authority, open a transaction or register callbacks.

Required ordering remains **IAM → reservation → observation → evidence head →
Citation Audit → Admission Audit → consumption/lifecycle Audit → final checks**.
The existing policy evaluation during prepare may reenter IAM participation;
the real reservation composition must already hold compatible IAM authority.
The synthetic reservation in these tests does not prove #128 original-grant,
global lock-order, reservation expiry/revocation or lifecycle Audit integration.

Every protected operation pins the actual EntityManager, QueryRunner, connection,
PostgreSQL backend PID and transaction ID. It revalidates them using the supplied
IdentityUnitOfWork manager, including SQL liveness probes. No nested `run()`,
independent DataSource transaction or protected Source reader is introduced.
Caught required failures remain rollback-only; external provider failures cannot
be converted into successful receipts.

The prepared object/snapshot is internal participation, not admission, rights
issuance, a reusable authorization capability or committed receipt. Copied,
foreign-transaction and replayed objects are rejected. Binding validation reads
own data properties; no blanket protection against arbitrary Proxy traps is
claimed. Public serialization of prepared bindings/snapshots is unsupported.
Source errors expose no contacts, locators or metadata. Asserted source text is
not promoted into a verified Source locator or publication classification.

## Verification evidence

Historical **operator-executed local PostgreSQL evidence BEFORE the targeted
pre-commit corrections** for
`test/initial-population-citation-participation.integration.ts`: **21/21 PASS,
1/1 suite PASS, zero failures and zero skips, 9.89 seconds**, using
`qaryati_src02_test` and restricted role `qaryati_test_user`. This is the
operator's report, not a database run independently executed by this review or
independent GitHub Actions evidence. No execution-time source fingerprint was
provided; exact-content correspondence cannot be independently established.
The result does NOT verify the subsequent binding-compatibility correction or
the added regression cases. Historical agent-side discovery of the corrected
**23-case** suite found **23 SKIPPED, zero executed**, because approved
opt-in/credentials were unavailable. That discovery predates the successful
operator execution recorded below. No credentials were accessed or requested
during the corrections or final review.

The operator's initial execution failed the privilege precondition: the test
role owned the database and inherited CREATE on the public schema. The operator
corrected local database ownership and granted only database CONNECT and CREATE
(needed for disposable owned schemas). The reported final state has
`rolsuper=false`, `rolcreatedb=false`, `rolcreaterole=false`,
`rolreplication=false`, `rolbypassrls=false`, public-schema CREATE false and
database CREATE true. No application code, test assertion or database safety
precondition was weakened to obtain the successful run. The agent did not
provision credentials or change database privileges during this review.

**Latest corrected-implementation PostgreSQL evidence (operator-executed
locally): 23/23 PASS, 1/1 suite PASS, zero failures, zero skipped; suite time
22.226 seconds, total execution time 23.021 seconds.** Database:
`qaryati_src02_test`; restricted role: `qaryati_test_user`. The operator reports
that all previous 21 scenarios and both new regressions passed:

- `commits with an equivalent distinct reservation binding and canonical initial Source-use ownership`
- `PA-08 rejects a substituted receipt after real initial Citation and typed Audits are staged`

This supersedes the earlier pending local PostgreSQL status for the corrected
implementation. It is operator-reported local execution, not an agent-executed
database run or independent exact-head GitHub Actions evidence. No execution-time
source fingerprint was supplied. The final review changes documentation only;
it does not alter the reviewed implementation, tests or workflow.

Historical agent-side discovery before the operator's run found all 21 cases
SKIPPED because local opt-in/credentials were absent. That is superseded as the
previous implementation's local evidence by the operator's successful execution
above; it is not a second passing run or evidence for the corrected version.
Independent exact-head GitHub Actions remains **PENDING /
NOT EXECUTED**. No secret files were read or passwords printed.

The suite uses the production Population repository, Citation repository,
Identity/Policy/UnitOfWork, Population policy adapter, existing migrations and
real Population D11 Audit. Only reservation lifecycle, intended-target U04 rights
and PA-08 sufficiency/proof decisions are explicitly synthetic participants.
It is not evidence of integrated real #128 reservation authority.

Coverage includes staged rows versus an outside reader; separate typed Audit
events; exact native receipt and head; wrong Village/missing target; copy/replay;
competing CAS history; rollback after required Audit or caught SQL failures;
Source-use revocation/expiry only in final authorization after staged writes;
a swallowed final Source-use SQL error; IAM revocation with rollback of the
authority mutation; exact PA-08 snapshot/receipt recognition; and two independent
connections with observed PostgreSQL blocker PIDs and bounded cleanup.

Historical pre-correction review checks: focused Unit **25/25 PASS**; full Jest **1873/1873 PASS
across 49 suites**; TypeScript typecheck, production build, ESLint, changed-file
Prettier and whitespace checks **PASS**. Workflow validation parsed YAML,
checked nine Bash scripts and two embedded JavaScript blocks, matched all 21
discovered new titles, preserved the seven existing suite-verifier definitions,
and passed one synthetic verifier success plus 18 rejection cases (including
old counts, wrong SHA/path, omissions, duplicates, failed/pending/todo results).
Synthetic JSON validation is not PostgreSQL execution evidence.

The new equivalent-binding Unit regression was executed BEFORE changing the
implementation: it failed as expected (`unavailable` instead of `locked`). After
the correction, the focused suite passed **32/32**. The seven added Unit cases
cover a distinct equivalent binding (with newly factory-created equal native
IDs), plus six genuinely substituted principal/reservation/Source/Observation/
Village/purpose cases. The principal substitution uses another authentic handle,
not a forged plain object. The canonical prepared and Source-use binding remain
the original reference. Fresh corrected-tree verification: full Jest
**1880/1880 PASS across 49 suites**, TypeScript typecheck, production build and
ESLint **PASS**. Focused Unit was rerun at **32/32 PASS**. Changed-file Prettier,
whitespace and local-link checks PASS. Historical results above do not substitute
for this corrected-tree verification. Corrected PostgreSQL execution is now
operator-reported PASS as recorded above; independent exact-head CI is pending.

Corrected workflow validation: YAML, nine Bash scripts and two embedded
JavaScript blocks PASS; one positive and **19 negative** synthetic verifier cases
PASS, including old aggregate counts. All seven baseline suite-verifier
definitions and all 23 discovered new regression titles match. The two new
PostgreSQL cases exercise equivalent-provider binding acceptance and genuine
PA-08 receipt substitution after actual staged Citation and typed Audits.

The strict verifier preserves all prior named regression requirements and adds
all 23 new titles exactly once. Expected targets are **145 across seven SEC-02
suites + 16 Initial Admission + 7 Village Read = 168 dedicated tests**.
This preserves the former 122 + 16 + 7 gate. No required job name, exact-head
checkout, role provisioning, loopback isolation, credential masking or cleanup
behavior changes. Expected totals are not observed GitHub Actions results.

Secure local rerun, from the repository in PowerShell:

```powershell
$env:CITATION_TEST_ALLOW_SCHEMA = 'true'
$env:CITATION_TEST_DB_USER = 'qaryati_test_user'
$credential = Get-Credential -UserName 'qaryati_test_user' -Message 'Local disposable qaryati_src02_test only'
try {
  $env:CITATION_TEST_DB_PASSWORD = $credential.GetNetworkCredential().Password
  npm.cmd run test:integration -- --runTestsByPath test/initial-population-citation-participation.integration.ts --verbose
} finally {
  Remove-Item Env:CITATION_TEST_DB_PASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:CITATION_TEST_ALLOW_SCHEMA -ErrorAction SilentlyContinue
  Remove-Item Env:CITATION_TEST_DB_USER -ErrorAction SilentlyContinue
  $credential = $null
}
```

The existing helper pins `127.0.0.1:5432/qaryati_src02_test`, uses random owned
schemas, `synchronize=false`, `migrationsRun=false`, bounded statements and schema
cleanup. The new suite additionally rejects elevated roles/public CREATE.
No production migrations, operational data or accounts are provisioned.

## Remaining integration gates

### Targeted pre-commit corrections

The MEDIUM compatibility finding is corrected: reservation-provider bindings are
compared by exact security fields and native domain equality, consistent with
the merged validator. The original binding remains canonical in private state
and prepared participation. Opaque handle authenticity and `prepared.binding`
reference equality have NOT been relaxed. Returned IDs must still be genuine
factory values, and principal/purpose/reservation identity must match exactly.

The copied-handle Unit test now supplies an otherwise valid native observation,
matching binding and expected version zero. It additionally proves that the
copy is rejected BEFORE any extra query or Source-use recheck, so a downstream
invalid-observation or missing-row error cannot satisfy the test accidentally.

The original PA-08 provider-rejection/rollback case and its CI title are retained.
A separate new regression actually substitutes a distinct structurally valid
receipt with a different event ID AFTER the real append. The trusted original
snapshot and actual stored receipt still pass Member 3's evidence recheck; all
Observation/Citation/head/both typed Audit effects reach the owning transaction.
The actual merged PA-08 consumer then supplies the substituted receipt to the
synthetic trusted assessor, whose exact-event check rejects it. Assertions outside
the transaction require that exact boundary was reached and durable state is
fully rolled back. This tests the existing contract, not operational adequacy.

**All three findings are RESOLVED** for the bounded unregistered slice, based on
the actual correction, targeted regressions and operator-reported 23-case
PostgreSQL success. The final focused review found no new substantive defect.
The historical **READY FOR COMMIT** verdict applied to this isolated slice only, not runtime activation,
accepted operational authority, publication or closure of #28/#71. The previous
21-case success remains historical. The concurrent-writer case proves native
observation uniqueness/lock contention; zero-version CAS has a separate staged
conflict test, not a two-writer CAS race in this new suite. Real reservation and
rights-provider concurrency remain outside these synthetic fixtures.

### External composition and activation gates

- Member 1: merge/review actual reservation authority, original-grant identity,
  expiry/revocation/replay and pre-established/reentrant IAM participation.
- Member 4: real reservation lifecycle D11 participation and coordinated atomic
  composition. Existing real Citation/Admission Audit does not replace it.
- Member 3 and rights owners: actual intended-target Source-use rights provider
  with final revalidation. Synthetic decisions cannot approve U04.
- Member 2 and evidence owners: actual PA-08 evidence preparation/adequacy
  composition and persisted association/lifecycle acceptance where needed.
- Obtain and review independent exact-head CI. The corrected 23-case local PASS
  is operator-reported evidence, not independent CI. Preserve final cross-member
  composition/activation gates; no operational providers are enabled here.
  Issues #28/#71 remain OPEN.

## PR #131 Dependency Inversion correction checkpoint

### Review and selected port

The Project Lead's [CHANGES REQUESTED review](https://github.com/Qaryati-Team/Qaryati/pull/131#pullrequestreview-6095853493)
identified a direct Sources Infrastructure -> Audit Infrastructure import, a
concrete `InitialPopulationCitationOptions.audit` type and concrete `instanceof`
check. Member 1's review #6097495057 requests the same correction and continued
reservation/lifecycle compatibility. Both findings are addressed by this local
repair; updated independent CI and human re-review remain pending.

[AuthenticatedCitationPersistenceAudit](../../src/modules/sources/application/citation-persistence.ports.ts)
extends the existing `CitationPersistenceAudit` with only the existing
`bindCitationActor(transaction, principal): void` handshake. The port belongs to
the Sources Application consumer boundary because Citation persistence carries
an actor ID and this consumer needs prior authenticated principal binding. It
does not duplicate Admission Audit or define new D11 events/rights.

Corrected dependency direction:

`Sources Infrastructure -> Sources Application port <- Audit Infrastructure`.

`PostgresPopulationD11Audit` explicitly implements the extended port. Its only
changes are the type import and implements declaration; authentication, database
writes, schema, event semantics, retention and poisoning are unchanged. Sources
has no concrete Audit infrastructure import, concrete provider type or provider
`instanceof`. No replacement infrastructure file hides the dependency.

### Mandatory trust and physical participation

The provider remains mandatory. Before delegation to reservation or protected
reads, the factory requires callable actor-binding and both inherited append
capabilities. Missing/noncallable capabilities poison the owning unit. Binding
failure is never treated as optional success; the actual provider throws and
poisons on forged principals or conflicting authenticated actors.

This is trusted server-side DI, never request-controlled provider injection.
A structural interface/function-shape check is NOT an unforgeable capability
and cannot prove an arbitrary adapter performs real Audit. Real host wiring
must supply the reviewed production adapter on the exact owning UnitOfWork;
there is no no-op, permissive fallback or runtime activation.

Tests now inject a plain application-port forwarding object rather than requiring
a concrete-class instance. Every method delegates to the real provider. Existing
PostgreSQL manager/QueryRunner checks, staged visibility, actual Citation and
Admission Audit writes, caught-failure rollback and PA-08 substitution checks
remain. No Source-use, finalization, reservation or evidence-head semantics change.

### Reservation and lifecycle compatibility

Inspected open PR #128 at `22934729ba0f7074500a5ae5e16de33bf2fcd3c1`, without
importing its files. Its `PostgresPopulationReservation.lockAndAuthorize()`
(lines 433-480) validates UUID reservation, native target, principal/actor,
lifecycle and DB time; `evaluateOriginalGrant(..., row.grant_id)` establishes
the exact original grant. Its `stageConsumption()` (lines 490-558) stages the
consumed observation in the owning transaction, appends mandatory consumption
evidence and returns a pure check for the same binding, manager, grant and
transaction-specific consumption. The Sources wrapper retains the canonical
binding and delegates these duties; it neither reads/replaces grant IDs nor
adds a conflicting lifecycle transaction.

The [accepted lifecycle contract](https://github.com/Qaryati-Team/Qaryati/issues/71#issuecomment-7226469825)
requires Citation + Citation Audit -> Admission Audit -> consumption + lifecycle
Audit, before deferred constraints/final SEC-02 checks. The existing Population
orchestration and Sources wrapper preserve that order. No new locks or final
registrations are introduced. The original IAM -> reservation -> observation ->
head order remains unchanged.

Concrete external gaps remain: [Member 1's latest disposition](https://github.com/Qaryati-Team/Qaryati/issues/71#issuecomment-7238616909)
accepts the four lifecycle actions with conditions but identifies missing
immutable original approval expiry and operation-specific mandatory approval
typing in the reviewed #128 head. Member 4's real Reservation Lifecycle Audit
provider/composition is separate. These are not fixed, duplicated or represented
as integrated by this Sources repair. Current tests still use synthetic
reservation/U04 providers; contract compatibility is not actual #128/lifecycle
PostgreSQL integration evidence.

The [D08-A/B/C decision](https://github.com/Qaryati-Team/Qaryati/issues/71#issuecomment-7238438071)
is accepted with conditions, including exact reservation-scoped PA-08 V authority,
independent protected-read rights, supported absence assertions and durable
event-to-evidence-version linkage before production acceptance. None of that
new provider/schema implementation is added in this PR repair. U01/U04,
authoritative PA-08 providers and final host activation remain blocked.

### Current combined-tree checks and evidence limits

Correction paths: Source Application port; Sources initial participant; minimal
Audit provider type conformance; the focused Unit and integration tests; strict
CI count/title update; and this document. No new files or migrations.

- Typecheck, build and ESLint: PASS.
- Focused Unit: **38/38 PASS**, 15.072 seconds (six new capability/actor cases).
- Full Jest: **1886/1886 PASS, 49 suites**, 86.501 seconds.
- One earlier command incorrectly named nonexistent
  `test/population-d11-audit.spec.ts`: one suite failed to load (ENOENT), while
  the real focused suite passed all 38 cases. The corrected focused command above
  passed. The existing D11 file is an integration suite, not a Unit spec.
- Historical correction-time PostgreSQL discovery: **26 SKIPPED, 1 skipped suite, zero executed**; approved
  opt-in/credentials were unavailable. The three added cases require missing
  binding rejection before protected work, and real provider rejection of forged
  or substituted actors after an actual observation is staged, with full durable
  rollback. Agent-side PostgreSQL was **NOT EXECUTED** then; the subsequent
  operator-executed evidence below is the latest local verification.
- Changed-file Prettier and whitespace: PASS. Dependency AST/emitted-JavaScript
  checks: PASS; no concrete Audit dependency remains in the participant.
- Workflow YAML, 9 Bash scripts, 2 embedded JavaScript blocks: PASS. Strict CI
  verifier: **1 positive + 19 negative PASS**. All previous named gates remain;
  the new suite's 26 titles match discovery.

Previous exact-head evidence at `bdbe396...` is historical for this correction:
dedicated PostgreSQL **145 + 16 + 7 = 168**, including 23 Initial Citation cases.
It does not verify this synchronized repaired tree. The required updated target
is **148 SEC-02 (122 existing + 26 Initial Citation) + 16 Initial Admission +
7 Village Read = 171**. All original 168 scenarios remain, plus three new cases.
Independent exact-head CI and Ahmad/Alaa re-review of the new published head are
pending; no publication is performed here.

Use the secure PowerShell setup already shown above, then run:

```powershell
npm.cmd run test:integration -- --runTestsByPath test/initial-population-citation-participation.integration.ts --verbose
```

### Final pre-commit review and operator execution

The operator reports the corrected
`test/initial-population-citation-participation.integration.ts` suite:
**26/26 PASS, 1/1 suite PASS, zero failed and zero skipped**, suite time
**21.219 seconds**, total time **22.077 seconds**. All 23 retained cases and the
three new capability/actor-binding cases passed. This evidence applies to the
uncommitted Dependency Inversion correction on human-synchronized HEAD
`bd73ec20ee8fbaa3b11aba3ee27e82c85d948a3c`, incorporating main
`5cb35ac3ce043e2a0b40cb77a87ebc36e6474aff`. It is operator-executed local
evidence, not a new agent database run or independent exact-head CI. No
execution-time content fingerprint was supplied.

The final review inspected the actual seven-file diff and found no blocking
defect or unrelated formatting expansion. The application port adds only the
existing actor-binding handshake; Sources no longer imports or checks the
concrete Audit provider. Audit implementation changes remain type-only. Missing
or noncallable methods reject before reservation/protected work. The real
provider retains authenticated human validation, conflicting-actor rejection,
same-unit persistence and transaction poisoning.

The new PostgreSQL actor tests require an actual staged observation, successful
preparation, exactly one binding attempt, the real provider's specific binding
error, no Citation Audit append and an empty durable result after rollback.
The missing-capability case requires no reservation/Source work. A generic
rejection alone cannot satisfy these assertions. Existing PA-08, Source-use,
head-CAS, Audit-failure and physical-participation scenarios remain.

Live remote main still matched `5cb35ac3` at final review; open PR #128 still
matched `22934729ba0f7074500a5ae5e16de33bf2fcd3c1`. The contract compatibility
and external gaps above remain unchanged. No unmerged code was imported and no
production capability, lifecycle event, migration or D08 provider was added.
Successful application/database tests were not rerun unnecessarily; only this
document was updated and its formatting/whitespace checked.

**Historical verdict: READY FOR COMMIT for this bounded UNREGISTERED correction.**
The **171-case** dedicated aggregate remains an expected CI target pending
independent execution on the newly published head; historical exact-head
168-case evidence at `bdbe396b96763f7698f395c5718a3f829d158ede` does not verify
this repair. Publication/re-review, complete reservation/lifecycle host
integration, operational U01/U04 and PA-08 authority/rights/provider evidence
remain separate gates. This verdict does not authorize commit/publication in
this review task, runtime activation, merge or closure of #71/#27.

No runtime provider, route, migration registration, permission issuance, D08/U04
activation or protected operational write path is enabled by this slice.

## SourceId/Audit integrity correction after #132 synchronization

Addresses the full reviews by
[Ahmad](https://github.com/Qaryati-Team/Qaryati/pull/131#pullrequestreview-6098173159),
[his synchronization follow-up](https://github.com/Qaryati-Team/Qaryati/pull/131#pullrequestreview-6098175058)
and [Alaa](https://github.com/Qaryati-Team/Qaryati/pull/131#pullrequestreview-6098281111).
The preceding Dependency Inversion repair is accepted and unchanged: Sources
uses AuthenticatedCitationPersistenceAudit, never concrete Audit infrastructure.

Task branch: feature/member3-initial-population-citation-integration.
Human synchronization HEAD a45374fc606e58c719c05547a590f9985a1595ff has parents
c32d1e49d20bfcbda9557fb94fd583b1c7c13f3e and
5af34d5cf13fdf2e5576f77a0b168e96eefc85ed. Initial working tree was clean.
Recovery branch backup/member3-pr131-before-sourceid-fix remains at c32d1e4.

Confirmed gap: appendPopulation accepted event.sourceId without checking it
against the persisted event source. The repair requires factory-created SourceId
and adds AND e.source_id=$5 with event.sourceId.value as the fifth SQL parameter.
All existing event/Observation/Village/actor predicates remain. It neither
substitutes the persisted Source nor treats Source existence as sufficient.
No interpolated value, new schema, event semantics or migration.

Existing catch/poison(tx) makes required mismatch rollback-only despite a caught
exception. Mandatory typed Citation Audit, actor binding, same physical owner,
Source-use decisions, head 0 -> 1, pure final checks and PA-08 seams are preserved.

Coverage:

- Seven new Unit cases in existing test/audit.spec.ts run the actual Audit class:
  native acceptance/exact five SQL parameters, null/undefined/string/structural
  object/prototype-forged rejection before SQL, and unmatched persisted event
  rejection before insert. Required failure calls deny(tx).
- One added PostgreSQL scenario (26 -> 27) uses two distinct existing native
  Sources. It stages the legitimate event/head and real Citation Audit first,
  keeps event/Observation/Village/actor valid and changes only the Audit Source.
  A transparent query observer delegates to real SQL and records zero rows plus
  the exact five parameters, proving the intended predicate actually ran without
  an unrelated SQL failure. The failure is caught, the legitimate receipt is
  returned, and the owner must still reject. Durable Observation/event/head/Audit
  are all asserted absent. All prior 26 scenarios remain unchanged.
- Real PostgresPopulationD11Audit supplies mismatch behavior, not a fake provider.
  Reservation/rights/PA-08 seams remain synthetic, not full host authority.

#132 compatibility: active private context/manager ownership, deny(), registration
closure, final SELECT 1 and IAM shared-lock reuse are preserved. No new callbacks,
locks, transactions, grant decisions or lifecycle handling. Original assignment
provenance/reservation remains Member 1-owned, lifecycle Audit Member 4-owned.
This is not complete Population Admission Host integration or U04/PA-08 authority.

Fresh results on a45374f plus this correction:

- Typecheck / build / ESLint: PASS.
- Focused Initial Citation/Audit/Identity/original-grant/reservation-Audit:
  190/190 PASS, five suites, 17.679 seconds.
- Full Jest: 1927/1927 PASS, 51 suites, 46.581 seconds.
- PostgreSQL discovery: 27 SKIPPED, one skipped suite, zero executed,
  12.789 seconds; no opt-in/restricted credentials available.
  Corrected real PostgreSQL: NOT EXECUTED.
- YAML, 9 Bash blocks, 2 embedded JavaScript blocks: PASS.
- Strict verifier: one positive + 24 negative cases PASS; existing named
  requirements retained and new mismatch title required exactly once.
- Architecture, changed-file Prettier, whitespace and local links: PASS.

The first focused run during editing caught six new-regression failures while the
native guard/fifth parameter were incomplete. Those omissions were corrected;
the final reruns above passed. No assertion or security boundary was weakened.

CI: SEC-02 149 (previous 148 + 1), reservation 54, Initial Admission 16, Village
Read 7 = 226 dedicated targets. Initial Citation must execute 27, zero skipped,
failed, pending or todo; exact paths/titles/SHA and original roles, isolation,
masked random credentials and cleanup remain. No Protected Evidence Provider
code or its 17 tests was imported.

Historical 26/26 operator PostgreSQL and reviewer-reported hosted 171/171 at
c32d1e49d20bfcbda9557fb94fd583b1c7c13f3e are separate earlier evidence, not
verification of this repair. Hosted logs were not independently revalidated here.
Corrected operator PostgreSQL, independent exact-head 226 CI and re-review remain
pending. Other dedicated local profiles were operator-reported absent.

Secure focused rerun, repository root, only the already authorized disposable
127.0.0.1:5432/qaryati_src02_test and qaryati_test_user. No provisioning or privilege
changes; never redirect to another database. Require actual 27 PASS / zero skips.

    $credential = Get-Credential -UserName 'qaryati_test_user' -Message 'Authorized local qaryati_src02_test only'
    $previousCitationEnvironment = @{}
    $names = @('CITATION_TEST_ALLOW_SCHEMA','CITATION_TEST_DB_USER','CITATION_TEST_DB_PASSWORD')
    foreach ($name in $names) {
      $previousCitationEnvironment[$name] = [Environment]::GetEnvironmentVariable($name,'Process')
    }
    try {
      $env:CITATION_TEST_ALLOW_SCHEMA = 'true'
      $env:CITATION_TEST_DB_USER = 'qaryati_test_user'
      $env:CITATION_TEST_DB_PASSWORD = $credential.GetNetworkCredential().Password
      npm.cmd run test:integration -- --runTestsByPath test/initial-population-citation-participation.integration.ts --verbose
      if ($LASTEXITCODE -ne 0) { throw 'Corrected PostgreSQL execution failed' }
    } finally {
      foreach ($name in $names) {
        [Environment]::SetEnvironmentVariable($name,$previousCitationEnvironment[$name],'Process')
      }
      $credential = $null
      $previousCitationEnvironment = $null
    }

A live GitHub read found main advanced to
8325737b49ae88c96f2d2fe0b6797640b85f0d5a through #133: three k6 changes plus
human merge. Paths: perf/k6/README.md, config.mjs, config.test.mjs, run.js and
test/performance-k6-guard.spec.ts. No overlap with this repair, transaction code
or CI, but the newer combined tree was NOT tested and no sync was performed.
PR #131 remains OPEN/NOT MERGED at c32d1e4. Current repair is unpublished.

Only Audit provider, existing Audit Unit suite, Initial Citation integration suite,
CI and this document changed. Stashes and their trees, recovery, Material Writer
and Protected Evidence branches remain unchanged. No stage/commit/push/history
change, migration, grants or activation. Keep #71/#27 open and UNREGISTERED.
Targeted correction ready for local review; PostgreSQL, exact-head CI and human
re-review are pending, so no claim that all requested changes are resolved.

## Final SourceId/Audit review and operator evidence

Latest operator-executed local PostgreSQL result for
test/initial-population-citation-participation.integration.ts:
27/27 PASS, 1/1 suite PASS, zero failures or skips, suite 12.167 seconds,
total 12.557 seconds. All original 26 cases plus the Source mismatch case passed
on the corrected uncommitted tree based on
a45374fc606e58c719c05547a590f9985a1595ff.
This is operator-reported local execution, not independent CI or assistant
execution. No execution-time content fingerprint was supplied or invented.
The earlier skipped discovery above predates this successful operator run.
Historical 26/26 local and hosted/reviewer-reported 171/171 at c32d1e4 remain
separate historical evidence, not proof of this correction/new main.

No new substantive code-level finding was identified in the final source review.
Native SourceId WeakSet recognition at Audit provider line 106 rejects structural
lookalikes; source_id=$5 and the exact fifth event.sourceId.value parameter at
lines 116-122 retain all original identity predicates. The sanitized catch calls
the existing owning deny(), so a caught mandatory failure remains rollback-only.
No Source replacement, independent transaction or extra lock exists.
AuthenticatedCitationPersistenceAudit and the accepted Dependency Inversion
direction remain unchanged.

All seven added Unit cases were reviewed: one native success/exact parameter
case, five invalid/native-forgery values and one unmatched lookup case.
The actual PostgreSQL regression at integration lines 500-611 verifies source B
exists, stages source A's exact event/head/real Citation Audit, then supplies
the different valid Source B with event/Observation/Village/actor otherwise valid.
The query observer calls real SQL and requires a completed zero-row source
lookup plus all five exact parameters. It restores the query observer in finally.
The failure is caught, the valid receipt returned, and durable Observation,
event, head and Audit must all be absent after owner rejection.
If the predicate is removed, the completed-source-lookup and rejection flags fail;
a SQL error before rows return also cannot satisfy them. This is not a mocked
Audit mismatch or an unrelated IAM/missing-source failure. No assertions changed
during this review. The original 26 scenarios are retained.

Existing corrected-tree validation remains: focused Unit 190/190 (Initial
Citation 38, Audit 14), full Jest 1927/1927 across 51 suites, typecheck/build/lint,
architecture, workflow YAML/Bash/JavaScript and strict verifier 1 positive +
24 negative fixtures PASS. No successful application/database suites were rerun
at this checkpoint; only document formatting, whitespace and links were checked.
The new operator 27/27 result supersedes pending local focused PostgreSQL status.
Hosted CI was then pending. See the final published evidence below.

Fresh remote review: main remains
8325737b49ae88c96f2d2fe0b6797640b85f0d5a. Compared with synchronized main
5af34d5cf13fdf2e5576f77a0b168e96eefc85ed, incoming commits are:
384d7b905daaf08b0cb7438adb4a5a47c0e69cd7,
ee3786cbce5f8a56c9e18ea6461978bb40f07c35,
c85c76d989134b3c3c336f988413380a02575e92 and human merge 8325737b (#133).

The actual complete five-file diff was inspected: perf/k6/README.md, config.mjs,
config.test.mjs, run.js and test/performance-k6-guard.spec.ts. It adds a bounded
opt-in loopback k6 harness, pure Node safety tests and three Jest wrapper cases
that execute those pure tests and JavaScript syntax checks. It does not change
Audit, Sources, IdentityUnitOfWork, Population admission, PostgreSQL helpers,
CI workflows, package.json, lockfiles, tsconfig or ESLint/Jest configuration.
Typecheck/lint will see the new test wrapper through existing test globs; full
Jest gains that wrapper. Build production inputs and dependencies are unchanged.
No k6 live workload is implied by running those pure Jest guards.
Therefore no overlapping changed path or source-level integration conflict is
identified, but the latest-main combined tree is NOT executed/verified here.
An actual Git merge/conflict check was not performed.

CI requirements remain SEC-02 149 including Initial Citation 27, reservation 54,
Initial Admission 16 and separate Village Read 7 = 226. All existing exact paths,
required names, unique-suite/assertion checks, SHA verification, zero
failed/skipped/pending/todo checks, isolation/role/credential restrictions remain.
Incoming #133 does not change those targets. The 17 Protected Evidence tests
are absent from this branch. Complete local 226 execution is NOT EXECUTED:
only qaryati_src02_test was operator-confirmed available. Independent exact-head
226 execution and Ahmad/Alaa approval remain pending.

Recommended human synchronization: first preserve a restorable external backup
and SHA256 fingerprints of all five current changed files and the exact diff,
without touching either stash. Fetch/recheck latest main and confirm this same
incoming scope. This branch already has a human merge commit and diverges from
new main; do not force a fast-forward or rebase. An authorized human may merge
reviewed origin/main while preserving the backed-up work. If Git refuses dirty
state or reports any overlap, stop rather than discard changes; arrange a
separately authorized preservation checkpoint. Review the resulting tree and
five-file correction diff, verify all hashes/stash/recovery refs, rerun relevant
combined-tree checks including new pure k6 guards and PostgreSQL 27, then obtain
independent exact-head 226 CI. No synchronization was performed by this task.

Current branch and HEAD remain a45374f. Recovery branch still c32d1e4; separate
Protected Evidence branch still 296a6a3070e3e8d79497406d959bf19d76f8511d.
Both preserved stash commits and their untracked trees remain unchanged.
Exactly five correction paths remain modified; no staging or history mutation.
Implementation stays UNREGISTERED with synthetic reservation/rights/PA-08 seams,
no operational U04, real assessor, lifecycle Audit or full host activation claim.
Keep #71/#27 open.

Final verdict: READY FOR SYNCHRONIZATION by an authorized human.
The code-level SourceId request and local regression requirement are satisfied;
the entire review request is not complete until synchronized-tree evidence,
independent CI and actual reviewer acceptance are obtained.

## Historical SourceId integration after merged Member 4 correction

Read the binding
[review](https://github.com/Qaryati-Team/Qaryati/pull/131#pullrequestreview-6099192993),
[coordination comment](https://github.com/Qaryati-Team/Qaryati/pull/131#issuecomment-7241556212)
and [merged #136](https://github.com/Qaryati-Team/Qaryati/pull/136).
#136 was human-merged as 226b95db55bb5355c81b4065cddda6280e645954.
Historical reviewed main was ea17b6c3ff610bfa94ddf116465df43d7ef02f4e.

Human synchronization produced local HEAD
b01470e61b1056ab738ce588b832b6541996526d, with parents fe81152c and ea17b6c3.
Preflight working tree/index were clean. No merge, branch operation or stash
application was performed by this task.

The automatic Audit merge already satisfies BOTH contracts:

- Member 3 application-owned AuthenticatedCitationPersistenceAudit implementation,
  authenticated actor binding and Sources dependency inversion.
- Member 4 native SourceId validation, exact e.source_id=$5 with native value,
  existing event/Observation/Village/actor predicates, sanitized failure and
  mandatory owning-transaction poison.

Therefore the merged Audit provider was NOT modified or replaced. Its blob and
the complete merged test/population-d11-audit.integration.ts match HEAD exactly.
The reviewed #136 Source mismatch regression remains in that suite at line 456.

The saved e1907be correction was inspected as five files, not applied wholesale.
Before selective restoration, verified each of the three selected files matched
the stash parent's current version. Restored only existing Audit Unit,
Initial Citation integration coverage and this historical evidence document;
then reconciled the small workflow delta manually over current merged CI.
Saved Audit implementation was deliberately NOT restored.

Seven native-boundary Unit cases remain useful (actual provider with synthetic
SQL/identity doubles): exact native binding/SQL argument, five non-native values,
and unmatched persisted event denial/poisoning. Initial Citation has 27 cases,
retaining the existing 26 plus the integrated mismatch regression. That scenario
stages the real initial event/head and typed Citation Audit, keeps all other
native identities valid, checks real Source predicate completion/zero rows and
five exact arguments, catches required Audit failure and verifies durable rollback.
It complements Member 4's direct-provider regression rather than replacing it.
The original-decision, actor-binding and PA-08 tests remain unchanged.

CI preserves every baseline job/profile/security and named requirement.
SEC-02 is 149 (122 existing + Initial Citation 27), Reservation 54,
Initial Admission 16 and separate Village Read 7: expected dedicated total 226.
The Member 4 Audit suite remains in its existing general integration profile
(IDENTITY_TEST_ALLOW_SCHEMA=true), NOT newly counted in this dedicated aggregate.
Its 11 cases, including the Source mismatch regression, remain intact.
Do not count skipped discovery or historical general integration as fresh PASS.
No unmerged #135 provider or #138 Writer suite was imported.

Fresh local results on b01470e plus the reconciled working tree are recorded
below. Historical 27/27 and 171/171 evidence belongs to earlier heads. The latest
human-operated two-invocation result below supersedes pending local PostgreSQL
status; independent exact-head CI was pending at that checkpoint.

### Secure human-operated PostgreSQL verification

Use only the already authorized disposable qaryati_src02_test database on
127.0.0.1:5432 with qaryati_test_user. No provisioning, privilege changes or
other database profiles. The Member 4 helper supports this isolated _test profile;
the initial Citation helper pins it explicitly.

    $credential = Get-Credential -UserName 'qaryati_test_user' -Message 'Authorized local qaryati_src02_test only'
    $names = @('CITATION_TEST_ALLOW_SCHEMA','CITATION_TEST_DB_USER','CITATION_TEST_DB_PASSWORD',
      'IDENTITY_TEST_ALLOW_SCHEMA','DB_HOST','DB_PORT','DB_NAME','DB_USER','DB_PASSWORD')
    $savedEnvironment = @{}
    foreach ($name in $names) {
      $savedEnvironment[$name] = [Environment]::GetEnvironmentVariable($name,'Process')
    }
    try {
      $env:CITATION_TEST_ALLOW_SCHEMA = 'true'
      $env:CITATION_TEST_DB_USER = 'qaryati_test_user'
      $env:CITATION_TEST_DB_PASSWORD = $credential.GetNetworkCredential().Password
      $env:IDENTITY_TEST_ALLOW_SCHEMA = 'true'
      $env:DB_HOST = '127.0.0.1'
      $env:DB_PORT = '5432'
      $env:DB_NAME = 'qaryati_src02_test'
      $env:DB_USER = 'qaryati_test_user'
      $env:DB_PASSWORD = $env:CITATION_TEST_DB_PASSWORD

      $suites = @(
        @{ Path='test/initial-population-citation-participation.integration.ts'; Count=27 },
        @{ Path='test/population-d11-audit.integration.ts'; Count=11 }
      )
      foreach ($suite in $suites) {
        $report = Join-Path $env:TEMP ('qaryati-pr131-' + [guid]::NewGuid().ToString('N') + '.json')
        npm.cmd run test:integration -- --runTestsByPath $suite.Path --verbose --json --outputFile="$report"
        if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL execution failed' }
        $result = Get-Content -LiteralPath $report -Raw | ConvertFrom-Json
        if ($result.success -ne $true -or $result.wasInterrupted -eq $true -or
          $result.numTotalTests -ne $suite.Count -or $result.numPassedTests -ne $suite.Count -or
          $result.numFailedTests -ne 0 -or $result.numPendingTests -ne 0 -or
          $result.numTodoTests -ne 0 -or $result.numPassedTestSuites -ne 1 -or
          $result.numTotalTestSuites -ne 1) { throw 'Incomplete/skipped PostgreSQL evidence' }
      }
    } finally {
      foreach ($name in $names) {
        [Environment]::SetEnvironmentVariable($name,$savedEnvironment[$name],'Process')
      }
      $credential = $null
      $savedEnvironment = $null
    }

Both original/Member 4 implementations remain unregistered. Synthetic reservation,
Source-use and PA-08 participants are not operational rights, real assessor
authority or complete Population Admission Host integration. No migration, grants,
runtime activation or Issue #71/#27 closure. All three stashes and recovery refs
are preserved. No staging, commit, push, merge, rebase or replacement PR.

Combined-tree agent validation before the subsequent human PostgreSQL runs:

- Audit + Initial Citation Unit: 52/52 PASS, 2 suites, 19.942 seconds
  (Audit 14 and Initial Citation 38).
- Full Jest: 1955/1955 PASS, 54 suites, 110.137 seconds.
- Typecheck/build/ESLint: PASS.
- Integration discovery: Initial Citation 27 SKIPPED + merged Audit 11 SKIPPED,
  two skipped suites, zero executed, 30.722 seconds. No secure opt-in/credentials
  were present then. This historical discovery is superseded by the human runs
  below; it is not the latest local PostgreSQL status.
- YAML/9 Bash/2 JavaScript blocks: PASS; strict CI verifier 1 positive +
  24 negative fixtures PASS; existing named suites and exact baseline gates preserved.
- Application-port/dependency direction, unchanged merged Audit/provider regression,
  changed-file Prettier/whitespace and local links: PASS.

Historical checkpoint verdict: PENDING HUMAN POSTGRESQL VALIDATION. This local
execution gate is now satisfied by the separately reported runs below; independent
exact-head CI was pending at that checkpoint. See the final published evidence below.

## Historical local PostgreSQL evidence after reconciliation

Branch feature/member3-initial-population-citation-integration; historical local HEAD
b01470e61b1056ab738ce588b832b6541996526d incorporated the historical reviewed main
ea17b6c3ff610bfa94ddf116465df43d7ef02f4e.
The operator reports successful REAL PostgreSQL validation of the reconciled
working tree, including uncommitted regression and CI changes, not HEAD alone.
No execution-time content fingerprint was supplied or invented.

| Separate invocation         | Passed | Suite duration | Command duration |
| --------------------------- | ------ | -------------- | ---------------- |
| Initial Population Citation | 27/27  | 15.924 seconds | 34.096 seconds   |
| Population D11 Audit        | 11/11  | 19.706 seconds | 20.517 seconds   |

The first invocation passed Initial Citation; Population D11 Audit was skipped
because its separate environment gate was not enabled. The operator subsequently
ran that suite with IDENTITY_TEST_ALLOW_SCHEMA=true and the authorized local
test database configuration: all 11 passed with zero failures or skips in this
second invocation. Across the TWO executions, all 38 required PostgreSQL cases
passed. This is not a claim of one zero-skip combined invocation.

These human-reported local results confirm exact SourceId mismatch rejection,
rollback despite caught required Audit failure, authenticated actor binding and
retention of Member 4's merged #136 regression. Historical 27/27 results and
agent skipped discoveries above remain distinct earlier checkpoints.

Preserved agent evidence: focused Unit 52/52 PASS; full Jest 1955/1955 PASS in
54 suites; typecheck/build/ESLint/changed-file format/whitespace/links and
architecture checks PASS; workflow YAML/9 Bash/2 JavaScript PASS; strict verifier
1 positive + 24 negative fixtures PASS. No implementation, test or workflow
changes were made in this final evidence-only update.

## Historical published review evidence

[Ahmad’s latest review](https://github.com/Qaryati-Team/Qaryati/pull/131#pullrequestreview-6099774175)
confirmed the implementation and requested this evidence correction. Published
HEAD `3e744ca57615083d98ba3e1be696f248b4ce9d99` incorporates reviewed main
`e16266b6b720fc1bd42ddbcbe07a7301eb97ccb8` (8 ahead, 0 behind).

All four hosted jobs succeeded: `quality`, `integration`,
`knowledge-creation-postgres` and `village-read-postgres`. The dedicated
PostgreSQL jobs checked out the exact published HEAD. The quality job ran on
the associated synthetic PR merge tree.
[Backend run 46176882985](https://github.com/Qaryati-Team/Qaryati/actions/runs/46176882985)
and [Village Read run 46176882991](https://github.com/Qaryati-Team/Qaryati/actions/runs/46176882991)
record these results.

| Hosted check                                     | Passed      |
| ------------------------------------------------ | ----------- |
| Full Jest (quality, 54 suites)                   | 1956/1956   |
| SEC-02 PostgreSQL                                | 149/149     |
| Initial Population Citation (included in SEC-02) | 27/27       |
| Reservation PostgreSQL                           | 54/54       |
| Initial Admission PostgreSQL                     | 16/16       |
| Village Read PostgreSQL                          | 7/7         |
| **Dedicated PostgreSQL total**                   | **226/226** |

The dedicated jobs reported zero failures and zero skips. The total is
149 + 54 + 16 + 7. The separate historical local executions passed 27 Initial
Citation and 11 Population D11 Audit cases. The 11 Audit cases belong to the
general integration profile and are outside the dedicated total.

The published head was successfully verified. Reviewer approval remains
outstanding. Fresh CI for the documentation commit will be recorded in the PR
body after publication.

The application-owned `AuthenticatedCitationPersistenceAudit` actor-binding
port and merged #136 SourceId integrity correction remain in place. The
participant remains **UNREGISTERED / SYNTHETIC-ONLY**. Operational U04 rights,
PA-08 authority and runtime activation remain outside this delivery.

After fresh CI and reviewer approval, #131 must merge first. Then #135 and
#138 must synchronize with main, preserve all mandatory CI gates and recount
the executed suites. The previous combined estimate of 281 is provisional
because #135 now requires an authorization race/rollback regression.

## Current-main completion checkpoint ? December 2, 2026

[Ahmad's current-main review](https://github.com/Qaryati-Team/Qaryati/pull/131#issuecomment-7339149053)
requires synchronization, preserved contracts/gates, fresh exact-head CI and
re-review; it is not approval. The human-performed merge is complete:
local HEAD **3269a086b1a5e852093abe5a496e55b356f6922b**, with parents
**6ae4e26361e7b8eb87fb8b7a013a2c88be7068a3** and current main
**54606b453d5a6d37eb24300c929b33ef204d024a**. Main is an ancestor;
GitHub's main endpoint agrees with the local remote-tracking ref. The initial
working tree was clean. All four stash identities remain preserved.

### Historical hosted evidence, before synchronization

Published head **6ae4e26361e7b8eb87fb8b7a013a2c88be7068a3** has successful
[Backend run 46184321874](https://github.com/Qaryati-Team/Qaryati/actions/runs/46184321874)
and [Village run 46184321859](https://github.com/Qaryati-Team/Qaryati/actions/runs/46184321859).
Both run metadata records were independently checked as completed/successful
for that head. The recorded prior results are **1956/1956 Full Jest** and
**226/226 dedicated PostgreSQL**, with zero dedicated failures/skips. These
results do not validate the new synchronized tree. Dedicated jobs verify the
PR head; quality uses the associated merge tree. Earlier hosted/local checkpoints
above remain historical evidence, not current-tree verification.

### Preserved implementation and exact inventory

The application-owned AuthenticatedCitationPersistenceAudit port, Sources
participant, Population Audit provider and its SourceId regression, and backend
workflow are byte-identical to the previous published head. SourceId uses the
native factory and exact persisted source_id/Village/observation/actor correlation;
Audit binds the authenticated actor and participates in the owning transaction,
with required failures poisoning it. Sources has no concrete Audit provider import.
Member 2 Population files match current main, preserving merged #142 history
collection and empty-history Village rechecks. No unmerged #135/#138/#144/#145
implementation or workflow was imported.

| Dedicated gate                     | Required cases |
| ---------------------------------- | -------------- |
| Knowledge Creation                 | 17             |
| Population Authorization           | 34             |
| Population Citation                | 22             |
| Knowledge/Citation cross-component | 5              |
| Current Meaning                    | 34             |
| Material Revision Preparation      | 10             |
| Initial Population Citation        | 27             |
| **SEC-02 subtotal**                | **149**        |
| Reservation                        | 54             |
| Initial Admission                  | 16             |
| Village Read                       | 7              |
| **Dedicated total**                | **226**        |

Jest discovery confirms the source counts and every workflow-required title,
including all 27 Initial Citation titles exactly once. Existing exact-head checks,
process-status/report validation, restricted roles, masking, disposable database
and schema controls, and zero-failure/skip/pending/todo checks remain unchanged.
Member 4 Population D11 Audit has **11 additional cases in general integration**,
not in the 226 dedicated count.

### Fresh local synchronized-tree validation

Agent-executed typecheck, build and ESLint: **PASS**. Full Jest:
**1986/1986 PASS across 55 suites**, zero failures/skips, **96.394 seconds**.
The explicit integration discovery invocation found **237 cases** (226 dedicated
plus 11 Audit): **203 skipped, 22 passed, 12 failed**, 10 skipped suites and
one failed suite. The 22 passes are database-independent Population Authorization
configuration/contract checks; the 12 failures stop at the missing dedicated
DB_HOST/DB_PORT/DB_USER/DB_NAME precondition. They are not PostgreSQL execution
or evidence of a synchronized implementation regression. Actual PostgreSQL
validation of this synchronized tree is **NOT EXECUTED**; authorized operator
configuration or fresh isolated hosted execution remains required. No credentials
were read from secret files, printed or provisioned.

This committed document serves as the implementation checkpoint. After publication,
the PR description and GitHub Actions record the final published SHA and fresh
hosted results, without another documentation commit solely to chase its own SHA.
This convention is not claimed as accepted by Ahmad. Reviewer approval and fresh
exact-head CI remain outstanding. Keep the participant **UNREGISTERED /
SYNTHETIC-ONLY**: no operational U04 rights, PA-08 assessor authority, runtime
activation or Issue #71/#27 closure is implied. No implementation, tests,
workflow, stash, branch or migration was changed during this checkpoint.
