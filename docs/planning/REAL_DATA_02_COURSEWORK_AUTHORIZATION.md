# REAL-DATA-02 real-localities coursework amendment

**APPROVED — Project Owner `@Ahmad501-ai` merged PR #188 into `main` on 2026-12-06. Merge commit: `d2ddf52c7def562901b8b44d01cee4161dd69099`.**

This amendment fixes the data and runtime scope for a university demonstration
of Burin, Beita, Sebastia, Awarta and Tell. It consolidates U01, U02, U04 and
F04 in one Owner decision for the inventory below. See the
[REAL-DATA-01 research packet](../development/REAL_VILLAGES_DATASET.md) and
the [standing feature policy](PHASE_4_STANDING_FEATURE_IMPLEMENTATION_POLICY_E17.md).

## One approval and its effect

The Project Owner's approval is recorded by the merge of the exact expanded
PR #188 revision into `main` on 2026-12-06. GitHub records
`@Ahmad501-ai` as the merger and
`d2ddf52c7def562901b8b44d01cee4161dd69099` as the merge commit. This merge
record satisfies the approval-recording method specified for this amendment.
Use PR #188 and its merge commit as the decision reference for every deliberate
run of the fixed demo. The approval is limited to the inventory and boundaries
below; it does not imply that the loader or real-data runtime has been built.

- **U01/D14.** Approve one fixed local loader principal and, for protected
  reads, a separate read-only demo principal. The bootstrap executes the
  Owner's decision and cannot approve, extend or delegate authority. The
  only write grants it may assign are `Create Village Information / W /
Village Information` for the bounded five-record creation scope,
  `Add / Correct Population / W / Population Information` for initial
  admission of the listed observations, `Maintain Historical Knowledge / W /
Historical Knowledge` for initial admission of the listed claims, and
  separate `Maintain Source Attribution / W / Source Attribution` for the
  listed Source records and exact eligible assertion/Citation targets.
  Use the existing operation and scope contracts. Use server-pinned input for the five rows and their allowed child records.
  Authenticate the loader principal and authorize the exact issued Village,
  object and evidence scope at the owning transaction. Initial admission is the allowed write behavior even where
  the existing permission name also includes correction. The reader has
  only the existing eligible read authority described below.
- **F04.** Approve only isolated software-client sessions, with at most one
  active session per client at a time. Use the existing issuer/store, cap
  lifetime at 30 minutes and the applicable grant expiry, hold the write
  bearer inside the loader, and deliver the read bearer privately to the
  local Apidog operator. Revoke on completion or withdrawal. This single
  decision covers fixed bootstrap, assignment execution and issuance for
  the sample, with no per-run or per-record administrative workflow.
- **U02/D15.** Approve only the row values, response field inventory, query
  influences, audience and attribution listed here. Bind every approval to
  the exact persisted ID and content. Keep retired, changed, withdrawn,
  unapproved and unevaluable content ineligible. Acceptable local callers
  are those on the same workstation, with existing authentication and R
  eligibility still required for Population History and Knowledge.
- **U04.** Approve only the listed eligible source revisions, selected
  attributes, transforms, admission and local retrieval purposes. The
  license and attribution conditions below are part of the decision.
  Excluded research candidates stay outside the loader even if they appear
  in the earlier research packet. A new license or alternative for an
  excluded value requires a revised fixed inventory, not a new per-run
  approval process.

The existing D09 default deny, trusted D11/D13 actor/time/typed target and
atomic Audit, exact-revision provenance, and lifecycle controls apply.
The scope contains no `S`, `V`, `T_C` or `G` grant, operational account,
general correction/revision privilege, or production authority.

## Eligible identity and geography

All five localities are in Nablus Governorate. For each row, use the pinned
Wikidata `labels.ar`, `labels.en`, `P131=Q1074138` and `P14489` fields
with the specific exceptions below. Use the PCBS code as a source matching
key, and the separately assigned opaque Village ID as the Qaryati key.
Coordinates are latitude then longitude in WGS84. GeoNames elevations are
approximate terrain-model values at its representative points. They do not
describe the whole locality or its municipal boundaries.

