# Knowledge collection and detail HTTP slice

Status: **PROPOSED / UNREGISTERED**, protected test composition only.
Baseline: `e16266b6b720fc1bd42ddbcbe07a7301eb97ccb8`.

## Functional scope

- `GET /api/v1/villages/:villageId/knowledge-claims`
- `GET /api/v1/villages/:villageId/knowledge-claims/:claimId`

The controller uses the existing authenticated-request registry and must be
composed with `AuthenticationGuard`. It is absent from AppModule. The PostgreSQL
adapter reuses KnowledgeReader for detail projection and reads the existing
current-meaning table by exact composite revision join, never MAX or insertion
order. No Source or Audit table is queried. Reads use one read-only repeatable-read
transaction, with eligibility resolved before protected Knowledge retrieval.

The trusted, server-injected KnowledgeReadAuthority must authenticate context,
bind exact Village/claim read scope, and resolve record, lifecycle, field and
applicable rights eligibility using the supplied snapshot manager. Missing,
denied or unavailable authority fails closed. This is an integration seam, not
an implemented operational PolicyDecision mapping or public classification.
Its consistency and revocation boundary needs owner acceptance before runtime
activation; synthetic decisions in tests do not supply production authority.
The provider must also purely recheck its **same original decision**, context,
Village and optional claim through the same transaction manager. This happens
before protected selection, before individual detail retrievals and after all
awaited retrievals before returning data or pagination metadata. No replacement
decision is obtained. A false result denies, and thrown/unavailable dependencies
are sanitized as unavailable. This bounded contract does not establish a real
external authority's revocation consistency window.

## Transport proposal

Collection accepts `limit` (default 20, range 1–100, matching the REST draft),
`cursor` (opaque last claim identity, PostgreSQL C ordering), and optional exact
`claimId` filter. Unknown controls and invalid native values are rejected. The
cursor grants no access. Pagination is consistent within each request; concurrent
changes between pages are not a cross-request snapshot guarantee.

Responses allowlist `claimId`, `meaningRevision`, `statement`; collection adds
`items` and `page: { nextCursor, hasMore }`. A record is excluded before lookup
unless all three projected fields are eligible. These are protected candidate
fields, not approved public fields. No private Source locator, actor, editorial
reason, timestamp, evidence head or Audit metadata is returned. Responses use
`Cache-Control: no-store`. Invalid input is 400, missing within the eligible view
404, denied authority 403, unavailable dependencies/errors 503; the existing
guard supplies 401. Error bodies use the shared sanitized filter.
Missing and ineligible records within an allowed request both return concealed
404 without an extra global existence lookup. A controller-local subclass of
the shared exception filter also adds no-store to errors, including guard 401s;
global validation, authentication and error implementations are unchanged.
Native identifiers remain opaque, including non-UUID values. Blank native
values and NUL (not representable in PostgreSQL text) are rejected. Parsed
query controls are allowlisted; no claim is made that Express preserves every
raw special property before parsing. The editable identity cursor never grants
access or probes global existence; scope/filter-bound cursor format remains a
proposed API detail requiring agreement before activation.

## Model and course coverage

The OpenAPI draft's proposed public `KnowledgeView` has UUID-shaped `id` and
`villageIds`, `revision`, required `kind`, and optional Citation/uncertainty
projections. It is not this protected DTO's accepted schema: this slice uses
native opaque `claimId`, `meaningRevision` and statement only, exposes no other
Village associations, and invents no missing taxonomy or reference metadata.
The draft and API-Dog need coordinated updates before these routes are accepted
or activated; the draft was not silently changed here.

Existing KnowledgeStatement text can represent historical overviews/events,
heritage/landmarks, culture, agriculture/economy and facilities/community
information without a new incompatible model. Actual gaps: no accepted stored
kind/category taxonomy, title, structured date/location fields or category
filter. `kind` is rejected rather than fabricated. Existing typed Citation and
protected Source storage represent references, but no Source metadata disclosure
projection is accepted here. Source metadata is excluded. No public eligibility
is inferred from Citation presence, current meaning or lifecycle absence.

