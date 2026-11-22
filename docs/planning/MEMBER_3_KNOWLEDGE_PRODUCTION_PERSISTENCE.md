# Member 3 — Unregistered Production Knowledge Storage Infrastructure

## Scope and status

Parent [#28](https://github.com/Qaryati-Team/Qaryati/issues/28); related [#72](https://github.com/Qaryati-Team/Qaryati/issues/72). Branch: `feature/member3-knowledge-production-persistence`. Inspected HEAD and live remote main: `938f32c02a0de3698ca5939c70f081c4fcc7bc8e`.

The user approved eight files delivering actual application-port/infrastructure code, an additive migration, and tests of those production artifacts. [E17-A2](PHASE_4_STANDING_FEATURE_IMPLEMENTATION_POLICY_E17.md) permits synthetic development. No endpoint, Nest provider/module registration, business handler, public reader or central database configuration change is included. This is usable storage infrastructure, **not an authorized Knowledge admission service** and not a production deployment authorization.

The repository and migration are deliberately absent from the runtime graph and central migration list. Future use in business operations requires trusted exact authorization and actor resolution, D16 admission and applicable initial evidence, Village/shared-claim scope checks and mandatory Knowledge Audit in the same physical transaction. The repository performs none of those business decisions and cannot substitute for them. An FK to a principal proves existence, not authority.

## Inspected dependencies and decisions

All reviewed PRs were **OPEN / NOT MERGED**. Their code is not copied or imported:

| PR                                                     | Exact reviewed head                        | Limit                                                  |
| ------------------------------------------------------ | ------------------------------------------ | ------------------------------------------------------ |
| [#67](https://github.com/Qaryati-Team/Qaryati/pull/67) | `adc01b924a1f0d4591de376c077b01c4597e39cd` | Separate protected Knowledge read core                 |
| [#75](https://github.com/Qaryati-Team/Qaryati/pull/75) | `fd3e40858f22585875b0b962d5fe96dfa2a7c4a8` | VillageCreated Audit, not Knowledge Audit              |
| [#76](https://github.com/Qaryati-Team/Qaryati/pull/76) | `31ecf2c358430c298cd411a90772a941edd88756` | Protected Source persistence                           |
| [#77](https://github.com/Qaryati-Team/Qaryati/pull/77) | `1bf5869b54b1bc34ccd922604791ba6799c98c45` | Citation foundation, not real Knowledge target storage |
| [#78](https://github.com/Qaryati-Team/Qaryati/pull/78) | `93c67b5acc6ac5c0402839723a8a8c0c36e0816a` | Assessment domain candidate                            |
| [#79](https://github.com/Qaryati-Team/Qaryati/pull/79) | `1f36751d298ae5325176a8c7fd84788676388cb7` | Integration readiness proposals                        |
| [#80](https://github.com/Qaryati-Team/Qaryati/pull/80) | `24808d3bbf9f6f3cb14d62e1add44f8a52606475` | Test-only foundation, not the implementation used here |

| Decision                                                                                                  | Status                                             | Scope                                                                                                                                        |
| --------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Immutable historical meaning, trusted attribution, D10/D16 admission, D11 atomic accountability           | ACCEPTED policies                                  | Preserve historical meaning; structural values are not adequate evidence or authorization                                                    |
| PostgreSQL/TypeORM and application-owned transaction direction                                            | ACCEPTED technical direction                       | [ADR-002](../architecture/adr/ADR-002-PERSISTENCE-AND-TRANSACTIONS.md); TypeORM stays behind framework-independent ports                     |
| New physical tables, composite key, nonempty insert association set, initial author/editor representation | PROPOSED                                           | Explicit submitting design; not acceptance by Members 1/2/4 or final ERD                                                                     |
| Revision numbering/allocation and current/evidence heads                                                  | PROPOSED integration; deliberately not implemented | Supplied positive safe revision numbers are stored unchanged. Gaps/out-of-order storage are not prevented or endorsed as a business workflow |
| Shared Village association/editing and relevance                                                          | PROPOSED                                           | Many-to-many storage supports explicit links only. No implicit association editing or cross-Village authority                                |
| Knowledge write use cases                                                                                 | BLOCKED for integration                            | Need actual admission/evidence, exact scoped authorization and required Knowledge Audit; infrastructure may be independently reviewed        |
| Concrete public classifications, source rights, operational grants                                        | UNKNOWN where not evidenced                        | No disclosure projection, source publication, credentials or privileges created                                                              |

## Actual storage and transaction boundaries

Before coding, the actual merged migrations were inspected: IdentityAccess1794740000000 defines `iam_principal.id uuid`; VillagePersistence1794750000000 defines `village.id text`; VillageNameRoleIntegrity1794760000000 follows it. These are the real parent types, not fixture assumptions. Proposed KnowledgeStorage1795160000000 follows these prerequisites in explicit test composition only. Its timestamp does not resolve ordering with any future Source/Audit changes.

The production migration creates:

- `knowledge_claim`: opaque nonblank text ID and immutable UUID author FK to the actual principal table, ON DELETE RESTRICT.
- `knowledge_revision`: primary key `(claim_id, meaning_revision)`, positive safe-integer bigint, immutable statement, UUID editor FK, nonblank reason and database-generated timestamp. The composite key is suitable for a future actual typed citation FK without a generic target registry or duplicate revision identity.
- `knowledge_claim_village`: composite primary key and actual claim/Village FKs, ON DELETE RESTRICT, with Village-first lookup index. Its relational shape is not a shared-edit policy.

UPDATE/DELETE/TRUNCATE triggers protect all three tables. This slice withholds association maintenance and exceptional deletion; it does not approve indefinite retention. PostgreSQL owners can alter/drop database objects; no protection against a privileged owner is claimed. Real FK constraints, not EntitySchema synchronization, establish referential integrity. EntitySchemas map these tables; sensitive statement/author/editor/reason columns are select:false, which is defense in depth and **not authorization or an approved public allowlist**.

The framework-independent KnowledgePersistence port offers insertClaim and insertRevision storage primitives only. insertClaim requires a nonempty explicit VillageId set and stores its supplied revision/editor as initial provenance. insertRevision adds a supplied exact revision without updating the claim or associations. Both capture own data fields once, validate retained values using existing Knowledge/Village factories, and reject extra authority flags, malformed records and duplicate Village inputs. No Domain class is modified.

The infrastructure-only manager bridge is satisfied by existing IdentityUnitOfWork: accept only an active supplied TransactionContext, use its EntityManager, and poison the whole unit on every repository failure, including validation errors caught by callers. No global repository, upsert, retry, number allocation, commit or independent transaction is introduced. A unique collision maps to a bounded conflict; other storage failures conceal database details. Repository success is provisional until its owner's transaction commits.

This is **not compare-and-append against a current meaning head**. Concurrency here means two attempts to store the same exact revision cannot both commit. Future current-head CAS, contiguous allocation, idempotency/replay and initial evidence semantics require separate decisions. A stored row is not evidence of D16 admission. The disconnected primitive is not safe to expose directly to client commands.

## Migration safety

up/down require an active transaction. up is additive and refuses existing conflicting objects rather than silently accepting schema drift. Normal TypeORM migration replay consults its migration ledger and executes nothing after the migration is applied. down takes ACCESS EXCLUSIVE locks on all three tables and refuses to remove any populated Knowledge storage. Empty rollback drops dependent associations/revisions before identity and the guard function. No CASCADE is used by the production down migration; future referencing FKs also block unsafe removal.

The migration and KNOWLEDGE_ENTITIES remain unregistered in [central database options](../../src/database/database-options.ts). synchronize=false and migrationsRun=false remain unchanged. No migration is executed against production or shared data. Integration tests opt in explicitly and exercise the actual migration/EntitySchemas/repository plus actual merged parent migrations in disposable schemas.

## Validation and safe PostgreSQL execution

Unit tests cover supplied-number preservation, snapshots, hostile accessors/Proxies, forged values, active/foreign transaction requirements, poisoning, missing runtime registration and database opt-in guards. PostgreSQL tests use genuine parent FKs, nonblank/safe-integer CHECKs, composite referencing FKs, immutable history, duplicate identity/revision, two independent concurrent connections, parent scope integrity, complete rollback, failed commit checks, migration replay, empty down/up and refusal to remove populated storage. They do not claim actual Knowledge authorization/admission/Audit integration.

Only `127.0.0.1:5432/qaryati_src02_test`, role `qaryati_test_user`, is permitted by test configuration. Explicit KNOWLEDGE_TEST_ALLOW_SCHEMA=true plus CITATION_TEST_DB_USER/CITATION_TEST_DB_PASSWORD are required. Missing opt-in/credentials skips without connecting; an unsupported configured role fails before connection. Database options are fixed, logging=false, synchronize=false and migrationsRun=false. No .env or generic DB_NAME fallback is used.

Each test owns `knowledge_prod_test_` plus 32 hex characters, validates its cleanup identifier and drops only that disposable schema. The connection's search_path and entity schema point there, and actual parent migrations run there. Test-only schema cleanup uses CASCADE inside that owned schema; this is distinct from the conservative production migration down. Failed setup still releases initialized connections and attempts cleanup of its created schema.

Run from the repository root in the existing PowerShell session, entering the secret locally:

```powershell
$env:KNOWLEDGE_TEST_ALLOW_SCHEMA = 'true'
$env:CITATION_TEST_DB_USER = 'qaryati_test_user'
$knowledgeSecret = Read-Host 'Local test database password' -AsSecureString
$knowledgeCredential = [System.Net.NetworkCredential]::new('', $knowledgeSecret)
try {
  $env:CITATION_TEST_DB_PASSWORD = $knowledgeCredential.Password
  npm.cmd run test:integration -- --runTestsByPath test/knowledge-production-persistence.integration.ts
} finally {
  Remove-Item Env:CITATION_TEST_DB_PASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:CITATION_TEST_DB_USER -ErrorAction SilentlyContinue
  Remove-Item Env:KNOWLEDGE_TEST_ALLOW_SCHEMA -ErrorAction SilentlyContinue
  $knowledgeCredential = $null
  $knowledgeSecret = $null
}
```

No secret is printed or written to a file/command literal. The driver necessarily receives a transient environment password. Local test privileges need schema creation in this authorized database only. Report actual PASS/FAIL/SKIPPED separately; without credentials PostgreSQL execution is NOT EXECUTED, regardless of passing unit tests. Checkpoint results accompany this document rather than inventing executed evidence here.

## Remaining integration prerequisites

Member 1: trusted Knowledge authorization, actor mapping, commit-consistent revocation and approved disclosure. Members 2/3: actual Village association/shared-change scope and revision/head rules. Member 3: admission/materiality and exact initial source/citation evidence. Member 4: real Knowledge actions and typed Audit targets, trusted time/granularity and same-unit failure handling. These must be addressed before business callers or runtime providers are registered. Real rights/classification and operational controls remain independently required.

References: [adopted D04/D10/D11/D13/D15/D16](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md), [HIS application proposals](MEMBER_3_HIS01_APPLICATION_CONTRACT_REVIEW.md), [ERD proposal](../architecture/DATABASE_ERD_AND_DATA_INTEGRITY.md) and [F02–F05 refinement](../architecture/M3_CONTRACT_INTEGRITY_REFINEMENT.md). No API, final schema approval, historical category, publication right or other member's acceptance is invented.

Stop at the user-required local review checkpoint. No commit, push or PR is performed in this step.
