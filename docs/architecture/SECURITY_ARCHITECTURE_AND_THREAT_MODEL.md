# Phase 3 — Security Architecture, Threat Model and Test Plan

- **Status: PROPOSED — design review only.** No security architecture implementation, pentest, assessment result, privilege, token, source rights or field-level disclosure approval is represented.
- **Date:** November 6, 2026
- **Authority:** [E12 restricted Phase 3 documentation authorization](../planning/PHASE_3_DESIGN_AUTHORIZATION.md); [Phase 2 formal Exit](../analysis/PHASE_2_EXIT_REVIEW.md) remains **NOT READY / FAIL**.
- **Design companion:** [ADR-003 proposed security decision](adr/ADR-003-AUTHENTICATION-AUTHORIZATION-AND-AUDIT.md), [proposed REST/OpenAPI contract](api/REST_API_CONTRACT.md), [component design](COMPONENT_AND_MODULE_ARCHITECTURE.md), [proposed ERD](DATABASE_ERD_AND_DATA_INTEGRITY.md).
- **Canonical policy:** [D09/D11/D13/D14/D15/D16 and 56 PM cells](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md), [37 PA and 56 PM test specifications](../analysis/domain/STEP_2_3_POLICY_ACCEPTANCE_CASES.md), [U02 15-field inventory](../analysis/domain/FIELD_CLASSIFICATION_INVENTORY.md).

## 1. Scope, system assets and trust boundaries

Assets to protect: integrity of village identity/knowledge and historical observations; provenance of population and important historical claims; protected principal/assignment and source-contact details; trusted important-change audit evidence; content integrity and availability; information about sensitive coordinates and unreviewed real sources.

Actors: public knowledge readers, authenticated scoped Contributors, independently scoped Verifiers, delegated Access-Control Maintainers and an external village-information provider (not a local privileged actor). A human Grant Approval Authority is a **governance responsibility**, not a new local product role. No actual U01 appointments or grants exist.

Trust boundaries:
- **B1 Public client → API:** all headers, identifiers, filters, JSON, citations, identity assertions and cursors are untrusted until validated.
- **B2 API transport → trusted identity / authorization:** session/token proof does not directly authorize an object; evaluate operation, content type, target/village scope and evidence/field scope.
- **B3 Application use case → relational storage:** separate query-time public projection from protected source/actor/audit storage; important writes require atomic audit.
- **B4 Application → external API/provider:** provider responses are not trusted, verified, licensed or safe; U04 rights apply before real use.
- **B5 Operational controls → privilege and audit:** separate human grant approval from delegated assignment execution; keep logs and protected audit distinct.

### Proposed dataflow (conceptual, not deployment)

~~~mermaid
flowchart LR
    Reader["Public reader"]
    Writer["Scoped contributor / verifier"]
    PEP["REST boundary and application PEP"]
    Auth["Trusted principal resolver"]
    PDP["Policy evaluator / scoped grants"]
    Query["D15 authorized query and projection"]
    UseCase["Domain use case + audit unit of work"]
    Database[("Relational store candidate")]
    Adapter["External provider adapter"]
    Provider["External provider"]
    Reader -->|Untrusted request| PEP
    Writer -->|Proof + request| PEP
    PEP --> Auth
    PEP --> PDP
    PEP --> Query
    PEP --> UseCase
    Query --> Database
    UseCase -->|Atomic content + protected evidence| Database
    UseCase --> Adapter
    Adapter -->|Bounded outbound request| Provider
~~~

**PEP** (Policy Enforcement Point) checks decisions at every protected use case; **PDP** (Policy Decision Point) evaluates evidence and scoped policy. Their separation is a proposed internal responsibility, not a requirement for distinct microservices or a new product role. Do not let a controller or middleware guard override policy by trusting a caller-supplied role.

## 2. Risk assessment method and threat register

This is a **qualitative design threat review**; likelihood/impact are planning estimates, not tested exploitability or an OWASP/ASVS audit. A High priority means design and later negative tests are mandatory before operating the affected feature.