## Integration boundaries and next step

No runtime module, central entity/migration registration or database option
changes. Existing Knowledge and current-pointer migrations remain explicit
opt-in dependencies (`synchronize=false`, `migrationsRun=false`). The integration
suite runs these real migrations in an owned disposable schema of the existing
authorized `qaryati_src02_test` helper. It uses real AuthenticationService and
AuthenticationGuard with a synthetic session store and synthetic disclosure
authority only. No dependency on unmerged PRs #131, #135 or #138.
The integration fixture additionally applies the actual merged Retirement
migration in its disposable schema. Its synthetic authority queries real
retirement records using the same read manager and excludes retired, private,
unknown-classification and rights-denied fixtures before statement selection.
There is no production lifecycle provider or new migration. Absence of a
retirement row alone does not grant record or field eligibility.

Before runtime registration, agree the read/disclosure PolicyDecision mapping,
D15/U02 field classification, U04 applicable rights, lifecycle consistency and
the explicit migration rollout. Then wire this controller and existing adapter
through a Knowledge module; no duplicate handlers or persistence are needed.

## Historical initial verification

Agent-executed local checks on the baseline above plus these uncommitted files:

| Check                                         | Actual result                                        |
| --------------------------------------------- | ---------------------------------------------------- |
| Full Jest                                     | 1927/1927 PASS across 54 suites; zero failures/skips |
| New HTTP/adapter suite, included in full Jest | 16/16 PASS                                           |
| Typecheck, build, ESLint                      | PASS                                                 |
| Changed-file Prettier and whitespace          | PASS                                                 |
| PostgreSQL HTTP suite                         | 4 SKIPPED, 1 skipped suite; zero executed            |

The earlier focused HTTP run passed 13 cases before the three additional adapter
boundary cases were added; the final full run includes all 16. PostgreSQL runtime
credentials/opt-in are unavailable in this agent session. Real database behavior
is **NOT EXECUTED**, not PASS; no independent hosted CI evidence is claimed.
No source files from existing modules, workflow, registration or migration were
modified. All seven task files are new and uncommitted.

PostgreSQL requires
`KNOWLEDGE_TEST_ALLOW_SCHEMA=true`, `CITATION_TEST_DB_USER=qaryati_test_user`
and securely supplied `CITATION_TEST_DB_PASSWORD`:

```powershell
npm.cmd run test:integration -- --runTestsByPath test/knowledge-read-http.integration.ts --verbose
```

Skipped suites are not executed evidence. No CI workflow was modified.

## Historical restored-WIP review and bounded evidence

The seven files were preserved from restored stash
`4c947d25ea6293d6ae4161495d765b57d72dbeda`; no stash was applied or modified
during this review. Initial structure correctly reused KnowledgeReader, native
factories, the real current-pointer relation and the existing Nest conventions.
Confirmed corrections stayed inside those files:

- Awaited retrieval could outlive its original eligibility without a recheck.
  The adapter now requires original-decision revalidation before selection and
  response release; unit and PostgreSQL regressions cover classification,
  lifecycle and rights invalidation during retrieval.
- A false eligibility entry followed by a duplicate true entry could evade the
  old duplicate check. A separate seen set now rejects contradictory duplicates
  before any protected record lookup.
- Ineligible detail records now share the concealed missing outcome. Error
  responses receive no-store through the existing sanitized filter behavior.
- NUL identities now fail at the transport boundary as 400 rather than reaching
  a PostgreSQL text-encoding failure. No UUID-only or new business-ID rule is
  imposed.

