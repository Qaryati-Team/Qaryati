# PCBS Population evidence and proposed U04 history-read contract

Status: **verification and contract proposal only**; no data import, rights
provider, registration or runtime activation is authorized. Reviewed main baseline:
`9591196c1643a33a56a264bdf3013ee6a66fa826`. Issue #27 remains open. This
checkpoint records source research on 2 December 2026, not a human U04 approval.

[Project Lead decision](https://github.com/Qaryati-Team/Qaryati/issues/27#issuecomment-7348571381)
selects published PCBS aggregates as the preferred **candidate**, subject to
verification of each observation and its rights before use. [Member 1's
requirements](https://github.com/Qaryati-Team/Qaryati/issues/27#issuecomment-7348357143)
require real, verifiable course data, separate U02/R authority and no partial
disclosure. Synthetic data remain suitable for tests.

## Source evidence

The official [PCBS projected mid-year Population for Tubas & Northern Valleys
Governorate by locality, 2017–2026](https://microdata.pcbs.gov.ps/statisticsIndicatorsTables.aspx?lang=en&table_id=696)
was accessible. Its page states publication date **30 May 2021** and identifies
the year columns as projections of mid-year population. `696` is the website
table identifier; no printed table number or page was established for this
HTML table. The rows below and their locality codes were directly checked:

| PCBS locality label | Locality code | 2017 mid-year projection | 2019 mid-year projection | 2021 mid-year projection |
| ------------------- | ------------: | -----------------------: | -----------------------: | -----------------------: |
| Tayasir             |         50550 |                    2,853 |                    2,981 |                    3,114 |
| Bardala             |         50420 |                    1,593 |                    1,665 |                    1,739 |
| 'Ein el Beida       |         50450 |                    1,128 |                    1,179 |                    1,231 |

These are **projected** values, not observed census counts. The page does not
independently establish the mapping from each PCBS code to a Qaryati VillageId;
that mapping requires reviewed evidence. Preserve its exact spelling as a source
label and do not treat transliteration alone as identity proof. The source
specifies mid-year, not an independently established exact calendar day.

The [PCBS census catalog](https://microdata.pcbs.gov.ps/PCBS-Metadata-en-v5.2/index.php/catalog/663/related-materials)
identifies `book2383.pdf` as **Census Final Results Summary, 2017**. On
6 December 2026, Table 29, *Population in Palestine by Locality and Sex, 2017*,
was checked in [the official PDF at page 118](https://www.pcbs.gov.ps/Downloads/book2383.pdf#page=118).
The Tubas & Northern Valleys rows report census counts for both sexes:
Tayasir (50550) 2,878, Bardala (50420) 1,607, and 'Ein el Beida (50450) 1,138.
Preserve the published 2017 year precision. Chapter 2 describes a field
enumeration period from 1 to 24 December 2017. The exact reference day for
these rows remains unverified.
The report carries a July 2018 all-rights-reserved notice. Publication-specific
rights for import and coursework API disclosure remain pending.

The searchable copy of the [PCBS historical Tubas table](https://www.pcbs.gov.ps/Portals/_Rainbow/Documents/tubs.htm)
identifies it as *Localities in Tubas Governorate by Type of Locality and
Population Estimates, 2007–2016* and shows all three zero-prefixed PCBS
locality codes. The underlying page, methodology, and rights notice still
need direct verification before using those rows. Retain estimates,
projections, and census counts as distinct source-backed observations even
when two records refer to the same locality and year.

## Locality and Knowledge sources for review

The joint 2023 local-authority guide corroborates the three bilingual names
and zero-prefixed locality codes in Tubas & Northern Valleys. Their codes
identify statistical localities and still require a reviewed link to Qaryati
Village IDs. [Central Elections Commission, PCBS and Ministry of Local Government](https://www.elections.ps/Portals/0/dalel2023.pdf#page=14).

GeoNames publishes WGS84 populated-place points and alternate names for
Tayasir (281623) and Bardala (284415) under CC BY 4.0. A similarly named
GeoNames record for Ein el Beida (284368) describes a spring. Its coordinates
cannot establish the settlement's location. Treat gazetteer values as
geographic evidence and use the PCBS publications for population history.
[GeoNames Tubas records](https://www.geonames.org/search.html?q=Tubas+Governorate)
· [GeoNames license](https://www.geonames.org/).

ARIJ's Tayasir profile, MA'AN's Bardala and Ein el Beida profiles, and the
Palestine Economic Policy Research Institute's East Tubas study are leads
for historical and economic claims. Publication-specific reuse and claim
review remain pending. [ARIJ profile](https://www.palestineremembered.com/images/V2/Books/Arij/Nablus/Tayasir/en/Tayasir-vp-en.pdf)
· [MA'AN report](https://www.maan-ctr.org/old/pdfs/FSReport/Village/vf.pdf)
· [East Tubas study](https://mas.ps/cached_uploads/download/migrated_files/summary-20-20en-20east-20tubasundprev-1640017239.pdf).

## Bounded coursework geography decision for review

These proposed opaque Village IDs link to populated-place records. They are reserved in this review proposal only. Both geographic points and the alternate names are attributed to GeoNames under CC BY 4.0. The joint 2023 local-authority guide corroborates the names and administrative context. The external keys are retained as source identifiers. [GeoNames Tubas records](https://www.geonames.org/advanced-search.html?q=Tubas+Governorate) · [GeoNames data and license](https://www.geonames.org/).

| Proposed Qaryati Village ID | Village names | Governorate | WGS84 latitude, longitude | GeoNames | PCBS corroboration key |
| --- | --- | --- | --- | --- | --- |
| `93846af7-c4e6-40b1-89ce-add563da5733` | Tayasir, Tayāsīr, Tayaseer, تياسير | Tubas | 32.340420, 35.396044 | [281623](https://www.geonames.org/281623/tayasir.html) | `050550` |
| `d9bee760-9f18-425d-b1d7-d830f6ba1344` | Bardala, Bardalah, بردلة | Tubas | 32.386324, 35.480839 | [284415](https://www.geonames.org/284415/bardalah.html) | `050420` |

Record the accountable U02 decision for these exact records, release fields, and coursework audience. Record the separate U01/F04 authority for an audited import via a real operator, with scope and expiry. Carry attributed names, coordinates, and GeoNames references into that approval. Ein el Beida remains outside this geography proposal until a verified settlement point is available.

For independently sourced historical records, *Village Statistics 1945* is available as a public-domain Government of Palestine scan. The Nablus table (printed page 19, PDF page 20, row 80) gives a total of **260** for Tayasir. The explanatory note places population estimates at the end of 1944, while the table heading dates the publication snapshot to April 1945. Preserve the observation as an end-of-1944 estimate. Row 82 groups Tubas, Kashda, and Bardala, with a footnote for Aqrabaniya, so it cannot support a separate Bardala observation. The *Survey of Western Palestine* 1882 sketch of el-Kusr is an independent Tayasir Knowledge candidate. Preserve the source's uncertainty about the structure's purpose. These sources require their own record and release decisions. [1945 scan and Crown copyright status](https://commons.wikimedia.org/wiki/File:Village_Statistics_1945_full.pdf) · [Population estimate methodology](https://palquest.org/en/places/Methodology) · [1882 sketch and provenance](https://commons.wikimedia.org/wiki/File:TayasirSWP1882.jpg).

## Rights evidence and limits

The accessible [PCBS website terms, version 01, 12 July 2018](https://microdata.pcbs.gov.ps/site/lang__en/1150/default.aspx?lang=en)
state that material may be copied, redistributed, reused, adapted and used
commercially or non-commercially without a fee, subject to identifying PCBS as
the source. They describe the grant as irrevocable and state that PCBS may
change or remove website material. The requested [current terms page](https://www.pcbs.gov.ps/en/reference/terms-of-use/)
did not open directly; its indexed PCBS text and footer state CC BY 4.0 unless
otherwise noted. The specific Table 696 page carries the footer **"Copyright ©
2026 PCBS. All rights reserved"**. This source-specific notice is distinct from
the general website terms and conditional CC BY 4.0 statement. Whether the
general reuse terms apply to Table 696 remains unresolved and requires
accountable human confirmation; do not infer permission from either footer alone.

Where [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) actually applies,
retain appropriate credit, applicable copyright and disclaimer notices, a link
to the source and license, and indicate modifications; do not imply PCBS
endorsement or impose additional restrictions inconsistent with the license.
Those terms do not by themselves resolve third-party, confidentiality or other
rights. The general terms support a **conditional** assessment that attributed
aggregate reuse can include the proposed authenticated history retrieval, but
the census PDF's specific notice and the projection table's applicable license
and exceptions need accountable review. Public availability alone is not
clearance. Do not expose confidential individual records or unrelated metadata.

Internal revocation or expiry withdraws Qaryati's authorization to release a
response; it does not claim to revoke an applicable external irrevocable license
or retroactively erase its recipients' rights. Record the exact license version,
terms snapshot/date, rights holder, permitted fields and purpose, attribution,
exceptions and human decision before operational use.

## Proposed minimum history-read decision

This is a **proposed Sources-owned contract**, not an implementation or a new
grant. A trusted server-side provider would issue an opaque, recognized decision
for the original authenticated principal and actor; exact VillageId and
PopulationObservationId; source identity, source content version and relevant
Citation/evidence version; exact population value and reference period; the
approved authenticated Population History collection purpose; and the
documented rights and attribution evidence. It must bind the actual candidate
and returned values, not trust caller-supplied approval. Deny missing, changed,
expired, revoked, unrecognized or unavailable rights evidence.

Before releasing the response, recheck the **same original decision and
bindings** against fresh authoritative internal state, including expiry and
revocation. Define a reviewed synchronization/consistency mechanism that makes
changes visible at the final check and binds the checked versions to the
captured response; an old transaction snapshot is insufficient. If any required
check fails or is unavailable, withhold the entire response, preserve concealed
404, unavailable 503 and eligible-empty 200 behavior as applicable, and do not
leak protected Source metadata. Tests must cover identity/value/version/purpose
substitution, expiry, revocation during retrieval, unavailable authority and
no partial response.

Existing `CitationSourceUseDecisionProvider` is for `citation-attachment`;
`PopulationEvidenceReadRights` is for `population-context-assessment`. Neither
decision authorizes History reads. The existing
`ListEligiblePopulationHistoryHandler` has separate Source-use/disclosure
eligibility slots and rechecks eligibility after reading, but its current
interface carries only Village and Observation IDs, not the authenticated
principal, original decision, exact source/version, count or period. Its
repeated calls alone do not prove original-decision binding or fresh coherent
read-rights state. A later accepted integration must resolve that interface gap
with Member 2; this document does not claim that the provider already exists.
Member 1's authenticated R and U02 record/field classification decisions are
independent and are not inferred from source rights.

## Remaining ownership and gates

- **Member 3:** confirm the remaining census reference-date and historical-estimate evidence,
  exact publication notices and selected-observation attribution; propose the
  purpose-specific provider and tests for review.
- **Accountable human rights reviewer / Project Lead:** identify the reviewer,
  resolve applicable PCBS publication exceptions and approve the exact
  permitted aggregate use and attribution. General terms are not that approval.
- **Member 1:** identify the accountable U02 classification authority and
  approved R/record-and-field eligibility and final-recheck participation.
- **Member 2:** agree the collection integration and consistency boundary after
  U02/R and U04 are accepted; preserve the existing no-partial-response rules.
- **Member 4:** confirm any Audit/receipt requirements for the eventual
  integrated operation where applicable; this proposal creates no Audit event.

No real records are imported or activated by this research. Further human
approval, implementation and focused runtime verification remain necessary.
