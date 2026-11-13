# Four-member implementation plan

This proposal preserves the seven [capability boundaries](../architecture/COMPONENT_AND_MODULE_ARCHITECTURE.md) and reuses the [implementation backlog](PHASE_3_IMPLEMENTATION_BACKLOG.md). The team has four members including the Project Owner. Actual developer identities, availability and independent reviewers remain unassigned. Member numbers express proposed responsibilities only.

E14 is effective through human-merged [PR #25](https://github.com/Qaryati-Team/Qaryati/pull/25), main `d2992521f48a926032674f1cc33a94880bd6ffeb`. It permits this foundation and planning. The packages below are **BLOCKED FOR BUSINESS IMPLEMENTATION** until their applicable owner authorization and detailed design acceptance. Formal Phase 2 Exit remains NOT READY / FAIL and final M3 acceptance remains unresolved. Keep [Issue #8](https://github.com/Qaryati-Team/Qaryati/issues/8) and [Issue #23](https://github.com/Qaryati-Team/Qaryati/issues/23) open pending their actual evidence.

## E15 proposed implementation activation (human merge pending)

The Project Owner requested full implementation permissions for the four-member course team. [E15](PHASE_5_TEAM_FULLSTACK_AUTHORIZATION_E15.md) documents a **bounded development-only exception** enabling synthetic-data full-stack implementation of backend issues [#26–29](https://github.com/Qaryati-Team/Qaryati/issues/26) and paired frontend issues [#31–34](https://github.com/Qaryati-Team/Qaryati/issues/31), **only after the E15 governance PR is human-reviewed and human-merged**. Until then, the planning-only wording above still governs. After merge, issue descriptions should be updated to distinguish allowed implementation from continuing U01/U02/U04/U05 controls.

| Member | GitHub account already assigned | Backend issue | Frontend issue |
|---|---|---|---|
| 1 | `alaa452` | [#26](https://github.com/Qaryati-Team/Qaryati/issues/26) | [#31](https://github.com/Qaryati-Team/Qaryati/issues/31) |
| 2 | `Ahmad501-ai` | [#27](https://github.com/Qaryati-Team/Qaryati/issues/27) | [#32](https://github.com/Qaryati-Team/Qaryati/issues/32) |
| 3 | `AmeerSawafta` | [#28](https://github.com/Qaryati-Team/Qaryati/issues/28) | [#33](https://github.com/Qaryati-Team/Qaryati/issues/33) |
| 4 | `Abdulrhman-Sawalmeh` | [#29](https://github.com/Qaryati-Team/Qaryati/issues/29) | [#34](https://github.com/Qaryati-Team/Qaryati/issues/34) |

**Repository permissions verification (Nov 13, 2026):** Member 1 Admin, Members 2/3 Write, Member 4 Read. A human repository administrator must grant Member 4 **Write** separately; project documentation cannot grant it. Code review still follows `AGENTS.md`. This roster reflects actual issue assignees, not security grant authorities or independent governance reviewers.

## Responsibility and integration matrix

| Proposed member | Owned capabilities | Existing backlog | Main integration dependencies | Complexity |
|---|---|---|---|---|
| 1 — Project Lead, Identity and Core Integration | Identity, Access and Classification; shared API/config integration coordination | IAM-01, CORE-01, API-01; coordinate GOV-01 | Supplies trusted principal/scoped policy and approved public-field predicates to 2–4; coordinates app wiring and reviewed schema sequencing | Large; authentication/session lifecycle and shared contracts need focused review |
| 2 — Village, Geography and Population | Village and Geography; Population | VIL-01, POP-01 | Uses policy from 1, provenance/evidence-head interface from 3 and atomic audit from 4; supplies stable Village context to 3–4 | Large; split village context before population, then corrections/history |
| 3 — Historical Knowledge and Sources | Historical and Community Knowledge; Sources and Provenance | HIS-01, SRC-01 | Uses Village context from 2, policy from 1 and atomic audit/assessment contracts from 4; publishes source/evidence interfaces for 2 | Large; implement shared citation interfaces before expanding historical kinds |
| 4 — Verification, Audit and Quality | Verification and Audit; cross-module quality coordination | AUD-01, VER-01, TEST-01; coordinate PERF-01 | Receives principal policy from 1 and exact revisions/evidence heads from 2–3; supplies transactional audit to their important writes | Large; prioritize audit interface before independent verification and integrated tests |
| Deferred external integration | Seventh capability remains separate; proposed lead coordinator Member 1, implementing owner to be agreed | INT-01 | Useful approved host in 2/3, source/provider rights, adapter and failure contract, quality review by 4 | Medium; blocked pending rights, selection and specific scope |

Member 1's technical lead role does not confer operational grant approval/execution or classification authority. Member 4's quality responsibility does not appoint an independent human governance reviewer. Every member writes tests for their own feature. Member 4 coordinates coverage and integration rather than absorbing all testing work. Member 2 has two substantial data slices, so Member 4 can assist with synthetic population concurrency tests and Member 1 with API contract checks, under Member 2's ownership. Member 3 supplies reusable citation fixtures to Member 2. Confirm capacity before turning estimates into dates.

## Future endpoint and database ownership

All paths below begin `/api/v1` and follow the [current proposed OpenAPI](../architecture/api/openapi-proposal.json). Exact contracts remain subject to detailed M3 review. Entity/table names refer to the [ERD proposal](../architecture/DATABASE_ERD_AND_DATA_INTEGRITY.md), with no migration approval implied.

| Member | Candidate endpoint responsibilities | Candidate database responsibility | Required tests and acceptance |
|---|---|---|---|
| 1 | Cross-cutting guards/projections for existing routes. Session enrollment/issuance/revocation endpoints are not specified by the current OpenAPI; settle F04 before adding any. No invented grant-admin API | principal/session security representation and approved scoped authority/classification storage | Trusted identity; expiry/revocation; default-deny operation/type/object scope; D15 filtering before query/pagination; all relevant PM/ST cases. No operational grants or public fields enabled by code defaults |
| 2 | GET/POST `/villages`; GET/PATCH `/villages/{villageId}`; population collection GET/POST, detail GET and POST `/revisions`; population citation POST and optional GET `/citation-state` coordinate with 3 | village, name/roles, place reference, affiliation/geographic relationships/coordinates; population observation and immutable revisions | Same-name distinct villages; truthful unknown geography; nonnegative exact counts including zero; D08 incomplete admission; competing same-period observations; duplicate vs corroboration; stale revision/evidence conflicts; atomic audit rollback and approved public projections |
| 3 | Knowledge collection GET/POST, detail GET and POST `/revisions`; knowledge citation POST and optional GET `/citation-state`; shared citation integration for population. No standalone source-catalog CRUD | knowledge claim/village links and revisions; source/private metadata; typed population/knowledge citation evidence and append-only heads | D16 adequate origin for important new/material knowledge; multi-source exact-revision context; protected-source filtering; immutable evidence/history; concurrency and safe head recovery; rights restrictions |
| 4 | POST `/assessments` and `/retirements` under separately accepted contracts and scoped permissions. No archive-wide audit-read endpoint inferred | verification assessment, typed audit event targets and protected evidence; important changes share the owning write's transaction | Same-principal author/material-editor verification denied; revision/evidence-bound assessments; changed meaning invalidates inherited verification; required audit failure rolls back whole write; retirement preserves evidence; 37 PA/56 PM traceability and applicable ST/INT checks |

The optional citation-state helpers need an explicit accept/modify/reject outcome in Issue #23 before implementation. Their proposed W scope is neither public disclosure nor protected G audit access. Caller-supplied actor/verification metadata cannot establish trusted authority. No universal InformationTarget superclass/table is required.

## Practical sequence and PR boundaries

1. Human-review and merge this foundation PR. Another developer follows the [onboarding guide](../development/ONBOARDING.md), records actual clean-start results, and confirms roster/availability and a distinct reviewer for each package.
2. Obtain the applicable broader owner authorization and final design dispositions. Record field eligibility, actual privilege appointments and source rights before affected use. Planning issues alone grant no permission.
3. Agree on minimal interfaces for Village context, principal/scope checks, public eligibility, citation/evidence heads and important-change audit. Resolve detailed schema/transaction ownership and F04/F05 before dependent code. Shared config/package/lockfile changes have one coordinated PR owner at a time.
4. Under that authorization, develop IAM and atomic audit interfaces with synthetic fixtures alongside stable Village context and source identity contracts. Each module owner controls its implementation and ORM access.
5. Build the smallest business slice through protected Village/population writes with atomic audit and eligible reads, then knowledge/citation flows and independent verification. Include D08 known-period/unknown-source incomplete admission and conflicting observations. Real publication waits for D15 decisions.
6. Add provider integration only after its separate useful host, rights and scope decisions. Execute cross-module/security tests and then the approved performance plan. Do not equate the existence of scripts or plans with executed results.

Each PR owns a coherent behavior and its relevant unit, PostgreSQL, HTTP and negative-security tests. Cross-module changes require interface review from the affected owner. A use-case coordinator passes one transaction manager to data and required audit operations. No importing another capability's entity/repository, independently committing required audit, broad formatting churn or shared-history rewrites. A different member reviews each PR, and an authorized human performs the merge under [AGENTS.md](../../AGENTS.md).

## GitHub packages

The four linked issues are planning-only and intentionally unassigned. Their bodies carry dependencies, acceptance criteria and complexity. Their issue status does not override the authorization gates.

- [Member 1 package](https://github.com/Qaryati-Team/Qaryati/issues/26)
- [Member 2 package](https://github.com/Qaryati-Team/Qaryati/issues/27)
- [Member 3 package](https://github.com/Qaryati-Team/Qaryati/issues/28)
- [Member 4 package](https://github.com/Qaryati-Team/Qaryati/issues/29)

This Phase 4A PR implements only the shared foundation. Business features, schema migrations, real identity provisioning, operational credentials/grants, real village data, live providers and production deployment remain outside E14.