| Requirement | Bounded implementation / remaining authority                                                                                                                                                                                                                                                                                                   |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D09         | Real AuthenticationService/Guard and trusted request registry; synthetic exact-token session store only in tests. Read scope must come from the injected trusted provider; no production permission mapping invented.                                                                                                                          |
| D15         | Eligible identity relation restricts Village, exact pointer/revision and fields before statement selection. Original eligibility is rechecked before response release; hidden records do not contribute totals, cursors or hasMore. One joined protected SELECT gives a coherent page/detail snapshot; final authority SQL sees fresh commits. |
| U02         | All three projected fields require the provider's affirmative complete-projection eligibility. Unknown/private fixture records are excluded; no public field classification is approved by this implementation.                                                                                                                                |
| U04         | Source-use/disclosure eligibility is an independent provider prerequisite, not inferred from Citation, Verification, authentication or current meaning. Test decisions are synthetic; operational rights/provider remain blocked.                                                                                                              |
| Lifecycle   | Actual merged Retirement records are exercised by the test-only authority. Production lifecycle authority and accepted freshness/consistency composition are still required. No cross-module infrastructure implementation was duplicated.                                                                                                     |

Final agent-executed checks on the baseline plus this uncommitted working tree:

| Check                                                                    | Actual result                                                   |
| ------------------------------------------------------------------------ | --------------------------------------------------------------- |
| Focused HTTP/adapter Jest                                                | 25/25 PASS, one suite                                           |
| Full Jest                                                                | 1936/1936 PASS, 54 suites; zero failures/skips; 37.13 seconds   |
| Typecheck, build, ESLint                                                 | PASS                                                            |
| Changed-file Prettier, whitespace including untracked files, local links | PASS                                                            |
| Real PostgreSQL HTTP suite (operator-executed local working tree)        | 10/10 PASS, 1/1 suite; zero failures/skips; 8.846 seconds total |

PostgreSQL tests now cover actual pointer-versus-history selection, Village
association, filtering/pagination, missing pointer, real retired records,
classification/rights concealment, provider unavailability, denial before
protected queries and three post-retrieval eligibility-loss cases. The operator subsequently executed all ten on real isolated PostgreSQL:
**10/10 PASS, 1/1 suite PASS, zero failures and skips**, suite time **8.466
seconds**, total time **8.846 seconds**. Classification, rights and lifecycle
loss during actual retrieval all passed. This is operator-reported local
working-tree evidence, not an agent database rerun or independent exact-head
hosted CI. No execution-time content fingerprint was supplied. Implementation
and tests remain unchanged during CI/evidence finalization.

The initial operator invocation used `CITATION_TEST_ALLOW_SCHEMA` instead of
`KNOWLEDGE_TEST_ALLOW_SCHEMA` and skipped all ten cases. Preserve that as
historical skipped discovery, superseded by the corrected successful invocation;
it was not a failed or passing database execution. Earlier agent skips likewise
remain historical. All four original stashes and recovery branches remain
intact. No hosted CI success for this slice is claimed.

### Historical ten-case CI inventory and acceptance

The actual main baseline requires SEC-02 **122**, Reservation **54**, Initial
Admission **16** and separate Village Read **7**, totaling **199**. This local
workflow extension adds a separate Knowledge Read HTTP invocation/report inside
the existing restricted isolated PostgreSQL job; no job is renamed or duplicated.
It explicitly opts in with `KNOWLEDGE_TEST_ALLOW_SCHEMA=true` and reuses the
existing loopback `qaryati_src02_test`, restricted role and masked credentials.

The actual Jest process exit status is captured separately. Existing strict
report/suite functions are reused unchanged and require one exact expected suite,
all ten exact regression titles once and passing, zero failures/skips/pending/todo,
and the verified checkout SHA. Missing/empty/malformed reports fail closed.
All SEC-02, Reservation, Initial Admission, Village Read, quality and general
integration jobs/titles are preserved, as are PostgreSQL 18 isolation, privilege
checks, credential masking and container cleanup on failure.

| Dedicated target    | Required cases |
| ------------------- | -------------- |
| SEC-02              | 122            |
| Reservation         | 54             |
| Initial Admission   | 16             |
| Village Read        | 7              |
| Knowledge Read HTTP | 10             |
| Standalone total    | **209**        |

