# TEST-01 — D09 Verifier authorization regressions

Scope: a focused regression suite for Member 4 in [Issue #29](https://github.com/Qaryati-Team/Qaryati/issues/29), covering the existing trusted identity policy independently of unmerged [AUD-01 PR #75](https://github.com/Qaryati-Team/Qaryati/pull/75) and [VER-01 PR #78](https://github.com/Qaryati-Team/Qaryati/pull/78).

## Executable security invariants

The `test/verification-security.spec.ts` suite uses synthetic sessions, object-level grants and editor-history adapters to exercise existing `PolicyDecision` and `IdentityUnitOfWork`.

- **ST-04 / PA-17:** deny same-principal author or material editor regardless of another Verifier grant or a separate session. Reject spoofed principal handles.
- **PA-18 / D09:** a distinct principal with one valid `Verify Information` / `Historical Knowledge` / object-scoped `V` grant is eligible at the **authorization** boundary only.
- **PA-31:** do not introduce an organizational identity prohibition beyond same-principal provenance; independent grants do not inherit from Contributor `W`.
- Reject grants for another operation, information type, village, object or object type, as well as duplicate matching grants.
- **Commit boundary:** recheck actual editor history, current scope, grant revocation and session revocation; fail closed and roll back when a formerly authorized verification becomes invalid.
- Missing/unavailable authoritative editor history always denies, even if a V grant appears valid.

## Execution and limits

Run `npm test -- --runTestsByPath test/verification-security.spec.ts` and the normal typecheck, lint, format, unit and PostgreSQL CI suites. Tests intentionally do not require schema mutations or new credentials.

**Important boundary:** These tests exercise the *existing synthetic policy adapter* only. In current `main`, the real `IdentityStore.materialEditors()` returns `undefined`, so real V operations remain fail-closed. There is **no positive operational verification workflow** or independently sourced authorship ledger yet.

The suite must not be presented as completion of the canonical 17 ST tests, all 37 PA / 56 PM scenarios, ST-05 revision-head concurrency, verification DB persistence, U01 real grants, D11 verification audit or independent human signoff. Those remain distinct integration and security deliverables. This PR changes neither the authentication policies nor production database state.
