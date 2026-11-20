# VER-01 — Independent knowledge verification domain core

**Scope:** a first, framework-independent domain slice for [Member 4 / Issue #29](https://github.com/Qaryati-Team/Qaryati/issues/29). It is based on D09, S23-F04 and PA-17, PA-18, PA-19, PA-20 and PA-31. It is **not** a full Verification System or a live assessment API.

## What the pure domain decision enforces

- Only an application-supplied exact `allow` scope permits an eligible candidate. Missing/denied authority defaults to denial.
- An author or **any retained same-principal material editor** cannot assess their own claim, even if separately assigned Verifier responsibility. No invented organization-wide independence restriction.
- An assessment candidate binds the stable `KnowledgeClaimId`, exact **meaning revision**, *considered evidence head*, and trusted verifier ID. The caller must supply the current heads, and stale expected revision/head is denied.
- Sufficient permitted evidence is required for a **positive** candidate; unknown/insufficient evidence denies it. Assessment is not an asserted truth score, automatic verification, source-rights approval, publication decision or new editorial queue.
- A changed meaning revision does not inherit an old assessment. Cosmetic changes that preserve meaning and evidence heads need not create a new revision. Supplemental citation-only events preserve the old meaning assessment historically but do **not** extend it to the new evidence head.

## Trust and next required application integration

The domain core intentionally **does not mint trusted principals, authorize V, consult evidence rights, persist an assessment, generate audit, or commit a DB transaction**. The domain input is **not safe to accept directly from HTTP clients**. In particular, the `scopedAuthority`, `trustedVerifierPrincipalId`, `authorPrincipalId`, material editor list, current revision/evidence heads and `evidenceAdequacy` must be read from trusted Member 1/3 application adapters; do not accept a caller's alleged `allow`, authorship, editor history or adequacy as proof.

An authorized future handler must:
1. Resolve principal from the trusted session and check exact operation/type/object `V` grant with default deny.
2. Load the actual current claim meaning and **all** relevant author/material-editor identities plus permitted traceable evidence; evaluate D10/D16 adequacy independently from any client's claims.
3. Compare the provided expected revision and evidence head to the current database snapshot, then evaluate this pure decision.
4. Recheck scope, independence, current heads and evidence sufficiency at the physical commit boundary; persist a protected, revision-bound assessment together with mandatory D11 audit in one transaction.
5. Deny on missing authoritative editor history, unavailable security adapters, stale heads, missing audit or uncertain commit. Do not issue real privileges, publish protected fields or use unapproved source data.

**Independent of unmerged PR #75:** only existing `main` Knowledge domain identity is imported; this slice has no audit provider, migration, API route or NestJS dependency. The operational persistence and audit integration belong in a later PR after their contracts are accepted and dependent changes become available.

## Tests

Run `npm test -- --runTestsByPath test/verification-domain.spec.ts`, plus project typecheck/build/lint/format and regression suites. The tests are pure synthetic domain unit tests; they do **not** demonstrate actual V authorization, DB atomicity, real source adequacy, a completed PA/PM acceptance matrix, or production readiness.
