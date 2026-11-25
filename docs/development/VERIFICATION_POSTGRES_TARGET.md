# VER-01 — locked Knowledge target: reviewer-requested current-meaning correction

**Status:** replacement for [PR #101](https://github.com/Qaryati-Team/Qaryati/pull/101), requested changes on 2026-11-25. This is deliberately unregistered, synthetic-test-only infrastructure, not an operational Verification service.

## No fabricated current-meaning definition

[Member 3's revision-concurrency contract](../../docs/planning/MEMBER_3_KNOWLEDGE_REVISION_CONCURRENCY.md) explicitly permits supplied revision values to be inserted out of numerical order and does not accept a current-meaning derivation, `MAX(meaning_revision)`, or current-head schema. Therefore the current revision is **not** the highest retained value.

`PostgresVerificationTargetStore` requires a separate `CurrentMeaningDecisionProvider`. **Without it, the adapter returns `unavailable` and marks the owning transaction rollback-only**, even if stored versions are 1, 2, 9. Invalid, missing, or non-retained version decisions also fail closed. No real provider is registered or accepted yet, so this does not enable assessment on `main`.

After exact Village/Knowledge locking, only a future **owner-accepted, same-transaction** provider may identify the current meaning revision. The adapter checks that revision's existence within retained Knowledge history, keeps the original author and all stored revision editors, and locks the citation evidence head. This is not complete provenance or proof of evidence/source-use sufficiency: Member 1 and Member 3 must still reconcile all material editing pathways and accepted claim/head lock ordering.

## Test correctness fix

The previous missing-citation-head test placed an assertion inside `work.run(...).catch(() => undefined)`, which could swallow assertion failures. The replacement first commits a synthetic incomplete Knowledge row, then **captures** the adapter result in a new transaction, expects that transaction to reject (rollback-only), and separately asserts the captured `unavailable` result outside the catch. This prevents both false-positive statuses and unpoisoned transactions.

Positive tests inject a **synthetic-only current meaning selector** to exercise actual PostgreSQL history, authorship, head locks, and serializing writes. It is not an accepted production current-meaning definition. The new out-of-order regression deliberately retains revision 9 while the synthetic selector chooses 2: the adapter never falls back to the largest number. Missing selector and nonexistent selected revisions must deny.

## Still blocked before operational verification

Owner/Member 3 must agree actual current-meaning admission, lifecycle and authoritative head semantics, concurrency and all writer lock protocol, then implement/review the real provider. Separately required: Member 1 exact V grants and complete material-editor checks; D10/D16 evidence/source rights; mandatory typed D11 assessment Audit; protected Assessment writer (separate PR #93); U01/U02/U04 permissions. No app module, controller, runtime migration, or production data is changed.

This fix is a **new branch/PR from current approved main** because [AGENTS.md](../../AGENTS.md) requires stopping work on a task branch after its first PR is opened. Human maintainer decides replacement/closure of PR #101 after review; no automated merge or close.
