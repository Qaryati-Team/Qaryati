# Phase 3.6 — Verification, Test Strategy and Performance Plan

- **Status: PARTIALLY EXECUTED.** The broader verification plan remains open; PERF-01 has measured local synthetic k6 read/write evidence (2026-12-02), linked below.
- **Date:** November 6, 2026
- **E13 tool decision (November 8, 2026):** The Project Owner selected **k6**. PERF-01 was subsequently executed; see the [measured benchmark report](../../perf/k6/BASELINE.md). The assignment specifies metrics and before/after evidence, not a fixed numeric SLO.
- **Scope:** This document began as an E12 design plan. Later E17-A2 authorization enabled assignment-aligned implementation. The checklist distinguishes executed evidence from remaining design, security and operational acceptance.
- **Requirement anchors:** FR-001–FR-026; NFR-001–017 (especially 009, 010, 014, 016); CON-008/009/015; D01–D16 and 37 PA / 56 PM behavior specifications.
- **Inputs:** [REST and OpenAPI design](api/REST_API_CONTRACT.md), [component architecture](COMPONENT_AND_MODULE_ARCHITECTURE.md), [ERD and transactions](DATABASE_ERD_AND_DATA_INTEGRITY.md), [security threat model](SECURITY_ARCHITECTURE_AND_THREAT_MODEL.md), [external integration design](EXTERNAL_API_INTEGRATION_DESIGN.md), [deployment design](DEPLOYMENT_CONFIGURATION_DESIGN.md).

## Executed PERF-01 evidence — 2026-12-02

The approved synthetic Village read and authenticated write workloads each ran three baseline and three post-change trials against an isolated local PostgreSQL cluster. All 12 trials passed k6 correctness thresholds. The exact environment, code SHAs, safety preflight, SQL plans and raw trial summaries are in [perf/k6/BASELINE.md](../../perf/k6/BASELINE.md).

| Metric | Read baseline | Read post-change | Change |
|---|---:|---:|---:|
| Average latency | 12.213 ms | 11.568 ms | −5.3% |
| p95 latency | 23.314 ms | 21.008 ms | −9.9% |
| Throughput | 11.395 req/s | 11.352 req/s | −0.4% |
| Error rate | 0% | 0% | unchanged |

| Metric | Write baseline | Write post-change | Change |
|---|---:|---:|---:|
| Average latency | 54.685 ms | 70.466 ms | +28.9% (worse) |
| p95 latency | 110.979 ms | 105.622 ms | −4.8% |
| Throughput | 5.379 req/s | 5.243 req/s | −2.5% |
| Error rate | 0% | 0% | unchanged |

The measured optimization combined two transaction-setting statements into one, reducing serial database commands per read from six to five. Read latency improved in the recorded trials. The write average worsened, write p95 improved slightly, and write throughput decreased; the report does not establish the cause of the write difference. Do not claim a universal performance improvement.

These are historical local synthetic measurements against the exact commits listed in the report, not a benchmark of current `main` or a production environment. The read tests used a test-only visibility fixture; Nominatim was disabled. Maximum throughput and database scaling remain unmeasured.
## 1. Verification goals and evidence standards

Demonstrate the assignment's mandatory outcomes using **repeatable, attributable evidence** when implementation is later authorized. Preserve accepted domain semantics (D01–D16); do not turn optional requirements into hard musts. Future test results must identify actual code commit, environment, fixture version, test command, runtime/tool versions, status, failures, reviewer and date. Tests below are specifications, not evidence that implementation works.

**Risk-prioritized order:** (1) data disclosure/authorization and source rights, (2) data admission/history integrity and audit atomicity, (3) API correctness, (4) external-provider fault containment, (5) measured performance and deployment reproducibility.

The original 37 PA and 56 PM cases are the canonical acceptance oracles. New test IDs below group implementation work but do not replace their outcomes.

## 2. Test layers and ownership

