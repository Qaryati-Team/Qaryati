# REAL-DATA-01 — Palestinian locality evidence

This research packet covers five Nablus Governorate localities and 15 published
population aggregates. An opt-in offline validator checks local staging JSON.
The application has admitted zero Villages, Population observations, Knowledge
claims, Sources, Citations, grants, or Audit events for this dataset.

## Identity, local government, and geography

The names in the PCBS columns follow the 2017 census locality records, with
Arabic diacritics omitted for display. The current local authority comes from
government sources. Statistical locality type records the census classification
in the cited year. All five localities are in Nablus Governorate, West Bank.
PCBS codes identify source records and require separate review before mapping
to opaque Qaryati Village IDs.

| Locality          | PCBS English label and code | Current local authority                  | PCBS statistical type, 2007 → 2017 | Representative point, latitude and longitude | Other documented forms                                                                                                           |
| ----------------- | --------------------------- | ---------------------------------------- | ---------------------------------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| بورين · Burin     | Burin · 151080              | [Burin Village Council][molg-june]       | Rural → Rural                      | [32.18452, 35.25015][geo-burin]              | Būrīn                                                                                                                            |
| بيتا · Beita      | Beita · 151215              | [Beita Municipality][beita-municipality] | Urban → Urban                      | [32.1422720, 35.2856583][osm-beita]          | The town point is the OpenStreetMap town record. GeoNames' [Baytā at Taḩtā][geo-beita-part] is a separately named part of Beita. |
| سبسطية · Sebastia | Sabastiya · 150765          | [Sebastia Municipality][molg-sebastia]   | Rural → Urban                      | [32.27562, 35.19873][geo-sebastia]           | Sabasţīyah, Sebastiya. Sebaste and ancient Samaria refer to historical contexts.                                                 |
| عورتا · Awarta    | A’warta · 151135            | [Awarta Village Council][molg-june]      | Rural → Rural                      | [32.16108, 35.28388][geo-awarta]             | ‘Awartā, 'Awarta                                                                                                                 |
| تل · Tell         | Tell · 150990               | [Tell Village Council][molg-tell]        | Rural → Rural                      | [32.20068, 35.21293][geo-tell]               | Tall, Till, Tīl                                                                                                                  |

Sources for the classifications are PCBS 2007 [Table 4, pages 40][pcbs-2007-40]
and [41][pcbs-2007-41], and PCBS 2017 [Table 5, pages 41][pcbs-types-41]
and [42][pcbs-types-42]. The Arabic locality directory confirms the 2017 codes
on [PDF page 39][pcbs-codes-39] for Sebastia and [PDF page 40][pcbs-codes-40]
for the other four. Source code 150975 identifies Iraq Burin.

GeoNames points are populated-place records. The Beita point comes from
OpenStreetMap node 332792443, v11, dated 24 December 2024. These are
representative map positions. Administrative boundaries, cadastral areas,
and the UNESCO property location require their own evidence. The Feb 2026
[official Beita land notice][beita-land] also corroborates its municipal
status. The English municipal website's timeline starts its founding entry in
2018, while the ARIJ town profile cites a municipal council in 1997 and the
[2023 Gazette regulation][beita-gazette] documents an already operating
council. Leave the foundation date unresolved pending an establishment record.

## Population history

Read the PCBS total for both sexes and match each row by locality code. The
2007 and 2017 columns report final census totals that include coverage
adjustments. The 2021 column is a mid-year projection. Its reference period
has year precision and a mid-year qualifier. Keep the underlying methods and
coverage notes attached to the values.

| Locality code   | 2007 final census total | 2017 final census total | 2021 mid-year projection |
| --------------- | ----------------------: | ----------------------: | -----------------------: |
| Burin 151080    |   [2,309][pcbs-2007-41] |  [2,844][pcbs-2017-120] |       [3,044][pcbs-proj] |
| Beita 151215    |   [9,079][pcbs-2007-41] | [11,682][pcbs-2017-120] |      [12,503][pcbs-proj] |
| Sebastia 150765 |   [2,614][pcbs-2007-40] |  [3,205][pcbs-2017-119] |       [3,430][pcbs-proj] |
| Awarta 151135   |   [5,623][pcbs-2007-41] |  [7,054][pcbs-2017-120] |       [7,550][pcbs-proj] |
| Tell 150990     |   [4,344][pcbs-2007-41] |  [5,162][pcbs-2017-120] |       [5,525][pcbs-proj] |

