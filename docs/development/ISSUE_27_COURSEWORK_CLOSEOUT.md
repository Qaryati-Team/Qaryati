# Issue #27 — bounded university coursework closeout

**Disposition:** CLOSED — completed for the agreed university course deliverable  
**Decision date:** 2026-12-04  
**Project Lead:** @Ahmad501-ai  
**Course alignment:** Qaryati — Fall 2026; Dr. Amjad AbuHassan  
**Verified application-code baseline:** `main` at `12da2e57c18583d1695eae9570a0dd794363e951` (PR #174 merge). This document is a documentation-only closeout record; it does not change the application-code baseline.

## 1. Closeout decision and boundary

The Project Lead accepted Issue #27 as **complete for the bounded university coursework scope**. The decision follows the official course assignment and its evaluation rubric. It is not an instructor-issued grade, a claim of 100% rubric achievement, production readiness, public-disclosure approval, or operational-authority approval.

The closeout recognizes the delivered backend implementation, the merged cross-member correction integration, the isolated PostgreSQL evidence and the documentation already merged in PR #175. Operational/governance restrictions that were not required to demonstrate the bounded coursework slice remain explicit below.

## 2. Team delivery

| Member | Responsibility | Delivered evidence |
|---|---|---|
| Member 1 — Alaa | Identity and Access | IAM / SEC-02 foundations and coordination, including merged PRs #158 and #170. The final IAM boundary review confirms no new IAM grant or policy expansion is needed for the bounded correction implementation. |
| Member 2 — Ahmad | Village and Population | Immutable Population revision/current-head CAS and correction-host foundation (#168, #171), plus trusted post-stage recognition in merged PR #172. |
| Member 3 — Ameer | Knowledge and Sources | Correction-specific `population-correction-citation` participation, exact-revision Citation persistence/receipt and legacy Citation-to-Revision-1 mapping in merged PR #173. |
| Member 4 — Abdulrahman | Verification and Audit | Exact-revision Citation/D11 correlation and the distinct `PopulationRevisionCorrected` Audit action in merged PR #174. |
| Shared documentation | Engineering decisions and delivery evidence | Documentation refresh merged in PR #175; this closeout synchronizes the docs with the later #172–#174 integration. |

## 3. Integration and test evidence

The final correction sequence is merged:

- [PR #172](https://github.com/Qaryati-Team/Qaryati/pull/172) — post-stage recognition and owning-UoW / persisted-successor checks.
- [PR #173](https://github.com/Qaryati-Team/Qaryati/pull/173) — correction-specific Source-use participation and exact-revision Citation writer/receipt.
- [PR #174](https://github.com/Qaryati-Team/Qaryati/pull/174) — exact-revision D11 correction Audit and composed PostgreSQL coverage.
- [PR #175](https://github.com/Qaryati-Team/Qaryati/pull/175) — documentation refresh.

### Hosted PostgreSQL 18 evidence

The [hosted backend foundation run](https://github.com/Qaryati-Team/Qaryati/actions/runs/47299108548) includes the restricted PostgreSQL job [#144926996937](https://github.com/Qaryati-Team/Qaryati/actions/runs/47299108548/job/144926996937).

- PostgreSQL 18, isolated `qaryati_src02_test` database.
- Verified checkout: `8f6156539217ce7a1ae6eef4ceb0244700ebaaa4`; its Git tree matches the merged PR #174 `main` tree.
- Exact-revision Citation suite: **12/12 passed**.
- Composed D11 correction suite: **16/16 passed**.
- Total: **28/28 passed**, zero failures, skips, pending tests or todos.

The composed suite exercises the correction Host, Citation writer and both distinct D11 actions through one owning `IdentityUnitOfWork`. It checks exact persisted revision/Citation/Source/Village/actor correlation, visibility only after commit, and rollback when mandatory participants fail or persisted state is stale/mismatched.

**Evidence boundary:** the Source-use decision provider in these automated tests is synthetic. The test results prove the isolated coursework integration contract; they do not prove an authorized operational Source-use provider exists.

## 4. Evidence mapped to Dr. Amjad's evaluation rubric

The weights below are the official assignment categories. This is an evidence map, **not a numeric grade or prediction**.

| Evaluation criterion | Weight | Project evidence and honest boundary |
|---|---:|---|
| Architecture, Modularity & API | 25% | Modular backend structure, layered/domain boundaries, Village REST implementation, Population revision/correction application contracts, REST/OpenAPI documentation. Population History and correction HTTP routes remain unregistered; proposed operations are not represented as live endpoints. |
| Software Engineering Process & Version Control | 15% | Four-member responsibility split, focused branches and PRs, cross-member contract decisions, GitHub Actions, merged PR sequence #172–#175 and retained review/test evidence. |
| Database & Data Modeling | 15% | PostgreSQL/TypeORM persistence, immutable Population revisions, guarded current-head CAS, exact-revision Citation membership, typed Audit correlation and isolated PostgreSQL integration tests. POP-REV migrations remain opt-in/unregistered. |
| Correctness, Security & Quality | 10% | Scoped authorization boundaries, fail-closed behavior, opaque host participation, same-transaction writes, exact-revision checks, stale-state rejection and rollback tests. Synthetic test authority is not operational permission. |
| External API Integration | 5% | Bounded optional Nominatim candidate lookup with timeout, rate gate, cache and unverified/non-persisted suggestions. Provider is disabled by default. |
| Performance & Operational Quality | 20% | Retained local synthetic k6 evidence across 12 trials, PostgreSQL 18 CI and local Docker Compose. Results are mixed: read average/p95 improved 5.3%/9.9%; write average worsened 28.9%, write p95 improved 4.8%, and write throughput decreased 2.5%. No production/cloud deployment is claimed. |
| Documentation & Engineering Decisions | 10% | PR #175 refreshed README, runtime status, REST/OpenAPI, ADR-001/002/003, ERD/deployment and performance evidence. This closeout updates the documentation after the final integration merge. |

## 5. Operational and governance limits retained

These boundaries are **not waived** by closing the academic deliverable:

1. **Population History HTTP:** collection remains fixture-only / unregistered in `AppModule`. The correction Host and its participants are not a live public HTTP capability.
2. **POP-REV migrations:** `1800010000000`, `1800020000000` and `1800030000000` remain opt-in / unregistered. They are not part of the normal application migration chain and were not activated by this closeout.
3. **Operational Source-use:** no authorized operational provider has been established by the synthetic test provider. No replacement provider or additional IAM grant is inferred.
4. **U02 / U04:** field classification/public-disclosure approval and applicable Source-use/publication rights remain unresolved or restricted.
5. **Data and deployment:** no real PCBS data import, public disclosure, redistribution or production/cloud deployment is authorized or claimed.

Any future runtime activation, real-data use or public disclosure requires its own applicable human approvals and evidence. It is outside this closed coursework issue.

## 6. Final disposition

**Issue #27 is closed as completed for the agreed bounded university coursework scope.** The closeout does not change the state or scope of other team issues and does not substitute for Dr. Amjad AbuHassan's final grading decision.

## References

- [Issue #27](https://github.com/Qaryati-Team/Qaryati/issues/27)
- [PR #172](https://github.com/Qaryati-Team/Qaryati/pull/172) · [PR #173](https://github.com/Qaryati-Team/Qaryati/pull/173) · [PR #174](https://github.com/Qaryati-Team/Qaryati/pull/174) · [PR #175](https://github.com/Qaryati-Team/Qaryati/pull/175)
- [Member 1 IAM boundary review](https://github.com/Qaryati-Team/Qaryati/issues/27#issuecomment-7406639519)
- [Hosted PostgreSQL 18 run](https://github.com/Qaryati-Team/Qaryati/actions/runs/47299108548)
- [Runtime implementation status](../architecture/RUNTIME_IMPLEMENTATION_STATUS.md)
- [Population REST readiness matrix](POPULATION_REST_API_READINESS.md)
- [Assignment scope baseline](../requirements/SCOPE_BASELINE.md)