| Layer | Planned responsibility | Fixtures and isolation | Exit evidence |
|---|---|---|---|
| Static review | TS/type/lint only if NestJS/TypeScript is approved; dependency graph, DTO/route consistency and secrets scan | Documentation vs later actual code; no production secrets | Recorded PR review, reproducible command output |
| Domain unit | D01/D02 name/context, D03/D08 population, D09 independence, D10/D16 provenance, D11 retirement and audit significance, D15 eligibility | Pure domain objects and deterministic synthetic edge cases; mock clock/ID only | Exact PA/PM references, assertions and negative tests |
| Application service | Orchestration across modules, scope check, no trust in client actor, revision conflicts, unit-of-work invocation | Fake published ports, fake identity and controlled transaction failure | Security and state-change invariants |
| DB integration | Real approved relational DB with transaction rollback, FKs/CHECKs, revision concurrency, index behavior, source/citation links and audit | Isolated test database per suite/worker; synthetic data; controlled cleanup; no real import | Tests demonstrate full rollback and meaningful concurrent behavior |
| HTTP/OpenAPI | Versioned /api/v1 path/method/DTO/status/problem responses, cursor pagination, unknown-field rejection and authorization | Isolated test application + synthetic principal grants explicitly marked test-only | The OpenAPI draft has **19 operations**: five Village routes are registered (two fail closed, three protected/opt-in); the remaining 14 operations are not registered and remain proposals. API-Dog import is not evidenced. |
| External integration | Provider normalized mapping, timeout, 429/503, malformed payload, redirect, retry/cache/rights fallback | **Local stub** / injected adapter, no live provider under unresolved U04 | FR-020 useful behavior, NFR-001–005 cases |
| Security tests | 56 canonical PM combinations plus scope variants, protected field leaks, same-principal V, T_C/G denial, audit evidence protection | Synthetic identities/grants **not** operational appointments | 17 ST tests from security threat model with independently reviewed outcomes |
| System/acceptance | Village discovery, names, geography, population history, historical claims, attribution, relevant economy/facilities, authentication, errors | Deterministic small representative **synthetic** dataset; external service stub | Traceable FR/UC/PA outcomes and failure results |
| Load/performance | Read-heavy and authenticated write workloads; compare before/after optimization on identical target | Approved test-only environment, synthetic stable dataset and safe test principals | k6 metrics and analysis, before/after measurements |
| Deployment smoke | Cold start using approved Docker configuration, API/DB health, config and secret isolation | Clean machine, injected test secrets, no real source data | Another contributor's reproducibility evidence |

No coverage percentage or response-time SLO is supplied by the assignment. Select meaningful criteria and do not claim a number is mandatory without separate team approval.

## 3. Deterministic synthetic data strategy

Prepare **future test fixtures**, not a database population/import in this design stage:
- Two geographically distinct villages with the **same name** and separate stable identities; one with name variants/unknown English; one with missing coordinates but valid identity and current/common name.
- Several population reports for one village at the same year: conflicting amounts, independently corroborating same value/year with different source context, exact unchanged retry, negative/fractional invalid counts, zero count, known-year/unknown-source incomplete, unknown-year/suitable-context conditional incomplete and both-unknown rejection. Use decimal **string** transport with exact integer handling.
- Claim version A with a synthetic traceable important-history origin and revision B materially changing meaning; include author/material editor plus independent and same-principal Verifier attempts.
- A source with public-candidate citation metadata **and protected contact**, a retired otherwise public-candidate claim, unclassified metadata and restricted coordinate precision.
- Synthetic approval/assignment pairs to exercise valid vs forged/mismatched/excess-scope T_C and G paths. These fixtures **do not appoint real people or issue operational grants**.
- Provider stub: success, ambiguity, no match, timeout, 429, 503, invalid JSON, oversized payload and redirect to private network.
- Seed/reseed **only when actual implementation and test infrastructure are authorized**; no real Palestinian village/person/source dataset is imported before U04 clearance.

Use stable fixture IDs and controlled clock/UUID for deterministic assertions; avoid credentials or identifying real-person data in source control.

## 4. Functional/quality acceptance traceability

