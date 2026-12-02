# Knowledge D11 — bounded, opt-in persistence foundation

**Scope:** Member 4, Issue [#29](https://github.com/Qaryati-Team/Qaryati/issues/29), Member 3 Knowledge/Citation coordination and the accepted-with-conditions [technical D11 review](https://github.com/Qaryati-Team/Qaryati/issues/29#issuecomment-7162839752).

This proposal is **not registered in runtime database migrations, NestJS modules or public REST endpoints**. The actual Knowledge, Source, Citation and Identity migrations are prerequisites. No rights, Source-use authority, operational grants or public publication are conferred.

## Events and identities

| Action | Required typed target |
| --- | --- |
| `KnowledgeClaimCreated` | exact `knowledge_revision(claim_id,meaning_revision=1)` and an actual claim/Village association |
| `KnowledgeMeaningRevised` | exact `knowledge_revision(claim_id,meaning_revision>1)` and an actual claim/Village association |
| `KnowledgeCitationEvidenceAppended` | actual `knowledge_citation_event(event_id)`, linked to the same claim/revision/Village |

The **forward-only** `KnowledgeD11Audit1795830000000` migration creates dedicated append-only evidence with real composite revision, claim/Village, Citation-event and human-principal foreign keys. Action constraints (creation revision exactly 1; material revision greater than 1), a database INSERT trigger checking the full Citation event ID + claim + revision + Village + actor tuple even for direct SQL, unique target/action indexes, nonblank reasons, PostgreSQL timestamps and UPDATE/DELETE/TRUNCATE triggers protect audit history. It cannot be rolled back automatically. The old `VillageCreated` and Population D11 schemas are untouched.

The `PostgresKnowledgeD11Audit` class consumes existing `KnowledgeAdmissionAudit` and `CitationPersistenceAudit.appendKnowledge` ports, via the existing `IdentityUnitOfWork.manager(transaction)`; there is no second transaction or connection. The Knowledge admission adapter checks the real persisted revision, scope and editing principal. Citation must call `bindCitationActor(transaction, principal)` using the trusted authenticated human principal before append, because its existing consumer event supplies only an actor ID. Both binding/append orders enforce exactly one authenticated human principal **per owning transaction**. Missing/mismatched target, actor, reason, or required evidence poisons the owning unit even if an inner failure is swallowed. Unsupported Population operations reject without fallback.

**Test:** `test/knowledge-d11-audit.integration.ts` uses a loopback, dedicated `_test` PostgreSQL database with isolated schema and actual parent migrations. It checks three distinct D11 rows within one physical PostgreSQL transaction; both authenticated cross-principal binding orders with caught-failure rollback of claim/Citation head/event/Audit; forged actor ID; missing typed revision; actual FKs and raw-SQL rejection tests for inverted revision semantics and each individually valid but mismatched Citation claim/revision/Village/actor; append-only retention; unsupported action denial. The prior synthetic fixtures do not substitute for operational IAM/source-use authorization.

## Member 4 follow-up — revision-1 current-meaning integrity (2026-12-02)

Following the [Member 3 request](https://github.com/Qaryati-Team/Qaryati/issues/28#issuecomment-7343381263) and [Project Lead bounded approval](https://github.com/Qaryati-Team/Qaryati/issues/28#issuecomment-7339076232), initial current-meaning pointer initialization is **covered by the existing `KnowledgeClaimCreated` action**; no fourth creation Audit event is introduced.

For `KnowledgeAdmissionAudit.append` with `target.action === 'create'`, `PostgresKnowledgeD11Audit` now requires an **already persisted, unique** `knowledge_current_meaning(claim_id, meaning_revision=1)` row from the **same owning `IdentityUnitOfWork.manager(tx)`** that contains the retained revision. This is an exact join to `knowledge_revision`, `knowledge_claim` and `knowledge_claim_village` and binds the pointer to the authenticated human creator (both original claim author and revision-1 editor) and exact Village. The current-meaning schema's claim PK ensures at most one pointer; the adapter requires exactly one. It neither synthesizes a pointer nor infers currentness from MAX, timestamps, or insertion order. Material revision events keep their existing separate semantics. An absent, wrong-version, wrong-target, or SQL-failed pointer check calls `work.deny(tx)` and rejects the required Audit even when an application catches the error.

The existing **opt-in** `test/knowledge-d11-audit.integration.ts` now applies the unregistered `KnowledgeCurrentMeaning1795700000000` migration and supplies the pointer in its existing success fixture. New real PostgreSQL cases stage a claim, revision, Citation event and head, and actual typed Citation Audit before exercising a **caught** creation Audit failure when the pointer is missing, points at revision 2, or belongs to a different claim. They assert rollback of every staged claim/revision/pointer/Citation/head/Audit row. A separate test stages an actual pointer and Citation/Audit before a duplicate pointer INSERT; even a caught database conflict must abort the transaction. Existing synthetic actor, typed-FK and append-only tests remain.

**Required Member 3 composition (not delivered here):** initialize the exact new claim's revision-1 pointer *after* creating the Village-linked claim/revision and **before** the mandatory `KnowledgeClaimCreated` Audit in the existing physical creation transaction. Preserve IAM → claim → current pointer → evidence head order and all original U01 W, Source Attribution, D16, Source-use and SEC-02 final authorization. The Audit provider does not authorize `TypeOrmKnowledgeCurrentMeaning.initialize()` and does not provide a creation-only authority participant; Member 3 owns that integration. No migration/runtime registration, historic backfill, new grant, public API activation, or Issue #28 closure follows from this isolated integrity check.

**Verification:** exact-head TypeScript, lint, formatting and focused disposable PostgreSQL results must be attached to the PR before human approval/merge. A source snapshot alone is not executed test evidence.

## Remaining acceptance gates

The real Member 3 Knowledge/Citation orchestration, sufficient and rights-cleared source admission, SEC-02 final-check authorization/expiry/revocation, separate approved KnowledgeAssessmentRecorded and KnowledgeRetired D11 actions, real V/T_C U01 grants, U02 public controls, U04 source rights and host registration are **not supplied** by this isolated foundation. Runtime activation and Issue #29 closure require further review and proven integration. Human merge only.

## Fresh-main review note

This replacement is based on the latest reviewed `main` after the original PR #124 diverged. No merge, squash or rebase of that task branch was performed. The original PR must not be merged; reviewers should use the replacement exact head and the expanded SEC-02 gate.
