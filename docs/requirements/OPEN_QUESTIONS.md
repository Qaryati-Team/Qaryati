# Open questions and pending engineering decisions

All questions below are **Open / pending**. Options are candidates, not approved requirements. Domain questions are resolved in Phase 2, design questions in Phase 3, and instructor-dependent expectations through explicit clarification. None authorizes starting those phases in the current task.

## OQ-001 - Village identity and duplicates

**Context:** The assignment requires structured village identity but does not define duplicate detection or how similarly named villages are distinguished.

**Available options:** Stable internal identity with documented matching attributes; managed external identifiers where available; manual duplicate review.

**Engineering impact:** Identity correctness and future import/update behavior.

**Suggested next step:** Agree domain identity and duplicate cases in Phase 2 before schema design.

**Related IDs:** FR-001, BR-001

**Decision status:** Open / pending.

## OQ-002 - Name-variant representation

**Context:** Current, English, alternative, transliterated and historical names have different semantics; languages, scripts and dates are unspecified.

**Available options:** Typed name variants; a simpler attributed name collection; temporal qualifiers where justified.

**Engineering impact:** Search, ambiguity resolution and modeling complexity.

**Suggested next step:** Collect actual naming examples and document required distinctions in Phase 2.

**Related IDs:** FR-002, FR-003, BR-002

**Decision status:** Open / pending.

## OQ-003 - Population fields, precision and validation

**Context:** The PDF says each observation should include a value, reference year/date and source, and mandates a consistency policy without prescribing limits.

**Available options:** Year-only or full-date references; explicit precision; integer/non-negative proposal; explicit handling of unknowns.

**Engineering impact:** Historical comparability and validation behavior.

**Suggested next step:** Agree the minimum accepted record and constraints from representative source material.

**Related IDs:** FR-010, FR-011, FR-025, BR-003, BR-004

**Decision status:** Open / pending.

## OQ-004 - Conflicting observations and revisions

**Context:** Sources can disagree for the same village and year; silent overwrite is prohibited.

**Available options:** Parallel attributed records; rejection with a conflict outcome; review/reconciliation with retained evidence.

**Engineering impact:** Population retrieval meaning, write behavior and audit coverage.

**Suggested next step:** Use two conflicting-source examples to choose and document a reversible policy.

**Related IDs:** FR-024, BR-004, BR-008

**Decision status:** Open / pending.

## OQ-005 - Source representation and important-information scope

**Context:** Source/origin capability is mandatory for important history/population, but importance and reference fields are undefined.

**Available options:** Shared source catalog; embedded reference metadata; a justified combination.

**Engineering impact:** Attribution quality, reference lifecycle and API scope.

**Suggested next step:** Inventory source types, agree what is important, and define minimum reference evidence; do not assume a source-management subsystem.

**Related IDs:** FR-018, FR-019, BR-005

**Decision status:** Open / pending.

## OQ-006 - Actors, permissions and verification

**Context:** Who may create/edit/verify/remove each type, public read access and verification semantics are unspecified.

**Available options:** Role matrix; attribute/ownership-based rules; combined model; verification annotation or review state only if justified.

**Engineering impact:** Authorization tests, authentication design and any editorial workflow.

**Suggested next step:** Draft an actor/operation/type matrix in Phase 2; seek instructor clarification where scope remains unclear.

**Related IDs:** FR-021, FR-022, BR-006, BR-014

**Decision status:** Open / pending.

## OQ-007 - Audit scope and evidence

**Context:** The PDF requires who/when for important modifications, but not a particular audit store, diff format, retention or viewer.

**Available options:** Selected change-event records; version history; before/after snapshots where warranted.

**Engineering impact:** Storage, permissions, transaction behavior and sensitive data handling.

**Suggested next step:** Define important modifications, audit read authority and retention rationale before design.

**Related IDs:** FR-023, BR-007, NFR-011

**Decision status:** Open / pending.

## OQ-008 - Incomplete information