Conditional future reconciliation with #131, corrected #135 and #138 would be
**294** dedicated cases (their conditional 284 plus these 10), subject to actual
merged suite/title recounting. None of those unmerged branches is imported.
Targets and synthetic verifier success are not executed hosted PostgreSQL results.
The default general integration profile may still skip the opt-in suite; only
the dedicated strict gate can supply its mandatory independent evidence.

Local workflow verification: YAML parsing, **9 Bash scripts**, **2 embedded
JavaScript scripts**, **one valid fixture + 50 rejection fixtures PASS**.
Rejections include missing/invalid reports, old/wrong counts, wrong suite/path,
all ten individually missing or duplicated titles, skipped/failed/pending/todo
assertions, nonzero Jest exit status and SHA mismatch. Existing verifier
functions, eight original suite gates and all other jobs/security settings were
compared against HEAD and preserved.

### Consolidated operator PostgreSQL command

Use the existing isolated database and restricted role only. The helper fixes
loopback host, port 5432 and `qaryati_src02_test`, validates the role name, and
creates/drops only its generated owned schema; no database or grant provisioning.
The suite checks elevated-role/public-schema privileges. Run in the existing
terminal; passwords are neither displayed nor persisted:

```powershell
$securePassword = Read-Host 'Password for local qaryati_test_user' -AsSecureString
$testCredential = [pscredential]::new('qaryati_test_user', $securePassword)
try {
  $env:KNOWLEDGE_TEST_ALLOW_SCHEMA = 'true'
  $env:CITATION_TEST_DB_USER = 'qaryati_test_user'
  $env:CITATION_TEST_DB_PASSWORD = $testCredential.GetNetworkCredential().Password
  npm.cmd run test:integration -- --runTestsByPath test/knowledge-read-http.integration.ts --verbose
} finally {
  Remove-Item Env:CITATION_TEST_DB_PASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:CITATION_TEST_DB_USER -ErrorAction SilentlyContinue
  Remove-Item Env:KNOWLEDGE_TEST_ALLOW_SCHEMA -ErrorAction SilentlyContinue
  $testCredential = $null
  $securePassword = $null
}
```

Local review and operator-reported isolated PostgreSQL verification are complete.
Publication acceptance still requires independent exact-head hosted CI. Runtime/public readiness additionally
needs Member 1's trusted scope/disclosure composition, authorized U02/U04
decisions, lifecycle consistency agreement and explicit database/module rollout.
The Lead's bounded Material Revision decisions do not approve this read DTO or
grant public disclosure. Issue #28 remains open. No source from another member,
runtime registration, migration, grant, write endpoint or Source CRUD was added.

## References

- [REST contract](../architecture/api/REST_API_CONTRACT.md)
- [Knowledge reader](../../src/modules/knowledge/application/knowledge-reader.ts)
- [Read ports](../../src/modules/knowledge/application/knowledge-read.ports.ts)
- [Village HTTP pattern](../../src/modules/village/interface/http/village-read.controller.ts)

## Historical CI finalization scope

This follow-up changes only the CI workflow and this evidence document. The
three implementation files, unit/integration tests and shared HTTP fixture
remain byte-identical to the previously reviewed local version associated with
the operator result. Exactly eight task paths are present: seven new files and
the modified workflow. Routes remain **UNREGISTERED / SYNTHETIC-ONLY**. No
production activation, migrations, rights, grants, stash or branch changes.

Fresh CI-finalization checks: focused Jest **25/25 PASS**, full Jest
**1936/1936 PASS across 54 suites** (37.13 seconds, zero failures/skips),
typecheck, build, ESLint, changed-file Prettier, tracked/untracked whitespace
and local documentation links PASS. No database suite was rerun by the agent;
the successful 10/10 PostgreSQL result above is operator-executed evidence.

## Historical PR #144 authorization freshness correction

