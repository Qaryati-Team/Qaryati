# Member 3 — Test-only Knowledge Revision Persistence Foundation

## Scope and authority

Parent [#28](https://github.com/Qaryati-Team/Qaryati/issues/28); related [#72](https://github.com/Qaryati-Team/Qaryati/issues/72). Baseline: `938f32c02a0de3698ca5939c70f081c4fcc7bc8e`; branch: `feature/member3-knowledge-revision-persistence`.

The user explicitly approved this limited test-only foundation. Effective [E17-A2](PHASE_4_STANDING_FEATURE_IMPLEMENTATION_POLICY_E17.md) permits synthetic development. This is not production persistence, admission, technical-contract acceptance or a publication/permission decision. No production entity, migration, controller, API, source or grant is added. All new fixture behavior is **PROPOSED**.

Reviewed open dependencies remain **OPEN / NOT MERGED** at inspection:

| PR                                                     | Exact reviewed head                        | Dependency limit                                                                                                                                                                                                               |
| ------------------------------------------------------ | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [#67](https://github.com/Qaryati-Team/Qaryati/pull/67) | `adc01b924a1f0d4591de376c077b01c4597e39cd` | Knowledge protected reads; no copied implementation                                                                                                                                                                            |
| [#75](https://github.com/Qaryati-Team/Qaryati/pull/75) | `fd3e40858f22585875b0b962d5fe96dfa2a7c4a8` | VillageCreated Audit only; not Knowledge Audit                                                                                                                                                                                 |
| [#76](https://github.com/Qaryati-Team/Qaryati/pull/76) | `31ecf2c358430c298cd411a90772a941edd88756` | Protected Sources, not admission                                                                                                                                                                                               |
| [#77](https://github.com/Qaryati-Team/Qaryati/pull/77) | `1bf5869b54b1bc34ccd922604791ba6799c98c45` | Citation foundation; no copied tables, ports or evidence implementation                                                                                                                                                        |
| [#78](https://github.com/Qaryati-Team/Qaryati/pull/78) | `93c67b5acc6ac5c0402839723a8a8c0c36e0816a` | Assessment candidate; needs trusted editor history                                                                                                                                                                             |
| [#79](https://github.com/Qaryati-Team/Qaryati/pull/79) | `1f36751d298ae5325176a8c7fd84788676388cb7` | [Pinned integration readiness](https://github.com/Qaryati-Team/Qaryati/blob/1f36751d298ae5325176a8c7fd84788676388cb7/docs/planning/MEMBER_3_INTEGRATION_READINESS.md); proposals are not accepted by documentation publication |

## Fixture design and boundaries

Only the existing KnowledgeClaimId, KnowledgeStatement and KnowledgeRevision values are consumed. No domain contracts are modified. TypeORM and SQL exist solely in `test/support/knowledge-revision-postgres.ts`, with no production exports or application configuration registration.

**PROPOSED fixture semantics:** one stable claim has immutable `(claim_id, meaning_revision)` rows, beginning at 1 and advancing by exactly one. A claim head has a deferred composite FK to the exact revision. Deferred consistency constraints require a contiguous stream, at least one Village association and an audit row for every revision at commit. A separate referencing fixture demonstrates actual composite FK behavior; it is not a citation subsystem or production target registry.

Claim author identity is immutable. Each revision stores its editor, reason and database-generated timestamp, retaining original and all later editors rather than only last-editor attribution. Revision, association, reference and audit rows reject UPDATE/DELETE/TRUNCATE. Claim deletion/truncation and identity/author changes are rejected; head transitions permit only one increment. This prototype does not decide retention exceptions or future association maintenance.

Shared claims require exactly the stored Village set and synthetic authority for every associated Village before appending. This is an intentionally bounded fixture rule, **not accepted K02 semantics**. Associations cannot be silently removed during an append. The fixture read is internal protected reconstruction for tests, not PR #67's application service or a public projection; reads require a factory-minted synthetic actor, explicit authorization and an actual requested Village association. Reads expose no source, evidence, assessment or Audit payload.

One explicit transaction covers target/head CAS, revision, initial associations and mandatory typed revision Audit. Required synthetic authorization and admission doubles run before writes and again before commit. Any append/read failure marks the fixture unit rollback-only even if caught. Audit uses the supplied QueryRunner and real typed revision FK; thrown errors are concealed behind bounded fixture errors. No success is returned by transaction() before commit. An intermediate append result is provisional.

No default authorization, admission or Audit is supplied to writes. Test cases deliberately supply synthetic doubles; these do not establish actual D10/D16 adequacy, lawful rights, principal provenance or operational authority. The fixture actor WeakSet prevents plain-object substitution only; it is not a replacement for Identity authentication. Passing direct SQL tests proves constraints, not a production authorization system. No automatic retry, replay equivalence, taxonomy, evidence-head ownership, source reassertion or publication rule is selected.

## Contract disposition and remaining coordination

| Concern                                            | Status                                                                         | Required coordination                                                                                                                          |
| -------------------------------------------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| D04/D10/D11/D13/D16 and D09/D15 safeguards         | ACCEPTED policies                                                              | Preserve source/use separation, traceable important-history admission, trusted attribution, atomic Audit and safe disclosure                   |
| Exact composite physical key and fixture numbering | PROPOSED                                                                       | Member 3 records real revision mapping; Members 2/4 coordinate future typed references and assessment snapshots                                |
| Shared Village scope/association edits             | PROPOSED; production integration BLOCKED                                       | Members 2/3 define shared meaning, affected Village scope and relationship consistency                                                         |
| Admission/materiality and initial exact evidence   | ACCEPTED policy, PROPOSED integration; production writes BLOCKED               | Member 3 must supply genuine trusted adequacy/materiality and same-unit initial evidence; structural statement/source validity is insufficient |
| Knowledge authorization and disclosure adapters    | PROPOSED; real public classifications UNKNOWN                                  | Member 1 supplies exact existing operation/scope, trusted principal/actor, revocation checks and approved field eligibility; no client flags   |
| Mandatory Knowledge Audit                          | ACCEPTED atomicity, PROPOSED action/target contract; production writes BLOCKED | Member 4 and Member 1 agree typed revision targets, actor/time mapping and same-unit failure propagation                                       |
| Authorship/material editors                        | PROPOSED persistence representation                                            | Members 3/4 agree full provenance and assessment consumption; no automatic verification inheritance                                            |
| Production schema/migrations                       | PROPOSED; absent here                                                          | Agree real Village/principal/revision/source FK graph and migration order first. Test-only tables are never production parents                 |
| U01/U02/U04 evidence                               | UNKNOWN where not supplied                                                     | No operational grants, actual classifications, rights or real data are inferred from fixtures                                                  |

## PostgreSQL safety and local execution

The integration suite requires `KNOWLEDGE_TEST_ALLOW_SCHEMA=true`, `CITATION_TEST_DB_USER=qaryati_test_user` and `CITATION_TEST_DB_PASSWORD`. Missing opt-in or credentials skips the suite without connecting; an explicitly configured unsupported role is rejected. Connection is hard-coded to `127.0.0.1:5432/qaryati_src02_test`. Other DB environment variables are ignored. synchronize=false, migrationsRun=false and logging=false are enforced.

Every test creates a random `knowledge_test_` plus 32-hex schema. Queries use that transaction-local search path. Cleanup validates the owned schema identifier and drops only that created disposable schema. No migration runner, production connection or public-schema cleanup is used. The role must have CREATE permission for disposable schemas in this authorized database.

From the existing PowerShell session, enter the password locally and securely; do not paste it into chat:

```powershell
$env:KNOWLEDGE_TEST_ALLOW_SCHEMA = 'true'
$env:CITATION_TEST_DB_USER = 'qaryati_test_user'
$knowledgeSecret = Read-Host 'Local test database password' -AsSecureString
$knowledgeCredential = [System.Net.NetworkCredential]::new('', $knowledgeSecret)
try {
  $env:CITATION_TEST_DB_PASSWORD = $knowledgeCredential.Password
  npm.cmd run test:integration -- --runTestsByPath test/knowledge-revision-persistence.integration.ts
} finally {
  Remove-Item Env:CITATION_TEST_DB_PASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:CITATION_TEST_DB_USER -ErrorAction SilentlyContinue
  Remove-Item Env:KNOWLEDGE_TEST_ALLOW_SCHEMA -ErrorAction SilentlyContinue
  $knowledgeCredential = $null
  $knowledgeSecret = $null
}
```

The driver requires a transient process-environment password; no password is written to files, command literals or reports. Do not enable SQL/connection debugging with credentials. These instructions are not evidence of test execution.

## Validation and acceptance evidence

Focused unit tests exercise runtime command snapshots, forged values, invalid heads, safe-integer boundaries, accessors/Proxies and connection guards. Opt-in PostgreSQL tests exercise actual FKs, uniqueness, immutable history, author/editor provenance, shared scope, protected reads, missing dependencies, denied/unevaluable admission, revoked authority, post-insert Audit failure, swallowed failure, no-op Audit rejection and simultaneous independent-connection CAS.

Actual execution results are reported at the review checkpoint, separately as PASS/FAIL/SKIPPED/NOT EXECUTED. An unavailable credential means PostgreSQL cases are SKIPPED and actual database behavior remains NOT EXECUTED; unit success must not be substituted for it. Future integration must rerun against real owner tables/adapters after contract decisions; fixture success alone cannot establish production readiness.

References: [adopted domain policies](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md), [HIS application review](MEMBER_3_HIS01_APPLICATION_CONTRACT_REVIEW.md), [F02–F05 refinement](../architecture/M3_CONTRACT_INTEGRITY_REFINEMENT.md), [ERD proposal](../architecture/DATABASE_ERD_AND_DATA_INTEGRITY.md), [ADR-002](../architecture/adr/ADR-002-PERSISTENCE-AND-TRANSACTIONS.md).

This delivery stops at the user-required review checkpoint. No commit, push, merge or PR is authorized in this step.
