# Qaryati conceptual domain model

This Step 2.2 model describes village knowledge, its context and its evidence. It is a conceptual analysis, not a persistence design. The approved [FR catalog](../../requirements/FUNCTIONAL_REQUIREMENTS.md), [business rules](../../requirements/BUSINESS_RULES.md) and [use cases](../USE_CASES.md) remain unchanged.

**Modeling status: PROPOSED — PENDING HUMAN APPROVAL.** Inclusion of a concept, its decomposition and proposed cardinalities do not approve a domain policy. “Confirmed” below means a source obligation, not implemented behavior. All recommendations are proposals; decision ownership and evidence remain governed by the [policy proposals](DOMAIN_POLICY_PROPOSALS.md).

## Interpretation and boundaries

DC-001 through DC-014 identify included domain concepts. Only Village is necessarily an entity with continuity as the central knowledge subject; name uses, descriptions, associations and identity/source references need not become independently managed entities. Their final entity/value classification and representation remain open. None is a mandatory separate stored record or CRUD interface.

Information is about a village, but this does not make Village an approved aggregate or transaction boundary. Conceptual association/ownership means contextual responsibility, not deletion propagation. No database product, schema, physical identity key, architecture, framework, provider, API route or implementation mechanism is selected.

The original candidate Governorate is represented as a role of PlaceReference, with administrative affiliation kept distinct from proximity. AgriculturalActivity and EconomicActivity are combined into EconomicCharacteristic because the required goal is descriptive village knowledge, not managing economic processes. Historical overview and naming origin remain descriptive village information; selected HistoricalEvent entries have a separate temporal meaning. PopulationObservation is the preferred term for the Phase 1 PopulationRecord concept.

## DC-001 — Village

**Kind:** Central entity-like knowledge subject.

**Purpose:** Distinguish the Palestinian village being described from a name string or free-text article.

**Responsibilities:** Keep identity, names, administrative/location context, historical overview and associated knowledge intelligible as one village's information.

**Conceptual attributes:** Identity meaning; current/common-name context; documented naming origin when available; structured location/coordinates; historical overview. Reliable elevation/land area only if the optional capability is adopted. These are meanings, not required input fields at every lifecycle stage.

**Relationships:** DR-001 through DR-010 associate names, population, places and content; DR-016 provides evidence-target context.

**Invariants:** DI-001/DI-002/DI-003/DI-007/DI-008/DI-011; important changes also follow DI-005/DI-006/DI-009.

**Related FRs:** FR-001, FR-002, FR-003, FR-004, FR-005, FR-007, FR-008, FR-009 (optional), FR-013, FR-016, FR-017. Discovery FR-006 is an interaction over this subject, not a creation/identity invariant.

**Related BRs:** BR-001, BR-002, BR-009, BR-010 (optional), BR-011, BR-012; BR-006/BR-007/BR-008 constrain modifications.

**Open decisions and assumptions:** OQ-001/OQ-002/OQ-008/OQ-009/OQ-010: identity matching, completeness and geographic meaning. Same names do not prove the same village. No uniqueness algorithm or creation-completeness rule is accepted.

## DC-002 — VillageName

**Kind:** Village-specific name use; value-like concept, not a globally unique name entity.

**Purpose:** Preserve the distinction between current/common, available English, transliterated, alternative, former and historical names.

**Responsibilities:** Associate a name with its village and preserve its documented meaning/use without conflating spelling with identity.

**Conceptual attributes:** Name text; use/role and language/script context when known; documented temporal applicability or origin evidence where available. The vocabulary and temporal precision are proposals, not mandatory extra metadata.

**Relationships:** DR-001 belongs to a village context; important naming-history assertions can be addressed through VR-001 for evidence.

**Invariants:** DI-002 and DI-006; availability conditions must not fabricate English or historical names.

**Related FRs:** FR-002, FR-003, FR-004; FR-001 supplies village context.

**Related BRs:** BR-001, BR-002; BR-005 when the name assertion is important historical information.

**Open decisions and assumptions:** OQ-001/OQ-002/OQ-005/OQ-008: simultaneous name uses, language, date precision and reference meaning. No exact-one-current-name or global text-uniqueness rule is chosen.

## DC-003 — PlaceReference

**Kind:** Reference to a place or administrative unit, not a mandatory geographic catalog.

**Purpose:** Describe governorate/local affiliation and nearby villages/cities without treating every place as an internally managed Village.

