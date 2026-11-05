# Domain traceability and scope review

The [concept catalog](DOMAIN_MODEL.md), [relationship/invariant catalog](DOMAIN_RELATIONSHIPS.md), [glossary](DOMAIN_GLOSSARY.md) and [policy proposals](DOMAIN_POLICY_PROPOSALS.md) supplement the approved Phase 1 and Step 2.1 baseline. Their stable IDs remain unchanged. Mapping is analysis evidence, not implementation or a new assignment mandate. Adopted owner policy and acceptance specifications are linked below.

**Current status:** D01–D16/S23 refinements are owner-approved semantics. [SR01–SR05](../PHASE_2_EXIT_REVIEW.md#structural-review-dispositions) are owner-approved conceptually; independent review, unlisted bounds and physical choices remain open. The U01 allocation and [U02 inventory baseline](FIELD_CLASSIFICATION_INVENTORY.md) are approved for review; actual grants and field sign-off remain pending. “Direct” means domain information/outcome; “supporting” means a constraint or mechanism operating on that information. A subject used by discovery does not make discovery a Village attribute or a creation invariant. All 26 FRs are accounted for; their original 23 Must, 2 Should and 1 Could priorities are retained.

## Functional requirements

| FR | Priority | Domain treatment | Relevant concepts / relationships | Invariants / rules | UC coverage | Decisions |
|---|---|---|---|---|---|---|
| FR-001 | Must | Direct structured identity | DC-001; DR-001 context | DI-001; BR-001 | UC-002/UC-004/UC-005 | OQ-001 |
| FR-002 | Must | Direct conditional name content | DC-001/DC-002; DR-001 | DI-002; BR-002 | UC-002/UC-004/UC-005 | OQ-002/OQ-008 |
| FR-003 | Must | Direct applicable name variants | DC-002; DR-001 | DI-002; BR-002 | UC-002/UC-004/UC-005 | OQ-001/OQ-002 |
| FR-004 | Must | Direct available documented naming origin | DC-001/DC-002; VR-001 when historical attribution applies | DI-002; BR-002 | UC-002/UC-004/UC-005 | OQ-002/OQ-005 |
| FR-005 | Must | Direct administrative meaning | DC-001/DC-003, VR-003; DR-003 | DI-007; BR-009 contextual | UC-002/UC-004/UC-005 | OQ-009 |
| FR-006 | Must | Supporting discovery/list behavior, not a new entity | DC-001/DC-002/DC-003/DC-004 are query subjects/context only | No dedicated query BR; BR-002/BR-009 contextual; no new domain invariant | UC-001; UC-003 and conditional UC-014 relevant list controls | OQ-002/OQ-009/OQ-017 |
| FR-007 | Must | Direct coordinates and structured location | DC-001/VR-002 | DI-007; BR-009 | UC-002/UC-004/UC-005 | OQ-009 |
| FR-008 | Must | Direct geographic relationship meaning | DC-003/DC-004; DR-004/DR-005 | DI-007; BR-009 | UC-002/UC-004/UC-005 | OQ-009 |
| FR-009 | Could | Optional reliable elevation/area only if elected | DC-001/VR-002 | DI-011; BR-010 | UC-002/UC-004/UC-005 conditionally | OQ-009 |
| FR-010 | Must | Direct historical population observations | DC-005; DR-002 | DI-003; BR-003 | UC-003/UC-006 | OQ-003/OQ-004 |
| FR-011 | Should | Recommended observation metadata | DC-005/DC-011; DR-011 | DI-003/DI-004; BR-003/BR-005 with original strengths | UC-003/UC-006/UC-008 | OQ-003/OQ-005/OQ-008 |
| FR-012 | Must | Direct retrievable historical meaning | DC-005; DR-002 | DI-003; BR-003 | UC-003 | OQ-003/OQ-004 |
| FR-013 | Must | Direct overview and selected events | DC-001 overview; DC-006/DR-006 events | DI-008; BR-012 | UC-002/UC-007 | OQ-005/OQ-008/OQ-010 |
| FR-014 | Must | Direct applicable landmark knowledge | DC-007; DR-007 | DI-008; BR-012 | UC-002/UC-007 | OQ-010 |
| FR-015 | Must | Direct documented culture | DC-008; DR-008 | DI-008; BR-012 | UC-002/UC-007 | OQ-010 |
| FR-016 | Must | Direct agriculture/economy description | DC-009; DR-009 | No dedicated economy BR; BR-006/BR-007/BR-008 constrain changes only | UC-002/UC-005 | OQ-010 |
| FR-017 | Must | Direct selected supporting facilities | DC-010; DR-010 | DI-008; BR-011/BR-012 | UC-002/UC-005 | OQ-010/OQ-011 |
| FR-018 | Should | Recommended broader historical metadata | DC-006/DC-011, VR-001; DR-011 | DI-004 distinguishes recommendation from stronger FR-019; BR-005 | UC-002/UC-007/UC-008 | OQ-005 |
| FR-019 | Must | Direct important-information attribution capability | DC-005/DC-006/DC-011, VR-001; DR-011/DR-016 | DI-004; BR-005 | UC-002/UC-003/UC-006/UC-007/UC-008 | OQ-005 |
| FR-020 | Must | Supporting external enrichment interaction | No fixed provider-result entity; existing information is affected only under the selected UC-009 contract | No direct integration BR; NFR-001–NFR-005; DI-005/DI-006/DI-009 only for applicable writes | UC-009 | OQ-012/OQ-013 |
| FR-021 | Must | Supporting identity/authentication obligation | DC-014 is principal meaning only; no protocol or account subsystem | DI-009; BR-006 subsequent authority context | UC-010; protected cases | OQ-006/OQ-016 |
| FR-022 | Must | Supporting enforced authority; verification meaning in domain | DC-014; DC-012/DR-012/DR-015 only if needed | DI-009/DI-013; BR-006/BR-014; BR-013 removal proposal | Protected cases; conditional UC-011/UC-013/UC-015 | OQ-006/OQ-011/OQ-016 |
| FR-023 | Must | Direct important-change evidence meaning; capture mechanism later | DC-013/DC-014, VR-001; DR-013/DR-014 | DI-005; BR-007 | Important-change postconditions; UC-014 inspection | OQ-007/OQ-011/OQ-016 |
| FR-024 | Must | Direct explicit conflict/incomplete strategy obligation | DC-005/source/target context; all affected knowledge | DI-006; BR-008; BR-004 population policy | UC-012; maintenance alternatives and read effects | OQ-003/OQ-004/OQ-005/OQ-008/OQ-011 |
| FR-025 | Must | Supporting validation; population rules require domain decisions | DC-005; other submitted knowledge as applicable; no Request entity | DI-010; BR-004 population policy; other adopted domain rules as applicable | API runtime guards; UC-006/UC-012 | OQ-003/OQ-009/OQ-017 |
| FR-026 | Must | Supporting structured error contract | No Error entity or domain association invented | No direct BR; NFR-015/NFR-017 | API error/rejected-entry/exception flows | OQ-017 |

No direct domain entity is necessary for search controls, providers, requests, errors, passwords or permission-enforcement machinery. This does not remove those mandatory capabilities. The source register, original 76-row traceability matrix, NFRs and constraints remain the authority for later engineering deliverables.

## Concept and invariant justification

| Concept | Why it exists / complexity decision | FR/BR basis | Invariants | Use cases | Open question / proposal |
|---|---|---|---|---|---|
| DC-001 Village | Central structured knowledge subject; overview/origin/location remain descriptions | FR-001/FR-002/FR-004/FR-005/FR-007/FR-013; BR-001/BR-002/BR-009 | DI-001/DI-002/DI-007/DI-008 | UC-002/UC-004/UC-005/UC-007 | OQ-001/OQ-002/OQ-008/OQ-009; DP-001/DP-002/DP-008/DP-009 |
| DC-002 VillageName | Distinguish name uses without a name-unique village rule | FR-002/FR-003/FR-004; BR-002 | DI-002 | UC-002/UC-004/UC-005; UC-001 context only | OQ-002; DP-002 |
| DC-003 PlaceReference | Combines administrative/nearby reference roles; no full registry mandate | FR-005/FR-008; BR-009 | DI-007 | UC-002/UC-004/UC-005 | OQ-009; DP-009 |
| DC-004 GeographicRelationship | Preserve relationship meaning separately from location/affiliation | FR-008; BR-009 | DI-007 | UC-002/UC-004/UC-005 | OQ-009; DP-009 |
| DC-005 PopulationObservation | Historical observations, including unresolved disagreement | FR-010/FR-011/FR-012/FR-019/FR-024/FR-025; BR-003/BR-004/BR-005/BR-008 | DI-003/DI-004/DI-006/DI-010 | UC-003/UC-006/UC-008/UC-012 | OQ-003/OQ-004/OQ-005/OQ-008; DP-003/DP-004/DP-005/DP-008 |
| DC-006 HistoricalEvent | Selected temporal accounts, distinct from overview | FR-013/FR-018/FR-019; BR-005/BR-012 | DI-004/DI-008 | UC-002/UC-007/UC-008 | OQ-005/OQ-010; DP-005/DP-010 |
| DC-007 Landmark | Applicable notable-site knowledge | FR-014; BR-012 | DI-008; DI-004 for historical assertions | UC-002/UC-007 | OQ-009/OQ-010; DP-009/DP-010 |
| DC-008 HeritageItem | Documented cultural meaning | FR-015; BR-012 | DI-008; DI-004 for historical assertions | UC-002/UC-007 | OQ-005/OQ-010; DP-005/DP-010 |
| DC-009 EconomicCharacteristic | Combines descriptive agriculture/economy; avoids process entities | FR-016; no economy-specific BR | DI-005/DI-006/DI-009 only as applicable to changes | UC-002/UC-005 | OQ-010; DP-010 |
| DC-010 PublicFacility | Supporting context, not service delivery | FR-017; BR-011/BR-012 | DI-008 | UC-002/UC-005 | OQ-010/OQ-011; DP-010/DP-011 |
| DC-011 InformationSource | Attributable origin; no catalog-CRUD mandate | FR-019; FR-011/FR-018 recommended; BR-005 | DI-004/DI-006 | UC-003/UC-006/UC-007/UC-008 | OQ-005; DP-005 |
| DC-012 InformationVerification | Adopted lightweight assessment meaning; independent stored record remains unselected | FR-022; BR-006/BR-014 | DI-013/DI-009; DI-005 if important change | UC-011 assessment | OQ-006; DP-006 |
| DC-013 ChangeAuditEvidence | Required important-change actor/time meaning, not a prescribed store | FR-023; BR-007 | DI-005/DI-009/DI-012 | UC-014; important-change postconditions | OQ-007/OQ-011; DP-007/DP-011 |
| DC-014 ActorIdentity | Minimal recognized actor reference; no full account domain | FR-021/FR-022/FR-023; BR-006/BR-007 | DI-005/DI-009/DI-013 | UC-010/UC-014; conditional UC-011/UC-015 | OQ-006/OQ-007/OQ-016; DP-006/DP-007/DP-012 |

VR-001 provides target granularity for DR-011, DR-012, DR-013 and DR-016 (FR-019/FR-023; BR-005/BR-007; UC-008/UC-014; OQ-005/OQ-007). DR-014 describes actor attribution for change evidence, while DR-015 describes adopted independent verification responsibility; both reference ActorIdentity (DC-014), not InformationTarget granularity. VR-002/VR-003 describe existing location/affiliation meaning (FR-005/FR-007; BR-009; UC-002/UC-004/UC-005; OQ-009), without independently managed entities. All DI-001–DI-013 have baseline/UC references in the invariant catalog; DI-012/DI-013 now carry adopted retirement/assessment semantics; physical mechanisms, actual grants and any unselected workflow remain open.

## Relationship cross-check

FR/BR meanings and proposed bounds are stated per relationship in the linked catalog, not inferred from the number of rows. This ledger connects each relationship to behavior and its outstanding decision.

| Relationship | Concepts / role | Invariants | Relevant UCs | Decision dependency |
|---|---|---|---|---|
| DR-001 | DC-001/DC-002 | DI-001/DI-002 | UC-002/UC-004/UC-005 | OQ-001/OQ-002/OQ-008 |
| DR-002 | DC-001/DC-005 | DI-003/DI-010/DI-006 | UC-003/UC-006/UC-012 | OQ-003/OQ-004/OQ-008/OQ-011 |
| DR-003 | DC-001/DC-003, VR-003 | DI-007 | UC-002/UC-004/UC-005 | OQ-009 |
| DR-004 | DC-001/DC-004 | DI-007 | UC-002/UC-004/UC-005 | OQ-009 |
| DR-005 | DC-004/DC-003 | DI-007 | UC-002/UC-004/UC-005 | OQ-009 |
| DR-006 | DC-001/DC-006 | DI-008/DI-004 | UC-002/UC-007/UC-008 | OQ-005/OQ-010 |
| DR-007 | DC-001/DC-007 | DI-008 | UC-002/UC-007 | OQ-009/OQ-010 |
| DR-008 | DC-001/DC-008 | DI-008 | UC-002/UC-007 | OQ-005/OQ-010 |
| DR-009 | DC-001/DC-009 | DI-006/DI-009 on changes | UC-002/UC-005 | OQ-010 |
| DR-010 | DC-001/DC-010 | DI-008 | UC-002/UC-005 | OQ-010/OQ-011 |
| DR-011 | VR-001/DC-011 | DI-004/DI-006 | UC-003/UC-006/UC-007/UC-008 | OQ-005/OQ-008 |
| DR-012 | DC-012/VR-001 | DI-013/DI-009 | UC-011 assessment | OQ-006 |
| DR-013 | DC-013/VR-001 | DI-005/DI-012 | UC-014; important changes | OQ-007/OQ-011 |
| DR-014 | DC-013/DC-014 | DI-005/DI-009 | UC-014; important changes | OQ-007/OQ-016 |
| DR-015 | DC-012/DC-014 | DI-013/DI-009 | UC-011 assessment | OQ-006/OQ-016 |
| DR-016 | DC-001/VR-001 | DI-004/DI-005 | UC-008/UC-014 | OQ-005/OQ-007 |

## Reverse use-case disposition

| Use case | Domain model's contribution | Scope qualification |
|---|---|---|
| UC-001 | Village/name/place/geographic meanings supply query subjects | Discovery controls remain interaction/contract behavior, not an entity or identity invariant. |
| UC-002 | DC-001–DC-004 and DC-006–DC-011 provide contextual knowledge | Optional/recommended content preserves qualifiers. |
| UC-003 | DC-005/DR-002 and attribution context | History/retrieval semantics; relevant list controls are supporting. |
| UC-004 | Identity/name/location context, DI-001/DI-002/DI-007 and write constraints | D01/D02/D07/S23-F02 contextual identity and current/common-name minimum adopted; no physical duplicate algorithm or completion workflow. |
| UC-005 | Identity/geography/economy/facility context and change constraints | No discovery mapping merely because the subject is Village. |
| UC-006 | Historical observations, sources, conflict/validation and change evidence | FR-011 remains Should; D08/S23-F03 adopt separate team validation/equivalence rules. |
| UC-007 | Overview, selected events, applicable landmarks/heritage and source context | No mandatory full taxonomy or complete timeline. |
| UC-008 | DC-011/VR-001/DR-011 attribution | Does not imply source-administration CRUD. |
| UC-009 | Existing knowledge can receive the adopted enrichment benefit | No fixed result entity/provider selected; provider is external actor ACT-005. |
| UC-010 | DC-014 recognized identity meaning | Authentication mechanism is not modeled here. |
| UC-011 | DC-012 assessment meaning, structural reference dependencies and DI-013 | Authority definition required; separate workflow/record not mandatory. |
| UC-012 | DI-006/DI-010 with observation/source/target context | Strategy required; conflict or unknown values are not automatically new entities. |
| UC-013 | Adopted DI-012 retirement semantics constrained by DI-005/DI-006/DI-009 | Controlled retirement uses T_C; actual authority remains U01, persistence deferred. |
| UC-014 | DC-013/DC-014/VR-001 describe interpretable important-change evidence | No public audit endpoint or prescribed evidence store. |
| UC-015 | DC-014 supplies principal meaning only | Optional operational assignment; no User/Role/Permission subsystem invented. |

No included concept lacks a documented purpose. Complexity is controlled by combining agriculture/economy and place-reference roles, retaining overview/location as descriptions, and using VR-001 as a reference role rather than a universal inheritance structure. DC-012 carries adopted lightweight assessment meaning; separate storage is not mandated. Shared-content identity/cardinalities remain proposed rather than accidental extra product requirements.

NFR-001–NFR-005, NFR-009/NFR-011/NFR-012/NFR-014–NFR-017 and CON-001–CON-019 continue to constrain later integration, consistency, security, API, performance, delivery and Git work. No domain diagram substitutes for later architecture/ERD, load evidence or the required ADRs. Domain-policy acceptance and final design readiness remain distinct from extraction coverage.

## Step 2.3 policy and acceptance traceability

The [canonical record](STEP_2_3_DOMAIN_POLICY_DECISIONS.md) owns policy and matrix definitions; [acceptance cases](STEP_2_3_POLICY_ACCEPTANCE_CASES.md) own PA/PM specifications. Original FR/BR identifier mappings above are preserved. A supporting mechanism remains a mechanism, not an invented direct domain entity. All PA/PM cases are NOT EXECUTED — SPECIFICATION ONLY.

| Decisions | Requirement/rule basis | Domain / use-case effect | Acceptance references |
|---|---|---|---|
| D01/D02 | FR-001–FR-004; BR-001/BR-002 | DC-001/DC-002; DR-001; DI-001/DI-002; UC-002/UC-004/UC-005 | PA-01–PA-03/PA-25/PA-30. |
| D03/D08 | FR-010–FR-012/FR-024/FR-025; BR-003/BR-004/BR-008 | DC-005; DR-002; DI-003/DI-006/DI-010; UC-003/UC-006/UC-012 | PA-04–PA-13. |
| D04/D10 | FR-019; FR-011/FR-018 Should; BR-005 | DC-011/VR-001; DR-011/DR-016; DI-004; UC-007/UC-008 | PA-05/PA-07–PA-09/PA-12/PA-19. |
| D05/D09 | FR-021/FR-022; BR-006/BR-014 | DC-012/DC-014; DR-012/DR-015; DI-009/DI-013; protected guards/UC-011/UC-015 | PA-14–PA-23/PA-28/PA-29/PA-31; all 56 PM cells. |
| D06/D11 | FR-022–FR-024; BR-007/BR-013 lifecycle question | DC-013/DC-014/VR-001; DR-013/DR-014; DI-005/DI-012; UC-013/UC-014 | PA-13/PA-16/PA-21–PA-23/PA-33. |
| D07 | FR-002/FR-005/FR-007–FR-009/FR-024; BR-002/BR-008–BR-010 | DC-001–DC-004; DI-002/DI-006/DI-007/DI-011; UC-004/UC-005 | PA-24–PA-26/PA-30. |
| D12 | BR-012; NFR-014/NFR-016 | DI-008; OQ-010 sample dependency, no coverage quota | PA-32; S23-F06 follow-up. |
| D13 | FR-021–FR-023; BR-006/BR-007 | DC-014; DR-014/DR-015; DI-005/DI-009; UC-010/UC-014/UC-015 | PA-17/PA-27/PA-28; S23-F07 governance. |
| D14 | FR-021/FR-022/FR-023; BR-006/BR-007/BR-013 | DC-013/DC-014; DR-013–DR-015 authority context; DI-005/DI-009/DI-012; UC-013/UC-014/UC-015 | PA-16/PA-21–PA-23/PA-28/PA-33/PA-34; existing S/T_C/G PM guards. |
| D15 | FR-001–FR-004/FR-012/FR-019/FR-022–FR-024; BR-002/BR-005–BR-008/BR-013 | Information/target/source/actor context, DR-011/DR-013/DR-014/DR-016; DI-004–DI-006/DI-009/DI-012; UC-001–UC-003/UC-008/UC-013/UC-014 | PA-15/PA-16/PA-22/PA-23/PA-35; existing R/G guards. |
| D16 | FR-004/FR-013/FR-018 Should/FR-019 Must/FR-022/FR-024/FR-025; BR-002/BR-005/BR-006/BR-008/BR-012 | Important historical/naming assertions and DC-011/VR-001; DR-006–DR-008/DR-011/DR-016; DI-002/DI-004/DI-006/DI-008/DI-009/DI-013; UC-004/UC-005/UC-007/UC-008/UC-011/UC-012 | PA-19/PA-36/PA-37; PA-07–PA-09 D08 non-regression; applicable existing W guards. |

QP-01–QP-08 and S23-F01–F07 have individual resolution/evidence ledgers in the canonical record and review. D14/U01 actual appointments/grants/evidence, D15/U02 concrete classification and U04/U05 evidence remain visible. Former P01 is adopted through D16; U03 core policy is resolved with implementation/formal review pending. OQ-016 principal/access semantics are approved; security mechanisms remain Phase 3. Original source priorities and the 76-row extraction matrix are unchanged, and supporting FR-020 integration remains mandatory even with no standalone operation.

[Phase 2 Exit review](../PHASE_2_EXIT_REVIEW.md) separates documented coverage from human structural acceptance, actual grants/classification and data/rights/governance evidence. No newly chosen conceptual multiplicity or technical mechanism is implied.
