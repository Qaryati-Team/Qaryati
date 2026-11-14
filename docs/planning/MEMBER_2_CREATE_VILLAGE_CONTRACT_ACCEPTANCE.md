# Member 2 — CreateVillage Application Contract Acceptance

## Decision metadata

- **Decision date:** November 14, 2026
- **Decision authority:** Project Owner and Member 2
  [@Ahmad501-ai](https://github.com/Ahmad501-ai)
- **Related issue:**
  [#27 — Village, Geography and Population](https://github.com/Qaryati-Team/Qaryati/issues/27)
- **Related decision:**
  [E16 — Restricted CreateVillage Application Core Authorization](PHASE_4_VIL01_CREATE_APPLICATION_EXCEPTION_E16.md)
- **Status:** **ACCEPTED — MEMBER 2 CONTRACTS ONLY; E16 REMAINS PROPOSED — NOT EFFECTIVE**
- **Reviewed baseline:** `1813c83ac0c82e52ecc67bd04bc3042acd9d5b39`,
  the human merge of [PR #45](https://github.com/Qaryati-Team/Qaryati/pull/45)

## 1. Purpose and authority boundary

The Project Owner and Member 2 explicitly accept only the nine Member 2-owned
CreateVillage application contract proposals listed below. This record does not
accept, alter or approve contracts owned by Member 1, Member 4 or a shared
transaction owner. It does not activate E16, authorize application code or
change any Phase 2, M3, U01, U02, U04 or U05 status.

The accepted contracts are framework-independent application boundaries. They
do not select NestJS, REST, TypeORM, PostgreSQL, migrations, authentication,
audit persistence or frontend behavior.

## 2. Accepted Member 2 contracts

### M2-CV-01 — Command content

`CreateVillageCommand` contains Village names, identity context, geography and
a nonblank change reason.

### M2-CV-02 — No authoritative caller context

`CreateVillageCommand` does not carry an authoritative actor, grant, timestamp
or Village ID.

### M2-CV-03 — Minimal success result

`CreateVillageResult` returns only `VillageId`.

### M2-CV-04 — Opaque ID supplier

`VillageIdSupplier.next()` supplies an opaque `VillageId`.

### M2-CV-05 — Insert-only repository operation

`VillageRepository.insert(village, transactionContext)` inserts one admitted
Village using the supplied transaction context. The operation is insert-only.

### M2-CV-06 — Stable-ID conflict

A stable Village ID collision produces the application outcome
`village-id-conflict`.

### M2-CV-07 — Application outcomes

The framework-independent application outcomes are:

- `invalid-village`;
- `not-authorized`;
- `village-id-conflict`; and
- `unavailable`.

This acceptance does not define HTTP status codes or approve Member 1's denial
semantics. It accepts only the outcome vocabulary used by Member 2's
application boundary.

### M2-CV-08 — Domain Core reuse

`CreateVillageHandler` must construct values through the existing Village
Domain Core and call `Village.admit()`. The handler does not duplicate Village
name, identity-context, geography or admission invariants.

### M2-CV-09 — Excluded repository behavior

Name lookup, automatic merge, upsert and update are excluded from the
CreateVillage repository contract and handler flow.

## 3. Contracts explicitly not accepted by this record

The following remain unresolved and retain their existing owners:

### Member 1 — Identity and Access

Member 1 or the authorized identity/access owner must accept:

- the trusted-principal representation;
- the exact Create Village operation and information type;
- the creation-scope representation and derivation;
- default-deny and denial semantics; and
- the mechanism that keeps authorization valid through commit.

This record does not infer authority from a Contributor label, future Village
ID, name, geography or administrative affiliation.

### Shared transaction contract

The Project Owner/team must identify the authorized owner and accept:

- the exact `UnitOfWork` contract;
- creation and opacity of the transaction context;
- propagation of one context to policy, Village insertion and audit;
- commit only after all required operations succeed; and
- rollback behavior for every mandatory failure.

The existing illustrative Unit of Work notation is not promoted to an accepted
signature by this record.

### Member 4 — Verification and Audit

Member 4 or the authorized audit-contract owner must accept:

- the canonical creation action, proposed as `VillageCreated`;
- the typed Village target and stable `VillageId` reference;
- trusted actor and server-time sources;
- use of the nonblank command reason as the audit explanation;
- append behavior using the shared transaction context; and
- mandatory audit/target failure causing the Village write to roll back.

[PR #42](https://github.com/Qaryati-Team/Qaryati/pull/42) remains supporting
design evidence only unless its contracts receive explicit authorized
acceptance.

### Independent human review and E16 activation

E16 remains **PROPOSED — NOT EFFECTIVE**. Its remaining activation conditions
include authorized acceptance of the shared contracts above, an identified
independent implementation reviewer, required independent human review evidence
and all applicable repository protection and human-merge requirements. This
Member 2 acceptance does not satisfy those conditions on another owner's
behalf.

## 4. Effect of this decision

This record satisfies only E16's requirement for explicit acceptance of the
Member 2 command/result, ID supplier, insert-only repository and application
failure contracts. CreateVillage implementation remains blocked until every
other E16 activation condition is retrievably satisfied and E16 is made
effective through the required governance workflow.