**Responsibilities:** Identify the referenced place sufficiently for its contextual role; distinguish administrative authority from geographic proximity.

**Conceptual attributes:** Documented place designation and place-kind/context when known. Representation of a known Qaryati Village versus an external place is undecided.

**Relationships:** DR-003 administrative affiliation; DR-005 target of a GeographicRelationship.

**Invariants:** DI-007: geography retains village context; administrative and nearby-place meanings are distinct.

**Related FRs:** FR-005, FR-008.

**Related BRs:** BR-009.

**Open decisions and assumptions:** OQ-009/OQ-008: affiliation changes, relationship vocabulary and unresolved places. No fixed administrative hierarchy, national place registry or exactly-one-governorate rule is introduced.

## DC-004 — GeographicRelationship

**Kind:** Association concept, distinct from the location description itself.

**Purpose:** Express a relevant nearby-place/geographic relationship in its originating village context.

**Responsibilities:** State what relates to what; avoid interpreting geographic association as administrative membership.

**Conceptual attributes:** Relationship meaning, target context and available descriptive evidence. Distance, direction, symmetry, coordinate system and precision are not compulsory fields.

**Relationships:** DR-004 origin Village; DR-005 target PlaceReference.

**Invariants:** DI-007. DI-011 concerns optional elevation/land-area information in the Village context, not arbitrary relationship measurements. Broader geographic conventions and any distance/proximity measurement rules remain pending under OQ-009; validation policy must be explicit before use.

**Related FRs:** FR-007, FR-008; FR-005 provides administrative context, not a proximity rule.

**Related BRs:** BR-009. BR-010 applies only to optional elevation/land-area information, not general relationship measurements.

**Open decisions and assumptions:** OQ-009: binary association is a proposed modeling unit; no self-reference, duplicate, inverse-link or distance-threshold rule is accepted.

## DC-005 — PopulationObservation

**Kind:** Historical demographic observation associated with a village.

**Purpose:** Represent population history and differing reported observations instead of one permanent village number.

**Responsibilities:** Retain historical/reference context and attribution capability; distinguish adding an observation, revising one and handling a disagreement.

**Conceptual attributes:** Reported population value, reference year/date/precision and source context are recommended under FR-011. Unknown/incomplete forms and minimum accepted content require policy. No nonnegative/integer/date-limit rule is adopted here.

**Relationships:** DR-002 village context; VR-001 enables zero or multiple source references through DR-011; changes/verification use the evidence view when applicable.

**Invariants:** DI-003/DI-004/DI-006/DI-010, with DI-005/DI-009 on protected important changes.

**Related FRs:** FR-010, FR-011 (Should), FR-012, FR-019, FR-024, FR-025.

**Related BRs:** BR-003, BR-004, BR-005, BR-008; BR-006/BR-007 for changes.

**Open decisions and assumptions:** OQ-003/OQ-004/OQ-005/OQ-008/OQ-011: observation/revision identity, unknown dates, competing sources and retention. Neither one observation per year nor one source per observation is assumed.

## DC-006 — HistoricalEvent

**Kind:** Selected historical content with temporal meaning.

**Purpose:** Distinguish selected events/timeline entries from the village's broader historical overview.

**Responsibilities:** Preserve what happened, its village relevance and available temporal/source context.

**Conceptual attributes:** Event account and known temporal context; precision and reference metadata where available. No exact date, exhaustive timeline or event-count quota is required.

**Relationships:** DR-006 associates village context; VR-001 addresses the event or a specific important assertion for DR-011 evidence.

**Invariants:** DI-004/DI-006/DI-008; important changes follow DI-005/DI-009.

**Related FRs:** FR-013, FR-018 (Should), FR-019, FR-024.

**Related BRs:** BR-005, BR-008, BR-012; BR-006/BR-007 for changes.

**Open decisions and assumptions:** OQ-005/OQ-008/OQ-010: important assertions, unknown temporal context and regional events involving several villages. Shared-content identity is unapproved.

## DC-007 — Landmark

**Kind:** Village-relevant place/site knowledge, not a service-management asset.

**Purpose:** Represent applicable documented landmarks such as heritage sites, springs or traditional buildings.

**Responsibilities:** Preserve identifying description and village relevance; do not treat the assignment's examples as a checklist.

**Conceptual attributes:** Identifying designation, documented description and available geographic/historical context. A fixed classification vocabulary or coordinate requirement for each landmark is not selected.

**Relationships:** DR-007 village relevance; historical assertions can participate in VR-001 attribution/verification/audit as applicable.