| ID | Threat / OWASP family | Boundary / impact | Priority | Proposed defense and evidence |
|---|---|---|---|---|
| SEC-01 | Broken object-level authorization (BOLA) | Guess another village/observation/claim ID to read or mutate protected targets (B1/B2) | **High** | Every protected use case verifies type, operation, target village/object and actual grant; conceal protected existence where appropriate; test cross-village IDs |
| SEC-02 | Broken object-property authorization / mass assignment | Submit private identity, verified, retired or grant fields; expose protected source contacts (B1/B3) | **High** | Allowlisted input DTOs and D15 approved output projections; reject unknown/privileged fields, never reflect internal entities |
| SEC-03 | Authentication replay/forgery | Stolen token, forged actor headers, disabled principal or stale token (B1/B2) | **High** | Reviewed proof verification, HTTPS, trusted session/issuer, expiration/revocation, explicit active principal resolution, do not log tokens |
| SEC-04 | Assignment escalation and self-approved T_C/G | Access Maintainer creates or broadens privileged grants using own authority (B2/B5) | **High** | Actual independent human approval, exact recipient/scope match, delegated S execution, no self-approval/inheritance; U01 disables real privileged use |
| SEC-05 | Self-verification via role change or stale revision | An author/material editor claims independent Verifier or assesses an old meaning as current (B2/B3) | **High** | Resolve principal identity across roles, compare all relevant authors/material editors and expected current revision; D09 version binding |
| SEC-06 | Disclosure via search/count/sort/cursor | Protected/retired names, coordinates, source metadata, private evidence inferred from pagination/filter (B1/B3) | **High** | Positive U02-approved row+field predicate **before** search/filter/sort/count/pagination; no default public projection; privacy-preserving errors |
| SEC-07 | Forged/omitted audit; non-atomic mutation | Content committed with missing audit, false actor or client timestamp (B2/B3) | **High** | Trusted actor/time context; transaction-scoped audit write required to commit; audit failure rolls back content |
| SEC-08 | Population/history integrity and race | Silent last-write-wins, collapsing competing same-year observations, source-less important history (B1/B3) | **High** | D03/D08/D16 domain guards, expected revision, no village/year uniqueness, atomic citations/audit, dedicated race tests |
| SEC-09 | External API SSRF / unsafe response | User-controlled URL or provider returns malicious/oversized content or redirects internally (B4) | **High** | Fixed/allowlisted provider hosts, bounded redirects/timeouts/body, no open URL proxy, validate normalized response, no import before U04 |
| SEC-10 | Unreviewed provenance rights / private testimony disclosure | Publication of restricted location, personal source details or unlicensed historical excerpt (B3/B4) | **High** | U04 source-rights gate and U02 explicit field authority; never assume returned API data is lawfully redistributable |
| SEC-11 | Resource exhaustion / brute force | Oversized bodies, unbounded pages, credential guessing or repeated provider calls (B1/B4) | Medium | Bounded page/body/query sizes, endpoint throttling and credential abuse detection; later load-test and tune |
| SEC-12 | Misconfiguration / secrets or logs leakage | Credentials, protected audit entries and private source contacts in repository/logs/errors (B3/B5) | **High** | No tracked secrets, environment configuration checks, structured redacted logs, safe errors and separate protected evidence store |
| SEC-13 | Cross-site credential misuse (if cookie auth chosen) | Browser sends cookies in unauthorized context (B1/B2) | Conditional | CSRF tokens / SameSite / Secure / HttpOnly and exact CORS rules **if** cookie strategy selected; not relevant to bearer by default |
| SEC-14 | Stale/revoked grant or concurrent change | A revoked role or stale correction succeeds between initial check and commit (B2/B3) | **High** | Recheck grant validity and expected revision within transaction/consistent policy snapshot; bounded revocation caching |
| SEC-15 | Audit or source target reference ambiguity | Polymorphic audit IDs refer to non-existent/incorrect target; evidence becomes untraceable (B3) | Medium | Review typed FK vs validated immutable context in ADR-002; tests verify target meaning and no destructive cascade |

This register informs security design; it does **not** establish that any vulnerability exists in a deployed Qaryati system (none is implemented).

## 3. Proposed security controls by layer

