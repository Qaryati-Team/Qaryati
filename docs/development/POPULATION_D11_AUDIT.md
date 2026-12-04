# Population D11 — isolated typed Audit foundation

**Status (2026-12-04):** this note preserves the earlier isolated admission/Citation Audit foundation described below. That foundation and the later POP-REV correction Audit have distinct migrations and activation boundaries. The exact-revision correction Audit was merged in [PR #174](https://github.com/Qaryati-Team/Qaryati/pull/174), but its migration remains opt-in/unregistered and it is not a runtime HTTP capability. See the current correction section below. Related: [#29](https://github.com/Qaryati-Team/Qaryati/issues/29), [#71](https://github.com/Qaryati-Team/Qaryati/issues/71), [#72](https://github.com/Qaryati-Team/Qaryati/issues/72).

## Two independent mandatory events

| Action | Immutable typed target | Audit FK |
| --- | --- | --- |
| `PopulationObservationAdmitted` | `population_observation(id)` | `population_d11_audit_event.observation_id ON DELETE RESTRICT` |
| `PopulationCitationEvidenceAppended` | `population_citation_event(event_id)` | `population_d11_audit_event.citation_event_id ON DELETE RESTRICT` |
| `PopulationRevisionCorrected` (POP-REV correction slice) | Exact persisted successor `(observation_id, revision_number)` plus its new exact-revision Citation receipt | Implemented by the separate correction D11 migration/provider in PR #174; see below. |

The table permits exactly one nonnull target per supported action, holds a trusted human `iam_principal(id)` FK, nonblank reason and PostgreSQL `clock_timestamp()`, and forbids UPDATE/DELETE/TRUNCATE. Partial unique indexes prohibit duplicate mandatory event targets. Existing `VillageCreated`, `VillageUpdated`, observation and Citation storage/guards remain unchanged. Existing observation→Village and citation→observation/Citation-head constraints preserve identity; the provider checks the exact target/Village association before append.

`PopulationD11Audit1795820000000` is a **forward-only, opt-in** migration. It must follow `PopulationObservationPersistence1794780000000` and `CitationEvidence1795340000000` in the same isolated schema. It is **not** added to `DATABASE_MIGRATIONS` or registered in `AuditModule`; no runtime, privileges or public Audit readers are enabled.

## Current POP-REV correction Audit — merged PR #174

The correction-specific Audit slice is implemented and merged. It adds a distinct append-only `PopulationRevisionCorrected` action; it does not reuse `PopulationObservationAdmitted` or collapse the Citation evidence event into the correction event.

- The Audit participant consumes the host-recognized correction participation and the actual persisted Member 3 Citation receipt.
- It correlates the exact persisted successor revision, new Citation event, Observation, Village, Source, authenticated human actor and correction reason.
- Successor insert/current-head CAS, Citation/evidence-head CAS, `PopulationCitationEvidenceAppended` and `PopulationRevisionCorrected` use the same owning physical transaction. Mandatory participant failure poisons the owner and rolls back the new write set.
- Member 4's correction migration is `1800030000000`, following Member 2 `1800010000000` and Member 3 `1800020000000`. All three POP-REV migrations remain opt-in/unregistered and are not added to the normal application migration list.
- Hosted PostgreSQL 18 evidence: [run #47299108548](https://github.com/Qaryati-Team/Qaryati/actions/runs/47299108548), restricted job [#144926996937](https://github.com/Qaryati-Team/Qaryati/actions/runs/47299108548/job/144926996937). Citation passed 12/12 and the composed D11 correction suite passed 16/16 (28/28 total, zero skips).

**Boundary:** the Source-use decision provider in this automated acceptance is synthetic. This proves the isolated coursework transaction contract, not an operational Source-use authority, U02/U04 approval, runtime registration or public disclosure. See the [Issue #27 coursework closeout](ISSUE_27_COURSEWORK_CLOSEOUT.md).

## Actor provenance and integration seam

`PostgresPopulationD11Audit` consumes the existing `PopulationObservationAudit` and `CitationPersistenceAudit.appendPopulation` ports. It resolves admission identity only from `AuthenticationService.actor(principal)`. Citation's existing consumer port supplies **an actor ID rather than a trusted principal**, so an authorized host must call `bindCitationActor(transaction, principal)` **within the owning transaction before calling the Citation persistence adapter**, using the same AuthenticationService that authenticated the principal. The provider rejects missing binding, mismatched event.actorId, forged identity, mismatched observation/Village, or missing actual event. This private binding does not grant Source-use, Source Attribution W or Population W; the host's independent authenticating/authorizing guards and final SEC-02 checks remain mandatory.

The admission append also records the **same authenticated actor** in the transaction-bound binding, refusing any different previously bound Citation actor; conversely, Citation actor binding refuses a different previously recorded admission actor. Both call orders are checked and mismatch poisons the entire UnitOfWork even if an inner exception is caught. Isolated PostgreSQL tests stage observation/Citation-head/Citation event writes, provoke the cross-principal mismatch in either order, and assert no durable writes after rollback. A matching binding-first path succeeds.

The provider uses `IdentityUnitOfWork.manager(transaction)` exclusively; no new DataSource/transaction/commit, no best-effort fallback. Failed append poisons the transaction through `IdentityUnitOfWork.deny`, even if the caller catches the error. `appendKnowledge` fails closed; Knowledge D11 needs its own reviewed provider. For the earlier initial-admission/reservation lifecycle slice, admission/Citation writes, event appends, Citation-head advancement and reservation consumption still have their own separate acceptance boundary. The POP-REV correction composition is separately implemented and tested in PRs #172–#174 as described above.

## PostgreSQL evidence and explicit limits

The opt-in `test/population-d11-audit.integration.ts` exercises the earlier admission/Citation Audit foundation with real migrations, two inserts and Audit appends in a single owning transaction (matching backend PID and txid), missing/mismatched typed targets and actor binding, caught mandatory failure, restrictive FKs, mutation guards, trusted database time and forward-only down rejection. It uses only synthetic observations and principals in a loopback `_test` database. The separate `test/population-correction-d11-audit.integration.ts` suite supplies the POP-REV correction evidence summarized above.

This earlier admission/reservation Audit foundation does **not** establish the Member 1 reservation issuer/original exact grant and assignment provenance, the operational Source-use authority, U01/U02/U04 permissions or an application controller. Its remaining admission/reservation lifecycle questions are separate from the POP-REV correction composition merged in PR #174 and described above. It is not evidence of public/runtime activation. Any future operational enablement still requires the applicable authority, revocation and route-level checks.

The earlier `PopulationObservationAdmitted` semantics and typed target remain distinct from the merged POP-REV `PopulationRevisionCorrected` action. The correction implementation has passed its isolated exact-head PostgreSQL acceptance in PR #174, but neither slice grants operational user authority or U02/U04 publication rights.
