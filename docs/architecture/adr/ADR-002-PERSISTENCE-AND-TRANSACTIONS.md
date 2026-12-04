# ADR-002 — Relational Persistence, ORM, Revisions and Transaction Strategy

- **Status:** **ACCEPTED — TECHNICAL DIRECTION ONLY (E13, November 8, 2026)**. PostgreSQL + TypeORM, append-only citation evidence, typed audit-reference direction and atomic transactions selected; final physical schema, versions and M3 signoff pending.
- **Originally proposed:** November 6, 2026
- **Owner decision:** [E13 technical-direction approval](../../planning/PHASE_3_M3_OWNER_TECHNICAL_APPROVAL_E13.md) on November 8, 2026. At that time, **no migrations/code were authorized**; later E17-A2 policy enabled assignment-aligned implementation.
- **Scope:** Decision record for the selected persistence direction. The complete ERD remains proposed; current runtime implementation is a partial schema.
- **Related:** [Component architecture](../COMPONENT_AND_MODULE_ARCHITECTURE.md), [ADR-001](ADR-001-BACKEND-ARCHITECTURE-AND-FRAMEWORK.md), [ERD proposal](../DATABASE_ERD_AND_DATA_INTEGRITY.md), [Phase 2 policies](../../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md), [constraints](../../requirements/CONSTRAINTS.md).

## Current implementation checkpoint — 2026-12-04

The current runtime uses PostgreSQL + TypeORM, registers Identity/Village/Audit/Population entity groups, and lists seven explicit migrations. `synchronize` and `migrationsRun` are disabled. Sources/Knowledge/Citation/Verification persistence is not in the runtime migration/entity set. The full ERD, complete cross-module schema, and remaining typed evidence tables are not thereby accepted. See the [runtime implementation status](../RUNTIME_IMPLEMENTATION_STATUS.md).

## 1. Decision drivers

Qaryati needs relational identity/relationships, historical competing population observations, claim-level multiple citations, traceable revisions and independent assessment, strict scoped grants and important-change audit (D01–D16). NFR-009/010 require consistency and query design; CON-002 requires a relational database; CON-003 requires an ORM **and** justified selected native/raw SQL use. The team prefers JavaScript/TypeScript; E13 now selects ADR-001's NestJS direction.

## 2. E13-selected persistence direction — detailed design still under review

**E13 selects PostgreSQL + TypeORM (Data Mapper / repositories) with application-owned transaction boundaries as the technical direction** for the proposed NestJS/TypeScript modular monolith.

