# M3 — Assistant-Led Engineering Assessment of Phase 3 Design

- **Assessment date:** November 7, 2026.
- **Scope and baseline:** Repository main at commit **fdb7c3be774975305d3c95ecb3afdcb4b265a2b1** after [PR #17](https://github.com/Qaryati-Team/Qaryati/pull/17) was human-merged; review of the Phase 3 proposals from PRs #11–#17.
- **Reviewer:** ChatGPT, serving as an **AI technical assessor**, not an appointed or independent human reviewer. No human review signature is supplied by this report.
- **Scope of work actually performed:** Source-document and contract consistency evaluation, review of proposed technology trade-offs and domain-policy fit, and inspection of the merged OpenAPI contract. **No backend, DB migration, Docker system, provider, penetration test or automated application test exists or was executed as part of this assessment.**
- **Decision:** **DOCUMENT COVERAGE: PASS FOR STATIC DESIGN READINESS. M3 FORMAL ACCEPTANCE: NOT YET PASSED — DECISIONS AND MATERIAL CONTRACT DETAILS REMAIN OPEN.**
- **Gate:** [Formal Phase 2 Exit](../analysis/PHASE_2_EXIT_REVIEW.md) is still **NOT READY / FAIL**. E12 only permits design documentation; this assessment is **not** an implementation authorization.

## 1. Reviewed materials and coverage

| Area | Source | Technical finding |
|---|---|---|
| Architecture and framework | [ADR-001](../architecture/adr/ADR-001-BACKEND-ARCHITECTURE-AND-FRAMEWORK.md) | Modular monolith with NestJS/TypeScript is a credible small-team candidate, with alternatives/trade-offs and layers; **still PROPOSED** |
| Component dependency design | [Component architecture](../architecture/COMPONENT_AND_MODULE_ARCHITECTURE.md) | Seven logical boundaries and exported ports; prevents direct cross-module repository access, retains D08/D09/D11/D14/D15/D16; **still PROPOSED** |
| Relational design | [ADR-002](../architecture/adr/ADR-002-PERSISTENCE-AND-TRANSACTIONS.md) and [proposed ERD](../architecture/DATABASE_ERD_AND_DATA_INTEGRITY.md) | PostgreSQL/TypeORM alternatives reviewed; candidate 22-table design supports versioned observations, independent same-year reports, per-revision source links and atomic audit; some integrity mechanics still open |
| REST contract | [REST design](../architecture/api/REST_API_CONTRACT.md) and [OpenAPI JSON](../architecture/api/openapi-proposal.json) | 12 URI path templates, 16 candidate operations and 27 schemas; clear D08 incomplete cases, D16 historical-origin rules, conditional D15 public reads and explicit security placeholders; **not a final API** |
| Security | [ADR-003](../architecture/adr/ADR-003-AUTHENTICATION-AUTHORIZATION-AND-AUDIT.md) and [threat model](../architecture/SECURITY_ARCHITECTURE_AND_THREAT_MODEL.md) | D09 role/grant separation, protected query-time disclosure, version-specific independent assessment and D11 transaction safety designed; 15 threats and 17 planned security cases; actual auth option is undecided |
| External integration | [Integration design](../architecture/EXTERNAL_API_INTEGRATION_DESIGN.md) | Future provider boundary and eight failure tests, retries/cache/no-cache choices and U04 rights restriction; no real provider selected |
| Verification and deployment | [Test/performance plan](../architecture/VERIFICATION_AND_PERFORMANCE_PLAN.md) and [Docker plan](../architecture/DEPLOYMENT_CONFIGURATION_DESIGN.md) | Unit/DB/HTTP/security/provider test architecture, required k6 read/write workloads and later Docker reproducibility specified; no results or running infrastructure |
| Backlog and gate | [20-package backlog](PHASE_3_IMPLEMENTATION_BACKLOG.md), [11-item M3 review](PHASE_3_M3_DESIGN_REVIEW.md) | Real dependencies and blockers are visible; all leads/reviewers remain unassigned and M3 is not formally accepted |

**Source of truth:** [D01–D16 and canonical permission matrix](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md) plus [37 policy-acceptance cases and 56 permission specifications](../analysis/domain/STEP_2_3_POLICY_ACCEPTANCE_CASES.md). These are **specifications** rather than executed test results.

## 2. Material findings to resolve before an M3 PASS

### M3-F01 — No adopted ADR/stack/authentication decisions (BLOCKING M3 SIGNOFF)

**Evidence:** ADR-001, ADR-002, ADR-003, component design, ERD and API documents all explicitly say **PROPOSED**. Neither an approved GitHub merge nor the owner's E12 *permission to design* selects NestJS, PostgreSQL, TypeORM or an authentication approach.

**Engineering recommendation:** Review and explicitly accept the choices in the [M3 owner decision slate](PHASE_3_M3_OWNER_DECISION_SLATE.md); record who decides, the date, accepted deviations and evidence. Update affected ADR statuses only after that decision. **Do not equate this assessment with that approval.**

### M3-F02 — Citation attachment versus immutable revision semantics (BLOCKING AFFECTED API/DB DESIGN)

**Evidence:** [OpenAPI](../architecture/api/openapi-proposal.json) proposes POST citation attachment on population observations and knowledge claims with a 204 result, while [ADR-002](../architecture/adr/ADR-002-PERSISTENCE-AND-TRANSACTIONS.md) requires historical revisions and claim-to-revision evidence to be interpretable and immutable. The [REST document](../architecture/api/REST_API_CONTRACT.md) itself correctly identifies the need to settle citation-lifecycle behavior.

**Risk:** Appending citation associations later may silently alter what historical viewers believe was known at revision time, or let a citation-only update bypass D11 audit, expected revision checks or D09 independence/verification semantics.

**Recommendation (one explicit design option):** Treat citation attachment as a new **append-only, actor/time-attributed evidence event** attached to a specific immutable claim revision. Apply a current-revision precondition and required D11 audit in the same transaction; preserve an as-of evidence history, never rewrite old revision meaning. Clarify whether non-material evidence addition changes claim revision number and what effect it has on existing assessments. A different accepted approach (new claim revision) is also viable, but must be explicitly specified and reflected in ERD/OpenAPI. **No option is adopted by this report.**

### M3-F03 — Audit target referential integrity unselected (BLOCKING PHYSICAL SCHEMA SIGNOFF)

**Evidence:** The proposed ERD uses open-ended audit target kind/ID references; it correctly states this is **not** a database-enforced foreign key to every target table. [ADR-002](../architecture/adr/ADR-002-PERSISTENCE-AND-TRANSACTIONS.md) leaves typed target associations versus immutable validated context open.

**Risk:** A generated audit event may reference a nonexistent or wrong record and lose trustworthy D11 traceability even if its event row exists.

**Recommendation:** Choose either explicit typed audit-target foreign-key associations for the supported record kinds or documented immutable target context with same-transaction validation and negative referential tests. Prefer typed FKs where feasible without fabricating a universal InformationTarget table. Specify audit preservation when source/claim records are retired and compare this with D11.

### M3-F04 — Authentication/provisioning trust path not selected (BLOCKING SECURITY / API SIGNOFF)

**Evidence:** ADR-003 recommends opaque bearer + revocable server-side session, also evaluates OIDC, JWT and cookies; the OpenAPI scheme remains a **placeholder**. A real principal provisioning, proof validation, revocation and runtime scope process is not chosen.

**Recommendation:** Select a supported principal onboarding and credential/session option, then document evidence for trusted principals, active/expired/revoked grants, route authorization, 401/403/404 policy and safe errors. Do **not** invent public signup, credentials, named grant authorities, actual T_C/G grants or a universal admin identity.

### M3-F05 — API contract refinement and implementation compatibility (MINOR / REVIEW BEFORE API ACCEPTANCE)

**Evidence:** The OpenAPI draft contains generic 404/409/422/500 errors even on village-list GET; permitted outcomes and 429/provider errors are discussed in prose but not uniformly matched per operation. Candidate citation endpoints and multiple-village knowledge-claim relevance need interface review before actual data writes.

**Recommendation:** Keep accurate per-operation response statuses, add required 429/502/503 where they actually apply, define cursor stability/invalid cursor handling, and determine whether citation-only changes are standalone routes. This is documentation precision—not a claim of an existing runtime defect.

### M3-F06 — External provider, rights and tool choices (CONDITIONAL / CAN BE BOUNDED)

**Evidence:** A useful provider is required by FR-020/CON-007, but none is selected and real content rights U04 remain unverified. API-Dog or approved equivalent (CON-008) and k6 or approved equivalent (CON-009) must be chosen; Docker is required later, but no hosting provider is mandatory.

**Recommendation:** Default to API-Dog and k6 as assignment-named options, *subject to real team acceptance*; evaluate a provider without making a production/source-specific commitment while U04 remains blocked. If provider selection is deferred at M3, specify the responsible future decision, affected work and checkpoint before integration implementation.

## 3. No new conceptual-policy conflict demonstrated

The reviewed design generally preserves the important accepted rules:

- **D01/D02/D07:** stable contextual Village identity; duplicate displayed names do not merge villages; no fabricated coordinates/date/language.
- **D03/D08:** independent multiple same-year population observations, zero as valid integer count, bounded incomplete cases and source-uncertainty labels, no implicit winner.
- **D04/D10/D16:** claim-level provenance; sufficiently traceable origin for important new/material historical assertions; existing data not automatically purged.
- **D09:** object/type/village scope, no self-verification for authors/material editors, version-specific assessment, no role inheritance.
- **D11/D14:** atomic important-change audit, controlled retirement and independently approved grants/delegated assignment; missing U01 cannot be simulated as operational truth.
- **D15:** protect unknown fields and retired content; record+field eligibility before public search, sort, count, pagination and serialization. Actual U02 sign-off still absent.

**Limitation:** This is a source-based consistency assessment, **not** an exhaustive security proof or execution of all 37 PA / 56 PM cases. Do not rewrite core policies without evidence of a genuine conflict.

## 4. Formal gate and staffing findings (not technical implementation defects)

| Gate | Current factual status | Consequence |
|---|---|---|
| U05 | No actual named independent human review/signoff or authorized replacement of that requirement | Assistant review does not satisfy a human-only governance requirement |
| U01 | No actual grant approval authority, delegated executor, recipient/field/object scope and signed decision evidence | T_C/G/S operational grants and affected real authority remain prohibited |
| U02 | 15 candidate field groups but no real named classification authority/reviewer or field-by-field signoff | No real publication of sensitive/unknown or candidate-public information |
| U04 | No reviewed source rights/permissions or properly evidenced bounded deferral | No real-source import/redistribution or production provider commitment |
| Phase 2 Exit | **NOT READY / FAIL** | Full exit and broad implementation remain blocked |
| M3 owner/team decision | **NOT RECORDED** | Architecture/stack/API/ERD/security proposals remain proposed |
| Implementation authorization | **NOT GRANTED** | No code, migrations, Docker infrastructure, runtime test scripts or deployments |
| Team ownership | **UNASSIGNED** | Cannot honestly create person-assigned implementation tickets |

## 5. Recommended minimum closure route

1. **Human M3 review:** decide ADR-001/002/003 and F02/F03/F04 design trade-offs; record genuine owner/team acceptance. Then reconcile OpenAPI and ERD/ADR details in a focused design amendment where necessary.
2. **Tool/provider checkpoint:** agree API-Dog and k6 if desired; select an external provider only with a meaningful host, quotas and actual rights review. Explicitly mark any permissible bounded deferral; no real imports.
3. **Team ownership:** appoint actual work-package leads/reviewers and revise the [proposed backlog](PHASE_3_IMPLEMENTATION_BACKLOG.md); no identities inferred.
4. **Full Exit:** complete Issue #8 U01/U02/U04/U05 evidence and record actual Phase 2 Exit PASS when justified; otherwise retain FAIL.
5. **Implementation gate:** separately authorize concrete Phase 4/5 work after formal Exit PASS + accepted design. Human PR merging only.

### Overall conclusion

**The Phase 3 documentation is sufficiently substantial to support a consolidated owner/team design decision without another full design cycle. It is NOT technically or procedurally ready to be treated as an accepted, code-ready specification until F02/F03/F04 and recorded decision choices are resolved.** The system remains under E12 design-only permission.

This report is the assistant's direct engineering judgment, explicitly **not** a human independent-review signature or an M3 PASS.