Ahmad's [review](https://github.com/Qaryati-Team/Qaryati/pull/144#pullrequestreview-6138083662)
identified that REPEATABLE READ hid a separately committed revocation from the
final authority recheck. The correction uses READ COMMITTED on the same read-only
transaction and manager. All protected page/detail fields, Village association
and explicit current revision are materialized by one joined SELECT, eliminating
per-item database reads that could otherwise mix content snapshots. KnowledgeReader
projects only these captured rows. Initial and final checks retain the exact
original request, scope and decision; no replacement authority or locks are added.

The trusted provider must revalidate original bindings and versions in a coherent
SQL statement. A revocation committed before that final statement starts is
visible. This does not serialize revocations committed after the final check starts
against response delivery. Production disclosure/lifecycle/rights providers and
runtime activation remain unresolved; synthetic authority is not operational approval.

Three new PostgreSQL cases cover separately committed revocation before collection
and detail disclosure, and coherent page data despite concurrent pointer updates.
The revocation cases first force the old REPEATABLE READ isolation as a negative
control (stale acceptance), then require READ COMMITTED denial without items,
detail or pagination metadata. Two independent backend PIDs, explicit commit-before-
resume barriers, bounded waits and finally cleanup enforce ordering without sleeps.
Authority state is PostgreSQL-backed; the provider remains a test fixture.

Agent checks at that historical checkpoint: focused Jest **26/26 PASS**; full Jest **1937/1937 PASS**,
**54 suites**, zero failures/skips; typecheck, build and ESLint PASS.
The initial agent discovery of the corrected suite reported **13 SKIPPED, zero
executed** because credentials/opt-in were unavailable. That historical discovery
is now superseded by operator-reported isolated PostgreSQL execution:
**13/13 PASS, 1/1 suite PASS, zero failures or skips**, suite duration **7.807
seconds**, total duration **8.148 seconds**. All three concurrent regressions
passed, including the old REPEATABLE READ negative controls and corrected
collection/detail denial, plus coherent captured content during pointer changes.
This is operator-executed local working-tree evidence, not an agent database
rerun or independent hosted CI. No execution-time file fingerprint was supplied;
implementation and test files are unchanged during this evidence-only update.

The strict gate now requires all **13 exact titles once**, one passing suite,
zero failures/skips/pending/todo, successful Jest exit and matching checkout SHA.
Existing gates remain SEC-02 **122**, Reservation **54**, Initial Admission **16**
and Village Read **7**. Standalone dedicated target: **212** (199 + 13).
YAML, 9 Bash scripts, 2 embedded JavaScript scripts and verifier fixtures
(**1 positive / 56 negative**) PASS; prior verifier functions, other jobs and
isolation/security provisioning are unchanged. Independent hosted execution is
pending. No new endpoint, registration, migration, rights, lock protocol or
unmerged dependency is introduced. Local bounded publication review is complete;
independent hosted verification remains pending. Earlier skipped discovery and
ten-case operator results are historical, not evidence for the corrected suite.

## Post-#131/#135/#138 synchronization checkpoint - December 2, 2026

