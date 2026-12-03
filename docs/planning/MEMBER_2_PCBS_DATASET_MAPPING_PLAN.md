# Member 2 — PCBS Dataset Mapping and Provenance Plan

> **Status:** DOCUMENTATION-ONLY PROPOSAL — no records imported, admitted, or approved for publication.
>
> **Owner:** Ahmed / Member 2 (@Ahmad501-ai)
>
> **Issue:** [#27 — Village, Geography & Population](https://github.com/Qaryati-Team/Qaryati/issues/27)
>
> **Reviewed baseline:** main at 884f1fe74f73a6e41f1e278007e0aefca62c3e1c
>
> **Related source research:** [Member 3 PCBS/U04 verification](MEMBER_3_PCBS_U04_VERIFICATION.md), merged through [PR #155](https://github.com/Qaryati-Team/Qaryati/pull/155).

This plan turns the verified PCBS Table 696 locality rows into a reviewable candidate mapping for the Qaryati Population History course slice. It is a mapping and admission plan only. It is **not** a Qaryati identity registry, a database inspection, an admission decision, a U02 classification, a U04 rights approval, or authorization to import or disclose real data.

## 1. Bounded dataset and source evidence

The primary source is the official PCBS page [Projected mid-year Population for Tubas & Northern Valleys Governorate by locality, 2017–2026](https://microdata.pcbs.gov.ps/statisticsIndicatorsTables.aspx?lang=en&table_id=696).

- Publisher: Palestinian Central Bureau of Statistics (PCBS).
- Website table identifier: 696 (not a verified printed table number).
- Publication date displayed by the page: **30 May 2021**.
- The source labels the values as **mid-year population projections**.
- The three locality labels/codes and the nine values below were source-checked and cross-checked against the official [PCBS 2017–2021 projection table](https://www.pcbs.gov.ps/Portals/_Rainbow/Documents/TubasE.html).
- The [PCBS 2015 locality infrastructure table](https://www.pcbs.gov.ps/Portals/_Rainbow/Documents/LOC%20E12A%202015.htm) is supporting context for the external locality labels/codes and governorate context only. It does not establish Qaryati internal identities.

### 1.1 Candidate value set

Counts are written as canonical decimal strings for exact transport. Commas are display separators only and are not part of the stored value.

| Exact PCBS locality label | PCBS locality code | Reference year | Population count | Value kind | Period precision | Qualifier |
|---|---:|---:|---:|---|---|---|
| Tayasir | 50550 | 2017 | "2853" | projected | year | mid-year |
| Tayasir | 50550 | 2019 | "2981" | projected | year | mid-year |
| Tayasir | 50550 | 2021 | "3114" | projected | year | mid-year |
| Bardala | 50420 | 2017 | "1593" | projected | year | mid-year |
| Bardala | 50420 | 2019 | "1665" | projected | year | mid-year |
| Bardala | 50420 | 2021 | "1739" | projected | year | mid-year |
| 'Ein el Beida | 50450 | 2017 | "1128" | projected | year | mid-year |
| 'Ein el Beida | 50450 | 2019 | "1179" | projected | year | mid-year |
| 'Ein el Beida | 50450 | 2021 | "1231" | projected | year | mid-year |

These are nine projected values from one PCBS table, not nine observed census counts or independent measurements. The source specifies **mid-year**; it does not establish an exact calendar day. Do not convert a year to 1 January, 1 July, or another day.

The candidate meaning for each row is therefore:

- populationCount: exact non-negative decimal string.
- populationValueKind: projected.
- referencePeriod: known year, precision year, with a mid-year qualifier.
- Definition: preserve the source's description as a PCBS locality-level mid-year population projection; do not silently relabel it as an observed count.
- Coverage: locality-level aggregate as presented by PCBS. Do not invent a boundary definition or geographic precision not established by the cited source.

The candidate 2017 Census Table 29 values mentioned in the Member 3 research document, and the historical Tubas estimates page, remain **unverified and outside this mapping set**. They must not be substituted, merged, averaged, or imported as part of this plan.

## 2. Internal identity mapping

### 2.1 External mapping keys

The stable external lookup keys for this source are:

| External mapping key | Exact source label | External code | Qaryati VillageId | Mapping disposition |
|---|---|---:|---|---|
| PCBS:50550 | Tayasir | 50550 | **UNRESOLVED** | Needs exact identity evidence and independent review |
| PCBS:50420 | Bardala | 50420 | **UNRESOLVED** | Needs exact identity evidence and independent review |
| PCBS:50450 | 'Ein el Beida | 50450 | **UNRESOLVED** | Needs exact identity evidence and independent review |

The PCBS-prefixed keys listed above are proposed **external source mapping keys only**. They are not Qaryati VillageIds, database primary keys, or proof that matching Qaryati Villages exist.

### 2.2 Qaryati identity rules

The current VillageId domain value is deliberately opaque and accepts a supplied nonblank string; it assigns no format, generation rule, or external-provider meaning. The PopulationObservationId is likewise an opaque stable identity for one independently evidenced assertion.

Accordingly:

1. Do not derive a Qaryati VillageId from a PCBS locality code, locality name, transliteration, or coordinates.
2. Do not create an Observation ID from VillageId + year, a population count, or a source code.
3. Resolve each external locality to an existing Qaryati Village only when exact identity evidence is available and independently reviewed. If no such Village exists, any creation must use the existing authorized Village application flow and its identity/admission/audit rules.
4. Treat each locality/year row as a candidate independent Population assertion with its own opaque Observation ID, assigned only through the approved admission mechanism. Do not impose a unique Village/year rule or collapse competing evidence.
5. Record the actual persisted IDs only after admission succeeds and a read-only verification confirms the corresponding records.

### 2.3 Mapping and lifecycle register

| External key | Candidate Qaryati Village | Evidence required | Observation IDs | Admission | Lifecycle |
|---|---|---|---|---|---|
| PCBS:50550 | UNRESOLVED | Exact locality identity, administrative context and Alaa's independent review | Three IDs unassigned (2017/2019/2021) | Not admitted | Unknown |
| PCBS:50420 | UNRESOLVED | Exact locality identity, administrative context and Alaa's independent review | Three IDs unassigned (2017/2019/2021) | Not admitted | Unknown |
| PCBS:50450 | UNRESOLVED | Exact locality identity, administrative context and Alaa's independent review | Three IDs unassigned (2017/2019/2021) | Not admitted | Unknown |

Identity review must use the exact PCBS locality code and label together with authoritative Qaryati Village identity and administrative-affiliation evidence. Similar names, spelling variants, transliteration, a geocoder candidate, or the PCBS code alone are insufficient. If the evidence does not uniquely resolve a locality, leave the mapping unresolved.

## 3. Provenance and attribution record

For each of the nine candidate assertions, retain the following provenance facts in the protected application/evidence model, subject to the accepted Member 3 contract:

| Provenance item | Candidate value / treatment |
|---|---|
| Publisher | Palestinian Central Bureau of Statistics (PCBS) |
| Source title | Projected mid-year Population for Tubas & Northern Valleys Governorate by locality, 2017–2026 |
| Source locator | Official PCBS Table 696 URL above |
| Website table identifier | 696 |
| Publication date | 2021-05-30 |
| External locality identity | Exact PCBS locality label and code from the source |
| Assertion period | Exact source year, year precision, mid-year qualifier |
| Assertion kind | Projected |
| Assertion value | Exact decimal string from the nine-row table |
| Source verification | Member 3 source-research record and the cited official cross-check |
| Rights status | **PENDING — publication-specific U04 decision required** |
| Qaryati Village/Observation identity | **UNRESOLVED / UNASSIGNED until actual admission and verification** |

Do not expose private Source metadata, internal identity links, principal identity, Audit evidence, authorization details, or evidence heads in the history response. Public attribution is conditional on the publication-specific U04 decision; preserving a protected source reference does not itself authorize disclosure.

### 3.1 U04 rights boundary

The existing Member 3 research records a source-specific rights ambiguity: Table 696 displays a “Copyright © 2026 PCBS. All rights reserved” footer, while the general PCBS website terms and conditional CC BY 4.0 wording may indicate broader reuse subject to attribution. The applicability of those general terms to this specific table and its exceptions has not been authoritatively resolved.

Therefore:

- This plan does **not** conclude that Table 696 is licensed for Qaryati import, redistribution, or public display.
- Member 3 must record the exact publication-specific permitted use, attribution, restrictions and evidence, with accountable human disposition.
- Do not publish a PCBS attribution field or the source URL as a public response field until that decision identifies what may be disclosed.
- Public availability, source traceability, a citation, or a general website notice is not by itself U04 clearance.

## 4. Admission and release sequence

The following sequence is proposed for this bounded dataset. It does not authorize any step that requires a missing approval.

1. **Identity review — Alaa / Member 1:** review each PCBS locality-to-Qaryati Village mapping against exact identity and administrative-affiliation evidence. Confirm or leave each mapping unresolved. Independently review the field/privacy boundary and record dated findings.
2. **Rights review — Amir / Member 3:** resolve publication-specific U04 use and attribution for Table 696, and the source/evidence binding required for the authenticated Population History purpose. Do not infer rights from the general PCBS terms.
3. **Admission authorization:** only after the relevant identity and U04 decisions are recorded, obtain the required explicit authorization for controlled use of the real dataset. No new role, grant, or permission is created by this plan.
4. **Controlled admission:** if authorized, use the existing Village and Population application/persistence mechanisms. Do not use manual SQL, ad-hoc seeds, direct table writes, or a new bypass. Preserve exact values, source context, known year precision, projected kind and mid-year qualifier. Keep the accepted D08, Source-use/Citation and same-transaction typed D11 requirements intact. A traceable source satisfies only the source-evidence aspect of D08; it does not establish U04 reuse rights.
5. **Persisted evidence check:** after successful admission, verify each actual VillageId and ObservationId, exact value, source/evidence linkage, admission result, trusted Audit evidence and non-retired lifecycle through an authorized read-only mechanism. Do not infer an active record from a missing row or an unavailable database.
6. **Final U02/D15 decision — Ahmed / Member 2:** after the exact records, values, mappings and lifecycle are evidenced and Alaa's independent review is recorded, make the dated field-by-field classification decision for this bounded dataset. Keep all unknown/unclassified fields non-public.
7. **Authenticated history retrieval:** integrate only the accepted course scope: the authenticated Population History **collection GET** using the existing R permission and affirmative record/field eligibility. R does not authorize protected/non-public data. Preserve concealed 404, unavailable 503, eligible-empty 200, no partial response and Cache-Control: no-store. No anonymous route or separate Observation Detail GET is required by the Project Lead's recorded course-scope decision.

## 5. Current implementation gaps to resolve before activation

The following are repository facts at the reviewed main baseline, not claims of runtime readiness:

- [PR #142](https://github.com/Qaryati-Team/Qaryati/pull/142) is merged as a **fixture-only** Population History collection slice. It is not registered in AppModule; the current application composition imports Identity and Village integration, not a Population HTTP module.
- The fixture-only PopulationHistoryCollectionController currently carries @PublicRoute(). It is not runtime-registered today. Before any future activation, remove the public-route bypass and compose the controller behind the existing authentication guard and accepted R/eligibility checks. Do not activate the present controller as-is.
- The current history query/read model and controller projection carry populationCount and referencePeriod, but do not carry or emit populationValueKind: projected or the mid-year qualifier. The domain/persistence/read-model representation must be deliberately extended in a separate focused implementation change; do not infer these semantics for unrelated historical observations.
- The nine source values are verified in the merged [PR #155](https://github.com/Qaryati-Team/Qaryati/pull/155) research record, but no verified Qaryati VillageId/ObservationId mappings, admissions or non-retired lifecycle states have been established.
- The inspected PostgreSQL 18.7 archive contained no application relations or persisted Village, Population, Audit or lifecycle records. PostgreSQL 17 is a separate local instance; qaryati_dev existence and an authorized read-only profile remain unverified. No login was attempted.

## 6. Review ownership and acceptance checklist

| Item | Owner | Current disposition |
|---|---|---|
| Source values and projection semantics | Member 3 research / Member 2 mapping | Source-checked for the nine Table 696 values |
| External-to-internal Village mapping | Member 2, independent review by Member 1 | Pending; all three mappings unresolved |
| Nine PopulationObservation identities | Member 2 through authorized admission | Unassigned; no records verified |
| Admission and non-retired lifecycle | Member 2 with required cross-module evidence | Not verified |
| Field-level D15/U02 review | Alaa independent review, Ahmed accountable decision | Pending human review and final Ahmed decision |
| Publication-specific U04 rights and attribution | Member 3 | Pending |
| Authenticated R history-read provider/recheck | Members 1 and 3 contracts, Member 2 consumer integration | Pending |
| Projection-kind and mid-year DTO/read-model support | Member 2 | Identified; not implemented |
| Exact-head HTTP/PostgreSQL acceptance | Member 2 with applicable cross-module participants | Pending |

### Completion record

- [x] Three PCBS locality labels/codes and nine Table 696 values recorded.
- [x] Projected (not observed) value meaning and mid-year/year precision recorded.
- [x] External PCBS keys explicitly separated from opaque Qaryati internal IDs.
- [x] Admission, provenance, identity, U02 and U04 sequence documented.
- [ ] Three Qaryati Village mappings independently verified.
- [ ] Nine PopulationObservation IDs actually persisted and verified.
- [ ] Admission and non-retired lifecycle verified.
- [ ] Independent human U02 review and Ahmed's final field-level D15 decision recorded.
- [ ] Publication-specific U04 rights and attribution approved.
- [ ] Authenticated R collection read integration and projection semantics completed.
- [ ] Exact-head HTTP/PostgreSQL acceptance completed.

**Disposition:** This document completes the independent **mapping-plan preparation** only. It does not complete Issue #27. Keep #27 OPEN until the remaining evidence, approvals, implementation and acceptance items above are satisfied.
