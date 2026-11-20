# AUD-01 — Protected VillageCreated audit foundation

Implementation scope: Member 4 backend Issue [#29](https://github.com/Qaryati-Team/Qaryati/issues/29), restricted to the accepted `VillageCreated` operation and stable typed `Village` target.

## Architecture

- `AuditModule` exports the existing `IMPORTANT_CHANGE_EVIDENCE` symbol; `VillageIntegrationModule.register([AuditModule])` consumes it without importing any audit persistence implementation.
- `PostgresImportantChangeEvidence` requires a live opaque `TransactionContext`, resolves the actor through `AuthenticationService.actor()`, rejects blank reasons or unsupported targets, and inserts using the **existing** `IdentityUnitOfWork.manager(transaction)`. It never creates a transaction, performs a separate commit or provides a fallback.
- `change_audit_event` is protected, append-only PostgreSQL evidence. The migration adds actual RESTRICT foreign keys to `iam_principal` and `village`, a canonical action constraint, nonblank reason, an index and a **database-generated `clock_timestamp()`**. DB triggers block UPDATE, DELETE and TRUNCATE; the migration refuses automatic destructive rollback.
- If audit append fails, the provider marks the owning transaction rollback-only and throws a generic error. `VillageAuditBridge` also treats missing/failed dependencies as mandatory failure. No audit read API or privileged G/T_C operation was added.
- Existing authenticated scoped CreateVillage policy remains responsible for authorization, expiry and precommit checks. The audit provider cannot create grants or verify claims.

## Database rollout

The migration `AuditVillageCreated1794770000000` is appended to the authoritative `DATABASE_MIGRATIONS` list. **`synchronize: false` and `migrationsRun: false` remain unchanged.** Never apply the migration to a shared or production database without a separate reviewed rollout/retention plan. In an isolated, disposable `_test` development database, run the existing explicit CLI migration command only after checking the target configuration.

## Executable evidence

- Unit: `npm test -- --runTestsByPath test/audit.spec.ts`
- PostgreSQL integration: `npm run test:integration -- --runTestsByPath test/audit.integration.ts`; requires the existing `IDENTITY_TEST_ALLOW_SCHEMA=true` guard and a dedicated database name ending in `_test`.
- Full static and regression checks: `npm run typecheck`, `npm run build`, `npm run lint`, `npm run format:check`, `npm test`, and the isolated PostgreSQL integration suite.

Integration fixtures create and remove only their own random test schema. No real Palestinian village/source content, operational users or credentials are provisioned.

## Still not in scope

Full F03 coverage for population, historical knowledge, citations, verification, retirement and privileged grants; protected audit inspection with real U01 authorization; external publication or provider access; production deployment; automatic schema migration; and complete canonical PA/PM/ST coverage. These require their own reviewed, tested slices.