- **2007.** Palestinian Central Bureau of Statistics (PCBS), _Population,
  Housing and Establishment Census 2007 — Main Indicators by Locality Type_,
  publication 1529, January 2009. Table 4, pages 40–41 and the introductory
  data notes record final West Bank enumeration and post-enumeration
  adjustments. Use reference year 2007. [PCBS publications catalog][pcbs-catalog].
- **2017.** PCBS, _Population, Housing and Establishments Census 2017 — Census
  Final Results, Summary_, publication 2383, July 2018 edition, cataloged as the
  updated version on 6 August 2018. Table 29, pages 119–120, and its final
  footnote describe inclusion of post-enumeration estimates. The methodology
  gives 1 December 2017 as the census reference day. Record that day only if the
  mapping retains the methodology citation. [Table 29 footnote, page 143][pcbs-2017-foot]
  · [Census coverage][pcbs-2017-date] · [PCBS catalog][pcbs-catalog].
- **2021.** PCBS, _Projected Mid-Year Population for Nablus Governorate by
  Locality 2017–2021_. Use each locality's row and 2021 column. The archive's
  publication day was unverified. [PCBS projection table][pcbs-proj].
- **Coverage differences.** PCBS's historical estimates series gives Tell
  4,297 for 2007. The 2007 census private-household table gives 4,278 for Tell.
  These are different series or coverages from the final census total of 4,344.
  Similarly, the Government of Palestine's _Village Statistics, April 1945_
  grouped Burin with Iraq Burin and Awarta with Odala in the Nablus subdistrict.
  Individual current-locality totals cannot be inferred from those grouped
  rows. [PCBS estimates][pcbs-est] · [PCBS private-household table 8, page 74][pcbs-private]
  · [April 1945 return, PDF page 19][mandate-1945].

## Historical, agricultural, and community evidence

These summaries report what each source documents, with fieldwork dates where
known. A historical reference to a service does not establish its current
hours or availability. The source packet uses brief independently written
factual summaries and links to the original material.

- **Burin.** The ARIJ village profile puts Burin south of Nablus and describes
  geographic relationships with Madama, Huwwara and Kafr Qallil. Its 2014 GIS
  study puts the locality at 591 m and estimates about 12,350 dunums using the
  study's local-body boundaries. GeoNames gives about 589 m at its mapped
  point. The village-council account associates the name with uncultivated land,
  but the English translation is ambiguous and an etymology remains
  unconfirmed. The 2013 council evidence records the Salman the Persian Mosque,
  the Abu Ismail shrine, the coeducational secondary school, a government
  health centre and public or salaried employment as the largest surveyed
  category. ARIJ records olive cultivation. [ARIJ, pp. 4–6, 8–12][arij-burin]
  · [GeoNames Burin][geo-burin].
- **Beita.** The ARIJ town profile locates Beita southeast of Nablus near
  Odala, Awarta and Osarin. Its 2014 GIS study reports about 17,495 dunums
  under the study's boundaries. The municipality's 2013 account links the
  name to the Arabic word for home and to hospitality for travellers. The
  profile identifies the Abu Zakari shrine, a town market, local schools and
  olive oil presses. ARIJ reports olives and wheat. The Palestinian Ministry
  of Agriculture recorded the opening of the South Nablus agriculture and
  veterinary office in Beita on 4 October 2026. [ARIJ, pp. 4–7, 12–15][arij-beita]
  · [Ministry of Agriculture opening notice][beita-agriculture].
- **Sebastia.** The archaeological site lies northwest of Nablus. ARIJ's
  neighbouring profiles place An Naqura to its south and Burqa to its north.
  UNESCO distinguishes the Iron Age centre associated with Samaria from the
  Roman city renamed Sebaste by Herod. ICOMOS traces the modern name to the
  Roman name and documents the Augustus temple foundations, theatre and Nabi
  Yahya Mosque, which incorporates a former cathedral. The site was inscribed
  on the World Heritage List on 24 July 2026 under criterion (iii). The Nablus
  education directorate lists a mixed vocational secondary school in Sebastia.
  GeoNames gives about 369 m at the populated-place point. Current crop,
  clinic and municipal-area figures remain unverified. [UNESCO decision
  48 COM 8B.3][unesco] · [Committee meeting record][unesco-date] · [ICOMOS evaluation, pp. 1–2][icomos] · [ARIJ Burqa][arij-burqa]
  · [ARIJ An Naqura][arij-naqura] · [School directory][schools]
  · [GeoNames Sebastia][geo-sebastia].
