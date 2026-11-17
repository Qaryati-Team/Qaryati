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
  ordinals. Names are deliberately not globally unique.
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