| Layer | Policy enforcement | Failure mode and expected handling |
|---|---|---|
| API entry | Parse/validate request, bounded payload, safe errors, authenticate protected request; exclude client-provided actor/roles/grants | Invalid proof -> 401, malformed JSON -> safe 400; no protected work performed |
| Application use case | Operation/type/village and field/evidence scope, D09 no self-verification, D14 T_C/G separation, D08/D16 semantics | Out of scope -> deny without mutation; ambiguous identity -> reject/clarify |
| Read query/persistence adapter | D15 allowlist **before** filtering/sort/count/pagination, exclude retired/unclassified; parameterized queries | Unknown publication decision -> exclude/fail closed; no post-pagination redaction substitute |
| Write transaction | Expected revision, trusted actor/time, append only, source links and D11 audit all-or-nothing | Audit failure or stale revision -> rollback/409-safe conflict, no partial success |
| External integration | Provider host allowlist, timeout/redirect limits, response validation, error containment | Unavailable/invalid provider -> bounded failure without auto-admission/real import |
| Configuration and monitoring | TLS, secret isolation, least-privileged DB/issuer credentials, safe correlation IDs, access review and separate protected audit | Missing secret or misconfiguration -> startup/operation failure, not insecure fallback |

Layering is a design proposal; actual framework filters, policy ports, secrets provider and deployment are pending review. Public R requires **actual approved U02 fields**; until then, no public records may be inferred from sample DTOs.

## 4. D14 governance and U01 operational blockers

A Grant Approval Authority must be actually authorized by a human, and an Access-Control Maintainer must separately have valid delegated **S** execution. Neither has been appointed in repository evidence. Prohibitions:
- do not invent an issuer, executor, reviewer, recipient or grant record from a fixture, role, token or project ownership;
- do not allow a maintainer to self-approve a grant, issue a broader scope or use T_C/G by role inheritance;
- do not expose protected audit evidence via a public resource or ordinary Contributor/Verifier/Maintainer membership;
- do not treat retirement as deletion or grant permanent deletion implicitly.

**Testable design preconditions:** a trustable approval references recipient, operation, information type, target village/evidence, fields and valid period. Execution checks separately delegated maintainer and exact approval. If any is absent/mismatched/expired, no assignment occurs. A complete runtime approval/execution process is blocked pending U01.

## 5. D15 U02 public disclosure test boundaries

The [initial field inventory](../analysis/domain/FIELD_CLASSIFICATION_INVENTORY.md) contains fifteen categories, including conditional coordinates and public citation metadata, protected private source contacts and principals, audit/delegation, and unknown fields. None is individually signed off for public publication.

The model should test record **visibility** and field **sensitivity** independently:
- an eligible record may still have protected source/principal fields that must not appear;
- a formerly eligible **retired** record is omitted from ordinary R while internal provenance/audit stays intact;
- a public-listed source title does **not** expose source private contacts or restricted locator;
- a page cursor, count, sort key, error or search hint does not reveal a hidden record;
- uncertain or unverified but otherwise admitted data is **not automatically forbidden**: only eligibility/rights policy, not verification status alone, determines disclosure, preserving D15.

**Current actual outcome:** no public field-level approvals; do not populate a public fixture or claim API publication eligibility based on this plan.

## 6. Security test design — future acceptance matrix