- **Awarta.** ARIJ places the locality south of Nablus near Rujeib, Beita,
  Odala and Beit Furik. The ARIJ profile identifies the Old Mosque, Al Khirbet
  and shrines, lists public secondary schools and a government clinic, and
  reports olives and wheat. The profile's elevation differs substantially from
  the GeoNames point estimate (about 549 m). Keep elevation and area unresolved
  pending confirmation of the measured location and boundaries. The profile
  provides a council origin account, with ancestry treated as oral history.
  The name's origin remains unverified. [ARIJ, pp. 4–6, 8, 10–12][arij-awarta]
  · [GeoNames Awarta][geo-awarta].
- **Tell.** The gazetteer position is southwest of Nablus and about 610 m at
  the mapped point. ARIJ's Sarra map describes its geographic relationship with
  Tell. The education directorate lists Tell Boys' Secondary School and the
  Girls' Secondary School. The 1945 Nablus subdistrict return records a
  separate Tell row. Current land area, named clinic, crop mix, and a supported
  name origin or heritage narrative remain unresolved. [GeoNames Tell][geo-tell]
  · [ARIJ Sarra, p. 4][arij-sarra] · [School directory][schools]
  · [April 1945 return, PDF page 20][mandate-tell].

## Source rights and admission

Sources were consulted on **6 December 2026**. The table below records the
terms checked for the proposed application use. This research record provides
bibliographic and factual evidence. The repository contains no real-data
fixture or import payload.

| Publisher and references                                                                                                                                                                                                                                                                                                                      | Reuse evidence and disposition                                                                                                                                                                                                                                                                                                                                          |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PCBS, Census publications 1529 and 2383, 2017 locality directory / indicators and projection table                                                                                                                                                                                                                                            | Both census PDFs reserve rights and give a suggested citation. The [12 July 2018 PCBS terms][pcbs-terms] allow attributed reuse, and the website footer specifies CC BY 4.0 unless otherwise noted. Applicability to the exact report extracts, methodology, directory and projection rows requires resolution under U04.                                               |
| GeoNames, four populated-place records, country extract with records last modified 13 November 2023                                                                                                                                                                                                                                           | [GeoNames data terms][geonames-terms] identify CC BY 4.0. Credit GeoNames, link the record and license, and identify changes. Exact Qaryati field admission and display still require U04 and U02.                                                                                                                                                                      |
| OpenStreetMap contributors, Beita node v11                                                                                                                                                                                                                                                                                                    | [OpenStreetMap copyright and licensing][osm-terms] identifies ODbL and attribution requirements. Keep the node and its version traceable. Review attribution, any applicable redistribution and share-alike conditions, and the proposed combined use before admission.                                                                                                 |
| Ministry of Local Government, council and municipal announcements, 2026, and the Ministry's copy of the 2023 Beita regulation. Beita Municipality, About page, undated. Palestine Official Gazette, February 2026 land notice. Ministry of Agriculture, October 2026 opening notice. Ministry of Education, Nablus school directory, undated. | Government classification and service evidence. The Beita site and Agriculture Ministry retain their rights. No blanket data redistribution permission was verified for the other materials. Use citations in the research packet and secure project acceptance for the specific reuse. Retain facility names only and exclude personal information from the directory. |
| UNESCO World Heritage Committee, decision 48 COM 8B.3, 2026. ICOMOS, evaluation of nomination 1809, 2026.                                                                                                                                                                                                                                     | Reference the decision and evaluation. The [World Heritage Centre terms][unesco-terms] distinguish licensed material and third-party works. The report supplies no copied photos, maps, or source prose. Verify applicable work-specific terms before incorporating any material.                                                                                       |
| Applied Research Institute–Jerusalem (ARIJ), _Palestinian Localities Study_, Nablus profiles. Fieldwork and GIS references 2013–2014. Government of Palestine, Department of Statistics, _Village Statistics_, April 1945.                                                                                                                    | Sources for dated context. The profiles are publisher-authored studies available via a mirror. No ARIJ dataset or text reuse grant was verified. The [archive catalog][mandate-catalog] identifies the historical government publication. Do not infer modern boundaries, applicability of reuse rights, or license status from an online scan.                         |

Operational admission requires identifiable human decisions even where external
license terms are documented.

- **U01/D14 and F04:** record designated operational approver and executor, an
  approved grant recipient with exact Village and operation scopes, and an
  authorized real credential and revocable session. GitHub access or a
  synthetic identity supplies none of these application decisions.
