# Member 3 — native Population Citation attachment

**PROPOSED / UNREGISTERED / NOT OPERATIONALLY EFFECTIVE.** Local review checkpoint for [#72](https://github.com/Qaryati-Team/Qaryati/issues/72), supporting [#27](https://github.com/Qaryati-Team/Qaryati/issues/27), [#28](https://github.com/Qaryati-Team/Qaryati/issues/28) and [#71](https://github.com/Qaryati-Team/Qaryati/issues/71). Base: `894de9ea47b1ffbf5ba964f8b30f1371934f1202`. E17-A2 is effective through human-merged [#52](https://github.com/Qaryati-Team/Qaryati/pull/52); it is development authorization, never operational authority.

## Bounded design and compatibility

The existing [Population admission handler](../../src/modules/population/application/admit-population-observation.handler.ts) owns initial observation creation and exact resubmission. Corrections and additional-evidence admission remain deferred there. Its [repository port](../../src/modules/population/application/admit-population-observation.ports.ts) preserves immutable Village-linked observations. None of those contracts or files changes here.

The generic [PopulationEvidenceHost](../../src/modules/sources/application/citation-evidence.ports.ts) requires numeric meaning revisions and Domain `EvidenceEvent`. It is **not implemented or adapted** by this slice. The merged [typed persistence port](../../src/modules/sources/application/citation-persistence.ports.ts) already has a separate `PopulationCitationTarget` using the native immutable `PopulationObservationId` and `VillageId`; the actual [repository](../../src/modules/sources/infrastructure/persistence/typeorm-citation-evidence.repository.ts) validates the stored observation-to-Village association before append. It uses the existing `population_citation_event` FK to the observation and a per-observation evidence-head CAS.

**PROPOSED decision:** expose a separate internal application handler for later evidence attachment to an existing observation, with `SourceId`, explicit `expectedEvidenceVersion`, reason and optional locator/use context. There is no `meaningRevision=1`, revision conversion, observation correction, new observation, initial-evidence orchestration, authoritative contextual-evidence evaluation or automatic source registration. Later evidence never rewrites the observation's original source-state fields or retroactively certifies D08 admission.

## Callable surface and ownership

- [AttachPopulationCitationHandler](../../src/modules/sources/application/attach-population-citation.ts): framework-independent input capture, native domain identities, trusted principal resolution, minimal sanitized results and rollback-only on failure. `execute(command, trustedContext)` owns one transaction. `appendInTransaction(command, trustedContext, tx)` is for a trusted existing owner: its result is **provisional until that owner commits**. Never nest `execute` within another UnitOfWork.
- [createPopulationCitationIntegration](../../src/modules/sources/infrastructure/population-citation-integration.ts): composes the real `CitationIdentityPolicy`, `TransactionalCitationSourceUse` and `TypeOrmCitationEvidenceRepository` against the supplied real `IdentityUnitOfWork`. No new repository, migration, provider registration or endpoint.
- Member 2 can consume this proposed native attachment interface after review/merge, independently of the old numeric host. Initial Population admission, unknown-period contextual evidence and corrections remain Member 2 coordination work; this slice does not complete them.
- Member 1 supplies real authenticated contexts and exact trusted policy. The reused `Maintain Source Attribution` / `W` / `Source Attribution` object-scope mapping remains **PROPOSED**. Population W and Village-only grants never imply object Source Attribution W.
- Member 3 coordinates a real Source-use decision provider, bound to principal, Source, exact observation/Village and citation-attachment purpose. Existence is not rights or adequacy. No production provider is supplied.
- Member 4 must coordinate and implement actual typed `CitationPersistenceAudit.appendPopulation` actions/targets and retention, with a real event FK and actual same-transaction writes. Existing `VillageCreated` Audit is insufficient. See [#29](https://github.com/Qaryati-Team/Qaryati/issues/29).

## Transaction and security protocol — PROPOSED

1. Capture own data properties once; reject accessor, forged domain identity and extra authority/revision fields. Resolve a principal using the existing server-side AuthenticationService; request actor IDs and flags are not accepted.
2. Use one IdentityUnitOfWork owner and its manager. Verify active, unreleased QueryRunner, manager/connection equality and explicit external participant manager identity. Authenticate exact policy before any protected Source or observation lookup. A preliminary `SELECT 1` liveness check contains no protected data.
3. Existing PolicyDecision takes IAM's shared lock and registers final authorization checks. Source-use evaluates the exact trusted binding, checks database time and reads only Source identity through the same manager. It registers a pure source-use recheck.
4. Existing persistence locks the exact Village-associated observation, advances its evidence head by CAS and appends immutable evidence plus mandatory typed Citation Audit. Preserve competing sources. No automatic retry, deduplication, idempotency or evidence-based winner is introduced; duplicate IDs and stale versions conflict.
5. Keep the lock order IAM -> observation -> evidence head -> Audit. All future production participants must follow the agreed writer order; a Source-use provider must serialize its own authority changes appropriately. It must not make live provider/network calls while locks are held.
6. Normal precommit checks only recheck participation/liveness/Source-use; they never call PolicyDecision or register additional callbacks. SEC-02 closes registration, validates deferred constraints, then rechecks final IAM authority using database time. Only afterward may the owner return a successful committed receipt. Failed dependencies, swallowed persistence errors and final authorization failures must prevent commit.

The new external participation seam is **PROPOSED**: an Audit/Source-use provider exposes the exact manager used for the supplied opaque transaction. Equality checks reject mismatched bindings, but cannot prove an arbitrary provider honestly uses its declared manager. Each eventual real adapter still needs reviewed implementation and physical backend/transaction rollback evidence. Synthetic participants demonstrate mechanics only; there is no fake production fallback. Missing providers prevent successful writes.

## Policy and contract status

| Area                                                                                           | Status and boundary                                                                                             |
| ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| D08 independent immutable Population observations and bounded incomplete admission             | ACCEPTED policy; existing admission unchanged; authoritative unknown-period contextual evidence remains BLOCKED |
| D10 traceability, D11/D13 atomic Audit/trusted actor, D15 disclosure, D16 Population exception | ACCEPTED policies; citation is neither verification nor public permission                                       |
| Native existing-observation attachment, participation seam and receipt/failure mapping         | PROPOSED engineering integration; no Member 2/4 acceptance claimed                                              |
| Source Attribution exact operation/type/object mapping                                         | PROPOSED mapping reused from merged adapter; no new permission or grant                                         |
| Actual Source-use rights and public classification                                             | UNKNOWN operational evidence / BLOCKED activation; U01/U02/U04 unresolved                                       |
| Production typed Population Citation Audit                                                     | BLOCKED until actual Member 4 contract/provider and physical integration evidence exist                         |
| F02/F05, future correction identity and numeric generic host                                   | PROPOSED/unresolved beyond this bounded native path; no citation-state API introduced                           |

Missing/restricted Source identities and wrong/missing target associations are concealed as `denied`; private error messages are never returned. A safe writer receipt contains only event identity and evidence version. No public read/disclosure model is supplied.

## Test scope and execution evidence

[Unit tests](../../test/population-citation-integration.spec.ts) cover native command/receipt, poisoned transactions, invalid/hostile inputs, sanitized errors and missing production dependencies. [Opt-in PostgreSQL tests](../../test/population-citation-integration.integration.ts) use actual production migrations/repositories, existing disposable-schema helpers, real AuthenticationService/PolicyDecision/IAM state, and **synthetic test-only** Source-use/Audit participants.

PostgreSQL assertions cover success and outside-reader isolation, exact observation association, multiple competing sources, stale CAS, denied Source Attribution despite Population W, missing Source/use/Audit, caught-failure rollback, foreign/inactive contexts, physical manager/backend identity, final IAM expiry/revocation, and deterministic two-connection contention. PostgreSQL execution status must be reported from actual execution separately; test source alone is not a PASS.

**Operator-reported local evidence BEFORE the final targeted refinements:** the original focused PostgreSQL suite executed with **20 passed, 0 failed, 0 skipped in 17.766 seconds**. This is human-operator-reported local execution, not an agent-executed run or independent final-head GitHub Actions evidence. It does not validate the subsequently refined file.

The final refinements add explicit staged event/head identity checks, full IAM authority rollback comparisons, exact sanitized failure expectations, a separate Village-only Source Attribution W denial, safe-integer exhaustion checks, and committed winner/Audit identity checks. The refined suite requires a **fresh actual PostgreSQL execution**. `Number.MAX_SAFE_INTEGER` remains the existing persistence-level `conflict` without an attempted increment; values above it remain application `invalid-intent`. Tests do not forge a near-exhausted database stream or change production semantics. Until a new run is recorded, the refined PostgreSQL behavior is **NOT EXECUTED**, regardless of the earlier 20-test result.

Only `127.0.0.1:5432/qaryati_src02_test`, `qaryati_test_user`, explicit `CITATION_TEST_ALLOW_SCHEMA=true` and runtime credentials are supported by the reused helper. Random validated owned schemas are cleaned by the existing helper; `synchronize=false`, `migrationsRun=false`. Never use shared/production databases or log credentials.

## Activation and issue closure limits

No files are imported from open PRs #92, #97 or #98. No new EntitySchemas, migrations, runtime providers, endpoints, operational grants, source rights or public fields. This is later attribution only, not a complete Population write service. Issue #72 still needs accepted target/head/rights/Audit and disclosure integration plus actual PostgreSQL/security/CI evidence; #28 and #27 additionally need their remaining admission/history/API requirements. Nothing here closes an issue or accepts an overall ERD/API/F02/F05 contract.

References: [adopted D01–D16](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md), [E17-A2](PHASE_4_STANDING_FEATURE_IMPLEMENTATION_POLICY_E17.md), [ADR-002](../architecture/adr/ADR-002-PERSISTENCE-AND-TRANSACTIONS.md), [ADR-003](../architecture/adr/ADR-003-AUTHENTICATION-AUTHORIZATION-AND-AUDIT.md), [F02/F05](../architecture/M3_CONTRACT_INTEGRITY_REFINEMENT.md), [Member 2 plan](MEMBER_2_VILLAGE_POPULATION_IMPLEMENTATION_PLAN.md), [Citation persistence](MEMBER_3_CITATION_PRODUCTION_PERSISTENCE.md), [Citation security](MEMBER_3_CITATION_SECURITY_INTEGRATION.md).