| Locality and PCBS code | Names eligible for the sample                                                                                                                             | Pinned Wikidata item and revision              | Representative point and supported elevation                                                            |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Burin, 151080          | بورين, Burin, Būrīn (Wikidata alias and GeoNames name)                                                                                                    | [Q2896916 · 2569825355][burin], 15 Nov 2026    | 32.18452, 35.25015; about 589 m [GeoNames 284214][geo-burin]                                            |
| Beita, 151215          | بيتا, Beita, قرية بيتا (Wikidata alias)                                                                                                                   | [Q275915 · 2569214983][beita], 14 Nov 2026     | 32.1422720, 35.2856583 [OSM town node 332792443 v11][osm-beita]; elevation withheld                     |
| Sebastia, 150765       | سبسطية, Sebastia, Sabastiya, Sabasţīyah, Sebastiya (GeoNames); historic Samaria and Sebaste belong to the archaeological site                             | [Q2918480 · 2570031437][sebastia], 15 Nov 2026 | 32.27562, 35.19873; about 369 m [GeoNames 282108][geo-sebastia]                                         |
| Awarta, 151135         | عورتا, Awarta, A’warta (Wikidata alias), ‘Awartā (GeoNames)                                                                                               | [Q2905293 · 2570071410][awarta], 16 Nov 2026   | 32.16108, 35.28388 [GeoNames 284547][geo-awarta]; elevation withheld because source measurements differ |
| Tell, 150990           | تل, Tell, Tall, Till, Tīl (GeoNames variants); remove the qualifier and diacritics from Wikidata's `تِل، نابلس` and `Tell, Nablus` for the two short names | [Q7697359 · 2529690575][tell], 10 Aug 2026     | 32.20068, 35.21293; about 610 m [GeoNames 281674][geo-tell]                                             |

For geography, compare the published points to the [Nablus city point in
Q214178, revision 2578638101, first P625 statement][nablus-city]
(32.221111111111114, 35.26083333333333). Publish the coarse relative directions
south for Burin, southeast for Beita and Awarta, northwest for Sebastia and
southwest for Tell. These are descriptive bearings from representative
points. The following nearby-place links are corroborated by REAL-DATA-01
and individual [GeoNames records][geonames-download]. Import only the links
and names, not additional villages from this list:

- Burin: Madama (282980), Huwwara (283636), Kafr Qallil (283365).
- Beita: Odala (281548), Awarta (284547), Osarin (284540).
- Sebastia: An Naqura (284939), Burqa (284196).
- Awarta: Rujeib (282140), Beita (OSM 332792443 v11), Odala (281548), Beit
  Furik (284339).
- Tell: Sarra (281982).

The sample includes the named authorities Burin Village Council and Awarta
Village Council from the mapped council buildings, corroborated by the
Ministry of Local Government in the research packet. It includes Beita
Municipality from its mapped office and Sebastia Municipality from UNESCO's
inscription justification and its mapped office. Keep Tell's council name
and the 2007/2017 rural/urban statistical classifications in the research
packet pending a compatible release for those fields. Nablus affiliation
for all five is eligible.
Treat the report's numeric locality land areas as unavailable for import
pending compatible reuse and a confirmed boundary definition. The 79 ha
heritage property below is a separate, named archaeological area.

## Population observations

This is the disposition of **all 15 researched observations**. An eligible
value uses the independently licensed record indicated below. A held value
is listed for reconciliation and stays outside the executable dataset.

| Locality | 2007 adjusted census total | 2017 adjusted census total | 2021 mid-year projection |
| -------- | -------------------------: | -------------------------: | -----------------------: |
| Burin    |                 2,309 held |                 2,844 held |           3,044 eligible |
| Beita    |                 9,079 held |                11,682 held |          12,503 eligible |
| Sebastia |                 2,614 held |                 3,205 held |           3,430 eligible |
| Awarta   |                 5,623 held |             7,054 eligible |           7,550 eligible |
| Tell     |                 4,344 held |                 5,162 held |           5,525 eligible |

