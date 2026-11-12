# U02 and U04 — Human Governance Evidence Worksheets

- **Prepared:** November 12, 2026
- **Status: BLANK WORKSHEETS — NO HUMAN FIELD SIGNOFF, LICENSE APPROVAL OR RIGHTS DEFERRAL IS CLAIMED.**
- **Source of actual policy:** [D15 field classification and D14 grant separation](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md), [U02 canonical 15-group field inventory](../analysis/domain/FIELD_CLASSIFICATION_INVENTORY.md), [formal Phase 2 Exit review](../analysis/PHASE_2_EXIT_REVIEW.md) and [Issue #8](https://github.com/Qaryati-Team/Qaryati/issues/8).
- **Use:** Each row is a real human review entry to complete with actual names, scope and evidence. The values below reproduce the **initial candidate classification**, not an effective public decision.
- **Security:** Do not commit raw personal contacts, privileged audit logs, API secrets, full sensitive-source copies or identity documents to GitHub. Record bounded metadata and access-controlled evidence references; reviewers must be separately authorized for the protected underlying data.

## A. U02 — Actual field-level review of the existing 15 logical groups

**Human classification authority:** **UNASSIGNED**. **Independent reviewer:** **UNASSIGNED**. **Decision date:** **PENDING**. A project owner may appoint the eligible decision responsibility, but that appointment alone does **not** approve field publication.

| # | Existing logical field group | Current initial candidate only | Actual effective classification / exceptions | Reviewer and evidence |
|---|---|---|---|---|
| 01 | Village ID / public village identifier | Public candidate | **PENDING** — prevent linking protected internal identifiers | **PENDING** |
| 02 | Current / common Village name | Public candidate | **PENDING** — eligible name-use and source restrictions | **PENDING** |
| 03 | Alternative / historical names | Public candidate subject to eligibility | **PENDING** — contextual history, uncertainty, contested text | **PENDING** |
| 04 | Non-sensitive administrative affiliation | Public candidate | **PENDING** — context and rights; do not infer proximity | **PENDING** |
| 05 | Geographic coordinates | Conditional Public | **PENDING** — sensitive sites, precision, CRS/reuse rights | **PENDING** |
| 06 | Population history / reference period | Public candidate with uncertainty context | **PENDING** — incomplete/competing observations and source restrictions | **PENDING** |
| 07 | Historical events / heritage | Public candidate subject to D16/D15 | **PENDING** — origin, private testimony, sensitive claims | **PENDING** |
| 08 | Landmarks / facilities | Public candidate when non-sensitive and publishable | **PENDING** — sensitive access/location details | **PENDING** |
| 09 | Public source citation fields | Public candidate when disclosure and rights permit | **PENDING** — approved locator/metadata subset only | **PENDING** |
| 10 | Private source contact details | Protected | **PENDING** — remain non-public; review internal use scope | **PENDING** |
| 11 | Internal principal / Contributor identity | Protected | **PENDING** — no public actor/account linkage | **PENDING** |
| 12 | Protected audit evidence | Protected | **PENDING** — only separately approved G evidence/field scope | **PENDING** |
| 13 | Grant / delegation records | Protected | **PENDING** — no public delegation metadata | **PENDING** |
| 14 | Internal notes | Protected | **PENDING** — no hidden annotations in public DTO | **PENDING** |
| 15 | Unclassified fields | Non-public by default | **PENDING** — must be individually classified before disclosure | **PENDING** |

For **each** numbered row, the actual decision maker and reviewer must specify: (1) effective classification (Public, Protected, Conditional Public with exact condition, or Non-public), (2) approved field paths/meaning rather than only a logical group, (3) record eligibility and lifecycle exclusions, (4) precise scope of any public fields and safe labels for unknown/incomplete/conflicted data, (5) sensitivity/privacy/source-rights exceptions and geographic precision if applicable, (6) effective date and revocation/change control, (7) actual human authority and reviewer, and (8) a retrievable dated evidence reference.

**Validation rules from D15:** A Public-*candidate* does not authorize publication. Unknown/unclassified fields fail closed; retirement excludes the record from ordinary public results. Apply **record + field allowlists before filtering, sorting, counts and pagination**, not after returning rows. A published source citation never authorizes private source contact disclosure. D08 incomplete/competing population observations and D16 important-history admission remain separate from public-release permission. The two optional M3 citation-state GET helpers are **authenticated W-only**, never public R.

**Human U02 decision summary (leave blank until actual review):**

| Decision record | Human entry |
|---|---|
| Actual authority (name/role) and appointment evidence | **PENDING** |
| Actual independent reviewer(s) | **PENDING** |
| Which of 15 groups have **explicit field-level** approvals | **NONE EVIDENCED IN REPOSITORY** |
| Restricted/conditional exceptions and source-rights dependencies | **PENDING** |
| Decision date, accepted field-mapping version and evidence link | **PENDING** |
| Public disclosure authorization verdict | **NOT GRANTED IN CURRENT EVIDENCE** |

If the project proposes excluding all real public data temporarily, it must have a separately evidenced, permitted gate decision; silence or a draft classification is not a deferral. Any later real publication requires the exact field decision plus relevant U04 rights.

## B. U04 — Source provenance and rights assessment register

**Owner E13 only deferred choosing the external API provider; it did NOT clear U04 or accept a bounded U04 evidence deferral.** No new source or license is selected here. Prefer representative actual *candidates* under controlled human review, without importing/copying content prematurely.

| Candidate source / provider (real human to name) | Source identity, origin and claim coverage | License/rights evidence and attribution requirements | Approved use(s), prohibited use(s), scope | Steward / rights reviewer / decision date |
|---|---|---|---|---|
| **PENDING SOURCE A** | **PENDING** | **PENDING** | **NOT APPROVED** | **UNASSIGNED** |
| **PENDING SOURCE B** | **PENDING** | **PENDING** | **NOT APPROVED** | **UNASSIGNED** |
| **PENDING PROVIDER C** | **PENDING** | **PENDING** | **NO REAL API HOST/PROVIDER SELECTED** | **UNASSIGNED** |

Source assessment must separately verify: source owner/author, original collection context, village/claim matching, revision-specific citation locator and reliability qualifiers; actual license/terms for ingestion, storage, adaptation, public redistribution, caching and attribution; data-subject/privacy restrictions; provider limits/rate policies; and evidence link with dated independent reviewer outcome. **Attribution alone is not a license and source existence is not consent.** Check allowed storage of locators, contacts and geography data independently of publishing entire records.

### Human decision route 1 — actual rights reviewed

| Required fact | Human evidence |
|---|---|
| Named accountable provenance steward and rights reviewer | **UNASSIGNED** |
| Candidate inventory revision and reviewed source identifiers | **PENDING** |
| Licenses, terms, owner permission or lawful allowed-use basis | **PENDING** |
| Individual allow/deny decision for ingest/store/cache/display/redistribute | **PENDING** |
| Required attribution, rate limits, change/revocation/retention conditions | **PENDING** |
| Dated rights decision and accessible evidence | **PENDING** |

No source-specific import, production connector or redistribution begins until the **actual selected source** and each relevant use are cleared. A rights-reviewed source can still be inadmissible or non-public under D08/D16 and U02.

### Human decision route 2 — explicitly bounded U04 deferral (only if gate policy permits)

| Required bound | Human decision |
|---|---|
| Actual Project Owner decision to defer this *particular* U04 evidence step | **NOT YET RECORDED** |
| Named accountable steward and independent rights reviewer | **UNASSIGNED** |
| Exact missing rights/source documents and why unavailable | **PENDING** |
| Explicit barred activities (real import, cache, reproduction, publication, provider commitments) | **MUST BE RECORDED — no implied permission** |
| Allowed synthetic/design-only activities and exact scope | **PENDING EXPLICIT APPROVAL** |
| Checkpoint/date/event **before** affected real activity, and escalation owner | **PENDING** |
| Actual evidence links and dated human acceptance of bounded risk | **PENDING** |

A bounded U04 deferral does **not** provide usage rights or select an external API provider. Even with a legitimate process deferral, the affected real-data/provider steps remain blocked until actual rights approval.

## C. Independent review, grant appointments and final verdict handoff

Complete [pre-implementation gate evidence register](PRE_IMPLEMENTATION_EVIDENCE_REGISTER.md) and post real U02/U04 dispositions on [Phase 2 Issue #8](https://github.com/Qaryati-Team/Qaryati/issues/8), with links to access-controlled source records if necessary. Also record U05 actual human findings and U01 grant authority/executor/reviewer appointments or a specifically authorized bounded restriction. Do not replace reviewer identity/date with "AI" or placeholder signatures.

After all required evidence is assessed, the Project Owner records a formal **Phase 2 Exit** verdict in a human-reviewed canonical ledger PR, independent of the [M3 technical-review verdict](PHASE_3_M3_DESIGN_REVIEW.md). No field-level or licensing approvals are inherited from E13. E12/E13 remain **design documentation only** until separate implementation authorization is actually granted.
