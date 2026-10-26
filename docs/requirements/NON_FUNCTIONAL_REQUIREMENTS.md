# Non-functional requirements

These entries describe quality outcomes, required engineering decisions and source recommendations, not implemented qualities. Each classification preserves mandatory obligations, conditional implementation and explicit recommendations; policy values remain pending where noted. A mandatory obligation to decide does not mandate every candidate implementation. No stronger team-adopted quality standard is approved by this remediation; any later adoption must be recorded separately from the assignment source. See the [source register](../README.md#source-register) and [traceability matrix](REQUIREMENTS_TRACEABILITY.md).

The specification provides **no numeric response-time, throughput, error-rate, concurrency, coverage, uptime, RTO or RPO target**. Availability is covered by external-failure containment, reliability by controlled failures and consistency, and scalability by stack justification and performance analysis. Separate uptime guarantees, replication, autoscaling, disaster-recovery infrastructure and dashboards are not invented requirements. Proposed targets remain in OQ-014 pending approval. Deployment quality also depends on CON-006 and CON-016; provenance and integrity also depend on the business rules.

## NFR-001 - External-failure containment

**Requirement ID:** NFR-001

**Classification:** Mandatory assignment reliability outcome.

**Description:** Handle external timeouts and failures without crashing the system.

**Source:** p. 2, External API Integration, first bullet

**Quality attribute:** Reliability; availability

**Verification approach:** Inject provider timeouts, connection failures, and error responses in integration tests.

**Acceptance criteria:** The backend remains running and handles each injected failure through its documented integration/API outcome; no uptime percentage is specified.

**Status:** Ready for Design

## NFR-002 - Justified retry behavior

**Requirement ID:** NFR-002

**Classification:** Mandatory policy-definition obligation; retries are conditional on suitability, with a justified no-retry option.

**Description:** Define appropriate retry behavior or explain why retries are unsuitable.

**Source:** p. 2, External API Integration, second bullet

**Quality attribute:** Reliability

**Verification approach:** Review the retry decision; exercise the chosen behavior against a controlled provider.

**Acceptance criteria:** Document retry eligibility, limits and timing if retries are used, or a reasoned no-retry policy; observed behavior agrees. No count or delay is prescribed.

**Status:** Needs Clarification

## NFR-003 - External rate-limit compliance

**Requirement ID:** NFR-003

**Classification:** Mandatory assignment rate-limit compliance; provider-specific limits remain pending.

**Description:** Respect provider rate limits.

**Source:** p. 2, External API Integration, third bullet

**Quality attribute:** Reliability; integration correctness

**Verification approach:** Review the selected provider contract and test rate-limit conditions.

**Acceptance criteria:** Provider-specific restrictions and responses are handled according to a documented compliant policy; limits cannot be set until a provider is chosen.

**Status:** Needs Clarification

## NFR-004 - Reasoned caching

**Requirement ID:** NFR-004

**Classification:** Mandatory caching/no-caching decision; cache implementation is conditional on usefulness, not unconditional.

**Description:** Decide what should and should not be cached and why; apply caching to external integration when useful.

**Source:** p. 2, External API Integration, third bullet; pp. 3-4, Software Engineering responsibility and internal decisions, caching bullet

**Quality attribute:** Performance; data freshness

**Verification approach:** Review the cache/no-cache rationale and test relevant freshness/invalidation behavior if a cache is adopted.

**Acceptance criteria:** The decision covers useful and unsuitable data, with lifetime/invalidation rules if applicable; no particular cache product or unconditional cache requirement is imposed.

**Status:** Needs Clarification

## NFR-005 - Replaceable provider boundary

**Requirement ID:** NFR-005

**Classification:** Mandatory assignment provider-isolation outcome.

**Description:** Keep external-provider details isolated behind an appropriate abstraction.

**Source:** p. 2, External API Integration, final bullet

**Quality attribute:** Modularity; maintainability

**Verification approach:** Review dependencies and demonstrate a controlled provider substitute or test double.

**Acceptance criteria:** Provider-specific representations remain isolated and replacement has limited documented impact; no architecture style is selected.

**Status:** Ready for Design

## NFR-006 - Clear, cohesive component boundaries

**Requirement ID:** NFR-006

**Classification:** Mixed: clear responsibilities/boundaries and justified architecture are mandatory; the module cohesion/coupling wording is an assignment recommendation (should). No stronger team standard is adopted here.

**Description:** Architectural components/modules must have clear responsibilities and well-defined boundaries, supported by justified architectural decisions. Modules should demonstrate high cohesion and controlled coupling.

**Source:** p. 4, Architecture & code quality, bullets 1 and 4; p. 3, internal decisions, module/architecture bullets

**Quality attribute:** Modularity; maintainability

**Verification approach:** Architecture and code review against the later documented component model.

**Acceptance criteria:** Mandatory: responsibilities and boundaries are documented and implemented consistently, and the architecture rationale compares suitable alternatives. Recommendation review: assess module cohesion/coupling and record concerns or justified trade-offs; do not present that recommendation as a separately prescribed numeric or binary assignment threshold.

**Status:** Ready for Design

## NFR-007 - Testable domain rules and controlled dependencies

**Requirement ID:** NFR-007

**Classification:** Mandatory domain-rule placement and intentional, controlled, documented dependencies; avoiding unnecessary coupling retains the source recommendation (should).

**Description:** Business/domain rules must be placed where they remain cohesive and testable, independent of unnecessary infrastructure concerns. Dependencies must be intentional, controlled and documented; unnecessary coupling should be avoided.

**Source:** p. 4, Architecture & code quality, bullets 2-3

**Quality attribute:** Testability; modularity

**Verification approach:** Review dependencies and execute tests isolating domain rules from unnecessary infrastructure.

**Acceptance criteria:** The documented dependency direction is respected and domain rules can be tested without unrelated infrastructure.

**Status:** Ready for Design

## NFR-008 - Maintainable implementation practices

**Requirement ID:** NFR-008

**Classification:** Assignment recommendation (should), not an unconditional mandatory pass/fail rule. No stricter team-adopted standard is approved here.

**Description:** Repeated logic, hard-coded configuration, unnecessary global state and tightly coupled infrastructure code should be avoided, preserving the assignment recommendation.

**Source:** p. 4, Architecture & code quality, final bullet

**Quality attribute:** Maintainability

**Verification approach:** Code review and configuration inspection during implementation.

**Acceptance criteria:** Recommendation review evidence identifies these practices and records proposed improvements or justified trade-offs. This is a review criterion, not a new mandatory implementation threshold; the assignment supplies no quantitative complexity limit. Any stricter team standard needs a separate recorded adoption.

**Status:** Ready for Design

## NFR-009 - Transaction and multi-step consistency decisions

**Requirement ID:** NFR-009

**Classification:** Mandatory transaction/consistency decision obligation; implementation details remain pending.

**Description:** Define transaction boundaries and consistency rules for multi-step operations.

**Source:** p. 3, Software Engineering responsibility and internal decisions, transactions bullet

**Quality attribute:** Data integrity; reliability

**Verification approach:** Review the transaction policy and test partial-failure paths for relevant operations.

**Acceptance criteria:** Observed partial-failure behavior matches documented consistency rules; no isolation level is prescribed.

**Status:** Needs Clarification

## NFR-010 - Indexing and query-optimization decisions

**Requirement ID:** NFR-010

**Classification:** Mandatory indexing/query-optimization decision obligation; no specific index is mandated.

**Description:** Determine and justify database indexing and query-optimization choices.

**Source:** p. 3, Software Engineering responsibility and internal decisions, indexing bullet

**Quality attribute:** Performance

**Verification approach:** Review query plans and workload evidence supporting later indexing/query choices.

**Acceptance criteria:** Document the chosen indexes and relevant query trade-offs; do not assume an index or database product at requirements stage.

**Status:** Needs Clarification

## NFR-011 - Structured operational logging and tracing

**Requirement ID:** NFR-011

**Classification:** Mandatory logging/tracing/sensitive-data decision obligation; no particular platform is mandated.

**Description:** Define logging structure, log levels, correlation/request tracing, and treatment of sensitive data.

**Source:** p. 4, Software Engineering responsibility and internal decisions, logging bullet

**Quality attribute:** Observability; security

**Verification approach:** Review logging policy and inspect logs for controlled requests and failure cases.

**Acceptance criteria:** Relevant requests can be correlated according to the policy, log levels are applied, and sensitive data follows the documented handling rules. No monitoring platform or retention period is mandated.

**Status:** Needs Clarification

## NFR-012 - Explicit security configuration

**Requirement ID:** NFR-012

**Classification:** Mandatory security-configuration decision obligation; controls/values depend on the justified security approach.

**Description:** Determine and document password handling, token lifetime, CORS, rate limiting, and secret management as applicable to the chosen security approach.

**Source:** p. 4, Software Engineering responsibility and internal decisions, security bullet

**Quality attribute:** Security

**Verification approach:** Review threat-relevant configuration and execute appropriate positive/negative security tests.

**Acceptance criteria:** Each listed topic has a reasoned configuration or justified applicability decision; no token format, lifetime, CORS origin, or rate-limit value is prescribed.

**Status:** Needs Clarification

## NFR-013 - Organized execution configuration

**Requirement ID:** NFR-013

**Classification:** Mandatory environment/configuration organization obligation.

**Description:** Organize environment/configuration for development, testing, and production-like execution.

**Source:** p. 4, Software Engineering responsibility and internal decisions, environment bullet

**Quality attribute:** Deployability; maintainability

**Verification approach:** Follow the documented configuration/startup instructions in the later Docker environment.

**Acceptance criteria:** Required configuration and environment differences are explicit and reproducible; secrets are kept outside versioned material.

**Status:** Ready for Design

## NFR-014 - Deliberate test structure and data strategy

**Requirement ID:** NFR-014

**Classification:** Mandatory test-structure/data/mocking decision obligation; numeric coverage is not specified.

**Description:** Determine testing structure, test-data strategy, mocking choices, and the division between unit and integration tests.

**Source:** p. 4, Software Engineering responsibility and internal decisions, testing bullet

**Quality attribute:** Testability

**Verification approach:** Review the test plan and later execute the documented unit/integration suites.

**Acceptance criteria:** The plan identifies responsibilities and data/mocking choices, and verification evidence is retained; the PDF provides no minimum test count or coverage percentage.

**Status:** Needs Clarification

## NFR-015 - Consistent REST conventions

**Requirement ID:** NFR-015

**Classification:** Mandatory REST design and versioning conventions.

**Description:** Use resource-oriented URIs, appropriate HTTP methods/status codes, and consistent naming/versioning conventions.

**Source:** p. 5, REST API design, bullets 1 and 5; p. 3, Application requirements, API bullet

**Quality attribute:** Maintainability; interoperability

**Verification approach:** Review the API contract and exercise representative operations.

**Acceptance criteria:** The API follows its documented resource/method/status/naming conventions under /api/v1/...; exact resource paths remain undesigned.

**Status:** Ready for Design

## NFR-016 - Measured performance improvement

**Requirement ID:** NFR-016

**Classification:** Mandatory scenarios, metrics, analysis and evidence-based improvement; numeric performance targets require a separate decision.

**Description:** Evaluate a read-heavy scenario and an authenticated write-oriented create/update scenario, report average response time, p95 latency, throughput, error rate and bottlenecks, and demonstrate one evidence-based optimization with before/after results and likely root-cause analysis.

**Source:** p. 5, Performance & Load Testing (Mandatory), entire section

**Quality attribute:** Performance; scalability assessment

**Verification approach:** Run the approved load tool with documented data, workload, environment, and comparable before/after conditions.

**Acceptance criteria:** Both required scenarios and all listed metrics appear in the report with limitation, likely root cause, applied optimization, and before/after evidence. The PDF specifies no latency, throughput, availability, or concurrency threshold.

**Status:** Needs Clarification

## NFR-017 - Explicit API boundary decisions

**Requirement ID:** NFR-017

**Classification:** Mandatory API-boundary decision obligation; no mapping library is prescribed.

**Description:** Determine DTO organization, mapping strategy, request-validation design, and error-response design.

**Source:** p. 3, Software Engineering responsibility and internal decisions, DTO bullet; p. 5, REST API design

**Quality attribute:** Maintainability; testability

**Verification approach:** Review API-boundary decisions and later contract/validation tests.

**Acceptance criteria:** Documented boundary choices are applied consistently and support FR-025 and FR-026; no DTO mapping library is selected.

**Status:** Needs Clarification
