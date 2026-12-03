# Knowledge Citation HTTP boundary

Status: **UNREGISTERED / SYNTHETIC-ONLY**. The protected candidate endpoint is
`POST /api/v1/villages/:villageId/knowledge-claims/:claimId/citations`. It uses
the existing authenticated execution context and accepts the two independent
revision/evidence preconditions, an existing `citation.sourceRef` and a change
reason. Native opaque identities are not restricted to UUIDs. Inline Source
registration is unsupported.

Synchronized baseline: `0d525fe99f926f6002d7bc3c3dfa1af665d66612`. The
[Project Lead confirmed](https://github.com/Qaryati-Team/Qaryati/issues/28#issuecomment-7354848618)
that merged PR #151 satisfies the bounded Knowledge Citation Audit SourceId
correlation prerequisite; it does not establish this API's acceptance or U04
operational rights.

The minimal committed receipt contains `eventId`, the authoritative locked
`subjectRevision` and the persisted `evidenceVersion`. This is a deliberate
deviation from the proposed OpenAPI Citation receipt: no `recordedAt` or other
field is fabricated. The application validates the participant's revision and
event/head receipt before returning; the controller also validates the result.

Synthetic HTTP and SQL-double tests are not real PostgreSQL evidence. No
production Source-use authority, permission, migration or public projection is
introduced.

The isolated PostgreSQL suite has sixteen cases, including an independent
connection same-head race and a material revision/Citation race with an observed
PostgreSQL blocker PID. It uses actual migrations, Citation persistence and
Knowledge D11 Audit, with synthetic Source-use decisions. When credentials are
absent, discovery skips every case; a skipped run is not execution evidence.
Before synchronization, local discovery without database opt-in reported
**11 skipped, 0 passed**; the unit Jest run passed **2,226 tests across 64
suites**, including **43 focused tests**. On the synchronized baseline, local
Jest passed **2,229 tests across 64 suites**, and typecheck, build and ESLint
passed. Local PostgreSQL discovery reported **16 skipped, 0 passed** without
the database opt-in. The operator subsequently executed the real isolated
PostgreSQL suite against the synchronized working tree: **16 passed, 0 failed,
0 skipped, one suite passed, 10.058 seconds**. This is operator-reported local
evidence, not independently verified hosted CI or proof of a later commit.
The CI verifier requires all sixteen named cases and updates the SEC-02 target
from 215 to 231 and the dedicated target from 324 to 340; these are expected
targets, not hosted results. Independent exact-head hosted CI and human review
remain separate from the operator's local execution.
