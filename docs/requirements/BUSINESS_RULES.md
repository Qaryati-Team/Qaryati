# Business rules

This catalog distinguishes explicit domain obligations from recommendations and proposed validation/lifecycle policies. A mandatory obligation to **define a policy** does not make any listed alternative mandatory. No schema, coordinate convention, role set, deletion mechanism, uniqueness constraint or validation limit is selected in Phase 1. See [open questions](OPEN_QUESTIONS.md) for decision tracking.

## BR-001 - Structured identity is distinct from description

**Rule:** A village identity must be represented by structured information, not only one text description.

**Source:** p. 1, Project scope §1, first bullet

**Classification:** Explicit mandatory rule

**Policy / alternatives:** No uniqueness key or duplicate-detection algorithm is prescribed; those remain open in OQ-001.

**Related requirements / decisions:** FR-001

**Status:** Ready for Design

## BR-002 - Conditional name information

**Rule:** English representation is required when available; variants apply where applicable; name meaning/origin is supported when documented information is available.

**Source:** p. 1, Project scope §1, name bullets

**Classification:** Explicit mandatory capability with availability conditions

**Policy / alternatives:** Do not interpret these conditions as requiring invented values for every village. Name-variant representation is pending in OQ-002.

**Related requirements / decisions:** FR-002, FR-003, FR-004

**Status:** Needs Clarification

## BR-003 - Population has a historical reference context

**Rule:** Population is historical information rather than a permanent village total. Records should include value, reference year/date, and source.

**Source:** p. 2, Project scope §3, first and second bullets

**Classification:** Historical model: mandatory; per-record fields: explicit recommendation

**Policy / alternatives:** Reference year versus full date and handling of unknown reference dates remain pending in OQ-003.

**Related requirements / decisions:** FR-010, FR-011, FR-012

**Status:** Needs Clarification

## BR-004 - Population validation policy must be defined

**Rule:** The team must define validation and consistency rules for population additions and updates.

**Source:** p. 2, Project scope §3, final bullet

**Classification:** Explicit mandatory policy-definition obligation

**Policy / alternatives:** PROPOSED, NOT APPROVED: non-negative integer counts; explicit reference-date precision; duplicate handling. Options include allowing multiple attributed observations for one year, rejecting duplicates under a chosen identity, or review on conflict. No numeric/date/uniqueness rule is an official mandate.

**Related requirements / decisions:** FR-025, OQ-003, OQ-004

**Status:** Needs Clarification

## BR-005 - Attribution for important information

**Rule:** Important historical and population information must be able to reference its source or origin; broader historical metadata is recommended where applicable.

**Source:** p. 3, Data quality, provenance and change history, first bullet; p. 2, Project scope §4, final bullet

**Classification:** Mandatory attribution capability; broader metadata recommendation

**Policy / alternatives:** A reusable reference catalog versus references embedded in observations is pending in OQ-005; no standalone source-management CRUD workflow is required by the PDF.

**Related requirements / decisions:** FR-018, FR-019

**Status:** Needs Clarification

## BR-006 - Information-operation authority must be defined

**Rule:** The team must define who may create, edit, verify, or remove each relevant information type; the backend must enforce authorization.

**Source:** p. 3, Data quality, provenance and change history, second bullet; Application requirements

**Classification:** Explicit mandatory policy and authorization rule

**Policy / alternatives:** Alternatives: role-based permissions, attribute/ownership rules, or a justified combination. Exact actors and any verification state model remain pending.

**Related requirements / decisions:** FR-022, OQ-006

**Status:** Needs Clarification

## BR-007 - Important changes identify actor and time

**Rule:** Important modifications must be auditable, including who made the change and when.

**Source:** p. 3, Data quality, provenance and change history, third bullet

**Classification:** Explicit mandatory rule

**Policy / alternatives:** The important-change set, retention and access are pending; full before/after snapshots and tamper-evident storage are proposals, not PDF mandates.