This records evidence captured during review of the resolved synchronized tree,
not a continuously updated live PR status. Human merge HEAD:
**0a86c13f771d85d3a6762139436c468e6385ed86**, with parents
**dc273e1bccea29c1ef8eadf91b15b004e43404fc** and main
**239b55014bf5f3c7acb052a934dabd16881ed678**. Main is an ancestor; initial
working tree was clean, 37 commits ahead of the published remote branch with
zero behind. [Ahmad's current-main request](https://github.com/Qaryati-Team/Qaryati/pull/144#issuecomment-7339200296)
requires preserving the freshness correction and validating the integrated tree.
No human approval is inferred from this engineering checkpoint.

### Historical verified hosted evidence

Tested head **dc273e1bccea29c1ef8eadf91b15b004e43404fc**:
[Backend run 46729070366](https://github.com/Qaryati-Team/Qaryati/actions/runs/46729070366)
and [Village run 46729070395](https://github.com/Qaryati-Team/Qaryati/actions/runs/46729070395).
Both run metadata records independently confirm completed/successful for that
head. Recorded hosted results: **4/4 successful jobs**, **1937/1937 Jest across
54 suites**, **212/212 dedicated PostgreSQL**, including **13/13 Knowledge Read**.
Dedicated jobs verify exact PR head; quality uses the associated merge tree.
These results do not validate the later synchronized tree or future commits.

### Preserved contracts and combined inventory

Read adapter and unit/PostgreSQL tests are byte-identical to the tested published
head. READ COMMITTED uses the same read-only manager, one coherent joined
collection/detail SELECT and the original authority decision/request/target/scope.
The final original-decision recheck sees revocations committed before its SQL
statement begins. No item, detail or cursor is released on final denial.
Independent backend connections, deterministic commit-before-resume barriers,
REPEATABLE READ negative controls and captured-page pointer-change coverage
remain intact. No new lock, independent transaction or replacement authority.
Revocations committed after the final statement starts remain outside this
bounded guarantee. Operational disclosure/lifecycle/rights composition remains
separate from synthetic provider behavior.

Merged #131/#135/#138 Source, Audit, Writer and Member 2 Population History
implementations match main. No unmerged #145 code or workflow was imported.
All existing suite paths and required titles are preserved. The automatic merge
left one stale evidence-summary total (212); the only workflow correction changes
that displayed total to **297**, matching the already correct enforced gates.
No verifier function, test requirement, provisioning or job was weakened.

| Dedicated gate                                    | Cases   |
| ------------------------------------------------- | ------- |
| SEC-02: 17 + 34 + 22 + 5 + 34 + 10 + 27 + 20 + 38 | 207     |
| Reservation                                       | 54      |
| Initial Admission                                 | 16      |
| Village Read                                      | 7       |
| Knowledge Read HTTP                               | 13      |
| **Dedicated total**                               | **297** |

All source discovery counts and required titles, including every Knowledge Read
title exactly once, were checked. Exact-head checks, process exit/report status,
zero failures/skips/pending/todo, restricted roles, loopback-only disposable
schemas, secret masking and cleanup remain intact.

### Validation captured for this synchronized tree

- Full Jest: **2107/2107 PASS across 58 suites**, zero failures/skips,
  **50.568 seconds**.
- Typecheck, build and ESLint: **PASS**.
- Workflow YAML, **9 Bash scripts / 2 embedded JavaScript blocks: PASS**.
- Strict verifier: **1 positive / 48 negative fixtures PASS**, including both
  parent inventories, required/missing/duplicate titles, wrong counts/suites,
  report/process failures, skipped/pending/todo cases and SHA mismatch.
- Focused PostgreSQL discovery: **13 SKIPPED**, one skipped suite,
  **zero executed**, **13.825 seconds**; approved credentials/opt-in unavailable.
  Real database execution of this synchronized tree was **NOT EXECUTED** here.
  Historical operator and hosted results are not a database rerun of this tree.

The existing operator command above is unchanged: KNOWLEDGE_TEST_ALLOW_SCHEMA=true,
CITATION_TEST_DB_USER=qaryati_test_user and securely supplied
CITATION_TEST_DB_PASSWORD; helper fixes 127.0.0.1:5432/qaryati_src02_test and
creates only validated owned schemas. Do not substitute the Citation opt-in.

This committed document records the implementation checkpoint. Subsequent exact
published-head hosted results are recorded in the PR description and GitHub
Actions, without recursive document edits to chase its own SHA. Hosted results
for that resulting head and human approval must be assessed separately; no future
results or approval are asserted here. Routes remain **UNREGISTERED /
SYNTHETIC-ONLY**. No operational authority, runtime registration, migration,
grant, public disclosure or Issue #28 closure. Four stashes remain preserved.