- **2021.** The [Data Palestine projection release][projection-release] and
  [its CSV export][projection-csv] identify PCBS as publisher of the
  underlying Nablus locality series. Use the export's 2021 entries with
  `indicator_code` `burin`, `beita`, `sabastiya`, `awarta` and `tell`.
  The five values match the [PCBS 2017–2021 locality table][pcbs-projections].
  The release declares CC BY 4.0 and the [PCBS Open Data Portal projection
  resource][pcbs-open-projections] also declares Creative Commons Attribution
  for its locality projection series. Record exact integer counts with
  year precision and a mid-year qualifier. The export's January date is
  year encoding, and its `final` status does not describe population value
  kind. The observations are projections. The verified export snapshot
  has SHA-256 `6092c16b7cc3916b4dadf2526ebbc394402fd29039d29b48754ecb18e99104b1`.
- **Awarta 2017.** [Wikidata Q2905293, pinned revision][awarta] independently
  publishes the structured `P1082` value 7,054 with a 2017 year qualifier,
  statement `Q2905293$f654744a-4f5c-f3bf-2520-db394ddb6876`. PCBS
  [2017 Table 29, page 120][pcbs-2017-120] confirms the value and its
  census-total meaning. Import the CC0 statement with year precision and
  label it as the **published adjusted census total**, including
  post-enumeration coverage adjustments. Preserve that meaning explicitly
  in the domain and read projection. Do not substitute a raw enumerated
  count or put it in the projection series.
- **Nine held totals.** PCBS publications [1529, Table 4 pp. 40–41][pcbs-2007]
  and [2383, Table 29 pp. 119–120][pcbs-2017] reserve rights. The
  [PCBS website terms][pcbs-terms] describe attributed reuse and the site's
  footer has a general CC BY default with exceptions. An applicable
  release for these exact adjusted totals was not established. The
  [PCBS openly licensed census CSV catalog][pcbs-open-census] describes
  actual counts by age and sex and explicitly warns they can be lower than
  reported figures. It is a different measurement basis. No equivalent
  open-release adjusted totals were verified for these nine rows.
  This approval covers six population observations. It cannot clear the
  nine by treating an actual count, a projection or a different coverage
  as interchangeable.

## History, culture, local economy and mapped facilities

The selection below fixes the context and evidence. For OpenStreetMap
(OSM), each reference gives the feature type, identifier and version.
The exact source URI is
`https://api.openstreetmap.org/api/0.6/{type}/{id}/{version}.json`.
Use only the indicated name or feature class, together with the locality
and version. Use `landuse` and `trees` or `crop` for the agricultural
examples. Attribute © OpenStreetMap contributors and indicate changes,
including display normalization. Facility records mean **mapped at the
cited revision**. They say nothing about current operations, hours,
operators or availability. Exclude facility coordinates and personal
names, telephone numbers and contact fields.

| Locality | Eligible mapped context and facilities                                                                                                                                                                                                                                                                      |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Burin    | Boys' secondary school (`way 1314638167 v1`), girls' school (`way 1314638183 v1`), Salman al-Farisi Mosque (`way 1314638168 v2`), Burin Village Council (`node 431968274 v1`), mapped Bourin pharmacy (`node 431938150 v1`), an olive orchard (`way 1574107232 v1`) and a grape field (`way 709929462 v2`). |
| Beita    | Beita Municipality office (`node 432186191 v2`), mixed elementary school (`node 432004287 v2`), boys' secondary school (`node 432164349 v1`), Beita Old Mosque (`node 432003086 v1`), Peace Market mapped as a supermarket (`node 432079718 v1`) and mapped Beita pharmacy (`node 432160947 v1`).           |
| Sebastia | Sebastia Municipality office (`node 432104952 v1`), girls' school (`node 431923180 v1`), named Sabastia Health Center mapped as a doctor's facility (`node 432166016 v1`), Roman Forum (`node 431916283 v4`) and Roman Theatre (`node 432043709 v5`). See the licensed heritage entry below.                |
| Awarta   | Boys' secondary school (`node 431907071 v2`), girls' elementary school (`node 432156621 v2`), mapped Health Clinic (`node 432121834 v1`), Awarta Village Council (`node 432058943 v1`), Ibad Al Rahman Mosque (`node 432129272 v1`) and a mapped olive orchard (`way 1347752629 v3`).                       |
| Tell     | Girls' secondary school (`node 431975659 v1`), Tal Mosque (`node 432090195 v1`), Bio Diversity Research Center (`node 432102403 v1`), a vegetable market mapped as a supermarket (`node 431950330 v1`) and land mapped as farmland, crop unspecified (`node 432174647 v1`).                                 |