**Related requirements / decisions:** FR-023, OQ-007

**Status:** Needs Clarification

## BR-008 - No silent overwrite of conflicts or incomplete data

**Rule:** The team must define a strategy for conflicting or incomplete data instead of silently overwriting information.

**Source:** p. 3, Data quality, provenance and change history, final bullet

**Classification:** Explicit mandatory policy-definition obligation

**Policy / alternatives:** Alternatives: preserve attributed parallel observations, reject with a conflict result, or require review; alternatives for incompleteness include explicit unknown values or rejecting defined critical omissions. Decision pending.

**Related requirements / decisions:** FR-024, OQ-004, OQ-008

**Status:** Needs Clarification

## BR-009 - Geographic relationships retain village context

**Rule:** Coordinates, structured location, governorate, nearby places and relevant geographic relationships must be representable.

**Source:** p. 2, Project scope §2, first and second bullets

**Classification:** Explicit mandatory representation rule

**Policy / alternatives:** PROPOSED, NOT APPROVED: select a coordinate reference system, units, valid coordinate ranges, and self/duplicate relationship rules. WGS 84 versus another justified system and how locations are verified remain pending.

**Related requirements / decisions:** FR-007, FR-008, OQ-009

**Status:** Needs Clarification

## BR-010 - Optional geographic measurements depend on reliable data

**Rule:** Elevation or land area may be modeled when reliable data is available.

**Source:** p. 2, Project scope §2, final bullet

**Classification:** Explicit optional capability with reliability condition

**Policy / alternatives:** If elected, define reliability evidence, units and unknown-value handling; no default elevation/area is required.

**Related requirements / decisions:** FR-009, OQ-009

**Status:** Identified

## BR-011 - Community information is supporting context

**Rule:** Facilities and community information must remain supporting village context; the project must not become a municipal complaint or service-management system.

**Source:** p. 2, Project scope §5, final bullet

**Classification:** Explicit scope boundary

**Policy / alternatives:** Reject scope changes that introduce municipal complaint/ticket/service-management workflows into this baseline.

**Related requirements / decisions:** FR-017

**Status:** Ready for Design

## BR-012 - Heritage examples are conditional, not a checklist

**Rule:** Represent selected events and applicable landmarks/cultural characteristics. The listed landmark, heritage and facility types are examples, not required instances for every village.

**Source:** p. 2, Project scope §§4-5

**Classification:** Explicit conditional/selected scope

**Policy / alternatives:** Selection and the initial data inventory remain pending; no national coverage percentage or minimum village count is prescribed.

**Related requirements / decisions:** FR-013, FR-014, FR-015, FR-017, OQ-010

**Status:** Needs Clarification

## BR-013 - Removal and historical retention policy

**Rule:** How removal affects population history, provenance and audit retention must be decided consistently with auditability and the no-silent-overwrite obligation.

**Source:** p. 3, Data quality, provenance and change history (derived design question)

**Classification:** Proposed validation/lifecycle policy; not an explicit deletion mechanism

**Policy / alternatives:** Alternatives: physical removal with sufficient retained audit evidence, soft deletion, or versioned retirement. No mechanism is approved; no mandatory delete endpoint is inferred.

**Related requirements / decisions:** FR-022, FR-023, FR-024, OQ-011

**Status:** Needs Clarification

## BR-014 - Information verification policy

**Rule:** The meaning and effect of verifying village information must be defined with the permitted actors.

**Source:** p. 3, Data quality, provenance and change history, second bullet

**Classification:** Permission definition: mandatory; verification workflow: unresolved proposal

**Policy / alternatives:** Alternatives: verification as an editorial annotation, a review state, or a documented permission without a separate workflow. Mandatory approval queues, two-person review, and automatic truth scoring are not specified.

**Related requirements / decisions:** FR-022, OQ-006

**Status:** Needs Clarification
