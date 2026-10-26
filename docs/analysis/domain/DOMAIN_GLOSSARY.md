# Domain glossary

Terms support the approved requirements and [concept model](DOMAIN_MODEL.md). They do not approve a storage format, role set or policy. Modeling distinctions and optional fields remain **PROPOSED — PENDING HUMAN APPROVAL** where not directly required by the assignment.

| Term | Meaning in Qaryati | Distinction / reference |
|---|---|---|
| Village identity | The meaning that distinguishes a village as a knowledge subject across changes and references. | Not a name string or selected physical identity mechanism. DC-001; OQ-001. |
| VillageName / name use | A textual designation in a particular village/use/language context. | A repeated spelling can name different villages. DC-002; OQ-002. |
| Current/common name | A name used for the village in the relevant current/common context. | Exact number, languages and authority for currentness remain open. FR-002. |
| English representation | An available English-language representation of a village name. | Not an obligation to fabricate a translation when unavailable; transliteration is not automatically the same semantic role. FR-002/BR-002. |
| Alternate name | An applicable alternative designation or spelling. | Does not by itself mean a former name or a different village. FR-003. |
| Transliteration | A name rendering in another writing system. | Can coexist with historical/alternative use; not an identity-match rule. OQ-002. |
| Historical/former name | A documented name associated with an earlier context. | Temporal extent may be uncertain; do not invent dates or assume exactly one succession sequence. OQ-002. |
| Naming origin | Documented meaning/origin of a name when available. | A historical assertion that can need source context, not another name use automatically. FR-004. |
| PlaceReference | A contextual reference to a governorate, administrative unit, nearby city or village. | Does not require managing all such places as Qaryati Village entities. DC-003. |
| Administrative affiliation | The village's governorate/local administrative relationship. | Authority/jurisdiction meaning differs from nearby-place geography. VR-003/DR-003. |
| Structured location | Coordinates plus a structured description of where the village is. | A nearby relationship alone does not replace location; units/precision remain pending. VR-002. |
| Geographic relationship | An explicit village-to-place relationship with a contextual meaning. | No automatic inverse, distance threshold or self-reference rule. DC-004. |
| Population observation / population record | A historically contextualized demographic observation associated with a village. | PopulationRecord is the Phase 1 synonym. Not a permanent Village population attribute. DC-005. |
| Reference date / precision | The period or date to which an observation refers and what is actually known about it. | Different from the date information was entered or changed. FR-011/OQ-003. |
| Historical overview | The village's broader historical account. | Required representational content under FR-013; distinct from selected individual events. Completeness at creation is pending. |
| Historical event | A selected occurrence/timeline item with village relevance and available temporal context. | Not a requirement for a complete timeline or an exact date on every entry. DC-006. |
| Landmark | An applicable notable site/place associated with village knowledge. | A place/site role differs from a cultural practice; overlap with facility descriptions requires a reviewed policy. DC-007. |
| Heritage item | Documented cultural characteristic such as a craft, food or practice. | Cultural meaning can differ from economic significance without requiring duplicate canonical records. DC-008. |
| Economic characteristic | Descriptive agricultural/product/craft/industry or other important local-economic knowledge. | Includes the agricultural/economic candidate concepts; not a production-management workflow. DC-009. |
| Public facility | A selected supporting facility description relevant to village context. | Does not introduce municipal service delivery or complaint management. DC-010. |
| Information source | The reference or origin supporting an assertion. | Distinct from the claim itself, an API provider, an editor and a verifier. DC-011. |
| Source provenance | The association explaining where particular information comes from, including available citation-specific context. | A source can support several claims, a claim several sources; citation is not proof of truth. DR-011. |
| InformationTarget | A conceptual role identifying the scope of information being cited, assessed or changed. | Can denote an assertion/fragment; not a universal superclass or a mandatory independent record. VR-001. |
| Important information / modification | The subset for mandatory attribution capability / actor-time auditability respectively. | The two scopes require explicit definitions and need not be identical. OQ-005/OQ-007. |
| Verification | A policy-defined meaning/authority for checking information. | Not automatically approval, publication, guaranteed truth, a separate workflow or two-person review. DC-012; OQ-006. |
| Conflicting information | Information that the agreed policy treats as disagreeing in comparable context. | Different-year population values need not conflict; same-year values are not automatically duplicates. OQ-003/OQ-004. |
| Incomplete information | Missing information interpreted under an explicit policy. | Unknown, not applicable and not verified are different questions; no response encoding is selected. OQ-008. |
| Revision | A change to the interpretation/content of an identified observation or information item. | Distinct from adding a separate observation, recording disagreement or removing information. OQ-003/OQ-004/OQ-011. |
| Audit evidence | Evidence identifying an important modification and who made it/when. | Not automatically operational logs, full snapshots, public history or every attempted action. DC-013. |
| ActorIdentity | The recognized principal/actor context used for protected actions and audit attribution. | Different from an actor responsibility, authorization role, source author or full user account. DC-014. |
| Authorization | The decision whether a principal may perform an operation on an information type/scope. | Authentication establishes identity; it does not grant authority. FR-021/FR-022. |
| Removal / retention | The agreed effect of withdrawing information and what remains interpretable afterward. | Does not select physical deletion, retirement, restoration or permanent erasure rights. OQ-011. |

Names, observation dates, audit times and verification meanings must remain distinct in future examples and contracts. Discovery is an interaction over village knowledge (UC-001), not a new Search entity. External enrichment (UC-009) is an interaction with a provider, not automatically a new historical source or a trusted change.
