# Member 3 Initial Population Citation Participation

Status: **UNREGISTERED / NOT OPERATIONALLY EFFECTIVE**. Local implementation for
[#28](https://github.com/Qaryati-Team/Qaryati/issues/28) and
[#71](https://github.com/Qaryati-Team/Qaryati/issues/71), not issue closure.

## Baseline and authority

Implementation baseline: `89ebcfcb7fc1170ea7be65bd4054dcba7a4bb4db`.
Branch: `feature/member3-initial-population-citation-integration`.
Remote main matched this baseline at preflight. No branch switching, staging,
committing, publication, runtime registration or production database work.

The original five-file preflight stash
`b24c9d20fbea2bc518fb9751988fbb781ea32c5c`, including untracked tree
`d5343945b1df4c664780c9c30119e30e30be3c33`, was inspected through Git objects.
It was not applied or modified. Its previous 22 unit / 15 PostgreSQL results
are historical evidence only. Its duplicate application contract is not revived.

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
6. The actual `PostgresPopulationD11Audit` instance binds the authenticated actor
   and persists typed Citation Audit. The same instance serves Member 2's separate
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
**READY FOR COMMIT** applies to this isolated slice only, not runtime activation,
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

No runtime provider, route, migration registration, permission issuance, D08/U04
activation or protected operational write path is enabled by this slice.