**Sebastia heritage and naming.** [UNESCO DataHub World Heritage List
entry 1809][unesco-entry], release metadata updated 6 December 2026,
provides the eligible facts. Use the fields `name_en`, `date_inscribed`,
`criteria_txt`, `category`, `area_hectares` and the historical and management
facts in `justification_en`. Record a cultural World Heritage inscription
in 2026 under criterion (iii) and a property area of 79 ha. In independently
worded text, describe the site associated with Iron Age Samaria, later
Hellenistic fortification, the Herodian renaming to Sebaste, Byzantine
religious use, and the Crusader and Ottoman layers. A modern name connection
to Roman Sebaste is corroborated by [Wikidata P138][sebastia] and the
[ICOMOS evaluation][icomos]. The licensed UNESCO entry supplies the historic
name evidence and describes Sebastia Municipality's role in planning
controls. Attribute UNESCO, label wording adaptations and carry the
applicable [CC BY-SA 4.0 license][cc-by-sa] for the UNESCO material and
its adaptations. Use no media or bulk descriptive text. The [2026
Committee decision][unesco-decision] corroborates the inscription.

**Context held.** The research packet's ARIJ sources and their mirrors did
not supply a verified reuse grant for the specific profiles. The similarly
named Arab Reporters for Investigative Journalism's policy applies to a
different publisher. The licensed UNESCO release and pinned OSM records
supply the replacements listed above. Hold ARIJ-only locality-wide land
areas, Burin employment shares, Beita crop and market details, source-specific
heritage facts beyond the verified replacements, and the uncertain Burin,
Beita, Awarta and Tell naming origins. Mark crop types and economy details
unknown where there is no eligible observation. The [Ministry of
Agriculture notice][beita-agriculture], [Education directory][schools],
municipal materials and notices in the research packet corroborate factual
context, but no suitable source-specific data release for their additional
fields was verified. Exclude Beita's contested municipality founding date,
Awarta's conflicting elevation/area, unverified external clinic status, and
historic Mandate census groupings that do not match the five modern
localities. These exclusions apply to those facts, not their entire category.

## Source-use controls and eligible response fields

The source revisions and terms above and below were checked on 6 December 2026. Preserve title, publisher, source and revision URL, exact field or
record locator, known publication/reference and access dates, license or
reuse basis, any transformations, applicable attribution notices, and the
amendment reference in the protected source and admission records. Preserve
source-version separation so reuse conditions can be applied per claim.
Record exact attribution in the published view where required.

