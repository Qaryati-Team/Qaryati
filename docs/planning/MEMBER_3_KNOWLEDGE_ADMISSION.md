# Member 3 — Knowledge Admission and Authorization Application Slice

## Authority, baseline and honest integration status

Parent [#28](https://github.com/Qaryati-Team/Qaryati/issues/28). Branch: `feature/member3-knowledge-admission`. Inspected clean HEAD, origin/main and live remote main: `961a5237cbbc116ff123212a82d824a534ad2ac3`.

The user approved eight files implementing actual framework-independent creation/material-revision orchestration and a Knowledge authorization adapter. Effective [E17-A2](PHASE_4_STANDING_FEATURE_IMPLEMENTATION_POLICY_E17.md) permits synthetic assignment-aligned development. No additional per-feature governance permission is invented. This is production application code with explicit fail-closed integration requirements, **not a fully integrated business write feature**.

PRs #67 (Knowledge read), #75 (VillageCreated Audit), #76 (protected Sources), #77 (citation supplementation), #78 (assessment domain), #79 (readiness), #80 (test-only foundation) and #81 (security tests) were verified MERGED. Their proposals did not become accepted contracts merely by merging. [PR #82](https://github.com/Qaryati-Team/Qaryati/pull/82), reviewed head `d5c92c2f64f757ee8ce7fd22a6fbd75747ffade4`, remains OPEN / NOT MERGED. Its repository/migration are not copied or imported. Search found no newer PR at inspection. Recheck these snapshots before integration.

## Contract disposition

| Contract                                                                                 | Status                          | Boundary                                                                                             |
| ---------------------------------------------------------------------------------------- | ------------------------------- | ---------------------------------------------------------------------------------------------------- |
| D10/D16 adequate traceable origin for important creation/material revision               | ACCEPTED policy                 | No count/title/shape-based scoring or invented adequacy decision                                     |
| D11/D13 important-change Audit and trusted actor                                         | ACCEPTED policy                 | Required content, exact initial evidence and typed Knowledge Audit share one physical transaction    |
| Exact scoped default deny and revocation consistency                                     | ACCEPTED policy                 | Existing Identity authentication and PolicyDecision are reused, with no new permissions/roles/grants |
| Knowledge command/port shapes and operation/type/scope mapping                           | PROPOSED                        | Explicit local technical design, not other members' acceptance                                       |
| Single-Village restriction, initial revision 1 and next meaning number                   | PROPOSED bounded implementation | Unsupported shared claims rejected; no automatic retry or idempotency promise                        |
| Production content/current-head, initial-evidence, adequacy and Knowledge Audit adapters | BLOCKED integration             | No implementations or runtime composition provided by this slice                                     |
| Concrete U01 grants, U02 public fields, U04 real rights                                  | UNKNOWN where not evidenced     | No operational authority/publication is inferred from synthetic fixtures                             |

## Commands and application behavior

KnowledgeAdmission.create and reviseMaterialMeaning accept existing VillageId/KnowledgeStatement values, explicit source-origin references and a nonblank reason. Revision also supplies factory-created KnowledgeClaimId and expectedRevision. Commands contain no actor, role, grant, approval, importance, server time, generated ID or verification flag. Own data fields are captured once; extra fields/accessors/forged values and malformed runtime records fail safely. Arrays and retained meaning snapshots are copied/frozen.

This bounded slice handles **important new meaning and material revision only**. Both require at least one initial exact-revision citation and a trusted `sufficient` admission result plus a server-side review handle. It does not impose a universal product citation requirement on ordinary descriptive fields; ordinary/cosmetic handlers are absent. The trusted evaluator must determine suitability, adequacy, applicable rights, importance/materiality and meaning relevance. Mere source shape, existence or count cannot establish admission. Denied/inadequate/unevaluable/missing decisions prevent writes. Suitable lawful oral origin is not excluded; no categories or source-quality score are invented.

Creation allocates a supplied factory-created claim identity through an injected ID supplier and proposes meaning revision 1. Revision checks actual current claim/Village state, expected meaning number and safe-integer exhaustion, then proposes expectedRevision + 1. The content host must atomically check the full expected meaning/evidence/association snapshot; uniqueness alone is not CAS. False means conflict, with no event attachment/retry. No existing statement or historical provenance is overwritten.

Only an exact single Village association is supported. Returned wrong claim/Village, malformed history or unsupported shared relationships prevent modification. No silent association removal, cross-Village edit, identity merge or source registration occurs. The old author and complete material-editor list are passed with the immutable expected snapshot; the content adapter must preserve them and append the trusted current editor. This is not a production material-editor provider for verification. Existing IdentityStore.materialEditors() still returns undefined.

## Proposed authorization mapping using existing restrictions

KnowledgeAuthorization resolves execution-context provenance using AuthenticationService.resolve and trusted actor attribution using AuthenticationService.actor. It rejects substituted actor IDs and forged principal handles. It invokes existing PolicyDecision, which owns current identity, exact grant matching, expiry/revocation and commit-critical registration.

Both commands use existing `Maintain Historical Knowledge`, `W`, `Historical Knowledge`. Creation proposes `{kind: village, villageId}`; material revision proposes `{kind: object, villageId, objectType: knowledge-claim, objectId: claimId}`. The adapter does not weaken validRequest/matchingAuthority. A Village grant does not match an object request; an object grant does not match Village creation. Wrong operation/type/Village/object/responsibility/principal and duplicate matching grants fail under existing policy. No operational grant is provisioned and a GitHub Admin is not an application principal.

Knowledge W does not automatically imply `Maintain Source Attribution` W. Bundled initial-source use remains a technical coordination requirement: the initial-evidence adapter must establish and recheck its applicable source-use authority, eligibility and rights. This application slice does not select new grants or treat protected lookup as permission to cite.

## Physical transaction and dependency boundaries

The handler requires all content/admission/evidence/Audit/participation dependencies before a write attempt. Authorization precedes protected target preparation. The owning UnitOfWork surrounds content insertion or guarded material revision, exact initial evidence and mandatory typed Knowledge Audit. No success receipt escapes until the unit finishes commit checks and commits.

Initial citation values are constructed by the handler for the exact new claim/revision. The initial-evidence port participates in the supplied unit; it must not call the existing AppendCitationEvidence coordinator, which starts its own UnitOfWork and is intended for later supplementation. Supplementation cannot cure invalid original admission, materially revise meaning, verify or publish a claim.

The required participation verifier must examine actual trusted adapter wiring, transaction-scoped manager/connection identity and active participation before reads/writes, after writes and at precommit. **An opaque transaction-shaped object alone proves no physical atomicity.** No production verifier or real content/evidence/Knowledge Audit adapters are supplied. A permissive/no-op verifier is prohibited in production. Future integration must inspect all participants, prove actual same-manager writes with typed target FKs and test rollback. The application can enforce invocation/failure behavior, not detect an arbitrary dishonest injected adapter secretly committing elsewhere.

All callback failures poison the active unit before propagation. PolicyDecision registers its own revocation checks; the handler registers trusted admission-review and participation rechecks. Authorization is re-evaluated before writes, but not re-registered from inside the live precommit iteration. Missing/failing Audit, denied policy/admission, stale content, failed commit checks and caught poisoned errors cannot produce a committed success receipt under the supplied UnitOfWork contract.

No independent Audit transaction, best-effort queue, fallback approval or permissive production policy exists. VillageCreated Audit cannot be cast into Knowledge Audit: its supported action and real FK are Village-only. Future Knowledge Audit must use actual typed revision targets, trusted actor/server time and agreed granularity in the same physical unit.

## Files and unavailable integrations

The three source files implement narrow ports, actual orchestration and the existing-Identity adapter. There is no REST, Nest provider registration, runtime activation, production migration, database configuration change, Source CRUD or public projection. Results contain only bounded status and, after commit, claim identity/meaning revision; they exclude statement, source context, evidence details, author/editor history, verification and raw dependency errors. They are not a public allowlist.

Before enabling actual business writes:

- Reinspect/merge #82 as humans decide, then implement a real guarded content host rather than duplicate its lower-level repository. Add actual current-head and association guards and complete author/editor preservation; #82 alone intentionally supplies no head allocation/CAS.
- Member 1 coordinates exact scope mapping, actor provenance, source-use authority and commit-consistent authorization/disclosure.
- Member 2/3 coordinate real Village eligibility and shared-claim restrictions; multi-Village operations remain unsupported here.
- Member 3 supplies trusted D16 adequacy/materiality decisions and same-unit initial exact evidence with real typed revision/source FKs and agreed head semantics.
- Member 4 supplies actual Knowledge actions, typed Audit targets and same-unit rollback evidence. Verification remains separate and cannot inherit assessment onto changed meaning.
- Prove participation with real adapters and review source-rights/classification evidence before real data or disclosure. No human acceptance is fabricated.

## Tests, PostgreSQL safety and limits of evidence

Unit tests execute the actual handlers and KnowledgeAuthorization against the existing Identity authentication/PolicyDecision with synthetic sessions/grants only. Content/admission/evidence/Audit doubles live exclusively in tests. Scenarios include missing dependencies/origins, inadequate/unevaluable admission, stale and shared revisions, exact evidence binding, provenance, wrong scopes/claims, forged contexts, hostile inputs, dependency errors, poisoned transactions and precommit denial. Unit conflict/no-retry tests do not prove concurrent real Knowledge persistence.

PostgreSQL tests execute actual IdentityAccess migration, IdentityStore, AuthenticationService, PolicyDecision and IdentityUnitOfWork. A tiny `synthetic_transaction_marker` is the sole write double for content/evidence/Audit phases. Tests inspect common EntityManager identity, committed/rolled-back marker rows and real policy precommit checks. They prove transaction mechanics for these participants, **not integrated Knowledge storage, typed Knowledge Audit, real evidence adequacy or production grants**. Missing #82 and real head/evidence/Audit adapters block those integration/concurrency acceptance cases; no substitute Knowledge fixture schema is introduced.

The database helper pins `127.0.0.1:5432/qaryati_src02_test` and `qaryati_test_user`; synchronize=false, migrationsRun=false and logging=false. It requires KNOWLEDGE_TEST_ALLOW_SCHEMA=true plus CITATION_TEST_DB_USER and CITATION_TEST_DB_PASSWORD. Missing opt-in/credentials skips without connecting; unsupported configured role is rejected. No .env, alternate DB_NAME/host fallback, production migration or real source data is used.

Each test creates its owned `knowledge_admission_test_` plus 32 hex characters schema, sets connection search_path/entity schema there, validates the cleanup identifier and drops only that disposable schema. Failed setup still attempts cleanup and releases connections. No credentials are written to files or logs. Run from the existing PowerShell session:

```powershell
$env:KNOWLEDGE_TEST_ALLOW_SCHEMA = 'true'
$env:CITATION_TEST_DB_USER = 'qaryati_test_user'
$knowledgeSecret = Read-Host 'Local test database password' -AsSecureString
$knowledgeCredential = [System.Net.NetworkCredential]::new('', $knowledgeSecret)
try {
  $env:CITATION_TEST_DB_PASSWORD = $knowledgeCredential.Password
  npm.cmd run test:integration -- --runTestsByPath test/knowledge-admission.integration.ts
} finally {
  Remove-Item Env:CITATION_TEST_DB_PASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:CITATION_TEST_DB_USER -ErrorAction SilentlyContinue
  Remove-Item Env:KNOWLEDGE_TEST_ALLOW_SCHEMA -ErrorAction SilentlyContinue
  $knowledgeCredential = $null
  $knowledgeSecret = $null
}
```

The driver receives a transient process password; do not paste it into chat or enable connection debugging. Actual PASS/FAIL/SKIPPED counts accompany the review checkpoint. A skipped PostgreSQL suite means actual database execution is NOT EXECUTED. No test or human acceptance is claimed merely by these instructions.

References: [adopted policies](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md), [HIS application review](MEMBER_3_HIS01_APPLICATION_CONTRACT_REVIEW.md), [integration readiness](MEMBER_3_INTEGRATION_READINESS.md), [F02–F05 refinement](../architecture/M3_CONTRACT_INTEGRITY_REFINEMENT.md), [ADR-002](../architecture/adr/ADR-002-PERSISTENCE-AND-TRANSACTIONS.md). Historical PR-state snapshots in those documents are not current merge evidence.

Stop at the user-required review checkpoint before commit, push or PR. No production activation or issue closure is claimed.
