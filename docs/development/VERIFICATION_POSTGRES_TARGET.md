# VER-01 — transaction-scoped Knowledge target snapshot (opt-in)

This is a Member 4 continuation of [Issue #29](https://github.com/Qaryati-Team/Qaryati/issues/29) and merged [PR #87](https://github.com/Qaryati-Team/Qaryati/pull/87). The `PostgresVerificationTargetStore` implements the existing `VerificationTargetStore` application port, **without registering any NestJS module, controller, public read, role, migration or operational permission**.

## Snapshot and locking

Only after the enclosing application completes the existing exact D09 `Verify Information / V / Historical Knowledge` authorized scope does this adapter read the protected Knowledge record. Using the existing `IdentityUnitOfWork` transaction manager, it:

1. Takes an actual `FOR UPDATE OF c` row lock for the exact Knowledge claim **and associated Village**. Wrong, unrelated and missing objects yield `missing` (only to the already-authorized application).
2. Reads ordered `knowledge_revision` rows for the material meaning history, extracting the current highest meaning revision, the immutable `knowledge_claim.author_principal_id` and a deduplicated, frozen list of all stored revision editors. More than 10,000 revisions, missing rows or malformed DB values fail closed.
3. Locks the matching `knowledge_citation_head` row `FOR UPDATE` and reads its current exact evidence head (including zero, which is **not evidence sufficiency**).
4. Returns an immutable snapshot for the merged domain/application decision; a later application recheck calls this same adapter again within the same transaction.

No client-submitted author/editor, authority, adequacy or revision metadata is trusted. The exact current head is **not** proof of citation validity, source-use rights, evidence adequacy or truth. The application still requires its independently accepted `VerificationEvidenceReview` and mandatory typed D11 audit + append writer.

## Activation blockers

**Do not register the adapter into a live Verification route yet.** `IdentityStore.materialEditors()` still returns unavailable and must be reviewed/integrated by Member 1 for trusted policy precommit checks. Member 3's revision and citation writers must universally respect the **claim → citation-head lock order** (or an accepted equivalent), otherwise this adapter alone is not proof of a fully serializable application commit. This snapshot captures authors and editors recorded in Knowledge revision rows; any other material edits/provenance categories must be reconciled with Members 1/3 before declaring this history complete.

The actual real source evidence/usage/adequacy provider, V operational appointments (U01), Knowledge/Source field rights (U02/U04), typed immutable Assessment and D11 Audit write plus integration with the proposed retirement visibility state are further mandatory gates. Approved action names/targets are still being discussed in [Issue #29](https://github.com/Qaryati-Team/Qaryati/issues/29#issuecomment-7139130698). No real user, production source, REST route, shared data or external URL is activated.

## Test coverage

`test/verification-target.integration.ts` runs against **real isolated PostgreSQL** using the already-merged Identity, Village, Knowledge, protected Source and Citation migrations, and actual `IdentityUnitOfWork` locking. It checks correct metadata, wrong Village, missing citation head, changed meaning/evidence heads, author/editor independence decisions and a competing row-lock transaction. These are **storage tests**, not operational U01/U02/U04 authorization or a complete VER-01 acceptance run.

Execute via `npm run test:integration` in CI (explicit `IDENTITY_TEST_ALLOW_SCHEMA=true`, verified loopback `*_test` DB). No production migrations or API registration change.