| Source                              | Reuse basis and scope                                                                                                                                                                                                                                                                                                                                                                                                        |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wikidata                            | [CC0 1.0][cc0] for pinned main-namespace structured fields. Retain attribution for course provenance.                                                                                                                                                                                                                                                                                                                        |
| GeoNames                            | [CC BY 4.0][geonames-license] for selected populated-place records, downloaded country extract with the four core records last modified 13 November 2023. Credit GeoNames, link the record and license, and indicate the selection or transformation.                                                                                                                                                                        |
| OpenStreetMap                       | [ODbL 1.0][osm-license] for the specified fixed node and way attributes. Credit OSM contributors, link to the license and preserve a separately attributable OSM subset. The final extract is a small fixed selection, consistent with the [OSMF substantiality guidance][osm-small-extract]. No periodic fetch or public combined database export is authorized. Apply applicable ODbL obligations for the retained subset. |
| PCBS and Data Palestine             | Credit PCBS and Data Palestine for the five verified projection rows from the CC BY 4.0 release, link the release and license, and identify integer and reference-period normalization. The Awarta final census total comes from the separate CC0 Wikidata statement. Treat the general PCBS terms, specific PDF notices and non-equivalent raw-count release separately.                                                    |
| UNESCO and ICOMOS                   | Use only the specified textual and scalar fields in the [CC BY-SA 4.0 UNESCO dataset][unesco-license]. World Heritage Centre [website terms][unesco-terms] and the ICOMOS evaluation are separate. Do not import report prose, map/nomination attachments, or images under the DataHub license.                                                                                                                              |
| ARIJ and other consulted publishers | Use the research links for corroboration where relevant. Only the specifically listed alternative-source values are in the runtime inventory.                                                                                                                                                                                                                                                                                |

| Existing REST surface           | Eligible field and query scope                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Village collection and detail   | Opaque Village ID and Arabic display name on the collection. Detail additionally permits approved English/alternate names, governorate, listed administrative references, representative coordinate pair and source precision, approved nearby-place links, and supported point elevations. Search, exact filter, sort and pagination may use only approved ID/name values and their eligible name roles. Historic site names appear with the Sebastia heritage context. |
| Population History collection   | Authenticated eligible R, listed exact integer counts, value kind and coverage/basis, reference period and precision/qualifier, and approved citation display. Keep empty eligible history distinguishable from concealed records and unavailable policy.                                                                                                                                                                                                                |
| Knowledge collection and detail | Authenticated eligible R, opaque claim ID, approved topic and localized facts from the fixed contextual inventory, time or mapped-vintage qualifiers, and approved citation display. Preserve current revision and retirement eligibility before collection pagination or detail serialization.                                                                                                                                                                          |
| Citation display                | Applicable Source title, responsible publisher, exact public reference/revision locator, license link, reference/access dates, and required attribution and modification notice. Return this only for the corresponding eligible record or claim.                                                                                                                                                                                                                        |

Use the existing `GET /api/v1/villages` list, `GET /api/v1/villages/{id}`
detail, and the Village-scoped `GET .../population-observations`,
`GET .../knowledge-claims` and `GET .../knowledge-claims/{claimId}` paths.
The required Apidog calls use the local client or agent.

Principal and session details, grants, internal rights decisions, protected
Audit and revision evidence, unpublished fields and data outside the fixed
inventory remain outside ordinary disclosure.

## Implementation and verification authorized by PR #188; delivery pending

The authorization is effective. PR #188 changed only this governance document
and `AGENTS.md`; it did not import records, activate routes, or implement the
loader. The following work is authorized but remains to be delivered.

- Implement a separately opt-in loader and a dedicated disposable
  PostgreSQL/API instance. Bind host access to loopback and keep PostgreSQL
  off published ports. Reject production, shared or unrecognized database
  targets. Use fresh local credentials and an isolated demo network when
  containerized. The live demo serves only the approved existing read
  routes, with no generic loader write endpoint.
- Reuse the existing Identity and session machinery, exact Village,
  Population and Knowledge admission use cases, Sources/Citations,
  repositories and transactional Audit. Add only the coursework adapters,
  persistence mapping and composition required for the approved fields and
  routes. Current fixture-only routes do not automatically become operative.
  Use protected Source registration and authoritative source-use checks at
  admission and the final read against the exact actor, target, value,
  revision, Citation and purpose. Keep the normal app fail-closed where
  these providers are absent, and keep the synthetic policies separate.
- Bind the five Village identities and each exact assertion/source version
  to durable admission and Audit receipts. Repeating the command must
  reconcile those receipts and yield zero extra rows or Audit events,
  including after interrupted or concurrent runs. Deny conflicting or
  ambiguous state. Keep the owning write and mandatory Audit atomic
  and preserve exact-revision evidence. Avoid direct-table bypasses and
  fake use rights or verification.
