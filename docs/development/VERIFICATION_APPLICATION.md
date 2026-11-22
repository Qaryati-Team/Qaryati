# VER-01 application boundary — Knowledge claim assessments

This is a focused follow-on to [Member 4 Issue #29](https://github.com/Qaryati-Team/Qaryati/issues/29) and merged [PR #78](https://github.com/Qaryati-Team/Qaryati/pull/78). It does **not** enable the verification API or claim live verification storage.

## Implemented behavior

- The request may supply only a factory-created Village and Knowledge claim identity, expected meaning revision, expected evidence version and nonblank explanation. It never controls user identity, role, author/editor history, evidence sufficiency or audit timestamp.
- Resolve a trusted human principal from an existing authenticated execution context. Enforce exact D09 `Verify Information` / `V` / `Historical Knowledge` authority for the specific Village/Knowledge claim **before** reading protected claim/source data.
- In the same `IdentityUnitOfWork` transaction, require authoritative current claim/Village association and author/all-material-editor history, plus a trusted permitted D10/D16 evidence review. Apply existing VER-01 independent assessment domain rules to the exact meaning revision and evidence head.
- Recheck the target and evidence decision before append and again at transaction commit. `PolicyDecision` independently registers trusted session, authorization and editor-history commit checks.
- Require both the protected assessment writer and **typed D11 verification audit** append to run within the same transaction. Any missing adapter, failed append, stale snapshot or revoked authorization aborts success; the transaction becomes rollback-only.

## Not yet implemented / never implied

**Not registered in NestJS and no new route, schema or migration.** The current `IdentityStore.materialEditors()` still returns `undefined`, the Knowledge storage migration is not part of the central runtime sequence and the current Audit provider supports only `VillageCreated`. Thus the actual service is intentionally unavailable without further accepted, trusted adapters. Unit tests with synthetic adapters test the orchestration, **not** real PostgreSQL persistence or production authority.

Future adapters must take live row locks and enforce CAS/serialization for the claim's current revision and evidence head; resolve the complete author/material-editor set from trusted append-only records; check access and adequacy of permitted source evidence; ensure same-manager transaction participation; write immutable revision/evidence-bound assessment; and extend the Audit provider with a reviewed typed assessment FK and no-cascade retention. The service does not assert truth, auto-publish, issue a real V grant or bypass U01/U02/U04.

## Tests

Run `npm test -- --runTestsByPath test/verification-application.spec.ts`, and the full project CI. Tests use the real shared `AuthenticationService`, `PolicyDecision` and `IdentityUnitOfWork` with synthetic policy/storage doubles. They do not complete the PA/PM/ST matrix or settle M3/F02/F03 technical decisions.
