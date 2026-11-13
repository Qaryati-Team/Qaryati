# Member 4 — AUD-01 audit-foundation handoff (design only)

> **Status: PROPOSED / NOT IMPLEMENTED / NOT APPROVED FOR BUSINESS CODING.**
> This document is a developer handoff for [Issue #29](https://github.com/Qaryati-Team/Qaryati/issues/29), **not** an implementation authorization, approved physical schema, evidence of a human review, operational grant, executed test or claim that any API is live.
> Prepared against the `main` baseline `705e2ef4109fba56efd1480d645d02e85536519e` (2026-11-13).

## 1. Purpose and source of truth

Member 4 owns the **Verification and Audit** capability and coordinates cross-module quality. The implementation order is **AUD-01 (atomic audit interface) before VER-01 (independent assessment)**, followed by TEST-01 integration/security evidence and PERF-01 coordination. Each other member still owns tests for their own module.

This handoff narrows the first dependency: how a protected, trusted **important-change audit event** would participate in another module's transaction. It does **not** invent a public audit history endpoint.

Canonical specifications take precedence over this summary:

- [D09, D11, D13, D14, D15, D16 policies](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md) and [PA / PM acceptance specifications](../analysis/domain/STEP_2_3_POLICY_ACCEPTANCE_CASES.md).
- [E13 audit/identity direction (ADR-003)](../architecture/adr/ADR-003-AUTHENTICATION-AUTHORIZATION-AND-AUDIT.md), [ERD proposal](../architecture/DATABASE_ERD_AND_DATA_INTEGRITY.md) and [F03 target integrity review](../architecture/M3_DETAILED_CONTRACT_REVIEW.md).
- [Module boundaries](../architecture/COMPONENT_AND_MODULE_ARCHITECTURE.md), [team plan](TEAM_IMPLEMENTATION_PLAN.md), [backlog](PHASE_3_IMPLEMENTATION_BACKLOG.md) and [verification plan](../architecture/VERIFICATION_AND_PERFORMANCE_PLAN.md).
- [Repository rules](../../AGENTS.md), [Phase 2 Exit review](../analysis/PHASE_2_EXIT_REVIEW.md), and outstanding [Issue #8](https://github.com/Qaryati-Team/Qaryati/issues/8) / [Issue #23](https://github.com/Qaryati-Team/Qaryati/issues/23).

**Authorization boundary:** E14 permits the shared foundation; the later E15 exception permits only the bounded VIL-01 domain core. Neither authorizes AUD-01 application code, migrations, test scripts or live privileged operations. Under E12, this *design-only documentation* may be proposed for human review. Full audit implementation remains blocked until its own applicable owner authorization and detailed-contract approval.

## 2. Contract responsibility — what Member 4 would supply

**Candidate application-owned port: `ImportantChangeEvidence`** (semantic notation, **not** a final TypeScript signature):

| Input / behavior | Required invariant |
|---|---|
| Trusted authenticated principal and delegation context | Actor identity comes from Member 1's trusted identity/policy boundary; never accept a request-body `actorId`, verifier name or client timestamp as authority. |
| Action, subject type and *existing typed target* | Target meaning must be bound to a genuine domain subject or exact revision/evidence event. Never claim a plain generic ID has a foreign key. |
| Interpretable reason/context | Retain enough protected, immutable context to explain an important change while minimizing sensitive data. Do not log secrets or private source contact details. |
| Trusted server clock | Audit timestamp is generated from a trusted server/DB source, not provided by the caller. |
| One caller-owned transaction context | Append to the **same physical PostgreSQL transaction** as the owning write; never open an independent commit or schedule a best-effort async write for required D11 evidence. |
| Failure outcome | If target/revision validation or required audit persistence fails, the entire owning write fails and rolls back. The API must not report success for a content-only commit. |
| Read visibility | Audit evidence is protected and inaccessible through ordinary public read or profile-based general access. Separate, real D14-approved bounded G access is required for any future inspection. |

**Ownership boundary:** Member 4 specifies the event/target semantics and future adapter; Member 1 supplies trusted principal, operation/type/object scope decisions and transaction conventions; Members 2–3 call the published interface from their application coordinators. Consumers must not import Member 4's TypeORM entities or repositories, and Member 4 must not independently own their content writes.

### Proposed application flow (not runnable code)

1. Member 2/3 host validates the request and resolves trusted principal using Member 1's interface; deny any missing or mismatched W authority.
2. Start **one** application-coordinated transaction with a shared transaction-scoped manager.
3. Recheck scope and concurrency preconditions at the relevant transaction boundary; persist the accepted content revision and any citation/evidence-head updates.
4. Resolve the exact supported typed audit target **after** the target exists but **before** commit; append one or more required D11 events through `ImportantChangeEvidence` in that same transaction.
5. Commit **only if all** required records succeed. On any failure roll back data, citation/head, and audit together; return the accepted privacy-safe error contract.

This must also handle accepted initial admission, citation-only evidence updates, verification and retirement once their owning operations are separately authorized. No external provider call or slow network request belongs inside the write transaction.

## 3. Proposed F03 typed-target review checklist

The E13 **direction** is typed audit references with real FK integrity. The exact schema, FK coverage, and the choice of initial-admission target remain subject to **M3 human review**.

| Important change | Candidate primary target to review | Key edge case |
|---|---|---|
| Village identity, names, administrative/geographic facts | `village`, with appropriately protected changed-object context | Village exists at commit; no invented coordinates or unsafe name-based merge. |
| Population admission or correction | `population_revision` (or observation on initial admission, if accepted) | No one-village/year uniqueness; preserve competing reports and revision meaning. |
| Historical/community knowledge | `knowledge_revision` (or claim on initial admission, if accepted) | D16 evidence at admission; no inherited verification of changed meaning. |
| Citation-only supplementation | Actual `population_citation` / `knowledge_citation` event | New evidence and evidence head, required audit and target FK commit atomically. |
| Source attribution/metadata | `information_source` or corresponding citation event | Do not leak contacts or claim U04 rights clearance. |
| Verification assessment | `verification_assessment` | Assessment binds exact meaning revision and considered evidence snapshot; trusted independent verifier only. |
| Retirement | Approved lifecycle subject (`village` / `population_observation` / `knowledge_claim`) | Retain revisions, citation history and audit; never cascade-delete. |
| Future authority / classification changes | Specific grant approval/execution or classification-decision subject **if** authorized | Synthetic tests are not real U01/U02 approvals or operational grants. |

**Questions requiring an explicit reviewer decision:** Which targets require a new typed table/FK? Does initial admission target the new revision or aggregate? Can a multi-record change require multiple events? What is the exact event retention and no-cascade strategy? How is idempotent retry distinguished from duplicate audit? How is `assessedEvidenceVersion` represented and checked? None of these choices is silently finalized here.

## 4. Test-first acceptance matrix — future executable cases

All rows are **NOT EXECUTED**. These are proposed test names and observations, not passing-test evidence. Use synthetic fixtures and an approved isolated PostgreSQL test DB when coding is authorized.

| Candidate case | Setup / action | Expected outcome | Canonical trace |
|---|---|---|---|
| AUD-01-A | Accepted important content write with trusted principal | Content/revision and one required audit event commit together with actor, server time, action, typed target and explanation. | D11, PA-27 |
| AUD-01-B | Force mandatory audit insert/target validation failure | **Entire content/citation/evidence-head transaction rolls back**; no partial success. | D11, F03, CV-04 |
| AUD-01-C | Inject request-supplied actor/time values differing from trusted identity | Audit uses only trusted actor/time; forged fields cannot establish authority. | D13, PA-27 |
| AUD-01-D | Two concurrent citation updates with the same expected meaning/evidence heads | At most the accepted transaction advances the evidence head and audit; stale request fails safely (proposed 409), no orphan evidence. | F02, CV-03/04 |
| AUD-01-E | Attempt audit target missing / mismatched type | Reject or roll back; no unreferenced or falsely typed audit row. | F03 |
| AUD-01-F | Attempt protected audit read without a valid G grant | Deny and do not expose audit fields, source contacts or target existence beyond policy. | PA-16, PA-23, D14/D15 |
| VER-01-A | Author or material editor also has V responsibility, attempts own claim assessment | Reject same-principal verification despite role overlap. | D09, PA-17 |
| VER-01-B | Independently scoped Verifier assesses current exact revision and adequate allowed evidence | Allow only when duly authorized; record version-specific assessment and required important-change audit, not publication approval. | PA-18/19/31 |
| VER-01-C | New material meaning revision after a prior assessment | Prior verification does not automatically apply to new meaning; preserve prior assessment/history. | PA-20 |
| RET-01-A | Contributor/Verifier/Maintainer lacks separate valid T_C grant | Deny retirement; no self-approved grant. | PA-21/28/34 |
| RET-01-B | Hypothetical *authorized* T_C retirement in isolated synthetic fixtures | Remove ordinary public eligibility but preserve revisions, sources and audit; no permanent deletion/cascade. | PA-22/33/35 |

These tests do not substitute for the complete **37 PA / 56 PM** matrix, **17 ST** security cases or **8 INT** provider cases tracked in the canonical plan. Every member tests their own feature; Member 4 coordinates cross-module evidence, regression and negative-security coverage.

## 5. Interfaces and implementation sequence to agree with the team

1. **Member 1:** final trusted principal, D09/D14 operation/type/object scope, transaction context ownership, privacy-safe errors, U01/U02 decisions. No actor authority from payload or displayed role name.
2. **Member 2:** stable village/observation/revision target and population concurrency conventions; use the audit port for important admitted writes, not a second independent DB write.
3. **Member 3:** knowledge/source/revision and citation-event target contracts, meaningful evidence snapshots and source privacy, reusable synthetic fixtures.
4. **Member 4:** final approved event/target representation and append semantics, protected access boundary, audit-failure integration suite; then independent version-bound assessment design and subsequent TEST-01/PERF-01 coordination.

**Future focused PRs only after separate authorization:** (a) approved AUD-01 contract + domain/application port and synthetic unit checks; (b) reviewed DB adapter/typed FK constraints and PostgreSQL rollback tests; (c) Member 2/3 integration changes in coordinated PRs; (d) VER-01 assessment and authorization tests; (e) TEST-01 traceability and k6 before/after measurement once real relevant routes exist. Each PR requires a separate reviewer and a human merge.

## 6. Gate checklist before code

- [ ] Project Owner records **specific AUD-01 / VER-01 implementation scope** and approval; existing E15 VIL-01 exception does not cover it.
- [ ] Human reviewer(s) and owner decide the detailed M3 F02/F03, ERD FK set, transaction and authentication contracts; do not infer M3 PASS from E13.
- [ ] Actual relevant Phase 2 / U01/U02/U04/U05 evidence or explicitly valid scoped exceptions are recorded before any affected operational action, public disclosure or source use.
- [ ] Members 1–3 agree on published ports and deterministic synthetic fixtures; final ownership and PR reviewer are recorded.
- [ ] Implementation test environment and relevant review/test commands are agreed. Record exact commit, environment, commands, failures and results; never label design cases as executed.

**Ready today:** documentation/handoff for review only. **Not delivered:** audit code, DB schema/migrations, assessments, retirement endpoints, privilege grant operations, protected audit API, security-test execution, k6 workloads or performance results.
