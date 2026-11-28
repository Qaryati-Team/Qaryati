# Population observation reservation security

The unregistered Member 1 adapter implements the reservation side of the
existing Population initial-admission ports. It reuses opaque principal and
transaction capabilities, the existing IAM grant store and policy, and the
Population handler's independent Population W and trusted PA-08 participation.
[Member 1 contract](https://github.com/Qaryati-Team/Qaryati/issues/71#issuecomment-7202946632) · [Implementation decision](https://github.com/Qaryati-Team/Qaryati/issues/71#issuecomment-7216124211)

## Assignment and storage

Separate issuance starts a READ COMMITTED unit and takes the exclusive IAM
lock. A live authenticated executor must pass the canonical exact-scope
`Manage Access Assignments` policy and supply an independently established
approval/delegation decision bound to the exact recipient, operation, scope,
Village, Source, observation, reservation, original grant and purpose. The executor, approver
and recipient must be distinct. The authority provider rechecks its original
decision before commit. Privileged policy evaluation is restricted to isolated
synthetic composition. Issuance inserts the original exact Contributor W grant
and the reservation together with separate required assignment and issuance
Audit acknowledgements. Revocation takes the same exclusive IAM lock and
marks the grant bound to the locked reservation as revoked before transitioning
the reservation. Both updates and the required lifecycle Audit commit together
after final authorization. Revocation requires a fresh revoke decision and its
final recheck even when the original approval and reservation have expired. The
grant and reservation retain the original assignment provenance.

The opt-in migration creates the reservation table with restrictive references
to IAM principals and the original grant, Village, Source and (after
consumption) observation. The preallocated native ID is unique before its
observation exists. A per-ID lock serializes issuance with observation inserts.
A deferred constraint requires a reserved ID insert to be matched by exact
consumption in the same transaction. Existing unreserved IDs continue to work.
The reservation stores the original approval expiry separately from its usable
expiry. PostgreSQL requires finite timestamps, bounds the reservation expiry by
the approval expiry and checks the original grant for the same approver, executor,
recipient, approval reference, delegation reference and original approval expiry.
The reservation's trusted bindings and issuance provenance are immutable. The
bound grant cannot be reactivated or have its original approval or scope replaced.
Available may advance once to consumed or revoked. PostgreSQL requires the
bound grant to be revoked before allowing the revocation transition. Database
time bounds admission and finalization. Delete, truncate and reverse migration
fail closed.
The migration and services are outside runtime registration.

## Admission and rollback

Admission obtains shared IAM through the existing Population W policy, then
locks the reservation, inserts the observation and advances the evidence head.
The reservation's original grant must be the unique active
`Maintain Source Attribution` / `W` / `Source Attribution` grant on the exact
Population observation and Village. The adapter returns only the accepted
Population binding. Population W stays independent, and the Member 3
Source-use participant validates its separate intended-target decision before
protected lookup or insertion. The existing PA-08 path retains its exact
assessment and Citation binding.

The original grant, assignment provenance and session are rechecked after
deferred constraints. Consumption proves the exact row, immutable binding,
database expiry and current transaction identity. The observation, Citation, evidence head, both
typed D11 events and required lifecycle Audit share the same transaction.
An ignored denial, caught participant failure or aborted PostgreSQL transaction
prevents a successful receipt. The shared unit checks SQL liveness after final
authorization callbacks. An uncertain commit requires durable reconciliation
before replay.

## Lifecycle Audit evidence

| Action                             | Required provenance                                              |
| ---------------------------------- | ---------------------------------------------------------------- |
| PopulationReservationGrantAssigned | Original issue approval and exact reservation and grant          |
| PopulationReservationIssued        | Same issue approval and exact reservation and grant              |
| PopulationReservationRevoked       | Fresh revoke approval plus immutable original assignment history |
| PopulationReservationConsumed      | Original assignment history, grant and consumed observation      |

Consumption binds Audit to the reserved recipient. The assignment authority
resolves the independent approval and delegation for issue and revoke.
Persisted references serve as historical evidence.

## Acceptance coverage

| Requirement                                   | Executable evidence                                                                                                                                                                                                                                               |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Original grant and exact operation/type/scope | `original-reservation-grant.spec.ts` covers exact match, replacement, ambiguity, invalid grants, Population-only and Village-wide grants, and final expiry.                                                                                                       |
| Approval contract and provenance              | `population-reservation-audit.spec.ts` checks compile-time and runtime operation bindings. The PostgreSQL suite verifies the original expiry, immutable references, fresh revocation, and consumption with historical evidence.                                   |
| Issuance, assignment and persistence          | `population-reservation.integration.ts` covers separate authority, self-assignment, issuance/assignment Audit rollback, immutable lifecycle, restrictive references, reserved IDs and replay.                                                                     |
| Transaction and lock ordering                 | The same suite observes PostgreSQL blockers for issuance, double consumption and both revocation orderings, with commit and rollback variants.                                                                                                                    |
| Final authorization and atomicity             | The suite composes the existing Population and Citation repositories with real typed Population D11 Audit and synthetic rights/lifecycle participants. It verifies post-write expiry, denied Source-use, caught failures, exact transaction binding and rollback. |
| Existing gates                                | The focused SEC-02, Population Initial Admission/PA-08 and separate Village Read checks retain their existing suites and named regressions. The restricted reservation gate rejects skips, todos and missing tests.                                               |

Member 2 owns Population orchestration and PA-08. Member 3 owns the actual
intended-target Source-use and initial Citation participant. Member 4 owns
concrete reservation/assignment lifecycle Audit actions, schema, retention and
providers. The consumer ports require successful Audit and independent authority.
Operational assignment, F04 credential provisioning, U02 disclosure, U04
rights and runtime activation require their own evidence and decisions.
[SEC-02 acceptance](SEC02_ACCEPTANCE.md) · [Population #71](https://github.com/Qaryati-Team/Qaryati/issues/71) · [Audit #29](https://github.com/Qaryati-Team/Qaryati/issues/29)