**Context:** A strategy is mandatory, but the distinction between unknown, not applicable and not yet verified is not defined.

**Available options:** Explicit unknown/not-applicable markers; omitted optional attributes; reject incomplete critical fields with a documented reason.

**Engineering impact:** Data integrity, retrieval meaning and population metadata policy.

**Suggested next step:** Agree examples and field-level rules without fabricating missing data.

**Related IDs:** FR-024, BR-008

**Decision status:** Open / pending.

## OQ-009 - Geographic conventions and reliability

**Context:** Coordinate reference system, units, precision, relationship rules, and reliability criteria for optional measurements are unspecified.

**Available options:** WGS 84 or another justified system; explicit units; sourced measurement precision; optional area/elevation omitted if unreliable.

**Engineering impact:** Validation, provider mapping and comparability.

**Suggested next step:** Evaluate available data and provider conventions; document proposed geographic rules in Phase 2/3.

**Related IDs:** FR-007, FR-008, FR-009, BR-009, BR-010

**Decision status:** Open / pending.

## OQ-010 - Initial content and selection depth

**Context:** No village count, geographic coverage target, landmark/facility count, or dataset rights policy is supplied.

**Available options:** Small representative verified sample; a larger attributed dataset if feasible and permitted.

**Engineering impact:** Schedule, data provenance and load-test realism.

**Suggested next step:** Agree representative content, source usage rights, and evaluation expectations; avoid inventing a mandatory coverage quota.

**Related IDs:** BR-012, NFR-014, NFR-016

**Decision status:** Open / pending.

## OQ-011 - Removal and retention

**Context:** Permission to remove must be defined, but physical deletion and its interaction with historical/audit data are not specified.

**Available options:** Physical deletion with sufficient retained evidence; soft deletion; version retirement.

**Engineering impact:** Referential consistency, retention and auditability.

**Suggested next step:** Agree lifecycle examples and retention trade-offs before defining operations.

**Related IDs:** FR-022, FR-023, BR-013

**Decision status:** Open / pending.

## OQ-012 - External provider and integration contract

**Context:** At least one useful integration is mandatory, but provider, credentials, usage terms and exact benefit are unspecified.

**Available options:** Geocoding, mapping, geolocation or another useful API within permitted terms.

**Engineering impact:** Rate limits, cost, attribution, availability and DTO isolation.

**Suggested next step:** Compare candidates and verify current provider terms during Phase 3; select no provider in Phase 1.

**Related IDs:** FR-020, CON-007, NFR-001, NFR-003, NFR-005

**Decision status:** Open / pending.

## OQ-013 - Retries, caching and external failure outcomes

**Context:** The team must define retries or explain their absence and cache when useful.

**Available options:** Limited retries for eligible failures; no retries where unsuitable; selective caching or justified no-cache.

**Engineering impact:** Latency, duplicate side effects, freshness and rate-limit compliance.

**Suggested next step:** Define provider failure cases and compare policies after provider selection.

**Related IDs:** NFR-001, NFR-002, NFR-003, NFR-004

**Decision status:** Open / pending.

## OQ-014 - Performance targets and workload

**Context:** Two scenarios, reported metrics and an evidence-based improvement are mandatory; numeric targets, data volume, arrival rates and duration are absent.

**Available options:** PROPOSAL, NOT APPROVED: pilot-based latency/error budgets and a representative stepped workload; instructor-agreed targets if supplied.

**Engineering impact:** Acceptance thresholds, infrastructure cost and reproducibility.

**Suggested next step:** Measure a baseline, agree justified targets and workload before Phase 7; record approval for proposed numeric targets.

**Related IDs:** NFR-016, CON-009

**Decision status:** Open / pending.

## OQ-015 - Architecture, stack, ORM and consistency design

**Context:** Allowed stacks and relational/ORM/raw-SQL obligations are known; architecture, database, transaction boundaries and module design are open.

**Available options:** Compare suitable layered, modular, hexagonal or other justified alternatives; evaluate allowed stacks and persistence tools.

