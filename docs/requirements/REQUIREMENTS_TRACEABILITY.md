# Requirements traceability and specification coverage

The original requirements below were extracted from the official six-page **Advanced Software Engineering Course Project, Fall 2026**, by Dr. Amjad AbuHassan. The final coursework ledger was checked directly against all six physical pages. Page 6 supplies the rubric weights and December 1 deadline. The original matrix preserves the requirement IDs, qualification, page and section, including assignment recommendations and historical owner-only constraints. See the [source register](../README.md#source-register).

## Final coursework coverage

The ledger uses **Implemented and tested**, **Implemented with limited evidence**, **Partially implemented**, **Deferred or not implemented**, and **Optional / outside mandatory scope**. Tests and smoke use explicitly fictional data. A working demonstration does not grant real publication rights, establish an instructor grade, or establish submission acceptance. [Runtime status](../architecture/RUNTIME_IMPLEMENTATION_STATUS.md) · [Actual verification](../development/IDENTITY_ACCESS.md#final-01-verification).

| Requirement | Final classification | Evidence and limit |
|---|---|---|
| FR-001, BR-001 | Implemented and tested | Stored Village identity contains separate names, contexts and geography. The approved read projection exposes ID/display name. [Village HTTP](../../test/village-http.integration.ts) · [Demo](../../demo/provision.ts). |
| FR-002, FR-003, BR-002 | Implemented with limited evidence | Current/common, English and historical or applicable alternate roles are representable and persisted. The demo deliberately projects the approved current name only. [Village names](../../src/modules/village/domain/village-name.ts) · [Fixtures](../../demo/provision.ts). |
| FR-004 | Implemented with limited evidence | A cited generic Knowledge claim records the fictional naming origin of Demo Orchard. The claim uses the same revision and Source model as other history. [Knowledge fixture mapping](../../demo/knowledge-fixtures.ts). |
| FR-005, FR-008, BR-009 | Implemented with limited evidence | The demo stores governorate-type affiliation and nearby Village/place references separately. Public read fields remain bounded. [Village fixtures](../../demo/provision.ts) · [Actual ERD](../architecture/DATABASE_ERD_AND_DATA_INTEGRITY.md#implemented-postgresql-schema). |
| FR-006 | Implemented and tested | Eligible Village listing supports search, exact display-name filter, sorting and pagination. [HTTP contract](../architecture/api/REST_API_CONTRACT.md#4-listfiltersortpagination-contract) · [Demo smoke](../../demo/smoke.mjs). |
| FR-007 | Implemented with limited evidence | Stored coursework location includes bounded coordinates, terrain and a structured Village link. The two synthetic coordinates are inspected through PostgreSQL; the standard runtime does not expose a coordinate write or publication route. [Coordinate migration](../../demo/village-location.ts). |
| FR-009, BR-010 | Optional / outside mandatory scope | Elevation/land area are conditional optional fields in the assignment. The demo does not supply them. |
| FR-010, FR-011, FR-012, BR-003, BR-004 | Implemented and tested | Immutable population observations, exact decimal counts, temporal precision, recognized Source titles and authenticated history. The correction policy has standalone evidence; Population mutations remain outside the demo HTTP surface. [Read integration](../../demo/population-history.ts) · [Correction closeout](../development/ISSUE_27_COURSEWORK_CLOSEOUT.md). |
| FR-013, FR-014, FR-015, FR-016, FR-017, BR-011, BR-012 | Implemented with limited evidence | Reproducible fictional overviews, events, heritage/landmarks, culture, crops, economy and community facilities share the generic Knowledge model. The smoke exercises the protected claim routes and representative fixtures. [Original fictional dataset](../../src/demo/member3-fictional-dataset.ts) · [Fixture mapping](../../demo/knowledge-fixtures.ts) · [Smoke](../../demo/smoke.mjs). |
| FR-018, FR-019, BR-005 | Implemented and tested | Important Knowledge writes carry protected Sources as exact-revision Citations. The controlled reads bound approved attribution. Historical rows and rights boundaries remain explicit. [Knowledge REST](../architecture/api/REST_API_CONTRACT.md#26-coursework-knowledge-exact-revision-citation-and-lifecycle) · [Actual ERD](../architecture/DATABASE_ERD_AND_DATA_INTEGRITY.md#implemented-postgresql-schema). |
| FR-020, NFR-001–NFR-005, CON-007 | Implemented with limited evidence | The standard Nominatim adapter isolates provider details, normalizes results, makes bounded requests, handles timeout/failure and 429, and caches within configured limits. The authorized live run returned 200 with no candidate. Coursework keeps the provider disabled. [Provider design](../architecture/EXTERNAL_API_INTEGRATION_DESIGN.md) · [Live evidence](../architecture/INT01_LIVE_INTEGRATION_EVIDENCE.md). |
| FR-021, FR-022, BR-006, BR-014, CON-005 | Implemented and tested | Existing global authentication, exact operation/resource grants, independent assessment and controlled retirement protect the demo. Four invalid-session cases and authorized/denied operations are exercised. Synthetic scopes do not extend to the standard runtime. [Identity](../development/IDENTITY_ACCESS.md#final-01-local-coursework-demo) · [Lifecycle integration](../../test/coursework-lifecycle.integration.ts). |
| FR-023, BR-007, BR-013, NFR-009 | Implemented and tested | Typed Audit preserves actor, time and exact persisted targets. Existing and focused PostgreSQL tests force mandatory Audit failures and verify transaction rollback. Retirement excludes current views and preserves protected historical records. [Lifecycle integration](../../test/coursework-lifecycle.integration.ts) · [Audit and transactions](../architecture/adr/ADR-002-PERSISTENCE-AND-TRANSACTIONS.md). |
| FR-024, BR-008 | Implemented with limited evidence | Conflicting claims stay distinct, missing data has explicit unknown/absent representation, and revisions retain previous meaning and provenance. Fictional alternatives exercise the strategy. [Dataset](../../src/demo/member3-fictional-dataset.ts) · [Domain policies](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md). |
| FR-025, FR-026, NFR-015, NFR-017, CON-004 | Implemented and tested | Versioned controllers validate input and use consistent structured errors. Query rules and actual response contracts are documented. [HTTP exception filter](../../src/common/http-exception.filter.ts) · [OpenAPI](../architecture/api/openapi-coursework.json) · [Smoke](../../demo/smoke.mjs). |
| NFR-006, NFR-007, NFR-008, CON-001, CON-014 | Implemented with limited evidence | Modular monolith, controlled dependencies, application ports and three engineering ADRs. The implementation is reviewable and tested; the rubric's design-quality judgment belongs to the evaluator. [Components](../architecture/COMPONENT_AND_MODULE_ARCHITECTURE.md) · [Architecture ADR](../architecture/adr/ADR-001-BACKEND-ARCHITECTURE-AND-FRAMEWORK.md) · [Persistence ADR](../architecture/adr/ADR-002-PERSISTENCE-AND-TRANSACTIONS.md) · [Security ADR](../architecture/adr/ADR-003-AUTHENTICATION-AUTHORIZATION-AND-AUDIT.md). |
| NFR-010, NFR-016, CON-009 | Implemented with limited evidence | The historical before/after runs measured the read SQL improvement and mixed write performance. A paced FINAL-01 read check exercised the actual Village query controls and detail route. It used a different fixture and workload. [Actual ERD](../architecture/DATABASE_ERD_AND_DATA_INTEGRITY.md#implemented-postgresql-schema) · [k6 evidence](../../perf/k6/BASELINE.md#final-01-coursework-read-check). |
| NFR-011 | Partially implemented | Generic errors, operational messages and sensitive logging controls are present. End-to-end request correlation and tracing are outside the demonstrated build. [Security ADR](../architecture/adr/ADR-003-AUTHENTICATION-AUTHORIZATION-AND-AUDIT.md) · [HTTP filter](../../src/common/http-exception.filter.ts). |
| NFR-012, NFR-013, NFR-014, CON-002, CON-003, CON-006, CON-016 | Implemented and tested | Explicit configuration, bounded security, synthetic unit/integration/smoke strategy, ownership-protected PostgreSQL, TypeORM and selected parameterized SQL, Docker Compose, migrations and local cleanup. [Demo guide](../development/IDENTITY_ACCESS.md#final-01-local-coursework-demo) · [Actual schema](../architecture/DATABASE_ERD_AND_DATA_INTEGRITY.md#implemented-postgresql-schema). |
| CON-008 | Implemented and tested | The specification documents operations, schemas, auth, validation, errors and examples. The team verified import of 14/14 endpoints and 34/34 schemas into Apidog project **Qaryati**, module **Qaryati Coursework API**. The import test covers documentation. Runtime evidence comes from localhost HTTP smoke and PostgreSQL integration. [OpenAPI](../architecture/api/openapi-coursework.json) · [Import record](../architecture/api/REST_API_CONTRACT.md#import-the-implemented-api-into-api-dog). |
| CON-010, CON-011, CON-012, CON-013, CON-015 | Implemented with limited evidence | Feature branches, scoped commits and PRs are traceable. PR #183 was human-merged and the December 4 merged-main acceptance run exercised its runtime; PR #184 was human-merged to record that acceptance and the Apidog import. Issue #178 was closed after the evidence was recorded; instructor acceptance remains separate. [Contributing](../../CONTRIBUTING.md) · [Merged runtime PR](https://github.com/Qaryati-Team/Qaryati/pull/183) · [Acceptance documentation PR](https://github.com/Qaryati-Team/Qaryati/pull/184) · [Issue #178](https://github.com/Qaryati-Team/Qaryati/issues/178) · [Documentation index](../README.md). |
| CON-017 | Deferred or not implemented | The assignment lists December 1, 2026. The repository does not establish timely submission or an approved extension. |
| CON-018, CON-019 | Optional / outside mandatory scope | Frontend and a municipal service platform are excluded. CON-019 is the historical Phase 1 documentation-only instruction. |

### Final rubric evidence

| Assignment assessment area | Weight | Evidence |
|---|---:|---|
| Architecture, Modularity & API Design | 25% | [Runtime module and dependency diagrams](../architecture/COMPONENT_AND_MODULE_ARCHITECTURE.md#implemented-runtime-and-dependency-boundaries) · [REST and OpenAPI](../architecture/api/REST_API_CONTRACT.md). |
| Software Engineering Process & Version Control | 15% | [Workflow](../../CONTRIBUTING.md) · [Issue #178](https://github.com/Qaryati-Team/Qaryati/issues/178) · [PR #179](https://github.com/Qaryati-Team/Qaryati/pull/179) · [PR #180](https://github.com/Qaryati-Team/Qaryati/pull/180) · [PR #181](https://github.com/Qaryati-Team/Qaryati/pull/181) · [PR #182](https://github.com/Qaryati-Team/Qaryati/pull/182) · [PR #183](https://github.com/Qaryati-Team/Qaryati/pull/183) · [PR #184](https://github.com/Qaryati-Team/Qaryati/pull/184). |
| Database & Data Modeling | 15% | [Actual ERD and migration order](../architecture/DATABASE_ERD_AND_DATA_INTEGRITY.md#implemented-postgresql-schema) · [Persistence trade-offs](../architecture/adr/ADR-002-PERSISTENCE-AND-TRANSACTIONS.md). |
| Correctness & Security & Quality | 10% | [Actual test and rollback evidence](../development/IDENTITY_ACCESS.md#final-01-verification) · [Scoped security decisions](../architecture/adr/ADR-003-AUTHENTICATION-AUTHORIZATION-AND-AUDIT.md). |
| External API Integrations | 5% | [Provider resilience design](../architecture/EXTERNAL_API_INTEGRATION_DESIGN.md) · [Limited live evidence](../architecture/INT01_LIVE_INTEGRATION_EVIDENCE.md). |
| Performance & Operational Quality | 20% | [Read and authenticated write performance](../../perf/k6/BASELINE.md) · [Compose startup, migrations and smoke](../development/IDENTITY_ACCESS.md#final-01-local-coursework-demo). |
| Documentation & Engineering Decisions | 10% | [Documentation inventory](../README.md) · [API-Dog import instructions](../architecture/api/REST_API_CONTRACT.md#import-the-implemented-api-into-api-dog) · [Three retained ADRs](../architecture/adr). |

## REAL-DATA-01 evidence and staging

This enhancement documents sourced evidence for five Nablus Governorate
localities and validates offline staging manifests. It does not import data
into PostgreSQL or change the existing synthetic coursework runtime.

| Requirements | REAL-DATA-01 coverage |
|---|---|
| FR-001–FR-005, FR-007–FR-011 | Research evidence for locality names and codes, affiliations, representative geography, and dated population aggregates. Case-specific unknowns remain visible. |
| FR-013–FR-019, FR-024–FR-025 | Attributed contextual research and offline checks for source metadata, evidence linkage, exact counts, method and reference period, duplicate assertions, and conflicting values. |
| FR-006, FR-012, FR-021–FR-023, FR-026, NFR-009, CON-008 | Existing synthetic HTTP, authorization, audit, rollback and Apidog evidence applies to the accepted coursework demonstration. The bounded real-data extension has a separate approval under REAL-DATA-02; its loader, database admission and real-record HTTP verification remain pending. |

[Evidence, local validation, and admission dependencies](../development/REAL_VILLAGES_DATASET.md).

## REAL-DATA-02 bounded coursework authorization

Project Owner `@Ahmad501-ai` approved the fixed REAL-DATA-02 inventory by merging PR #188 into `main` on 2026-12-06 (merge commit `d2ddf52c7def562901b8b44d01cee4161dd69099`). This is a bounded local coursework decision, not a general or production authorization.

- **Eligible inventory:** five Nablus Governorate localities (Burin, Beita, Sebastia, Awarta and Tell); six population observations (five 2021 PCBS mid-year projections and Awarta's 2017 adjusted census total from a pinned CC0 Wikidata statement); 29 pinned OpenStreetMap contextual features; and the specified UNESCO DataHub heritage facts.
- **Explicit exclusions:** nine researched adjusted population totals remain held for lack of a compatible verified release; the differently measured raw-count series, restricted PCBS publications and other source claims not listed as eligible remain excluded.
- **Implementation status:** PR #187 provides offline-only manifest validation. PR #188 provides the authorization and fixed source inventory. Neither imports data. The main application currently contains zero real records from this inventory, and the opt-in loader plus real-data REST composition still require a separate implementation PR and live verification.
- **Security boundary:** the approval is limited to the listed fields, source revisions, attribution, loopback audience and existing scoped/authenticated read paths. It does not authorize unrestricted source reuse, internet-wide disclosure, or production deployment.

[Approved inventory and exact conditions](../planning/REAL_DATA_02_COURSEWORK_AUTHORIZATION.md).

## Original requirements matrix

This historical table preserves Phase 1 verification criteria and planning status. The final evidence is recorded above.

| Requirement ID | Description | Assignment Source | Planned Component | Verification Method | Status |
|---|---|---|---|---|---|
| FR-001 | Structured village identity (Must) | p. 1, Project scope §1, structured-record bullet; p. 3, Application requirements, API bullet | TBD | Given/When/Then acceptance scenario in functional catalog | Ready for Design |
| FR-002 | Current name and available English representation (Must) | p. 1, Project scope §1, names bullet | TBD | Independent available/unavailable English scenarios; absence representation depends on OQ-008/OQ-017 | Ready for Design |
| FR-003 | Name variants (Must) | p. 1, Project scope §1, alternative-names bullet | TBD | Given/When/Then acceptance scenario in functional catalog | Needs Clarification |
| FR-004 | Documented name meaning or origin (Must) | p. 1, Project scope §1, naming-origin bullet | TBD | Given/When/Then acceptance scenario in functional catalog | Ready for Design |
| FR-005 | Administrative affiliation (Must) | p. 1, Project scope §1, administrative-affiliation bullet | TBD | Given/When/Then acceptance scenario in functional catalog | Ready for Design |
| FR-006 | Village discovery and relevant list controls (Must) | p. 1, Project scope §1, final bullet; p. 5, REST API design, list-endpoint bullet | TBD | Independent search/filter/sort/page/relevant-list scenarios; OQ-002/OQ-009/OQ-017 define expected semantics | Needs Clarification |
| FR-007 | Coordinates and structured location (Must) | p. 2, Project scope §2, first bullet | TBD | Given/When/Then acceptance scenario in functional catalog | Needs Clarification |
| FR-008 | Geographic relationships (Must) | p. 2, Project scope §2, second bullet | TBD | Given/When/Then acceptance scenario in functional catalog | Needs Clarification |
| FR-009 | Optional elevation or land area (Could) | p. 2, Project scope §2, final bullet ("may") | TBD | Given/When/Then acceptance scenario in functional catalog | Identified |
| FR-010 | Historical population records (Must) | p. 2, Project scope §3, first bullet | TBD | Given/When/Then acceptance scenario in functional catalog | Ready for Design |
| FR-011 | Recommended population record metadata (Should) | p. 2, Project scope §3, second bullet; p. 3, Data quality, provenance and change history, first bullet | TBD | Given/When/Then acceptance scenario in functional catalog | Needs Clarification |
| FR-012 | Population history retrieval (Must) | p. 2, Project scope §3, third bullet | TBD | Given/When/Then acceptance scenario in functional catalog | Ready for Design |
| FR-013 | Historical overview and events (Must) | p. 2, Project scope §4, first bullet | TBD | Given/When/Then acceptance scenario in functional catalog | Ready for Design |
| FR-014 | Applicable landmarks (Must) | p. 2, Project scope §4, second bullet | TBD | Given/When/Then acceptance scenario in functional catalog | Ready for Design |
| FR-015 | Documented cultural heritage (Must) | p. 2, Project scope §4, third bullet | TBD | Given/When/Then acceptance scenario in functional catalog | Ready for Design |
| FR-016 | Agriculture and local economy (Must) | p. 2, Project scope §5, first bullet | TBD | Given/When/Then acceptance scenario in functional catalog | Ready for Design |
| FR-017 | Selected public facilities (Must) | p. 2, Project scope §5, second and third bullets | TBD | Given/When/Then acceptance scenario in functional catalog | Ready for Design |
| FR-018 | Broader historical reference metadata (Should) | p. 2, Project scope §4, final bullet; p. 3, Data quality, provenance and change history, first bullet | TBD | Given/When/Then acceptance scenario in functional catalog | Ready for Design |
| FR-019 | Important-information source attribution (Must) | p. 3, Data quality, provenance and change history, first bullet | TBD | Given/When/Then acceptance scenario in functional catalog | Needs Clarification |
| FR-020 | External information enrichment (Must) | p. 2, External API Integration, opening paragraph | TBD | Given/When/Then acceptance scenario in functional catalog | Needs Clarification |
| FR-021 | Authentication (Must) | p. 3, Application requirements, authentication/authorization bullet | TBD | Given/When/Then acceptance scenario in functional catalog | Needs Clarification |
| FR-022 | Authorization and information-operation permissions (Must) | p. 3, Data quality, provenance and change history, second bullet; Application requirements, authentication/authorization bullet | TBD | Given/When/Then acceptance scenario in functional catalog | Needs Clarification |
| FR-023 | Audit important modifications (Must) | p. 3, Data quality, provenance and change history, third bullet | TBD | Given/When/Then acceptance scenario in functional catalog | Needs Clarification |
| FR-024 | Conflicting and incomplete information (Must) | p. 3, Data quality, provenance and change history, final bullet | TBD | Independent conflict/incomplete-input scenarios after related domain-policy closure | Needs Clarification |
| FR-025 | Request validation (Must) | p. 5, REST API design, validation bullet; p. 2, Project scope §3, final bullet | TBD | Given/When/Then acceptance scenario in functional catalog | Needs Clarification |
| FR-026 | Structured API errors (Must) | p. 5, REST API design, structured-error bullet | TBD | Given/When/Then acceptance scenario in functional catalog | Needs Clarification |
| NFR-001 | External-failure containment | p. 2, External API Integration, first bullet | TBD | Inject provider timeouts, connection failures, and error responses in integration tests. | Ready for Design |
| NFR-002 | Justified retry behavior | p. 2, External API Integration, second bullet | TBD | Review the retry decision; exercise the chosen behavior against a controlled provider. | Needs Clarification |
| NFR-003 | External rate-limit compliance | p. 2, External API Integration, third bullet | TBD | Review the selected provider contract and test rate-limit conditions. | Needs Clarification |
| NFR-004 | Reasoned caching | p. 2, External API Integration, third bullet; pp. 3-4, Software Engineering responsibility and internal decisions, caching bullet | TBD | Review the cache/no-cache rationale and test relevant freshness/invalidation behavior if a cache is adopted. | Needs Clarification |
| NFR-005 | Replaceable provider boundary | p. 2, External API Integration, final bullet | TBD | Review dependencies and demonstrate a controlled provider substitute or test double. | Ready for Design |
| NFR-006 | Clear boundaries (mandatory); module cohesion/coupling (recommendation) | p. 4, Architecture & code quality, bullets 1 and 4; p. 3, internal decisions, module/architecture bullets | TBD | Architecture and code review against the later documented component model. | Ready for Design |
| NFR-007 | Testable domain rules and controlled dependencies (mandatory); avoid unnecessary coupling (recommendation) | p. 4, Architecture & code quality, bullets 2-3 | TBD | Review dependencies and execute tests isolating domain rules from unnecessary infrastructure. | Ready for Design |
| NFR-008 | Maintainable implementation practices (assignment recommendation) | p. 4, Architecture & code quality, final bullet | TBD | Code review and configuration inspection during implementation. | Ready for Design |
| NFR-009 | Transaction and multi-step consistency decisions | p. 3, Software Engineering responsibility and internal decisions, transactions bullet | TBD | Review the transaction policy and test partial-failure paths for relevant operations. | Needs Clarification |
| NFR-010 | Indexing and query-optimization decisions | p. 3, Software Engineering responsibility and internal decisions, indexing bullet | TBD | Review query plans and workload evidence supporting later indexing/query choices. | Needs Clarification |
| NFR-011 | Structured operational logging and tracing | p. 4, Software Engineering responsibility and internal decisions, logging bullet | TBD | Review logging policy and inspect logs for controlled requests and failure cases. | Needs Clarification |
| NFR-012 | Explicit security configuration | p. 4, Software Engineering responsibility and internal decisions, security bullet | TBD | Review threat-relevant configuration and execute appropriate positive/negative security tests. | Needs Clarification |
| NFR-013 | Organized execution configuration | p. 4, Software Engineering responsibility and internal decisions, environment bullet | TBD | Follow the documented configuration/startup instructions in the later Docker environment. | Ready for Design |
| NFR-014 | Deliberate test structure and data strategy | p. 4, Software Engineering responsibility and internal decisions, testing bullet | TBD | Review the test plan and later execute the documented unit/integration suites. | Needs Clarification |
| NFR-015 | Consistent REST conventions | p. 5, REST API design, bullets 1 and 5; p. 3, Application requirements, API bullet | TBD | Review the API contract and exercise representative operations. | Ready for Design |
| NFR-016 | Measured performance improvement | p. 5, Performance & Load Testing (Mandatory), entire section | TBD | Run the approved load tool with documented data, workload, environment, and comparable before/after conditions. | Needs Clarification |
| NFR-017 | Explicit API boundary decisions | p. 3, Software Engineering responsibility and internal decisions, DTO bullet; p. 5, REST API design | TBD | Review API-boundary decisions and later contract/validation tests. | Needs Clarification |
| BR-001 | Structured identity is distinct from description - Explicit mandatory rule | p. 1, Project scope §1, first bullet | TBD | Policy/source review; later domain and authorization tests where applicable; proposed rules require decision first | Ready for Design |
| BR-002 | Conditional name information - Explicit mandatory capability with availability conditions | p. 1, Project scope §1, name bullets | TBD | Policy/source review; later domain and authorization tests where applicable; proposed rules require decision first | Needs Clarification |
| BR-003 | Population has a historical reference context - Historical model: mandatory; per-record fields: explicit recommendation | p. 2, Project scope §3, first and second bullets | TBD | Policy/source review; later domain and authorization tests where applicable; proposed rules require decision first | Needs Clarification |
| BR-004 | Population validation policy must be defined - Explicit mandatory policy-definition obligation | p. 2, Project scope §3, final bullet | TBD | Policy/source review; later domain and authorization tests where applicable; proposed rules require decision first | Needs Clarification |
| BR-005 | Attribution for important information - Mandatory attribution capability; broader metadata recommendation | p. 3, Data quality, provenance and change history, first bullet; p. 2, Project scope §4, final bullet | TBD | Policy/source review; later domain and authorization tests where applicable; proposed rules require decision first | Needs Clarification |
| BR-006 | Information-operation authority must be defined - Explicit mandatory policy and authorization rule | p. 3, Data quality, provenance and change history, second bullet; Application requirements | TBD | Policy/source review; later domain and authorization tests where applicable; proposed rules require decision first | Needs Clarification |
| BR-007 | Important changes identify actor and time - Explicit mandatory rule | p. 3, Data quality, provenance and change history, third bullet | TBD | Policy/source review; later domain and authorization tests where applicable; proposed rules require decision first | Needs Clarification |
| BR-008 | No silent overwrite of conflicts or incomplete data - Explicit mandatory policy-definition obligation | p. 3, Data quality, provenance and change history, final bullet | TBD | Policy/source review; later domain and authorization tests where applicable; proposed rules require decision first | Needs Clarification |
| BR-009 | Geographic relationships retain village context - Explicit mandatory representation rule | p. 2, Project scope §2, first and second bullets | TBD | Policy/source review; later domain and authorization tests where applicable; proposed rules require decision first | Needs Clarification |
| BR-010 | Optional geographic measurements depend on reliable data - Explicit optional capability with reliability condition | p. 2, Project scope §2, final bullet | TBD | Policy/source review; later domain and authorization tests where applicable; proposed rules require decision first | Identified |
| BR-011 | Community information is supporting context - Explicit scope boundary | p. 2, Project scope §5, final bullet | TBD | Policy/source review; later domain and authorization tests where applicable; proposed rules require decision first | Ready for Design |
| BR-012 | Heritage examples are conditional, not a checklist - Explicit conditional/selected scope | p. 2, Project scope §§4-5 | TBD | Policy/source review; later domain and authorization tests where applicable; proposed rules require decision first | Needs Clarification |
| BR-013 | Removal and historical retention policy - Proposed validation/lifecycle policy; not an explicit deletion mechanism | p. 3, Data quality, provenance and change history (derived design question) | TBD | Policy/source review; later domain and authorization tests where applicable; proposed rules require decision first | Needs Clarification |
| BR-014 | Information verification policy - Permission definition: mandatory; verification workflow: unresolved proposal | p. 3, Data quality, provenance and change history, second bullet | TBD | Policy/source review; later domain and authorization tests where applicable; proposed rules require decision first | Needs Clarification |
| CON-001 | Permitted backend choices | p. 3, Application requirements, opening paragraph | TBD | Review later stack decision against the allowed list and all five rationale dimensions. | Needs Clarification |
| CON-002 | Relational persistence | p. 3, Application requirements, first bullet | TBD | Review selected database and later deployed persistence configuration. | Needs Clarification |
| CON-003 | ORM and selected native/raw SQL | p. 3, Application requirements, first bullet | TBD | Review ORM use and justified native/raw SQL cases with their validation evidence. | Needs Clarification |
| CON-004 | Versioned RESTful API | p. 3, Application requirements, API bullet | TBD | Inspect later API documentation and representative route behavior. | Ready for Design |
| CON-005 | Mandatory access control | p. 3, Application requirements, access-control bullet | TBD | Review and test the later authentication flow and permission matrix. | Needs Clarification |
| CON-006 | Docker execution | p. 3, Application requirements, Docker bullet | TBD | Execute the later documented Docker startup procedure from a clean environment. | Ready for Design |
| CON-007 | External integration minimum | p. 2, External API Integration, opening paragraph | TBD | Review and exercise the later integration and its village-information benefit. | Needs Clarification |
| CON-008 | API documentation tool and content | p. 5, API Documentation | TBD | Review complete endpoint coverage and required documentation content; retain agreement if an equivalent tool is chosen. | Needs Clarification |
| CON-009 | Approved load-test tooling | p. 5, Performance & Load Testing (Mandatory), opening paragraph | TBD | Inspect tool selection and approval evidence for any equivalent. | Needs Clarification |
| CON-010 | Feature branches and pull requests | p. 4, Project planning and version control, first bullet; owner Git/GitHub policy and Audit Remediation §§1-2, 8 | TBD | Review branch ancestry, feature-branch push, PR evidence and human-only merging under AGENTS.md; disclose access/history blockers. | Ready for Design |
| CON-011 | Traceable contributions and focused commits | p. 4, Project planning and version control, opening paragraph and commit bullet | TBD | Review member-attributable commits and PR activity throughout the project. | Ready for Design |
| CON-012 | Pull-request context | p. 4, Project planning and version control, PR-context bullet; user request §13; owner Git/GitHub policy and Audit Remediation §§2, 8 | TBD | Review later PR descriptions and recorded reviews. | Ready for Design |
| CON-013 | Clean repository without sensitive data | p. 4, Project planning and version control, final bullet | TBD | Inspect tracked/staged material and later repository history for exposed secrets and unrelated generated files. | Ready for Design |
| CON-014 | At least three ADRs | p. 6, Documentation Requirements (continuation) | TBD | Count at least three substantive ADRs and review decision rationale and alternatives. | Ready for Design |
| CON-015 | Final engineering documentation | pp. 5-6, Documentation Requirements (Wiki or README) | TBD | Check the final documentation set against every listed artifact and the ADR requirement; diagrams and implementation details are deferred. | Ready for Design |
| CON-016 | Deployment/configuration evidence | p. 1, lifecycle objective; p. 5, Documentation Requirements, deployment bullet; p. 6, Final Notes | TBD | Review instructions and later reproducibility evidence; confirm any instructor-specific deployment expectations. | Needs Clarification |
| CON-017 | Submission deadline | p. 6, Deadline; user request, introduction | TBD | Verify submission evidence against the confirmed deadline; clarify exact cutoff details in OQ-020. | Needs Clarification |
| CON-018 | No mandatory frontend; bounded domain | p. 3, Application requirements, UI bullet; p. 2, Project scope §5, final bullet | TBD | Review scope changes against these boundaries. | Ready for Design |
| CON-019 | Current delivery is documentation only | User request §§4, 9, 16 and final restriction; Audit Remediation §§2, 7 | TBD | Inspect the complete staged/tracked file list; only Phase 1 documentation, owner instructions and .gitignore belong in this baseline; no application or infrastructure artifacts. | Ready for Design |

## Assignment coverage ledger

This second view checks the entire specification, including process, internal decisions, evaluation and final delivery. The ledger does not add IDs or make recommendations mandatory.

| Physical page / section | Coverage |
|---|---|
| p. 1, introduction and project objective | Scope objectives; NFR-006 through NFR-017; CON-001, CON-015, CON-016; roadmap phases 1-8. Full lifecycle and justified decisions, not maximum feature count. |
| p. 1, Project scope §1, all six bullets | FR-001 through FR-006; BR-001, BR-002; naming availability/applicability conditions retained. |
| p. 2, §2, all three bullets | FR-007, FR-008; FR-009 is Could; BR-009, BR-010. No forced elevation/area. |
| p. 2, §3, all four bullets | FR-010 through FR-012; FR-025; BR-003, BR-004. Per-record field wording remains Should; important-source capability remains Must via FR-019. |
| p. 2, §4, all four bullets | FR-013 through FR-015, FR-018, FR-019; BR-005, BR-012. Important-source mandate comes from p. 3, not from upgrading p. 2's should. |
| p. 2, §5, all three bullets | FR-016, FR-017; BR-011, BR-012; CON-018. Supporting facility context and municipal-platform exclusion preserved. |
| p. 2, External API Integration, paragraph and four bullets | FR-020; NFR-001 through NFR-005; CON-007. Minimum one, robust failures, reasoned retries, rate limits, useful caching, provider abstraction. |
| p. 3, Data quality, provenance and change history, all four bullets | FR-019, FR-022 through FR-024; BR-005 through BR-008, BR-014. Importance, permissions and policies stay open. BR-013 explicitly marks a proposed lifecycle policy. |
| p. 3, Application requirements, paragraph and five bullets | CON-001 through CON-006, CON-018; FR-021, FR-022; NFR-015. All allowed stacks, five justification dimensions, relational/ORM/raw SQL, /api/v1, access control, Docker, no mandatory UI. |
| pp. 3-4, Software Engineering responsibility and internal decisions, all ten bullets | CON-001; NFR-004, NFR-006, NFR-007, NFR-009 through NFR-014, NFR-017; CON-014. Detailed decision checklist in CONSTRAINTS.md. |
| p. 4, Project planning and version control, paragraph and four bullets | CON-010 through CON-013; CONTRIBUTING.md. Member traces, branches/PRs, meaningful focused commits, PR context and no sensitive data. PDF PR context remains a recommendation; the newer owner policy mandates the complete PR content and validation/review workflow separately. |
| p. 4, Architecture & code quality, paragraph and five bullets | NFR-006 through NFR-008; CON-001, CON-014, CON-015. Alternatives/rationale, clear boundaries, testable domain, intentional dependencies, cohesion/coupling and avoidable implementation practices. |
| p. 5, REST API design, all five bullets | FR-006, FR-025, FR-026; NFR-015, NFR-017; CON-004. Resource/method/status semantics, relevant list controls, useful validation, consistent errors/naming/versioning. |
| p. 5, API Documentation, full paragraph | CON-008. API-Dog/agreed equivalent, every API, endpoint descriptions, auth flow, request/response schemas and errors. |
| p. 5, Performance & Load Testing (Mandatory), full section | NFR-016; CON-009, CON-015; roadmap phases 6-8. Both scenarios, average, p95, throughput, error rate, bottlenecks, limitation/root cause/optimization and before/after evidence. No numeric threshold invented. |
| pp. 5-6, Documentation Requirements, all nine bullets and rationale sentence | CON-014 through CON-016; roadmap phase 8. Overview, architecture, ERD, REST/error model, auth/security, integration, performance, deployment/configuration, minimum three ADRs, and why decisions were made. |
| p. 6, Evaluation Criteria | Weights and mappings below; assessment context, not extra functionality. |
| p. 6, Final Notes and Deadline | NFR-001, NFR-016; FR-024; CON-001, CON-011, CON-014 through CON-017; roadmap. Non-ideal conditions, incomplete data, professional judgment and December 1 submission. |
| User-only task requirements | CON-019; README, CONTRIBUTING and roadmap. Requested tree, English documentation, Conventional Commits/review, preserved baseline and focused remediation commits; protected main, human-only merge, complete PR context and stop-after-PR rules; no Phase 2 work. |

## Evaluation criteria

The official weights total 100%. They guide review priority, not additional feature commitments. [PDF p. 6, Evaluation Criteria.]

| Area | Weight | Requirement / planned evidence coverage |
|---|---|---|
| Architecture, Modularity & API Design | 25% | NFR-006 through NFR-008, NFR-015, NFR-017; FR-006, FR-025, FR-026; CON-004, CON-015. |
| Software Engineering Process & Version Control | 15% | CON-010 through CON-013; contribution and roadmap evidence. |
| Database & Data Modeling | 15% | FR-001 through FR-019; BR catalog; CON-002, CON-003; NFR-009, NFR-010; later ERD/rationale. |
| Correctness & Security & Quality | 10% | FR-021 through FR-026; NFR-007, NFR-009, NFR-011, NFR-012, NFR-014; CON-005. |
| External API Integrations | 5% | FR-020; NFR-001 through NFR-005; CON-007. |
| Performance & Operational Quality | 20% | NFR-004, NFR-010, NFR-011, NFR-013, NFR-016; CON-006, CON-009, CON-016. |
| Documentation & Engineering Decisions | 10% | CON-001, CON-008, CON-014, CON-015; all internal-decision obligations and later rationale. |

## Baseline counts and review limits

- 26 functional entries: 23 Must, 2 Should, 1 Could.
- 17 non-functional entries: mandatory quality outcomes/decision obligations, conditional implementation and explicit source recommendations; values remain pending where unspecified.
- 14 business-rule entries: explicit rules/qualifiers plus clearly marked proposals; not fourteen new independent mandatory features.
- 19 constraint/process/delivery entries: includes user-only current-phase constraints and one mixed assignment-recommendation/mandatory-owner-policy entry.
- 21 open questions, kept in the decision log rather than counted as product requirements.
- 76 matrix rows; each defined requirement/rule/constraint ID appears once in the matrix.

The original Phase 1 extraction covered all six pages at the requirements level. The final coverage ledger above records current implementation, test evidence and remaining limitations. The original matrix preserves the historical planning state.