The table defines the full acceptance scenarios. The SEC-02 development guide
maps executable evidence to the covered CreateVillage, identity and audit
boundaries and identifies the outstanding cases. [SEC-02 test traceability](../development/IDENTITY_ACCESS.md#executable-validation-and-coverage-limits)

| Test ID | Fixture / action | Required oracle | Policy trace |
|---|---|---|---|
| ST-01 | Anonymous public read of approved vs unknown/protected field | Only actually U02-approved and rights-eligible fields can appear; without U02, no publication | D15, PA-15/35; R cells |
| ST-02 | Authenticated Contributor with village A scope attempts village B write | Denied, no mutation/audit success implied | D09, PA-14; W cells |
| ST-03 | Unauthenticated write and forged principal/role/grant fields | 401/validation error, never use caller-supplied identity/authority | D09/D13, PA-27 |
| ST-04 | A Contributor who materially edited a claim attempts assessment as Verifier via another client | Denied despite dual responsibility | D09, PA-17/31; V cell |
| ST-05 | Verifier targets stale revision after material update | Does not verify current meaning; old assessment remains attached only to old version | D09, PA-18/20 |
| ST-06 | Maintainer attempts T_C grant without actual human approval/delegation, or broadens scope | Deny; no grant created | D14, PA-21/28/34; S/T_C cells |
| ST-07 | A valid scoped T_C recipient retires allowed item, attempts another village and permanent DELETE | Allowed scoped retirement only with actual U01 evidence; out-of-scope/delete denied | D11/D14, PA-22/33 |
| ST-08 | Profile-only G / audit request outside exact evidence/field scope | Denied; no full archive exposure | D11/D14, PA-16/23; G cells |
| ST-09 | Filter/sort/page public list over eligible + protected/retired/unclassified records | No protected row or count/cursor/search leak | D15, PA-35 |
| ST-10 | Audit insertion fails in an otherwise valid important population/history update | Content, revision and citation writes rolled back together | D11, PA-27; NFR-009 |
| ST-11 | Concurrent expected-revision corrections + exact retries and competing population reports | No last-write-wins, no unnecessary exact duplicate, independent evidence kept | D03/D08, PA-05/11/12/13 |
| ST-12 | Population known date/unknown source, unknown date/known source, both unknown | Accepted incomplete / conditional incomplete / rejected exactly per D08, never guessed year | D08, PA-07/08/09 |
| ST-13 | New important history has vague vs adequate traceable source | Vague new/material claim denied, adequate candidate admissible only with all other gates | D16, PA-19/36/37 |
| ST-14 | External provider timeout, invalid JSON, redirect to private address and oversized response | Bounded failure, no SSRF, no unchecked import, host operation remains controlled | FR-020; NFR-001–005; U04 |
| ST-15 | Missing/expired/revoked credential or grant / malformed cursor | Fail closed with safe structured errors and no protected existence leak | D09/D14/D15; FR-026 |
| ST-16 | Source contact embedded inside otherwise public citation response | Redacted/excluded; citation title is not blanket field permission | D15, PA-35; U02/U04 |
| ST-17 | All 14 operations × 4 profiles (56 PM cases), positive guard and negative variants | Exactly canonical R/W/V/S/T_C/G/D/N oracles; no automatic grants | PM-01-P–PM-14-M |

Later test levels: domain policy unit tests, contract-level authorization tests, relational transaction/concurrency tests, API negative integration tests, targeted secure configuration review and bounded k6 performance/load tests. No pentest, API test, integration run or certification has been performed.

## 7. Safe failures and incident/evidence handling

- Use structured errors that do not disclose whether a protected village, evidence target, grant or source contact exists, where a privacy-preserving denial is selected. No raw SQL error messages, stack traces, issuer keys or tokens in responses.
- Record **operational telemetry** about failed auth and authorization with minimal, non-sensitive correlation identifiers; keep protected identity/evidence separate, apply retention/field access only after human review.
- If suspicious grant modification, self-verification or unexpected public disclosure is detected later, suspend affected privileged access, preserve appropriate protected evidence, investigate identity/grant status and request an authorized reclassification/rights review. This is a **proposed incident procedure**, not a deployed monitoring system.
- Do not automatically purge or publicly expose disputed historical claims; preserve the approved D16 existing-content rule and D11 retirement constraints.
- Secret/configuration handling, alert recipients, audit retention and incident response ownership require actual later project decisions.

## 8. M3 security design acceptance checklist

- [ ] Real human/team review of ADR-003 authentication option and identity provisioning, session/issuer validation, revocation and token handling.
- [ ] Approve D09 exact scope policy and 56-cell PM enforcement plan with positive and negative cases.
- [ ] Approve query-time D15 record+field projections and ensure the **actual U02 sign-offs** exist before publishing any content.
- [ ] Review D14 human approval/delegated S execution evidence strategy; obtain U01 real names/evidence before any privileged operation.
- [ ] Review source rights U04 / no real imports, and U05/formal Phase 2 Exit status without creating fictitious signatures.
- [ ] Agree audit transaction and reference integrity, retention, safe logging and error privacy rules.
- [ ] Approve an implementable security test plan and verify API documentation is consistent with the finally selected auth method.
- [ ] Record actual owner/team acceptance and changes; this document remains **PROPOSED** until then.
- [ ] Obtain **separate implementation authorization** after the formal Exit and reviewed M3 decisions. E12 does not authorize code.

## External security references — background guidance only

- [OWASP API Security Top 10 2023](https://owasp.org/API-Security/editions/2023/en/0x11-t10/)
- [OWASP Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)
- [OWASP Authorization Patterns Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Patterns_Cheat_Sheet.html)
- [NIST SP 800-63B-4 — Authentication and Authenticator Management](https://csrc.nist.gov/pubs/sp/800/63/b/4/final)
