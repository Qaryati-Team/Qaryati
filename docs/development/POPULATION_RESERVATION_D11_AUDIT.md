# Reservation Lifecycle D11 — bounded Member 4 implementation

**State:** isolated, unregistered implementation candidate for [#29](https://github.com/Qaryati-Team/Qaryati/issues/29) / [#71](https://github.com/Qaryati-Team/Qaryati/issues/71). **No runtime registration, real S grant, operational protected write, public route or production authorization.** Requires merged [#132](https://github.com/Qaryati-Team/Qaryati/pull/132) reservation/original approval provenance.

## Four independent mandatory events

| Action | Exact immutable identity | Owner operation |
| --- | --- | --- |
| `PopulationReservationGrantAssigned` | reservation UUID and exact original grant UUID | issuing transaction after grant + reservation insert |
| `PopulationReservationIssued` | same exact reservation and grant, distinct event | same issuing transaction |
| `PopulationReservationRevoked` | same exact reservation and grant, original assignment plus fresh revoke approval | revoke grant, then revoke reservation, then Audit |
| `PopulationReservationConsumed` | same exact reservation/grant and persisted observation ID | admission/Citation/both Population D11 writes, consume reservation, then lifecycle Audit |

The opt-in forward-only `PopulationReservationD11Audit1795920000000` migration runs **only in isolated tests/manual approved development**, after `PopulationReservation1795900000000`, and is absent from `DATABASE_MIGRATIONS` and the runtime `AuditModule`. Typed `ON DELETE/UPDATE RESTRICT` FKs protect reservation, original grant, actor, recipient, original approver/executor, fresh operation approver and consumed observation. An INSERT guard checks persisted reservation/grant pairing, exact original issue approval and event-to-transition correspondence, including the consuming physical PostgreSQL transaction. A unique `(reservation_id,action)` prevents duplicate lifecycle evidence. PostgreSQL supplies event time and immutability triggers reject UPDATE, DELETE and TRUNCATE. Automatic down migration is deliberately rejected.

`PostgresPopulationReservationD11Audit` implements Member 1's existing `PopulationReservationAudit` consumer contract. It resolves the authenticated human with `AuthenticationService.actor`, verifies factory-created target IDs, persisted exact reservation/grant/original approval, and fresh operation-specific approval for issuance/revocation. Consumption uses the original approval history and does **not** invent a new approval. Every append uses `IdentityUnitOfWork.manager(transaction)` and fails closed through `deny(transaction)` even when a caller catches the error. It never issues authority or creates a transaction.

The existing opt-in reservation PostgreSQL suite exercises the real provider in successful issue + consumption, issue + revocation, operation-unique audit evidence, append-only retention and required failure rollback. Synthetic fixture policy/approver participants **do not** prove U01 real delegation, U04 Source-use or PA-08 assessment authority. Full Member 2/3 production host composition, final cross-module verification, independently evidenced human grants, and operator deployment safety remain separate gates.

**Review focus:** original-grant binding, distinct issue-vs-revoke approval provenance, exact actor identity, SQL insert guard/append-only guarantees, physically owned transaction and caught-failure rollback. No merge before exact-head quality and dedicated PostgreSQL CI; record any opt-in skips separately.
