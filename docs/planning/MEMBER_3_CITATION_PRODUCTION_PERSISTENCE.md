# Member 3 — Production Exact-Target Citation Persistence

## Scope and inspected baseline

Issue [#72](https://github.com/Qaryati-Team/Qaryati/issues/72), parent [#28](https://github.com/Qaryati-Team/Qaryati/issues/28); branch `feature/member3-citation-production-persistence`. Inspected clean HEAD/local and live remote main: `4b7b1f0fbd7f1749ce344b97cccafd74cd94cba3`. The user approved a bounded production infrastructure slice, explicitly withholding unconditional Knowledge revision-lock trigger approval.

Knowledge persistence/admission (#82/#83), Population persistence (#84), protected Sources (#76) and citation application foundation (#77) are merged and inspected locally. PR [#86](https://github.com/Qaryati-Team/Qaryati/pull/86) remains OPEN / NOT MERGED at `f56e4920668f2ac56f1d94851e59cfbafec82b9b`; [#87](https://github.com/Qaryati-Team/Qaryati/pull/87) remains OPEN / NOT MERGED at `fa71a5c276f380668b9d2643acc2c7d4225d7dfe`. Their changes are not imported or copied. In particular, this slice does not claim #86's hardened transaction finalization behavior is on main.

[E17-A2](PHASE_4_STANDING_FEATURE_IMPLEMENTATION_POLICY_E17.md) permits covered synthetic development, not actual grants, classifications or rights. No runtime provider registration, REST endpoint, public reader, migration auto-activation, source import or issue closure is included. This is real production EntitySchema/migration/repository code, not another test-only schema prototype.

## Accepted versus proposed contracts

| Concern                                                                        | Status and scope                                                                                                                                                                          |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D04/D10/D11/D13/D15/D16 and E13 append-only evidence direction                 | ACCEPTED policy/technical direction: exact assertion provenance, trusted attribution, atomic accountability and protected disclosure; evidence is not verification, rights or publication |
| Exact physical Knowledge target                                                | Existing merged `(claim_id, meaning_revision)` PK; Village association is an existing composite relation                                                                                  |
| Exact physical Population target                                               | Existing immutable `population_observation.id`; no numeric meaning revision exists                                                                                                        |
| New event/head tables, sequencing and storage-port shapes                      | PROPOSED technical design, not final F02/F05/ERD or another member's acceptance                                                                                                           |
| Knowledge still-current meaning serialization                                  | BLOCKED for application integration; no parent trigger or complete writer protocol is supplied                                                                                            |
| Population numeric revision mapping/application host                           | BLOCKED pending explicit review; no `meaningRevision=1` substitution                                                                                                                      |
| Operational policy/source-use, typed Citation Audit and participation adapters | BLOCKED for activation; mandatory injected boundaries, no production implementation/fallback here                                                                                         |
| U01 real authority, U02 fields and U04 rights                                  | UNKNOWN where actual evidence is absent; fixtures do not establish them                                                                                                                   |

## Production tables and dependencies

CitationEvidence1795340000000 is additive and unregistered. It requires the actual Identity/Village/Population, protected Source and Knowledge parent migrations. The central list currently contains IdentityAccess1794740000000 → VillagePersistence1794750000000 → VillageNameRoleIntegrity1794760000000 → AuditVillageCreated1794770000000 → PopulationObservationPersistence1794780000000. ProtectedSources1795110000000 and KnowledgeStorage1795160000000 are merged but opt-in/unregistered; tests explicitly compose them before this migration. No existing migration or parent module is modified.

- `knowledge_citation_event`: real composite FK to `knowledge_revision(claim_id, meaning_revision)`, composite FK to `knowledge_claim_village(claim_id, village_id)`, protected `information_source.id text` FK and trusted `iam_principal.id uuid` FK.
- `knowledge_citation_head`: one row per actual claim, with evidenceVersion independent of meaning revisions. Versions continue across exact revisions in this PROPOSED storage representation.
- `population_citation_event`: direct actual `population_observation.id text` FK, head FK, Source FK and principal FK. There is deliberately no numeric meaning-revision column.
- `population_citation_head`: one row per immutable observation. Its Village is derived from the actual observation and checked in scoped lookup; no duplicate unconstrained Village field is stored.

Events have an opaque type-local event PK, unique `(subject, evidence_version)`, positive safe-integer versions, protected locator/use context, reason and database-generated timestamp. Same-source use and conflicting sources remain distinct events. No source/locator equivalence key, truth score, overwrite or cross-type identity registry is introduced. Repeated event IDs and stale evidence heads conflict; no successful replay, automatic retry or idempotency guarantee is invented.

UPDATE/DELETE/TRUNCATE of event history are rejected. Head identity/deletion/truncation/reset are guarded, initial head must be zero, and updates advance exactly one. Deferred stream constraints require the head to equal both event count and maximum version; positive unique versions therefore cannot leave gaps. This is a relational integrity mechanism, not Audit or historical-adequacy proof. Privileged DB owners can alter objects; no protection against such owners or indefinite retention policy is claimed.

EntitySchemas map the actual production tables. Source/actor/reason/locator/context are select:false as defense in depth, not a public projection or authorization mechanism. The repository provides no source metadata/public read API and no descriptor fetch. A database Source FK proves existence, not permitted use or adequate origin.

## Transaction behavior and guarded persistence

TypeOrmCitationEvidenceRepository accepts the existing IdentityUnitOfWork-compatible manager/deny/register bridge and the caller's active opaque transaction. It never starts or commits a transaction. Returns are **provisional** until the outer unit commits; no operational coordinator is wired to treat them as committed receipts.

The repository first validates/captures retained own data fields, then requires trusted authorization/source-use and physical-participation boundaries before protected target lookup. The authorization boundary resolves the actor; actor/time/role/rights flags are not command inputs. Missing guard/Audit, false participation, denied source use and invalid targets fail closed. Real adapters must authenticate principal provenance and exact operation/type/Village/object scope and register final policy checks. Knowledge W is not automatically Source Attribution W.

For an authorized exact target, the repository locks the parent row, validates actual revision/association or immutable observation, and reads/creates the head under that lock. It checks the expected evidenceVersion, performs conditional UPDATE and inserts the event through the same manager. The typed Audit port is then called with the exact event and supplied transaction; failure poisons the entire unit even if caught. Required precommit rechecks do not register callbacks recursively. Duplicate/FK/constraint failures return bounded errors without SQL/source metadata. No upsert, hidden source creation or independent Audit transaction is used.

Actual Citation Audit is **not implemented** here. Existing Audit only supports VillageCreated and cannot be cast into these typed actions. Trusted composition must prove that policy, target/head/event and Audit adapters use one real active connection/manager, not merely pass identical-looking objects. No permissive/no-op production adapter is provided. Without these real boundaries, operational writes remain disabled and the application hosts stay unconnected.

## Knowledge revision-lock decision — BLOCKED for separate review

The merged Knowledge repository inserts supplied immutable revisions. It neither allocates a current head nor explicitly acquires a claim parent lock before revision insertion. It also does not promise contiguous numbering/current-meaning CAS. Citation's parent FOR UPDATE and PostgreSQL FK enforcement may interact with a revision writer's key-reference locks; that interaction must be tested rather than assumed to establish an accepted cross-module protocol.

No INSERT-lock trigger is installed and no Knowledge repository is changed. A trigger that adds parent lock acquisition could alter lock ordering when callers already hold policy, evidence, revision or association locks. Row-lock upgrades and multi-target orders need owner coordination and two-connection evidence; this slice does not claim deadlock freedom. Safer explicit owner-coordinated locking/guards remain an alternative, but are not implemented implicitly.

Consequently this repository guarantees **exact stored revision binding and evidence-head CAS**, not that a Knowledge revision remains the current meaning at commit. An explicit test preserves a citation on revision 7 after revision 8 exists. This is permitted low-level historical storage, not permission for the existing supplementation application to cite stale current meaning. That application must not be wired to this adapter until an agreed, tested current-meaning serialization mechanism exists.

A separate opt-in two-connection experiment holds the actual claim row and attempts an insert through the existing Knowledge repository using lock_timeout. It investigates existing FK/parent-lock interaction and confirms no new Knowledge trigger is installed. Its result is not evidence for every lock ordering, deadlock freedom, current-head correctness or a trigger acceptance. If PostgreSQL is skipped, the experiment is NOT EXECUTED and this decision stays BLOCKED.

## Population identity mapping limitation

Population persistence stores immutable independent observations; corrections are a deferred workflow. This adapter binds evidence directly to that exact immutable observation ID, preserving its actual Village association. The new storage port is separate from the existing numeric expectedRevision/EvidenceEvent/PopulationEvidenceHost contracts. No Domain or existing application contract is changed, and there is no fabricated revision 1 or implicit conversion. Member 2/3 coordination must decide future correction/meaning identity and mapping before application connection. D08 incomplete admission remains unchanged; later citations do not rewrite the original observation's source-state metadata.

## Migration and test safety

up/down require an explicit transaction. up creates only new tables/functions/triggers; there is no ALTER/trigger on parent modules. Replay is via the TypeORM migration ledger, not CREATE IF NOT EXISTS masking drift. down takes ACCESS EXCLUSIVE locks and refuses any populated head/event storage; empty down drops dependents first without production CASCADE. External references also prevent unsafe removal. No migration is registered centrally; synchronize=false and migrationsRun=false remain intact.

Integration uses actual production entities, repository and migration plus all real parent migrations. Parent test data is synthetic; no substitute Knowledge/Population target tables are created. Synthetic typed Audit tables reference the new actual production event tables and use the same manager; these demonstrate transaction mechanics, not Member 4's production Citation Audit. Tests cover typed FKs, versions, multiple/conflicting sources, immutability, two independent same-head writers, stale/duplicate conflicts, rollback/poisoning, source-policy revocation, protected fields and replay/down safety.

Only `127.0.0.1:5432/qaryati_src02_test`, role `qaryati_test_user`, is allowed. Explicit CITATION_TEST_ALLOW_SCHEMA=true, CITATION_TEST_DB_USER and CITATION_TEST_DB_PASSWORD are required. Missing opt-in/credentials skips without connecting; unsupported configured role fails. No .env or DB_NAME/host fallback exists. Logging=false; each test creates one owned `citation_prod_test_` plus 32 hex characters schema, pins search_path/entity schema, validates cleanup and drops only its created schema. Test cleanup CASCADE is confined to that schema, unlike conservative production migration down. Failed setup attempts cleanup and destroys initialized connections.

Run the suite from the existing PowerShell session without sharing the password:

```powershell
$env:CITATION_TEST_ALLOW_SCHEMA = 'true'
$env:CITATION_TEST_DB_USER = 'qaryati_test_user'
$citationSecret = Read-Host 'Local test database password' -AsSecureString
$citationCredential = [System.Net.NetworkCredential]::new('', $citationSecret)
try {
  $env:CITATION_TEST_DB_PASSWORD = $citationCredential.Password
  npm.cmd run test:integration -- --runTestsByPath test/citation-production-persistence.integration.ts
} finally {
  Remove-Item Env:CITATION_TEST_DB_PASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:CITATION_TEST_DB_USER -ErrorAction SilentlyContinue
  Remove-Item Env:CITATION_TEST_ALLOW_SCHEMA -ErrorAction SilentlyContinue
  $citationCredential = $null
  $citationSecret = $null
}
```

No credentials are written to files, command literals or reports. The driver receives a transient environment secret. Actual PASS/FAIL/SKIPPED outcomes are reported at the review checkpoint. PostgreSQL skipped means database constraints/concurrency/lock experiment execution are NOT EXECUTED, regardless of passing unit tests.

## Remaining acceptance

Before operational integration: record F02/head and Population mapping decisions; resolve Knowledge current-meaning locking; integrate real scoped authorization/source-use, final precommit timing and trusted typed Citation Audit with proven physical participation. Reinspect #86/#87 after any human merge. Initial Knowledge admission requires its separate D16 adequacy and same-unit initial evidence; existing supplementation coordinator must not be nested inside another independent unit.

Issue #72 remains incomplete until actual integrated adapters and PostgreSQL/security/CI acceptance evidence pass. Parent #28 additionally requires admitted Knowledge history, reviewed APIs and protected disclosure, actual applicable rights/classification evidence and remaining contract decisions. No operational grants, source rights, public fields, F05 endpoint or final ERD approval is invented.

References: [E17-A2](PHASE_4_STANDING_FEATURE_IMPLEMENTATION_POLICY_E17.md), [adopted policies](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md), [F02–F05](../architecture/M3_CONTRACT_INTEGRITY_REFINEMENT.md), [ADR-002](../architecture/adr/ADR-002-PERSISTENCE-AND-TRANSACTIONS.md), [Knowledge storage](MEMBER_3_KNOWLEDGE_PRODUCTION_PERSISTENCE.md), [Knowledge admission](MEMBER_3_KNOWLEDGE_ADMISSION.md), [readiness](MEMBER_3_INTEGRATION_READINESS.md). Historical snapshots in those documents are not current PR evidence.

Stop before commit/push/PR or activation, at the user-required review checkpoint.