| Group | Canonical policies and acceptance checks | Future executable verification |
|---|---|---|
| Village/name/geography | FR-001–009, D01/D02/D07, PA-01–03/24–26/30 | Stable identity across name changes, same names remain distinct, unknown geography/English not fabricated |
| Population/provenance | FR-010–012/019/024/025, D03/D04/D08/D10, PA-04–13 | Keep independent reports, exact retry, bounded incomplete values, precise dates/count and source meaning |
| History/culture/economy/facilities | FR-013–019, D04/D10/D16, PA-19/20/36/37 | Adequate important origin or reject; no automatic cleanup; relevant community claims |
| Access/verification/audit | FR-021–023/026, D09/D11/D13/D14/D15, PA-14–23/27/28/31/33–35 and 56 PM cells | Default deny, exact type/village/field scope, no self V, T_C/G separate, U02 query-time projection and atomic audit |
| REST and source-safe output | FR-006/025/026, CON-004/008, NFR-015/017 | List/filter/sort/cursor, structured error, no sensitive details, OpenAPI agreement |
| External integration | FR-020, CON-007, NFR-001–005, PA-29/32 | Real useful integration when rights/provider approved; provider stub failures, quotas and cache/no-cache rationale |
| Database consistency | NFR-009/010, D03/D08/D11 | Transaction rollback, concurrency, representative query plans and ORM/native SQL review |
| Deployment/security configuration | CON-005/006/013/016, NFR-011–014 | Clean Docker startup, configured secrets/profiles, health, structured redacted logging |
| Mandatory performance | NFR-016, CON-009 | Read-heavy + authenticated create/update scenarios, metrics, root cause, measured optimization and retest |

All entries **NOT EXECUTED** until future documented test runs. Where the initial U02 inventory lists a public candidate, the implementation must **not** treat it as effective public eligibility before actual signed decision.

## 5. Defect workflow and test execution gates

For each future defect, capture reproduction, input conditions, expected policy outcome, actual result, severity, affected FR/PA/PM ID, code commit and evidence. Require regression test before closing. Never close a policy failure by weakening the original D01–D16 semantics. Repository uses feature branches and **human-merged PRs only**.

Suggested review checkpoints:
1. M3: approved architecture/ADRs/contracts plus this verification strategy (documents only).
2. M4: approved application configuration and clean-start instructions followed by another contributor.
3. M5/M6: authorized backend exists; unit/integration/HTTP/security/provider stub cases pass with recorded evidence.
4. M7: controlled, approved performance workloads run; before/after optimization and correctness regression recorded.
5. Submission: documentation, deployment and API reference reconciled to *actual* working behavior.

## 6. k6 performance evaluation — design only

**E13-selected tool: k6**, named by the assignment in CON-009. Selection is recorded; **no scripts, workload runs, numeric performance targets or measured optimization results exist**. Any later tool change would require a new owner/team decision.

Two **required** workloads under NFR-016:
- **Read-heavy:** eligible village discovery/search and population-history GETs, with the same synthetic dataset, approved public projection and meaningful query/index coverage. Until U02 sign-offs, **do not simulate ordinary public availability using real records**; synthetic allowed in an authorized isolated test environment only.
- **Authenticated write:** Contributor with explicitly **synthetic** scope creating/revising population and representative village content under normal D08/D11 rules. Include negative scope and revision-conflict checks separately; avoid counting expected 4xx validation outcomes as unexpected availability failures.

Recommended staged runs (planning hypotheses, not approved targets): one-user warmup, reproducible low-load baseline, a gradually increasing but **bounded** load stage, repeat baseline after a measured optimization. Choose actual virtual-user counts, rate and run duration based on available machine capacity and approval; avoid stressing live third-party APIs or unapproved public deployments.

### Required measured metrics and evidence

| Metric | How to report it | Why |
|---|---|---|
| Mean response time | k6 average per scenario/operation, in ms | Assignment requires average |
| p95 latency | 95th percentile in ms, per critical read/write route | Exposes tail behavior |
| Throughput | Requests/second and completed business operations/second | Capacity under stable workload |
| Error rate | Unexpected HTTP/transport failures and separate expected negative-test outcomes | Avoid masking defects or misclassifying intentional 409s |
| Bottlenecks | Representative DB query plans/index usage, SQL timings, CPU/memory, provider wait and event-loop behavior as relevant | Root-cause decision rather than guessed optimization |
| Optimization outcome | Before/after under **same dataset, seed, environment, workload, tool versions**, raw reports and correctness regression | Demonstrates one evidence-based improvement |