- Verify all five exact approved rows and related PostgreSQL data and Audit,
  Village detail and bilingual search, Population History, Knowledge and
  attribution through existing route paths. Exercise the denied paths for
  absent, out-of-scope, expired, retired or withdrawn authority, an Audit
  rollback, and repeat admission. Run the Apidog examples against the local
  API using its desktop client or local agent. Revoke tokens, stop the
  listener and tear down the disposable environment after the demonstration.
  Preserve the synthetic fixtures and tests and rerun relevant regression
  checks and the existing synthetic HTTP smoke. Publish the implementation
  as a separate PR for authorized human review and merge.

[cc0]: https://creativecommons.org/publicdomain/zero/1.0/
[cc-by-sa]: https://creativecommons.org/licenses/by-sa/4.0/
[wikidata]: https://www.wikidata.org/wiki/Wikidata:Copyright
[burin]: https://www.wikidata.org/w/index.php?title=Q2896916&oldid=2569825355
[beita]: https://www.wikidata.org/w/index.php?title=Q275915&oldid=2569214983
[sebastia]: https://www.wikidata.org/w/index.php?title=Q2918480&oldid=2570031437
[awarta]: https://www.wikidata.org/w/index.php?title=Q2905293&oldid=2570071410
[tell]: https://www.wikidata.org/w/index.php?title=Q7697359&oldid=2529690575
[nablus-city]: https://www.wikidata.org/w/index.php?title=Q214178&oldid=2578638101
[geo-burin]: https://www.geonames.org/284214/burin.html
[geo-sebastia]: https://www.geonames.org/282108/sabastiyah.html
[geo-awarta]: https://www.geonames.org/284547/awarta.html
[geo-tell]: https://www.geonames.org/281674/till.html
[geonames-download]: https://download.geonames.org/export/dump/PS.zip
[geonames-license]: https://www.geonames.org/export/
[osm-beita]: https://api.openstreetmap.org/api/0.6/node/332792443/11.json
[osm-license]: https://www.openstreetmap.org/copyright
[osm-small-extract]: https://osmfoundation.org/wiki/Licence/Community_Guidelines/Substantial_-_Guideline
[projection-release]: https://datapalestine.org/en/datasets/projected-mid-year-population-for-nablus-governorate-by-locality
[projection-csv]: https://datapalestine.org/api/v1/export/projected-mid-year-population-for-nablus-governorate-by-locality
[pcbs-projections]: https://www.pcbs.gov.ps/Portals/_Rainbow/Documents/NablusE.html
[pcbs-open-projections]: https://www.opendata.ps/dataset/projections/resource/c9fb1c3f-18ea-41f4-8816-9dd89ff053ff
[pcbs-open-census]: https://www.opendata.ps/dataset/population
[pcbs-2007]: https://www.pcbs.gov.ps/downloads/book1529.pdf#page=40
[pcbs-2017]: https://www.pcbs.gov.ps/Downloads/book2383.pdf#page=119
[pcbs-2017-120]: https://www.pcbs.gov.ps/downloads/book2383.pdf#page=120
[pcbs-terms]: https://www.pcbs.gov.ps/en/reference/terms-of-use/
[unesco-entry]: https://data.unesco.org/api/explore/v2.1/catalog/datasets/whc001/records?where=id_no%3D%221809%22&limit=1
[unesco-license]: https://data.unesco.org/explore/dataset/whc001/
[unesco-terms]: https://whc.unesco.org/en/disclaimer
[unesco-decision]: https://whc.unesco.org/en/decisions/9154/
[icomos]: https://whc.unesco.org/document/227384#page=2
[beita-agriculture]: https://www.moa.pna.ps/ar/news/aldayr-al45-fy-alryf-alflstyny-ozyr-alzraaa-omhafth-nabls
[schools]: https://eschool.edu.ps/nablus