**Invariants:** DI-004 when important historical information; DI-006/DI-008; modifications follow DI-005/DI-009 as applicable.

**Related FRs:** FR-014; FR-018 (Should)/FR-019 only for applicable historical reference content.

**Related BRs:** BR-012; BR-005 for relevant historical assertions.

**Open decisions and assumptions:** OQ-005/OQ-009/OQ-010: site identity/sharing and information selection. A landmark and a facility are different descriptive roles; any overlap is a reviewed question, not forced inheritance.

## DC-008 — HeritageItem

**Kind:** Descriptive cultural-heritage concept.

**Purpose:** Represent documented crafts, foods, traditions or agricultural practices in cultural context.

**Responsibilities:** Preserve documented village relevance and distinguish cultural meaning from economic production.

**Conceptual attributes:** Description and available cultural/historical context; applicable reference metadata remains recommended unless the assertion is important historical information.

**Relationships:** DR-008 village relevance; VR-001 can identify a particular assertion for evidence.

**Invariants:** DI-004 where applicable, DI-006/DI-008; important changes follow DI-005/DI-009.

**Related FRs:** FR-015; FR-018 (Should)/FR-019 for applicable historical content.

**Related BRs:** BR-012; BR-005 where applicable.

**Open decisions and assumptions:** OQ-005/OQ-010: documentation, content rights and overlap with an EconomicCharacteristic. No complete cultural taxonomy is mandated.

## DC-009 — EconomicCharacteristic

**Kind:** Descriptive agriculture/economy concept combining the two candidate activity concepts.

**Purpose:** Represent major crops, products, crafts, industries and other important local economic characteristics with one responsibility.

**Responsibilities:** Express village economic knowledge; do not introduce business transactions, employment or production-management workflows.

**Conceptual attributes:** Documented characteristic and explanatory village context. Quantities, seasons, economic statistics and production histories are not new mandatory fields.

**Relationships:** DR-009 village relevance. If an associated assertion independently qualifies as important historical information, VR-001 can carry its source context without making all economy references mandatory.

**Invariants:** DI-008; DI-005/DI-006/DI-009 constrain important protected changes as applicable.

**Related FRs:** FR-016.

**Related BRs:** No economy-specific BR is prescribed; BR-006/BR-007/BR-008 constrain modifications, not an invented economic invariant.

**Open decisions and assumptions:** OQ-010: selection and overlap with culture. Concept combination is proposed; it does not select a universal content mechanism.

## DC-010 — PublicFacility

**Kind:** Supporting village-facility description/reference.

**Purpose:** Represent selected facilities relevant to village knowledge.

**Responsibilities:** Describe the facility and its village relevance without handling complaints, appointments, tickets or service provision.

**Conceptual attributes:** Facility designation, documented kind and contextual description where available. No service catalog or operational schedule is required.

**Relationships:** DR-010 village relevance; shared facilities are not forced into exactly one village's exclusive ownership.

**Invariants:** DI-008; important changes follow DI-005/DI-006/DI-009 as applicable.

**Related FRs:** FR-017.

**Related BRs:** BR-011, BR-012.

**Open decisions and assumptions:** OQ-010/OQ-011: selected coverage, shared-facility identity and lifecycle. No per-village facility-count quota is adopted.

## DC-011 — InformationSource

**Kind:** Evidence/origin reference; not a mandatory source-administration subsystem.

**Purpose:** Make the source or origin of important historical/population information identifiable.

**Responsibilities:** Preserve attributable origin and distinguish a source from its cited claim, a contributor and an external provider.

**Conceptual attributes:** Origin/reference description and available identifying/contextual evidence. Citation fields, reliability evidence and source identity are pending; no mandatory numerical trust score exists.

**Relationships:** DR-011 permits multiple sources for an InformationTarget and reuse of a source for multiple targets. Citation-specific context belongs to the attribution association conceptually, not automatically to all uses of a source.

**Invariants:** DI-004/DI-006. A citation is not proof of truth and does not automatically resolve conflict.

**Related FRs:** FR-019; FR-011/FR-018 retain their recommendations.

**Related BRs:** BR-005; BR-003 for recommended population metadata.

**Open decisions and assumptions:** OQ-005/OQ-010: importance, minimum reference meaning, citation context and usage evidence. Embedded references, shared catalog or a combination remain alternatives for later design.

## DC-012 — InformationVerification

