# Member 4 — VER-01, Controlled Retirement and integrated quality closeout

**Review date:** 2026-12-04. **Scope:** course-project backend, isolated/synthetic evidence. **Acceptance:** not a production release decision; do not activate protected routes or permissions from this report.

This is the acceptance mapping for [Issue #29](https://github.com/Qaryati-Team/Qaryati/issues/29). The original six-page assignment requires the team to define and enforce who may verify/remove information, audit significant modifications and preserve correct/safe integration. It does **not** require a named `VER-01` endpoint or prescribe a particular retirement API. These two workflows are selected **team design**, not separately imposed assignment endpoints.

## 1. Verified existing implementation and open integration

| Workstream | Already present in merged code | Remaining acceptance work |
| --- | --- | --- |
| VER-01 | Domain independent-assessment decision; unregistered `AssessKnowledgeApplication`; `PostgresVerificationAssessment` and `KnowledgeAssessmentRecorded` D11; isolated PostgreSQL/synthetic authorization and rollback regressions ([#129](https://github.com/Qaryati-Team/Qaryati/pull/129), [#148](https://github.com/Qaryati-Team/Qaryati/pull/148), [#152](https://github.com/Qaryati-Team/Qaryati/pull/152), [#153](https://github.com/Qaryati-Team/Qaryati/pull/153), [#156](https://github.com/Qaryati-Team/Qaryati/pull/156)). | Trusted actual current-meaning and adequate-origin source/rights provider composition, operational V grant with independently known material-editor history, approved API/runtime registration if required by the chosen acceptance scope, and joined end-to-end PostgreSQL/security proof. The current application remains deliberately unregistered and fails closed without injected adapters. |
| Controlled retirement | Unregistered `RetireKnowledgeApplication`, `PostgresRetirementStore` active→retired retention, immutable `KnowledgeRetired` Audit, synthetic negative cases and PostgreSQL provenance rollback ([#143](https://github.com/Qaryati-Team/Qaryati/pull/143), [#160](https://github.com/Qaryati-Team/Qaryati/pull/160), [#169](https://github.com/Qaryati-Team/Qaryati/pull/169)). | Actual accepted T_C/U01 approval evidence, trusted exact-target/current meaning providers in the owning UoW, full composed same-transaction retirement+Audit with security/revocation/concurrency tests and protected/public exclusion rules, and approved route composition only if required. Do not equate test-only T_C fixtures with real grants. |
| Cross-module D11 / SEC-02 | Real `VillageCreated` Audit, bounded Population/Knowledge/Reservation D11, revised PA-08 composition from [#158](https://github.com/Qaryati-Team/Qaryati/pull/158), and correction Citation + two distinct D11 actions from [#171–#174](https://github.com/Qaryati-Team/Qaryati/pull/174) on unregistered opt-in migrations. | Reconcile mandatory trust/physical transaction/security/rollback checks for whatever operations are actually registered and eligible; do not infer runtime/public authorization from isolated integration. |
| Performance / toolchain | [#146](https://github.com/Qaryati-Team/Qaryati/pull/146) provides accepted bounded k6 before/after course evidence. Local Docker+PostgreSQL, TypeScript/TypeORM and CI exist. | Final cross-check of actual deployment instructions, API documentation and tests for the **registered** endpoints; transparently state read-route fail-closed U02 state and mixed write performance. |

## 2. Focused test additions in this PR

- VER-01: malformed trusted target snapshots deny before writer/Audit/commit; a revoked adequate-evidence decision after a mandatory Audit denies the owning transaction.
- Retirement: missing/denied/unavailable target paths cause no write; malformed protected snapshots deny; an exception from the mandatory writer results in no Audit/commit.

These are **synthetic regression tests** of existing fail-closed application code. They are not evidence of complete live runtime composition or newly issued permissions. Execute the exact-head GitHub quality/Jest and PostgreSQL jobs and record pass/fail/skip totals before any merge.

## 3. Final acceptance decision table

| Decision | Owner / necessary evidence | Status |
| --- | --- | --- |
| Course team can claim defined and consistently enforced verify/remove permission policy | Project Lead + Identity owner; exact policy mappings, denial cases, documentation and demonstrated code | **Partially evidenced**; team policy exists, operational V/T_C authority remains unproven |
| Can claim exact persisted verification/retirement app+Audit end-to-end | Member 4 with Members 1/3; actual provider composition, same-transaction PostgreSQL success/rollback, independent scope and source evidence | **INCOMPLETE** |
| Can enable public/protected output and live routes | Accountable grant/classification/source-rights owners; U01/U02/U04 and actual route-projection authorization | **BLOCKED**; no invented grants, blanket access or public disclosure |
| Can claim mandatory performance exercise completed for bounded workload | Project Lead's [accepted PERF-01 checkpoint](https://github.com/Qaryati-Team/Qaryati/issues/29#issuecomment-7348582127) | **COMPLETE with explicit limitations** |
| Can close Issue #29 | Project Lead after checking which accepted course deliverables remain and resolving or explicitly deferring blockers | **OPEN** |

## 4. Constraints and next decision

The [runtime inventory](../architecture/RUNTIME_IMPLEMENTATION_STATUS.md) states that `AppModule` registers Village, Identity and Audit but not Knowledge or Verification/Retirement controllers; its Population/Knowledge code and synthetic grants do not make production endpoints available. The original university scope permits the team to choose a safe verification/removal mechanism; it does not require manufacturing actual user appointments, signed public classifications or licensed third-party data.

**No route/provider/migration activation, actual U01/U02/U04 grant creation, real data ingestion, or production claim is made here.** Keep #29 OPEN. The Lead should explicitly determine whether a bounded fail-closed backend plus documented absent operational authority meets the course's selected acceptance target, or whether trusted additional VER-01/retirement adapter composition is required. That determination is a separate evidence-based acceptance decision, not a default implicit pass.

Sources: [original assignment traceability](../requirements/REQUIREMENTS_TRACEABILITY.md), [functional requirements FR-021–FR-024](../requirements/FUNCTIONAL_REQUIREMENTS.md), [team implementation plan](../planning/TEAM_IMPLEMENTATION_PLAN.md), [runtime implementation status](../architecture/RUNTIME_IMPLEMENTATION_STATUS.md), and [Issue #29](https://github.com/Qaryati-Team/Qaryati/issues/29).
