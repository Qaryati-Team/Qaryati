# Population D11 — isolated typed Audit foundation

**Status:** implementation candidate for Member 4 review; **not registered, merged or activated**. Related: [#29](https://github.com/Qaryati-Team/Qaryati/issues/29), [#71](https://github.com/Qaryati-Team/Qaryati/issues/71), [#72](https://github.com/Qaryati-Team/Qaryati/issues/72).

## Two independent mandatory events

| Action | Immutable typed target | Audit FK |
| --- | --- | --- |
| `PopulationObservationAdmitted` | `population_observation(id)` | `population_d11_audit_event.observation_id ON DELETE RESTRICT` |
| `PopulationCitationEvidenceAppended` | `population_citation_event(event_id)` | `population_d11_audit_event.citation_event_id ON DELETE RESTRICT` |

The table permits exactly one nonnull target per supported action, holds a trusted human `iam_principal(id)` FK, nonblank reason and PostgreSQL `clock_timestamp()`, and forbids UPDATE/DELETE/TRUNCATE. Partial unique indexes prohibit duplicate mandatory event targets. Existing `VillageCreated`, `VillageUpdated`, observation and Citation storage/guards remain unchanged. Existing observation→Village and citation→observation/Citation-head constraints preserve identity; the provider checks the exact target/Village association before append.

`PopulationD11Audit1795820000000` is a **forward-only, opt-in** migration. It must follow `PopulationObservationPersistence1794780000000` and `CitationEvidence1795340000000` in the same isolated schema. It is **not** added to `DATABASE_MIGRATIONS` or registered in `AuditModule`; no runtime, privileges or public Audit readers are enabled.

## Actor provenance and integration seam

`PostgresPopulationD11Audit` consumes the existing `PopulationObservationAudit` and `CitationPersistenceAudit.appendPopulation` ports. It resolves admission identity only from `AuthenticationService.actor(principal)`. Citation's existing consumer port supplies **an actor ID rather than a trusted principal**, so an authorized host must call `bindCitationActor(transaction, principal)` **within the owning transaction before calling the Citation persistence adapter**, using the same AuthenticationService that authenticated the principal. The provider rejects missing binding, mismatched event.actorId, forged identity, mismatched observation/Village, or missing actual event. This private binding does not grant Source-use, Source Attribution W or Population W; the host's independent authenticating/authorizing guards and final SEC-02 checks remain mandatory.

The admission append also records the **same authenticated actor** in the transaction-bound binding, refusing any different previously bound Citation actor; conversely, Citation actor binding refuses a different previously recorded admission actor. Both call orders are checked and mismatch poisons the entire UnitOfWork even if an inner exception is caught. Isolated PostgreSQL tests stage observation/Citation-head/Citation event writes, provoke the cross-principal mismatch in either order, and assert no durable writes after rollback. A matching binding-first path succeeds.

The provider uses `IdentityUnitOfWork.manager(transaction)` exclusively; no new DataSource/transaction/commit, no best-effort fallback. Failed append poisons the transaction through `IdentityUnitOfWork.deny`, even if the caller catches the error. `appendKnowledge` fails closed; Knowledge D11 needs its own reviewed provider. Admission/Citation writes, both event appends, Citation-head advancement and reservation consumption must all share one owner/QueryRunner; complete integrated host composition remains outstanding.

## PostgreSQL evidence and explicit limits

The opt-in `test/population-d11-audit.integration.ts` exercises real migrations, the two inserts and Audit appends in a single owning transaction (matching backend PID and txid), missing/mismatched typed targets and actor binding, caught mandatory failure, restrictive FKs, mutation guards, trusted database time and forward-only down rejection. It uses only synthetic observations and principals in a loopback `_test` database.

This does **not** establish the accepted Member 1 reservation issuer/original exact grant and assignment provenance, Member 3's production Source-use/Citation composition, U01/U02/U04 permissions or any application controller. It is not proof of final SEC-02 revocation/evidence-CAS behaviour in a fully integrated host. Future acceptance requires focused owner reviews, actual combined admission/revocation PostgreSQL regressions, and exact-head CI before enabling any runtime registration.

The generic `PopulationObservationAdmitted` semantics and typed target are accepted as an engineering contract, **not** as an operational user authority or final PR acceptance.
