# Village persistence slice

Village persistence within Issue #27 stores the immutable aggregate snapshot
through TypeORM/PostgreSQL. Protected creation and PATCH use the shared Identity
UnitOfWork and mandatory Audit.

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

## Revision-safe updates

`VillageRevision1795800000000` adds a positive integer revision with default
1 for existing and newly inserted rows. `VillageUpdatedAudit1795810000000`
extends the action check to allow `VillageUpdated` while retaining historical
`VillageCreated` evidence, foreign keys and append-only triggers. Apply the
forward migrations explicitly. Automatic downward migrations would discard
revision or Audit semantics and are refused.

Under the shared READ COMMITTED UnitOfWork, IAM locks precede the exact
Village row lock. The update port rebuilds the domain snapshot from the
locked Village. Material updates compare and increment the revision with
a conditional SQL update before reconciling changed child sections. Child
collections are keyed by Village ID and ordinal. Existing matching rows are
retained, obsolete child rows are removed, and the Village row and its
external references are preserved. The existing deferred integrity checks
still apply.

The Audit adapter appends trusted actor, exact Village target and change
reason using the same transaction; PostgreSQL supplies the timestamp.
Audit or final authorization failure rolls back the revision and all child
changes. A current-revision no-op writes nothing. The protected receipt
exposes only the Village ID and revision.

The HTTP PostgreSQL suite applies both migrations over an existing Village
and creation Audit record in a disposable schema. It uses synthetic grants
and the actual TypeORM, policy and Audit adapters to test revision changes,
concurrent conflict, no-op behavior and Audit failure rollback. Real
provisioning and U01/U02 decisions remain outside this slice. The Audit
contract extension is recorded for Member 4 review.