- **U02/D15:** record the field, record, audience and purpose decisions for
  Arabic and English names, geography, Population and Knowledge, and returned
  attribution. Apply the decisions in the corresponding runtime read paths.
- **U04:** record rights-holder and publication-specific terms, any exceptions,
  allowed facts and purposes, attribution, and accountable approval. Existing
  citation attachment and assessment rights are purpose-specific. Population
  History needs its own recognized source/version/value-bound decision and
  fresh recheck. [U04 history-read handoff](../planning/MEMBER_3_PCBS_U04_VERIFICATION.md#proposed-minimum-history-read-decision).
- **Identity and Audit:** resolve external codes to approved Village identities.
  Any future loader must use authorized application admission, exact revision
  citations and the owning transaction for mandatory Audit. A rerun must
  reconcile the same source assertion and receipt without creating a second
  record. Keep changes and conflicting evidence as distinct reviewed history.
  The offline validator issues no receipt, grant, publication or Audit decision.
  [Domain policies](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md)
  · [Runtime status](../architecture/RUNTIME_IMPLEMENTATION_STATUS.md).

## Run the offline demonstration

Keep any real staging manifest in a team-approved location outside the Git
working tree. Build it from facts cleared for that handling purpose. Record the
same source once and refer to it from each claim, point or observation using
its exact locator. Use `documented-terms` only with a source terms URL.
`review-required` records outstanding source review. Both states are
research metadata. The validator checks structure, without authenticating
the underlying evidence or issuing an authorization.

Save this fictional example locally as `local-review.json`:

```json
{
  "schemaVersion": 1,
  "sources": [
    {
      "key": "fictional-census",
      "title": "Fictional census",
      "publisher": "Example statistics office",
      "url": "https://example.test/census",
      "accessedOn": "2026-12-06",
      "kind": "census",
      "reuseStatus": "review-required",
      "reuseConditions": "Fictional example for offline validation."
    }
  ],
  "localities": [
    {
      "pcbsCode": "000001",
      "identity": {
        "arabicName": "قرية تجريبية",
        "englishName": "Fictional Village",
        "governorate": "Fictional Governorate",
        "source": "fictional-census",
        "locator": "Table 1, row 000001, identity columns"
      },
      "points": [],
      "facts": [],
      "population": [
        {
          "count": "1200",
          "period": "2020",
          "precision": "year",
          "kind": "census-total",
          "methodNote": "Final total includes a coverage adjustment.",
          "coverage": "total-locality",
          "source": "fictional-census",
          "locator": "Table 1, row 000001, total column"
        }
      ]
    }
  ]
}
```

```bash
npm ci
npm run real-villages -- validate /path/to/local-review.json
```

The command prints a `staging-only` summary. Re-running a valid file returns the
same summary. Use `census-total` for a reported final total with a method note,
`observed` for a documented enumerated count, or `estimated` / `projected` with a
matching source type. Population counts are exact decimal strings. Use the
precision the source actually supports, with `mid-year` only for year-precision
periods. Exact publication dates can be recorded as `publicationDate`. Retain
partial dates in the cited locator or evidence notes. For missing evidence,
leave the corresponding array entry absent. Record competing population
assertions with independent source references. The summary counts differing
values for matching known period, method and coverage. Treat any such group
as a review item and preserve the underlying assertions.

For live HTTP and Apidog, use the [fictional coursework demo](IDENTITY_ACCESS.md#final-01-local-coursework-demo)
and its [Apidog import and examples](../architecture/api/REST_API_CONTRACT.md#import-the-implemented-api-into-api-dog).
OpenAPI has no real-data endpoints or examples. An authorized live real-data
demonstration and its authorization, rollback, repeat-import and persisted
Audit checks depend on the admission decisions and corresponding runtime
integration above.

[pcbs-catalog]: https://www.pcbs.gov.ps/en/publications/?catId=57&subCatId=353
[pcbs-2007-40]: https://www.pcbs.gov.ps/downloads/book1529.pdf#page=40
[pcbs-2007-41]: https://www.pcbs.gov.ps/downloads/book1529.pdf#page=41
[pcbs-2017-119]: https://www.pcbs.gov.ps/Downloads/book2383.pdf#page=119
[pcbs-2017-120]: https://www.pcbs.gov.ps/downloads/book2383.pdf#page=120
[pcbs-2017-foot]: https://www.pcbs.gov.ps/Downloads/book2383.pdf#page=143
[pcbs-2017-date]: https://www.pcbs.gov.ps/Downloads/book2383.pdf#page=164
[pcbs-types-41]: https://www.pcbs.gov.ps/Downloads/book2498.pdf#page=41
[pcbs-types-42]: https://www.pcbs.gov.ps/Downloads/book2498.pdf#page=42
[pcbs-codes-39]: https://www.pcbs.gov.ps/Portals/_PCBS/Class/Arabic/Geography/localities-2017-class.pdf#page=39
[pcbs-codes-40]: https://www.pcbs.gov.ps/Portals/_PCBS/Class/English/Geography/localities-2017-class.pdf#page=40
[pcbs-proj]: https://www.pcbs.gov.ps/Portals/_Rainbow/Documents/NablusE.html
[pcbs-est]: https://www.pcbs.gov.ps/Portals/_Rainbow/Documents/nabls.htm
[pcbs-private]: https://www.pcbs.gov.ps/Downloads/book1517.pdf#page=74
[pcbs-terms]: https://www.pcbs.gov.ps/en/reference/terms-of-use/
[molg-june]: https://molg.pna.ps/EN/articles/29883/
[molg-sebastia]: https://www.molg.pna.ps/AR/articles/29787/
[molg-tell]: https://www.molg.pna.ps/AR/articles/29792/
[beita-municipality]: https://beita-mun.org/public/en/about
[beita-land]: https://info.wafa.ps/files/pdf/89a5ba4d-a179-4044-aadb-159a60d4168e.pdf#page=186
[beita-gazette]: https://www.molg.pna.ps/uploads/files/%D9%86%D8%B8%D8%A7%D9%85%20%D9%85%D9%86%D8%B9%20%D8%A7%D9%84%D9%85%D9%83%D8%A7%D8%B1%D9%87%20%D9%81%D9%8A%20%D8%A8%D9%8A%D8%AA%D8%A7_590b86ebea3c4373abc5a56d09c34e00.pdf#page=1
[beita-agriculture]: https://www.moa.pna.ps/ar/news/aldayr-al45-fy-alryf-alflstyny-ozyr-alzraaa-omhafth-nabls
[geo-burin]: https://www.geonames.org/284214/burin.html
[geo-sebastia]: https://www.geonames.org/282108/sabastiyah.html
[geo-awarta]: https://www.geonames.org/284547/awarta.html
[geo-tell]: https://www.geonames.org/281674/till.html
[geo-beita-part]: https://www.geonames.org/search.html?q=.at&startRow=550
[geonames-terms]: https://www.geonames.org/export/
[osm-beita]: https://api.openstreetmap.org/api/0.6/node/332792443/11.json
[osm-terms]: https://www.openstreetmap.org/copyright
[arij-burin]: https://www.palestineremembered.com/images/V2/Books/Arij/Nablus/Burin/en/Burin-vp-en.pdf
[arij-beita]: https://www.palestineremembered.com/images/V2/Books/Arij/Nablus/Beita/en/Beita-vp-en.pdf
[arij-awarta]: https://www.palestineremembered.com/images/V2/Books/Arij/Nablus/Awarta/en/Awarta-vp-en.pdf
[arij-burqa]: https://www.palestineremembered.com/images/V2/Books/Arij/Nablus/Burqa/en/Burqa-vp-en.pdf#page=5
[arij-naqura]: https://www.palestineremembered.com/images/V2/Books/Arij/Nablus/al-Naqura/en/al-Naqura-vp-en.pdf#page=5
[arij-sarra]: https://www.palestineremembered.com/images/V2/Books/Arij/Nablus/Sarra/en/Sarra-vp-en.pdf#page=5
[unesco]: https://whc.unesco.org/en/decisions/9154/
[icomos]: https://whc.unesco.org/document/227384#page=2
[unesco-date]: https://whc.unesco.org/en/sessions/48COM/records/?day=2026-07-24
[unesco-terms]: https://whc.unesco.org/en/disclaimer
[schools]: https://eschool.edu.ps/nablus
[mandate-1945]: https://upload.wikimedia.org/wikipedia/commons/1/17/Village_Statistics_1945_full.pdf#page=19
[mandate-tell]: https://upload.wikimedia.org/wikipedia/commons/1/17/Village_Statistics_1945_full.pdf#page=20
[mandate-catalog]: https://www.nli.org.il/en/books/NNL_ALEPH990022497560205171/NLI
