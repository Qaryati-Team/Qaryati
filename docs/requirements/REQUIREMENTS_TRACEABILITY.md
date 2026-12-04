# Requirements traceability and specification coverage

The matrix maps every cataloged product, quality, business and delivery obligation. `TBD` means no component has been selected; it is not a placeholder implementation claim. `Ready for Design` means the outcome is clear enough to take into design, not stakeholder approval or completion. `Needs Clarification` flags unresolved policy/tool/scope details. `Identified` records optional capability discovery. The table records the original specification baseline. See the Population History coursework evidence below for the current delivery status of this slice.

The assignment is cited by physical page and exact section heading. See the [source register](../README.md#source-register). Requirement definitions and full acceptance criteria remain in their catalogs; this matrix summarizes them without creating new requirements. Cross-catalog overlaps describe different aspects of the same obligation and must not be counted as independent features.

## Population History coursework evidence

| Requirement | Status and evidence |
|---|---|
| FR-010 | Implemented for the synthetic demo. Two independent historical observations use validated immutable revisions in PostgreSQL. |
| FR-011 | Demonstrated in the synthetic demo with exact counts, year and day precision, and the approved persisted Source title. |
| FR-012 | Implemented for the authenticated local demo. The versioned GET is exercised by `demo/smoke.mjs`; PostgreSQL tests cover revision and Source integrity. |
| FR-019 | Population attribution is demonstrated for the fictional register only. Operational U04 rights and the other domains are outside this evidence. |
| BR-004 | Existing validation is reused. The demo verifies the persisted current revision and fails closed when required evidence is missing. Correction HTTP activation remains outside this slice. |

See the [implemented REST contract](../architecture/api/REST_API_CONTRACT.md#25-authenticated-coursework-population-history). The standard runtime leaves Population History unregistered.

## Original requirements matrix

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

All six pages and all sections are covered at the requirements level. Repository access and the publication branch ancestry from verified remote main are established. Actual source data, stakeholder acceptance, tool/provider approvals, implementation, application tests, deployment and performance results remain unverified. Publication evidence is supplied by the task report/PR metadata, not inferred from this matrix. No product behavior is represented as implemented or tested. See [verification limitations](../README.md#quality-review-and-limitations).
