# Controlled Retirement — Member 4 application contract

**Scope:** [Issue #29](https://github.com/Qaryati-Team/Qaryati/issues/29), D06/D09/D11/D14/D15, PA-21/22/33, U01/U02. The current work is a **synthetic-tested, unregistered application boundary**, **not an operational retirement endpoint**.

## Guaranteed at the application boundary

1. Only a trusted **human** authenticated session is accepted. Client input contains the factory-created Village/Knowledge IDs, expected meaning revision and nonblank explanatory reason; client-supplied actor, grant, approval, public-visibility fields, archive/deletion options are rejected.
2. The existing `PolicyDecision` checks the **exact** `Retire Information / T_C / Historical Knowledge` object scope *before* reading the target. It performs the separate D14 approval/delegation and grant, session and expiry rechecks at commit. Ordinary production IAM deliberately blocks `T_C` without the as-yet-unmet U01 authority appointment/approval evidence.
3. The target adapter must lock the actual Knowledge/Village association and meaning revision. Only current **active** records with matching expected revision may transition to retired. A previously retired record or changed revision is a conflict.
4. A participating writer must implement **atomic active-to-retired CAS**, preserve every Knowledge revision/citation/source row and exclude the retired item from public retrieval at the actual read/query layer. This application does not create a schema, does not implement the public read layer and does not silently change D15 classification.
5. A separately approved **typed retirement D11 audit event** with trusted principal, reason and database timestamp is mandatory in the *same physical PostgreSQL transaction*; no `VillageCreated` reuse, best-effort logging, independent commit or destructive cascade is permitted. Target state and same-manager participation are rechecked before/after write and at commit. Any error or missed audit must roll back.
6. The `retirementBlocksOrdinaryPublic` pure guard fails closed for retired or unknown lifecycle, and may only be used as an **additional veto**: even active content still requires genuine U02 approved field-specific public eligibility.

## Missing / intentionally not activated

No live `T_C` authority, approver appointment, assignment execution, typed retirement D11 event, retained-row database retirement migration, authoritative target/lock adapter, approved public projection or HTTP controller exists here. Their acceptance and operational test evidence are prerequisites; no actual shared/production data are touched. Existing proof is only policy/domain/application test fixtures, **not** an end-to-end retired-content/public-visibility demonstration. Real targeted PostgreSQL concurrency and rollback tests, and U01/U02/U04 evidence, remain mandatory.

## Verification

Run `npm test -- --runTestsByPath test/retirement-application.spec.ts`, plus typecheck, build, lint, format and integration CI on the final commit. The positive lifecycle path requires synthetic `identityFixture(true)` only; it must be denied using the ordinary policy fixture.
