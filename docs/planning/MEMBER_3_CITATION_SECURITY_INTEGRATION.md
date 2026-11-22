# Member 3 — Citation Identity, Scoped Policy and Source-Use Integration

## Scope and verified baseline

Primary [#72](https://github.com/Qaryati-Team/Qaryati/issues/72), parent [#28](https://github.com/Qaryati-Team/Qaryati/issues/28). Branch `feature/member3-citation-security-integration`, inspected clean HEAD/local and live remote main `4b7b1f0fbd7f1749ce344b97cccafd74cd94cba3`.

The user approved this seven-file production adapter slice, not operational Citation activation. [E17-A2](PHASE_4_STANDING_FEATURE_IMPLEMENTATION_POLICY_E17.md) permits synthetic development without recurring feature permission or mandatory peer review, while actual application authority, classification and rights remain independently protected. No Identity, Audit, Knowledge, Population, runtime configuration, migration, controller or endpoint is modified.

| Reviewed PR                                            | Live state at inspection | Exact reviewed head                        |
| ------------------------------------------------------ | ------------------------ | ------------------------------------------ |
| [#86](https://github.com/Qaryati-Team/Qaryati/pull/86) | OPEN / NOT MERGED        | `f56e4920668f2ac56f1d94851e59cfbafec82b9b` |
| [#87](https://github.com/Qaryati-Team/Qaryati/pull/87) | OPEN / NOT MERGED        | `fa71a5c276f380668b9d2643acc2c7d4225d7dfe` |
| [#88](https://github.com/Qaryati-Team/Qaryati/pull/88) | OPEN / NOT MERGED        | `0a68eff225c180d7775db919024bbbfd0e61023e` |

No implementation from those branches is imported/copied or assumed present on main. In particular the new adapters use existing main IdentityUnitOfWork, not #86's transaction finalization changes. #88 is only reviewed as a future dependency; its types, repository and event tables are not duplicated.

## Accepted and unresolved contracts

| Concern                                                                                | Status and scope                                                                                                              |
| -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Exact default-deny authority, trusted actor, commit-critical policy checks             | ACCEPTED policy; existing AuthenticationService/PolicyDecision are reused                                                     |
| D10/D16 adequacy, D11/D13 accountability, D15 concealment                              | ACCEPTED policies; this adapter does not evaluate historical adequacy or authorize publication                                |
| Maintain Source Attribution / W / Source Attribution with exact object/Village mapping | PROPOSED local integration mapping of existing permission names, not a new grant or matrix row                                |
| Explicit source-use binding, expiry and opaque decision provider                       | PROPOSED enforcement contract; no production rights/eligibility provider supplied                                             |
| Actual source-use decisions, U01 grants, U02 public classifications, U04 rights        | UNKNOWN where not evidenced; synthetic decisions are not human/production acceptance                                          |
| Typed Citation Audit and physical composition with Citation persistence                | BLOCKED until #88 is merged, Member 4 coordinates/accepts actions and targets, and real adapter participation is demonstrated |
| Knowledge current-meaning serialization, Population numeric meaning mapping, F02/F05   | Unresolved/PROPOSED; not implemented or silently accepted by this slice                                                       |

The merged Source descriptor reader selects metadata through a DataSource. Its read permission and source existence are not permission to cite. It is deliberately not used here as an eligibility proof or transaction participant.

## Production adapter responsibilities

CitationIdentityPolicy implements the already-merged EvidenceIdentity and CitationEvidencePolicy ports. It resolves a trusted principal through AuthenticationService.resolve, obtains actor attribution through AuthenticationService.actor, and returns only the existing internal actor reference/principal shape. No client actor/role/grant/approval flag is accepted and no token/session digest is exposed. Forged contexts/principals fail closed.

The single mapping helper supplies existing `Maintain Source Attribution`, `W`, `Source Attribution` and exact object scope. objectType is `knowledge-claim` or `population-observation`; objectId and villageId come from factory-created domain identities captured into immutable snapshots. Existing validRequest/matchingAuthority semantics remain unchanged: Village-only grants do not become object grants, Knowledge/Population W does not become Source Attribution W, V/S/G does not imply W, and wrong type/object/Village/principal/responsibility or duplicate matches deny.

authorizeForCommit uses real PolicyDecision, which registers current-session/exact-grant/expiry/revocation checks in the owning UnitOfWork. mayCite independently requires this authorization before delegating to Source-use enforcement; a caller cannot bypass the policy by invoking mayCite alone.

TransactionalCitationSourceUse is a real adapter using AuthenticationService, PolicyDecision and a UnitOfWork manager bridge. It also enforces exact policy directly so calling it outside CitationIdentityPolicy cannot bypass authorization. It has no DataSource, independent transaction, descriptor lookup or public read projection.

## Source-use decision and protected lookup

A required trusted CitationSourceUseDecisionProvider evaluates a frozen binding containing the actual principal handle, server-derived actorId, factory SourceId, exact object/Village target identity and server-defined `citation-attachment` purpose. It must return `allowed`, the **original binding identity**, an opaque provider-recognized decision and a trusted safe epoch-ms expiry. Denied/unavailable/missing/malformed responses, copied/substituted bindings and unevaluable provider errors deny. No default provider, no-op production approval or source-existence fallback is included.

The provider must derive permission, lawful permitted use and applicable eligibility from actual server-side evidence and recognize/revalidate its opaque decisions. It cannot treat caller approval flags, a URL, a source count, descriptor shape or a successful lookup as authority. This new contract does not select an adequacy algorithm, rights taxonomy, public allowlist or operational approval mechanism. Real decisions remain absent unless supplied by a later accepted integration.

Only after exact policy and an explicit use decision does the adapter query `SELECT id FROM information_source WHERE id=$1`. A database clock samples expiry and provider recheck occurs before the Source query. No origin context, title, contact, private locator, rights metadata or descriptor is loaded. Missing, denied and unevaluable sources return the same false result and poison the unit; no existence/metadata/error receipt is returned to unauthorized callers.

Bindings are to the exact **object/Village identity**, not an invented meaning revision or evidence head. The existing policy target port has no such version fields. The content/evidence host must separately establish actual association, shared-object scope, exact Knowledge revision and current evidence/head concurrency. Population remains observation-native; no fabricated meaningRevision=1 or automatic #88 type conversion is introduced.

## Actual transaction and precommit behavior

Every Source identity query uses work.manager(tx), requiring an active QueryRunner. The initial manager/runner identity is captured, and rechecks require the same real manager and runner to remain active. Foreign/closed handles and manager/connection replacement fail. This establishes participation for these adapters only; it is not proof that an absent Citation/Audit adapter joins the same connection.

PolicyDecision registers supported precommit authorization checks. The Source adapter separately registers a pure callback that rechecks actual transaction participation, database-clock expiry, provider eligibility/revocation/binding and Source identity. It never calls policy.evaluate/register recursively from inside the live precommit iteration. Each failed protected operation poisons the active unit, including false results a caller ignores and errors it catches. Exceptions are concealed behind generic denial or false, never SQL parameters, provider messages or private metadata.

A local SELECT 1 liveness probe after revalidation detects a swallowed SQL failure that left PostgreSQL aborted; it is ordinary adapter-local defensive behavior, not imported #86 implementation. Existing UnitOfWork is unchanged. Source-use true is a provisional internal predicate, **not a committed write receipt**. Only the host's successful outer UnitOfWork completion can establish commit.

Current main policy checks run at its supported logical precommit boundary. This slice does not claim continuous authority until the network acknowledgement, #86's deferred-constraint/final-policy ordering, late-registration rejection, complete aborted-commit handling for arbitrary other adapters, deadlock freedom, or lost-acknowledgement reconciliation. Reinspect Member 1's work before operational integration; do not copy it from an unmerged PR or invent replay guarantees.

## Audit and operational dependencies

No Citation Audit is implemented. Existing change_audit_event has a Village target and a database CHECK restricting action to VillageCreated. Neither this adapter nor a cast may reuse it as Knowledge/Population Citation Audit.

After #88 human merge and reinspection, coordinate with Member 4 on actual Citation actions/granularity, typed event target FKs, actor/time/reason consistency and protected inspection/retention. A candidate additive schema would reference actual Knowledge or Population citation events with exactly one typed target; that is PROPOSED, not an approved migration. Demonstrate policy, source-use, target/head/event and real Audit writes sharing one physical transaction, including rollback after caught failures and commit rejection, before operational wiring.

This merge-independent slice can enforce Identity/scoped policy and trusted source-use boundaries against main now, but #88's guards bridge, real source-use decision authority, Citation Audit and whole-operation participation remain unavailable. No endpoints/providers are registered. No application feature is presented as operationally complete. Knowledge initial evidence/admission and later supplementation remain distinct and must not nest independent UnitOfWork commits.

## Tests and evidence limits

Focused tests execute the production adapters with actual AuthenticationService/PolicyDecision and test-only synthetic grants/decisions. They cover Knowledge/Population exact object scopes, denied/expired/revoked grants or uses, forged identities/targets, binding substitution, missing providers, nonexistent sources, protected-query ordering, accessors/Proxies, ignored false results, transaction poisoning and precommit manager replacement.

PostgreSQL tests execute actual IdentityAccess and ProtectedSources migrations, IdentityStore, AuthenticationService, PolicyDecision, IdentityUnitOfWork and the new adapters. Positive source-use decisions remain explicit test doubles. The real Source table contains synthetic private metadata, while adapter queries select only id. Tests inspect actual manager/QueryRunner identity and pg_backend_pid, stage an isolated marker and verify rollback on policy/source-use/SQL failures and caught errors. Staged grant/session mutations are test-only evidence for rechecks, not operational IAM APIs or proof of all concurrent revocation lock orderings. An existing IAM API revocation before operation is tested separately.

Typed Citation Audit FKs, evidence-head concurrency and full Citation-write/Audit rollback cannot be tested against production adapters until #88 and the Audit extension exist. No substitute Citation schema or fake production Audit is created to label those cases passed. The marker demonstrates transaction mechanics, not Citation persistence. Actual PASS/FAIL/SKIPPED results accompany the review checkpoint; skipped PostgreSQL means actual database execution is NOT EXECUTED.

## Local PostgreSQL safety

The helper pins `127.0.0.1:5432/qaryati_src02_test`, role `qaryati_test_user`, synchronize=false, migrationsRun=false and logging=false. Explicit CITATION_TEST_ALLOW_SCHEMA=true and CITATION_TEST_DB_USER/CITATION_TEST_DB_PASSWORD are required; absence skips without connecting, unsupported role fails before connection. No .env or generic DB_NAME/host fallback is used.

Every test owns a random `citation_security_test_` plus 32-hex schema, pins search_path/entity schema there and validates the identifier before dropping that created schema. Failed setup attempts cleanup and releases initialized connections. The only extra test table is a disposable transaction marker, not another domain persistence foundation. Production/public schemas, real data and credentials are not accessed or modified.

From the existing repository-root PowerShell session, enter the password locally:

```powershell
$env:CITATION_TEST_ALLOW_SCHEMA = 'true'
$env:CITATION_TEST_DB_USER = 'qaryati_test_user'
$citationSecret = Read-Host 'Local test database password' -AsSecureString
$citationCredential = [System.Net.NetworkCredential]::new('', $citationSecret)
try {
  $env:CITATION_TEST_DB_PASSWORD = $citationCredential.Password
  npm.cmd run test:integration -- --runTestsByPath test/citation-security-integration.integration.ts
} finally {
  Remove-Item Env:CITATION_TEST_DB_PASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:CITATION_TEST_DB_USER -ErrorAction SilentlyContinue
  Remove-Item Env:CITATION_TEST_ALLOW_SCHEMA -ErrorAction SilentlyContinue
  $citationCredential = $null
  $citationSecret = $null
}
```

The driver necessarily receives a transient environment password; no secret is placed in a command literal/file/report or printed. Do not share the password in chat or enable credential/SQL parameter debugging. These commands are instructions, not executed PostgreSQL evidence.

## Traceability and review checkpoint

References: [E17-A2](PHASE_4_STANDING_FEATURE_IMPLEMENTATION_POLICY_E17.md), [D10/D11/D13/D15/D16 and D09](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md), [Source/Citation review](MEMBER_3_SOURCE_CITATION_CONTRACT_REVIEW.md), [HIS review](MEMBER_3_HIS01_APPLICATION_CONTRACT_REVIEW.md), [F02–F05 refinement](../architecture/M3_CONTRACT_INTEGRITY_REFINEMENT.md), [ADR-002](../architecture/adr/ADR-002-PERSISTENCE-AND-TRANSACTIONS.md), [protected Source persistence](MEMBER_3_SRC02_PROTECTED_SOURCE_PERSISTENCE.md).

#72 remains incomplete pending actual Citation persistence/Audit/policy integration and acceptance evidence. #28 additionally needs admitted Knowledge history/initial evidence, current-meaning and Population mapping decisions, reviewed API/disclosure and applicable rights/classification evidence. This slice grants no permissions, source rights, public fields, F05 endpoint or other member's contract acceptance.

Only the seven approved files are created. Stop at the user-required local checkpoint before commit/push/PR or operational activation.