**Kind:** Conditional verification annotation/assessment concept; not an approved workflow entity.

**Purpose:** Give a conceptual place to the meaning of verification if an interaction or recorded outcome is adopted.

**Responsibilities:** Express only the accepted verification meaning and authority; do not imply truth certification, publication approval, a queue or two-person review.

**Conceptual attributes:** Target scope and policy-defined assessment/evidence context if adopted. Outcomes/states and any dedicated verification metadata are not selected.

**Relationships:** DR-012 information scope; DR-015 acting principal context. Multiplicities are deliberately unspecified until the policy is chosen.

**Invariants:** DI-009/DI-013; DI-005 applies if an adopted action makes an important modification.

**Related FRs:** FR-022; FR-019 supplies evidence context, FR-023 applies to important changes if adopted.

**Related BRs:** BR-006, BR-014; BR-005/BR-007 as applicable.

**Open decisions and assumptions:** OQ-006/OQ-007/OQ-016. A documented permission exercised within maintenance may need no separate verification object; remove this concept if the accepted meaning does not justify it.

## DC-013 — ChangeAuditEvidence

**Kind:** Domain evidence of an important modification, distinct from ordinary operational logs.

**Purpose:** Establish who changed important village information and when.

**Responsibilities:** Keep the modification and affected-information context auditable; do not disclose it merely because content is readable.

**Conceptual attributes:** Change meaning/context, actor attribution and time of change. Snapshot/diff detail, retention duration and tamper-evidence mechanism remain unspecified.

**Relationships:** DR-013 affected InformationTarget; DR-014 ActorIdentity context. Event granularity and actor/delegation multiplicity remain pending.

**Invariants:** DI-005; DI-006/DI-009 apply to changes and evidence access; DI-012 is the proposed lifecycle question.

**Related FRs:** FR-023; FR-022 for access, FR-024 for retained conflict/lifecycle context.

**Related BRs:** BR-007, BR-006, BR-008; BR-013 remains proposed.

**Open decisions and assumptions:** OQ-007/OQ-011/OQ-016: important-change inventory, evidence granularity, viewers, retention and delegated identities. No audit endpoint or full versioning mandate is inferred.

## DC-014 — ActorIdentity

**Kind:** Reference to the recognized principal/actor context, not a full user-account domain.

**Purpose:** Support identity meaning for protected actions and the required “who” in important-change evidence.

**Responsibilities:** Distinguish an authenticated principal from a source author, domain actor responsibility or candidate authorization role.

**Conceptual attributes:** Recognized actor reference/context under the future authentication policy. Human versus delegated-client attribution remains open; credentials are not domain attributes in this model.

**Relationships:** DR-014 audit attribution; DR-015 verification actor context if adopted. The Step 2.1 permission matrix still governs proposed responsibilities.

**Invariants:** DI-005/DI-009. Recognized identity alone grants no content or evidence permission.

**Related FRs:** FR-021, FR-022, FR-023; not a mandate for UC-015's optional administration interface.

**Related BRs:** BR-006, BR-007; BR-014 for adopted verification authority.

**Open decisions and assumptions:** OQ-006/OQ-007/OQ-016. No registration, recovery, role hierarchy, identity protocol or account lifecycle is added.

## Supporting value descriptions and reference roles

**VR-001 — InformationTarget:** A conceptual reference role identifying the particular information or assertion being cited, verified or changed, plus its village context. It can address a population observation, selected event, historical-overview passage or other relevant information. It is not a universal superclass, master content record, mandatory independent entity or implementation mechanism. Exact target granularity is pending OQ-005/OQ-007. DR-016 relates its context to Village. This explicit role avoids incorrectly attaching every source to a whole village or assuming audit and verification share one storage unit.

**VR-002 — StructuredLocation:** Coordinates and a structured location description within village knowledge. Units, precision, coordinate conventions and validation are pending OQ-009; the model does not prescribe them.

**VR-003 — AdministrativeAffiliation:** The meaning of a village's governorate/local administrative relationship, expressed by DR-003 and PlaceReference. It is not a synonym for a nearby-place relationship. Temporal and hierarchy rules remain pending OQ-009.

These supporting descriptions do not introduce additional independently managed entities. The [relationship catalog](DOMAIN_RELATIONSHIPS.md), [glossary](DOMAIN_GLOSSARY.md), [traceability](DOMAIN_TRACEABILITY.md) and three-view [conceptual diagram](diagrams/DOMAIN_MODEL.puml) use the same meanings.
