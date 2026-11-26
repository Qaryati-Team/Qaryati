# VER-01 — Protected assessment persistence slice (opt-in only)

Member 4, [Issue #29](https://github.com/Qaryati-Team/Qaryati/issues/29). This does **not** close VER-01 or enable the production Verification API.

## Scope

- A real PostgreSQL `verification_assessment` table for a candidate's Knowledge claim, exact material meaning revision, Village association, considered citation evidence-version event, trusted verifier and DB-generated timestamp.
- Actual restrictive FKs to `iam_principal`, `knowledge_revision(claim_id, meaning_revision)`, `knowledge_claim_village(claim_id, village_id)`, and `knowledge_citation_event(claim_id, evidence_version)`; UPDATE/DELETE/TRUNCATE are blocked by database triggers.
- The writer accepts a **trusted principal handle**, requires `AuthenticationService.actor()` to match the candidate's verifier, a nonblank reason, and the existing live `IdentityUnitOfWork` manager. It locks the Knowledge claim row, checks the current meaning revision and current evidence head and inserts **inside the owning transaction**. A failed append marks that same unit rollback-only, even if swallowed.
- The application handler forwards the trusted `VillageId` and resolved principal, without accepting client actor/authority fields. The mandatory audit append remains a **separate required port** in the same unit; its failure rolls back assessment persistence.
- The evidence version is a **claim-wide watermark**, not a proof that the event occupying the head version cites the selected meaning. The writer requires at least one retained citation event for the selected meaning at or before that head; zero head is not assessable. This is structural membership only, not evidence adequacy. The persisted citation event is a proof of an existing **evidence version**, **not** a proof that the evidence is sufficient, that source rights were granted, that all material editors have been seen or that the record is historically true. Those checks still belong to authoritative Member 1/3 adapters.

## Explicit non-activation and dependencies

**The migration/entity and writer are NOT registered in the runtime AppModule, central DATABASE_MIGRATIONS or API.** The current Knowledge/Citation migrations are also opt-in, and the real D11 provider supports only `VillageCreated`. The verified assessment writer must **not** be composed without a separately accepted typed D11 `KnowledgeAssessment` action/target, independent author/editor history, source evidence review and same-transaction participation proof.

Use explicit isolated `_test` migration execution and disposable schemas only; never run these migrations on shared or production data. Source rights U04, operational V permissions U01, and published classification U02 remain gated. `down` intentionally refuses destructive deletion.

## Tests

`npm run test:integration -- --runTestsByPath test/verification-assessment.integration.ts` with `IDENTITY_TEST_ALLOW_SCHEMA=true`, loopback host and `DB_NAME` ending in `_test`. Always also run typecheck, build, lint, format, unit tests and normal CI before submitting a PR.

This slice is a tangible storage primitive, **not** an approved/operational full Verification System, REST endpoint or audit contract.

## Reconciliation with #102

This isolated branch starts from updated main and preserves the existing `postgres-verification-target` export. Both target loading and assessment writing consume the same `CurrentMeaningDecisionProvider` contract. Neither registers a production selector; omission poisons the transaction and fails closed. A synthetic provider in PostgreSQL tests does not constitute authoritative current-meaning approval. The assessment's claim-wide citation watermark is distinct from exact-revision citation membership and sufficient-source review. Production wiring, accepted typed D11 assessment Audit, real V grants, Source rights and public activation are still blocked.

## Exact assessment identity across the mandatory D11 boundary

The assessment writer creates a single UUID, persists `verification_assessment(id)`, and returns an immutable `{ assessmentId }` receipt **inside the owning transaction**. The application validates this receipt and passes that **same ID** as the first input to `VerificationAssessmentAudit.append` in that transaction; no second lookup, guess, or reconstructed identifier is permitted. Missing or malformed receipts fail closed and poison the unit. The typed `KnowledgeAssessmentRecorded` production provider remains unregistered pending explicit D11 approval.

The opt-in PostgreSQL regression creates a disposable, FK-enforced **synthetic audit table** referencing `verification_assessment(id)` and proves that the exact writer receipt becomes the real FK target in the same physical `IdentityUnitOfWork` transaction, plus rollback of both inserted rows after a failed mandatory append. This test fixture is not the production D11 schema or an authorization to activate it.
