# Village persistence slice

This Issue #27 slice implements only the insert-only TypeORM/PostgreSQL
persistence boundary for an already admitted `Village`. It does not register a
NestJS module, add an HTTP endpoint, or provide authorization, audit, or a
second global Unit of Work.

## Physical representation decision

The Domain Core has structured, ordered identity facts and geography knowledge
states, while the older candidate ERD used an insufficient `identity_context
TEXT` placeholder and did not settle explicit geography-state storage. This
slice records the following Member 2 persistence decision:

- Village IDs are opaque nonblank `text` primary keys. They are not coerced to
  UUID and are never derived from names.
- Name uses and their possibly overlapping roles are normalized into
  `village_name` and `village_name_role`, preserving input order with explicit
  nonnegative unique ordinals. Ordinal gaps are allowed; reconstruction sorts
  ascending without changing collection meaning. Every persisted name must
  have at least one role at transaction commit. Names are deliberately not
  globally unique.
- Resolved identity facts use ordered `village_identity_fact` rows with checked
  supported kind codes. Admitted Village rows store only the supported
  `resolved` status; unresolved candidates remain outside this repository.
- Administrative affiliation and geographic proximity use separate tables.
  Their `known`, `unknown`, `not-applicable`, and `not-verified` states are
  explicit checked values, never inferred from missing rows.
- Place references are owned immutable snapshots because the current Domain
  Core gives `PlaceReference` no stable shared identity. This avoids inventing
  deduplication or claiming that a referenced place is a managed Village.
- A deferred completeness constraint checks that an inserted Village has a
  current/common name role, at least one identity fact, both geography state
  rows, and the state-appropriate proximity-place cardinality at commit.

## Role integrity and transaction isolation contract

`VillagePersistence1794750000000` is already merged and may already be applied,
so it is never edited in place. The forward-only migration
`VillageNameRoleIntegrity1794760000000` adds the following on top of it. Fresh
installations and already-migrated databases run the same sequence and reach
the same schema.

- **Every name keeps a role.** The deferred check now also runs for
  `village_name` inserts, updates and deletes. It rejects any committed
  Village whose name has no `village_name_role` row, with SQLSTATE `23514` and
  constraint name `village_name_requires_role`. A role moved between names or
  Villages re-validates every affected Village.
- **Upgrade preflight.** The forward migration refuses to run, with the same
  SQLSTATE and constraint name, while any existing name has no role. Those rows
  must be remediated first, because the historical schema did not check them.
- **Atomic installation.** The migration runs only inside a transaction. It
  throws if none is active, so never run it with `migrationsTransactionMode`
  or `migration:run -t` set to `none`. The project's runtime and CLI default
  (TypeORM `"all"`) runs all pending migrations in one transaction.
  - Before the preflight, the migration locks all seven Village tables
    parent-first, `IN SHARE ROW EXCLUSIVE MODE`. That blocks every concurrent
    write but allows reads.
  - It holds the locks until commit, so no writer can commit a roleless name
    between the preflight and the installed triggers.
  - An earlier writer makes the migration wait; the preflight then sees that
    writer's committed rows.
  - A later writer waits for the migration and is then checked by the new
    triggers.
  - `down()` takes `ACCESS EXCLUSIVE` locks in the same order.
  - The pool's 3 s `statement_timeout` also bounds a lock wait. A timeout
    rolls the migration back safely.
- **Isolation.** Village writes are supported only under READ COMMITTED (the
  PostgreSQL default and the application's Unit of Work) or SERIALIZABLE.
  - Under READ COMMITTED, the commit-time check locks the Village row
    (`SELECT … FOR UPDATE`). Its later queries see concurrently committed
    deletions, so two transactions cannot each remove a different last role.
  - SERIALIZABLE detects the same write skew and aborts one transaction
    (`40001`).
  - REPEATABLE READ keeps its start-of-transaction snapshot even after the lock
    wait, so it cannot guarantee the invariant. Any Village write that reaches
    the integrity trigger under REPEATABLE READ is rejected at commit with
    SQLSTATE `0A000`. Read-only REPEATABLE READ transactions are unaffected.
- **No TRUNCATE.** TRUNCATE fires no row-level triggers, so it is rejected on
  all seven Village tables, including `TRUNCATE … CASCADE`, with SQLSTATE
  `0A000`. Reset a test schema by dropping it or reversing the migrations. To
  clear rows, delete child tables first, then `village`, in one READ COMMITTED
  transaction. The deferred checks skip Villages whose row was deleted.
- **Reversal.** The forward migration's `down()` removes the TRUNCATE guards
  and the `village_name` trigger. It also restores the historical trigger
  function exactly.

These are database-level guarantees. Privileged operations that bypass
triggers are outside this contract. Examples are a superuser setting
`session_replication_role = replica`, or a table owner running
`ALTER TABLE … DISABLE TRIGGER`.

The adapter uses only `insert`; it has no name lookup, update, upsert, merge, or
independent commit. It receives an opaque application `TransactionContext` and
asks an injected `VillageTransactionManager` for the transaction-scoped
TypeORM `EntityManager`.

## PR #54 integration boundary

PR #54 proposes the shared opaque context and an `IdentityUnitOfWork` with a
transaction-scoped `manager(context)` method. The narrow
`VillageTransactionManager` seam is structurally compatible with that proposal
but this branch does not import its unmerged files, change global database
registration, or create a competing Unit of Work. The Issue #26 continuation now registers both existing migrations and composes
the handler with the real repository and shared UnitOfWork. Missing AUD-01
still refuses success; test evidence providers are not production audit.

The PostgreSQL suite creates and removes only a uniquely named schema in an
explicit database whose name ends in `_test`. Synthetic transaction fixtures
prove repository participation and rollback, not end-to-end CreateVillage
authorization/audit integration. Production use still requires the shared
Unit of Work, mandatory Member 4 audit adapter, trusted authorization, explicit
migration registration, and integration evidence using one physical
transaction.