**Engineering impact:** Maintainability, testability, scalability, delivery time and data integrity.

**Suggested next step:** Phase 2 identifies domain boundaries; Phase 3 compares alternatives and records decisions in at least three ADRs.

**Related IDs:** CON-001, CON-002, CON-003, CON-014, NFR-006, NFR-009, NFR-010

**Decision status:** Open / pending.

## OQ-016 - Authentication and security policy

**Context:** Authentication/authorization and reasoned security configuration are mandatory; account provisioning, protocol and security values are unspecified.

**Available options:** Documented managed accounts or another justified provisioning model; compare session/token approaches without assuming JWT.

**Engineering impact:** Password handling, token lifetime if applicable, CORS, rate limiting, secrets and tests.

**Suggested next step:** Define actors and threats first, then document the chosen security controls in Phase 3.

**Related IDs:** FR-021, FR-022, NFR-012

**Decision status:** Open / pending.

## OQ-017 - API contract and tool agreements

**Context:** Search fields, language/collation behavior, list defaults, DTO mapping and exact error fields are unspecified; equivalents to API-Dog/k6 require agreement/approval.

**Available options:** Documented field/order/page allowlists; a consistent error structure; default required tools or explicitly approved equivalents.

**Engineering impact:** Contract consistency, validation, load-test tooling and documentation acceptance.

**Suggested next step:** Resolve contract details in Phase 3 and record any instructor agreement before adopting equivalents.

**Related IDs:** FR-006, FR-025, FR-026, NFR-015, NFR-017, CON-008, CON-009

**Decision status:** Open / pending.

## OQ-018 - Testing, environments and observability

**Context:** Unit/integration division, test data, mocking, correlation format, log handling and environments are team decisions.

**Available options:** Controlled fixtures and provider doubles plus targeted integration validation; documented environment and logging conventions.

**Engineering impact:** Reproducibility, sensitive-data exposure and diagnosis.

**Suggested next step:** Prepare verification and configuration decisions in Phase 3/4; do not claim a test-coverage or uptime target from the PDF.

**Related IDs:** NFR-011, NFR-013, NFR-014

**Decision status:** Open / pending.

## OQ-019 - Deployment expectations

**Context:** The lifecycle and documentation include deployment, but no host, cloud service, public URL or availability SLA is prescribed.

**Available options:** Reproducible Docker execution; a hosted environment if required/agreed.

**Engineering impact:** Cost, access, credentials and final demonstration readiness.

**Suggested next step:** Confirm expected deployment evidence with the instructor before Phase 8.

**Related IDs:** CON-006, CON-016

**Decision status:** Open / pending.

## OQ-020 - Final submission mechanics

**Context:** The date is December 1, 2026; time, timezone, delivery channel and final presentation requirements are absent.

**Available options:** Instructor-confirmed submission channel/cutoff; internal completion by November 29 with November 30 contingency.

**Engineering impact:** Deadline compliance and final packaging.

**Suggested next step:** Confirm the cutoff and submission process early; keep the proposed internal buffer.

**Related IDs:** CON-017

**Decision status:** Open / pending.

## OQ-021 - Repository existence, visibility and access

**Context:** GitHub connector metadata/branch requests returned 404; direct Git could not authenticate; gh reports no logged-in hosts. The remote cannot be classified as empty.

**Available options:** Confirm repository spelling/existence and grant connection access; authenticate Git locally; inspect approved main. If history is unrelated, preserve the local baseline and plan reviewed patches/cherry-picks on a dedicated branch from approved main. If approved main is absent, request an authorized human initialization decision.

**Engineering impact:** Safe feature-branch publication and preservation of approved remote history. Direct main commits/pushes and automatic initialization are prohibited, even if the remote is empty.

**Suggested next step:** Restore access, verify approved main and task-branch ancestry, then follow the publication decision procedure in docs/README.md. A-02 remains blocked; do not push or create a PR until access/history checks pass.

**Related IDs:** CON-010, CON-011, CON-019

**Decision status:** Open / pending.