- Use PostgreSQL's relational foreign keys, CHECK/UNIQUE constraints and indexes for *local* invariants, while retaining domain guards for cross-table meaning, rights, scope and source sufficiency. Do not claim a CHECK constraint can validate foreign-table evidence.
- Prefer application-owned ports; TypeORM entities remain inside persistence adapters. No module directly imports another module's repository, EntityManager or entity types.
- Use a request-level **UnitOfWork** port for every important write: one physical DB transaction spans accepted content/revision, citation linking and required D11 audit evidence. In a TypeORM adapter, the implementation must use the transaction-scoped manager throughout—not a global repository; see the official [transaction documentation](https://typeorm.io/docs/transactions/).
- Default to stable UUID primary keys as technical IDs **without deciding public identifier exposure**. Public IDs and disclosure remain U02-reviewed. No cross-village name uniqueness, no village-year population uniqueness, no cascade deletion of sources/history.
- Store historical observation and knowledge changes as **append-only revision rows**. A current state can be derived by a strictly versioned current-revision query. Correction never overwrites the previous meaning. Material revision invalidates inherited assessment for the new version.
- Use a fixed, version-reviewed migration process; the original E12 design phase prohibited migration files, while later authorized implementation introduced the current partial migration set. Do not use automatic schema sync in shared environments.
- **PostgreSQL + TypeORM are now E13-selected directions**; select compatible supported versions, final schema, migrations and the exact transaction/adapter mechanics during detailed M3 review before code. Version-specific behavior requires rechecking against pinned releases.

## 3. Alternatives and trade-offs

| Option | Maintainability / testability | Security / consistency | Scalability and delivery trade-off | Recommendation |
|---|---|---|---|---|
| **PostgreSQL + TypeORM** | Familiar entity/repository model, adapters and explicit transaction manager; fits candidate NestJS conventions | FK/CHECK constraints, row locks and transactional audit; raw SQL possible with parameters | Native SQL and manual migrations need review; accidental global repositories are a risk | **Preferred candidate** |
| **PostgreSQL + Prisma ORM** | Strong generated query model and typed access, migrations, raw SQL | Transaction support, explicit relational constraints; version-specific API and runtime behavior need review | Another schema/contract language plus review of advanced SQL mapping; use a pinned stable release | Valid alternative, not selected |
| **PostgreSQL + a SQL builder as sole data layer** | SQL-level control; easy complex queries | Parameterization and SQL review crucial | Could fail the assignment's requirement to use an **ORM** if no ORM is included; avoid as sole choice | Not recommended alone |
| **MySQL + TypeORM** | Also relational and supports ORM | Transactions and standard FK/CHECK need version-verified review | Fewer reasons to diverge from proposed PostgreSQL; possible with explicit justification | Fallback only |
| **SQLite + ORM** | Low startup overhead | Relational constraints available but concurrent write/deployment assumptions differ | Not preferred for shared multi-contributor backend and eventual Docker integration | Not recommended for main database |

These are qualitative engineering trade-offs, not measured security/performance scores. PostgreSQL and TypeORM have **not** yet been approved or benchmarked. The proposed plan is not contingent on Prisma-specific features.

## 4. Proposed transaction boundary

1. Authenticate the trusted principal and validate operation/type/village scope under D09. For operations requiring grants, U01 must be genuinely satisfied; no real privileged grants exist by this design.
2. Validate identity, D08 counts/period/source state or D16 important-history source context. External-provider calls and rights checks happen **outside** the database transaction.
3. Begin a transaction with a single connection-scoped manager exposed as an application transaction context. Obtain a row lock or compare an expected current revision for corrections/material updates.
4. Insert a new immutable revision, citation associations and any additional required rows. Append D11 audit evidence using the **same** connection/manager; if any mandatory evidence fails, roll back the content write.
5. Return the committed version/identity and map public reads through D15 eligibility; publish nothing unapproved. The API must not signal success before commit.

**Do not** use two independent DB transactions for a content update and its audit record, and do not make HTTP provider calls while holding DB locks. The exact isolation level, lock granularity and retry plan must be validated in integration/concurrency tests before coding sign-off. Prefer an explicit expected revision and compare-and-swap semantics to blind last-write-wins.

### Transaction manager design contract

Proposed abstract interface: `UnitOfWork.run<T>(work: (tx: TxContext) => Promise<T>)`. The actual TypeORM implementation would use `DataSource.transaction()` or a reviewed `QueryRunner` and pass the scoped manager to every participating adapter. **This is illustrative API notation only, not executable source code or an approved signature.**

## 5. Revision, retries and equivalence

- Each `population_observation` represents an independent historical report; one observation may have many immutable revisions. A repeated same-year/value but **independently evidenced** report can create another observation. No `UNIQUE(village_id, reference_year)`.
- Each `knowledge_claim` can have multiple revisions; an important new/material meaning needs sufficient D16 traceable source evidence (not automatically public/verified). Existing unsupported history is not purged by introducing D16.
- For a known observation/claim, use `(observation_id, revision_no)` or `(claim_id, revision_no)` uniqueness plus **expected revision** precondition. The application must resolve racing corrections by explicit conflict response, not a silent winner.
- Distinguish semantic equivalence of exact resubmission from independent corroboration; an optional per-principal/operation idempotency key helps network retries but must not collapse different evidentiary bases. Check D08/S23-F03 equivalence in domain policy, not name/year/count alone.
- Historical counts use PostgreSQL `NUMERIC` with an integer-value CHECK and nonnegative CHECK **without an arbitrary business upper bound**. Convert to/from lossless decimal **strings** in JavaScript API contracts; never coerce large counts through unsafe JS `number`.
- Verification points to a **specific meaning/revision**. Verify against all relevant authors/material editors of that meaning; any material revision requires reassessment, without transferring old verification.

### M3-F02/F03 refinement candidate — citation history and audit references

This is a **E13-accepted design direction, not a final ORM/schema implementation**. See the [focused M3 contract review](../M3_CONTRACT_INTEGRITY_REFINEMENT.md).

- Keep the claim's content revision immutable; record *supplementary* citations as append-only evidence events with typed revision/source FKs, trusted actor/time, source locator and the observation/claim's monotonically increasing **evidenceVersion**. The current meaning revision and current evidence head are separate concurrency controls.
- Require both `expectedRevision` and `expectedEvidenceVersion` on a candidate citation-only request; in the same transaction, check current head, append evidence, advance head and append required D11 protected audit. Preserve as-of source history; do not transfer an old verification to material new meaning.
- Treat a material factual change as a **new content revision**, not as citation-only supplementation. D16 admission sufficiency is not retroactively bypassed by later source additions; D08 remains independently applicable to population.
- Prefer an explicitly typed `change_audit_event_target` association with FKs and exactly one supported target per event, while retaining immutable audit context; review coverage across village, geography, content revision, source, **citation evidence event**, assessment and other important targets. No general `target_kind + target_id` pair should be described as enforcing foreign-key integrity.
- Typed association adds a candidate physical table to the earlier 22-table outline; table count and exact constraints are **not final**. Application checks alone do not replace the requirement to review typed target consistency for each supported operation.
- Test stale evidence-head 409, concurrent source attachments, idempotent equivalence, source/citation append failure, audit rollback, old as-of evidence and unchanged verifier independence before schema acceptance.

## 6. Database integrity strategy

| Rule / risk | Database enforcement candidate | Application policy enforcement |
|---|---|---|
| Stable identities | UUID PK/FK; no globally unique village names | D01 ambiguous identity and contextual matching |
| Village creation requires a current/common name use | Transaction-coordinated admission of village + name/role | Check D02/S23-F02 before commit; not a simple row-local CHECK |
| Valid population count | `NUMERIC NOT NULL`, `CHECK(count >= 0 AND count = trunc(count))` (proposed) | D08 status/precision, year/source combinations and source sufficiency |
| Competing observations | Non-unique village/year; FK to Village; per-observation version UNIQUE | D03 duplicate, corroboration, correction and no-winner semantics |
| Claim-specific many-source attribution | Separate typed citation join tables with FKs to source and a revision | D04/D10/D16 evidence sufficiency (not all claims require citation) |
| Current meaning assessments | FKs to typed revisions; exclusive one-subject choice if one assessment table | D09 actual scope, independence and no stale inheritance |
| Important-change evidence | Protected append-only audit row; trusted actor FK; same transaction | D11 determine what is important, prevent audit bypass and scope evidence disclosure |
| Access | Restrictive FK and unique scope records after U01 approved | D09/D14 real grant approval, independent execution, no self-escalation |
| Public visibility | No blanket DB boolean grants public access by default | D15 approved field+record projection **before** filter/sort/count/pagination; retired excluded |
| Real sources | Protected source metadata; no cascading delete | U04 rights and use clearance before importing/releasing any real content |

Foreign keys protect only their exact typed relationships. **E13 selects typed audit-target associations as the direction**, but not yet a final physical model or full target-FK coverage. If a generic `(subject_kind, subject_id)` is selected instead, it has **no automatic target FK**, and must be justified with immutable context and same-transaction target validation tests. Do not misrepresent polymorphic references as referentially safe.

## 7. Candidate indexes and native SQL

- Village-name lookup: normalized search key plus village context indexes **without** global uniqueness; language/script search options need confirmation.
- Population: `(village_id, reference_year, observation_id)` for historical retrieval and `(observation_id, revision_no DESC)` for version lookup; no village-year uniqueness. Unknown period cases need separate query behavior.
- Source citations: `(source_id)` and `(population_revision_id)` / `(knowledge_revision_id)` for claim attribution and reverse traceability.
- Knowledge: village-to-claim and `(claim_id, revision_no DESC)` indexes, with only **approved** eligible records in public materialization.
- Verification/audit: subject/revision and trusted actor/time query access subject to independent protected-scope policy; retention and protected access still unapproved.

**Native SQL candidate #1:** A parameterized PostgreSQL `DISTINCT ON` or window-function query for the latest **revision per observation**, *without* picking one observation per village/year. **Native SQL candidate #2:** A bounded time-range audit report for an approved G-scoped recipient. Both require correct parameter binding, query-plan review (`EXPLAIN ANALYZE` on synthetic data) and explicit authorization checks. Actual use is a future CON-003 implementation deliverable, not a test already passed.

Index choices and query patterns are hypotheses, to be confirmed with representative synthetic workload and later k6 results (NFR-016). No performance target or measured speed-up is claimed.

## 8. Error, deployment and data restrictions

- Planned DB error handling: validation failures -> bounded API errors, unexpected DB conflicts -> safe version conflict, missing grants -> deny, audit/transaction failure -> no successful mutation. HTTP status contract belongs to the next API-design task.
- Prevent log leakage: never write secret tokens, private source contacts, audit payload details, grant/delegation secrets or unreviewed rights-controlled material to ordinary logs.
- Avoid unapproved cascading deletes; retirement is lifecycle/visibility, not data erasure. Exceptional permanent deletion needs separate human decision under D11.
- No real-data import, publication, operational privileged grant, Docker environment, migration execution or generated ORM code under E12.

## 9. Remaining detailed-design and implementation prerequisites after E13 direction acceptance

- [x] Project Owner explicitly selected **PostgreSQL + TypeORM** and the **NestJS + TypeScript** direction in E13, November 8, 2026; actual independent human reviewers and final detailed signoff remain unassigned.
- [ ] Review data/transaction boundaries and demonstrate how the same transaction manager reaches cross-module adapters.
- [ ] Approve a safe revision model, exact count transport, and error/concurrency choices; verify all D08 and D16 cases remain intact.
- [ ] Review the [ERD proposal](../DATABASE_ERD_AND_DATA_INTEGRITY.md), including identity/name context, many-to-many citation, protected fields and honest FK limits.
- [ ] Confirm indexing/raw-SQL plan, migration policy and version-pinning plan before implementation.
- [ ] Preserve Issue #8 U01/U02/U04/U05 restrictions, formal Phase 2 Exit NOT READY/FAIL and separate implementation gate.

## References

- [PostgreSQL documentation — relational constraints](https://www.postgresql.org/docs/18/ddl-constraints.html)
- [TypeORM official transactions](https://typeorm.io/docs/transactions/), [QueryRunner](https://typeorm.io/docs/query-runner/), [features](https://typeorm.io/docs/getting-started/)
- [Prisma ORM current transactions](https://www.prisma.io/docs/orm/fundamentals/transactions) — alternative evaluation, verify pinned version before adopting
- [Qaryati requirements and design constraints](../../requirements/CONSTRAINTS.md)