**k6 checks versus thresholds:** Checks assess individual response correctness; thresholds are aggregate pass/fail criteria and cause a failing exit status. Candidate metric names include `http_req_duration`, `http_req_failed`, `checks` and custom per-operation labels. Do **not** invent a 200 ms p95 or 1% error mandatory requirement. The reviewer must select/record actual objective thresholds after baseline and business workload evaluation. See [official k6 thresholds guidance](https://grafana.com/docs/k6/latest/using-k6/thresholds/).

Example **documentation-only threshold expressions** (illustrative, not an approved target or executable test file): `p(95)<500`, `rate<0.01` and `rate>0.99` for duration, failed requests and checks respectively. Values are examples from tool guidance; actual Qaryati targets require human approval and measurements.

### Measurement protocol

1. Document hardware/OS/container limits, database and application versions, seed and fixture sizes, virtual users/request arrival, cache warm/cold policy, accepted public scopes and network topology.
2. Fix stable test isolation and representative indexes; take baseline runs (repeat for noise) and save raw result output, summary statistics, scripts/commit and query evidence.
3. Identify a likely bottleneck using **measured evidence** (e.g., unnecessary population-history queries), propose one targeted optimization (e.g., approved index or bounded query).
4. Apply optimization only in an authorized implementation PR and rerun the identical workload plus relevant domain/security regression tests.
5. Compare average, p95, throughput and errors with limitations/confounders. If no improvement is demonstrated, report it truthfully and do not declare the optimization successful.

PERF-01 has since been executed and is summarized above. The remaining test specifications below are not evidence of execution.

## 7. Release and operational verification considerations

- Security: exercise all 56 PM variants and 17 ST cases from the [security threat model](SECURITY_ARCHITECTURE_AND_THREAT_MODEL.md), including U01 scope, U02 field leak and U04 rights denial.
- Provider: run load tests against **local stub only**; do not hit public Nominatim or other real provider at high frequency.
- Failure: ensure returned Problem responses do not reveal private IDs, source contacts, audit details, tokens or environment keys.
- Deployment: health-readiness should reflect DB connectivity without leaking configuration, while basic liveness should not expose secrets.
- Documentation: API-Dog or an **explicitly agreed equivalent** must be selected for CON-008; the proposed OpenAPI document by itself does not prove tooling agreement or runtime contract accuracy.

## 8. Current evidence and remaining review decisions

- [x] k6 selected and PERF-01 executed with read-heavy and authenticated write-oriented scenarios; detailed metrics and before/after evidence are retained in [BASELINE.md](../../perf/k6/BASELINE.md).
- [x] A measured read-path optimization reduced serial database commands from six to five; write metrics remain mixed and must be reported without claiming all metrics improved.
- [x] A bounded Nominatim candidate-lookup adapter and local stub tests exist; one live INT-01 demonstration is documented separately and does not authorize import/republication.
- [x] Local Docker Compose API + PostgreSQL 18 topology and CI smoke/integration workflows exist.
- [ ] Complete U01 real appointments/grants, U02 field-level disclosure authority, U04 source rights, U05 and formal Phase 2/M3 acceptance.
- [ ] Supply an approved `VILLAGE_READ_VISIBILITY` adapter and test the real record/field eligibility and rights rechecks before enabling anonymous Village reads.
- [ ] Complete Population correction Source-use/Citation and typed D11 Audit integration, then decide runtime registration only after the combined PostgreSQL acceptance passes.
- [ ] Complete API-Dog import/workspace or document an explicitly agreed equivalent; reconcile final OpenAPI schemas with actual controller DTOs and responses.
- [ ] Reconcile the full ERD with implemented migrations; record production deployment/runbook evidence only if required for final submission.

Implementation, test evidence, operational authority and assignment acceptance remain separate statuses. No checklist item is complete merely because a design or fixture exists.

## References

- [NFR catalog](../requirements/NON_FUNCTIONAL_REQUIREMENTS.md)
- [37 PA / 56 PM specs](../analysis/domain/STEP_2_3_POLICY_ACCEPTANCE_CASES.md)
- [Official Grafana k6 thresholds](https://grafana.com/docs/k6/latest/using-k6/thresholds/)
- [Security threat model](SECURITY_ARCHITECTURE_AND_THREAT_MODEL.md)
