# M3 — Project Owner Technical Decision Slate (UNAPPROVED PROPOSAL)

- **Prepared:** November 7, 2026; **decision status: PENDING PROJECT OWNER / TEAM ACCEPTANCE**.
- **Engineering basis:** [Assistant-led M3 assessment](PHASE_3_M3_ENGINEERING_ASSESSMENT.md) and [existing M3 review packet](PHASE_3_M3_DESIGN_REVIEW.md).
- **Authority:** The owner can approve **technology and design scope**, but this form does not represent an owner statement. The owner's prior E12 approval covers **design documentation only**, not a particular backend framework, a Phase 2 Exit PASS or Phase 4/5 implementation.
- **Related gate:** [Issue #8](https://github.com/Qaryati-Team/Qaryati/issues/8) and [Phase 2 Exit ledger](../analysis/PHASE_2_EXIT_REVIEW.md). U01/U02/U04/U05 real evidence remains outstanding.

## A. Recommended decisions for explicit owner/team review

| ID | Recommended choice (NOT approved yet) | Reason, condition or alternative |
|---|---|---|
| **M3-D01** | Adopt a **Modular Monolith with layered business-capability modules**, initially one deployable service | Seven proposed logical boundaries, explicit ports and lower operational complexity than microservices; [ADR-001](../architecture/adr/ADR-001-BACKEND-ARCHITECTURE-AND-FRAMEWORK.md) |
| **M3-D02** | Adopt **NestJS + TypeScript** for the backend | Consistent controllers/DI/testing with stated JavaScript preference; Express/Spring/Python alternatives remain evaluated in ADR-001 |
| **M3-D03** | Adopt **PostgreSQL + TypeORM** as relational DB/ORM candidates to be finalized after exact version/support review | Revision/citation FK constraints, transactional audit, migration strategy, ORM plus justified native SQL (CON-002/003); [ADR-002](../architecture/adr/ADR-002-PERSISTENCE-AND-TRANSACTIONS.md) |
| **M3-D04** | Use a **trusted identity adapter with opaque bearer credentials and revocable server-side sessions** as the initial auth design, provided real principal enrollment and credential issuance/revocation design is approved | No public self-registration requirement. OIDC is a strong alternative if a real approved provider exists. No operational credential, grant authority or privilege is approved by this selection; [ADR-003](../architecture/adr/ADR-003-AUTHENTICATION-AUTHORIZATION-AND-AUDIT.md) |
| **M3-D05** | Resolve citation-only changes as **append-only, audited evidence events tied to exact immutable claim meaning/revision** | Preserve the as-of evidence state; require expected current revision, trusted actor/time, D11 atomic audit; record how materiality and D09 verification relate to added evidence. Alternative: create new claim revision with explicit non-material semantics. **Focused ERD/OpenAPI amendments needed before accepted contract.** |
| **M3-D06** | Prefer **typed audit target references** wherever practical, with integrity and historical preservation tested | Avoid unverified generic kind/ID links; do not invent a universal InformationTarget table. A validated immutable context approach is acceptable if justified and tested. **Focused physical design amendment needed.** |
| **M3-D07** | Use **API-Dog** as the documented API tool and **k6** as load-test tool | Both named by assignment. No alternative agreement required if approved; actual import of final OpenAPI and actual measured k6 results are future work |
| **M3-D08** | Keep external provider **NOT SELECTED** pending source-rights/terms and host choice; evaluate bounded geography enrichment only | FR-020 requires one genuinely useful integrated API before final delivery, but U04 prohibits real use now. A deferred provider choice must have actual assigned steward/reviewer, exact blocked activities and checkpoint |
| **M3-D09** | Approve **one API service + relational DB** as the future Docker topology design, without selecting a public cloud host | A deployment and clean start are required later, but E12 prohibits infrastructure now; [Docker design](../architecture/DEPLOYMENT_CONFIGURATION_DESIGN.md) |
| **M3-D10** | Return the 16-operation OpenAPI to **focused contract refinement**, not to an extra requirements phase | Tighten per-operation status codes and cursor semantics; decide citation-host routes and multi-village claim relevance; never expose U02 candidate fields or real-source data |

These are recommendations for the owner's specific yes/no/modify decision, **not an automatically adopted architecture**. Signing an item may approve a **design direction**, but cannot waive its explicit prerequisites or count unexecuted tests as passing.

## B. Recommended dispositions of remaining material findings

| Finding | Proposed owner decision | M3 closure condition |
|---|---|---|
| F01 ADR stack | Accept or change M3-D01–D04 | Actual owner/team decision record; ADRs updated with selected option and date |
| F02 immutable citation evidence | Approve M3-D05 as design direction | New/updated approved ERD + API semantic contract with exact revision/evidence history and tests described |
| F03 audit target integrity | Approve M3-D06 as design direction | ERD/ADR-002 explicit typed-link or validated context strategy, integrity and retirement behavior |
| F04 authentication flow | Approve M3-D04 or OIDC alternative | Actual provider/enrollment, token/session, revocation and safe-error design in ADR-003/API |
| F05 REST precision | Approve M3-D10 | Updated endpoint response codes, cursor and citation/multi-village routes aligned |
| F06 provider/tools | Approve API-Dog + k6 and bounded U04-dependent provider evaluation; do not clear real use | Recorded tool selection; provider selection, terms and real rights remain a separate explicit checkpoint |

**Formal M3 recommendation today:** **REVIEW REQUIRED**, not PASS. A limited decision of **ACCEPT RECOMMENDED DIRECTIONS / REQUEST TARGETED REVISIONS** is useful, but final signoff should follow precise updates to F02/F03/F04 and real human review of revised contracts.

## C. Distinct governance and implementation decisions — not supplied here

| Decision | Current status |
|---|---|
| Independent human U05 review requirements and signoffs | **MISSING**; assistant assessment is technical advice, not human review |
| U01 real grant approver, delegated executor, security reviewer, recipient and scope | **MISSING**; no T_C, G or S operational exercise |
| U02 actual authorized field-level public decisions | **MISSING**; no unreviewed public release |
| U04 actual source provenance/rights or approved fully bounded deferral | **MISSING**; no real imports/redistribution |
| Evidence-backed full Phase 2 Exit verdict | **NOT READY / FAIL**; cannot infer PASS |
| Separate Phase 4/5 implementation authorization | **NOT GRANTED**; no code, migrations, Docker, test scripts or provider runtime |
| Named module/package leads and separate reviewers | **UNASSIGNED**; no one appointed in this draft |

A Project Owner may explicitly revise **project-internal governance policy** using a separately recorded change. Such a change cannot invent human signatures, approved sources, outside rights or executed tests; any permitted deferral must state scope and checkpoint.

## D. How to record a genuine owner response

**Choose one actual decision rather than treating this proposal as consent:**

- **Accept the recommended design directions M3-D01–D10**, with F02/F03/F04/F05 tracked for focused corrections **before full M3 PASS**; still keep U01/U02/U04/U05/full Phase 2 Exit/implementation gates unchanged.
- **Accept with changes:** explicitly list M3-D IDs to modify and preferred alternatives.
- **Reject / defer:** record which decisions remain unresolved and which work stays blocked.

After the real decision, update accepted ADR statuses and corrections in human-reviewed PR(s), then enter actual team/reviewer assignments. **Do not start coding solely because this decision slate is merged.**

### Suggested exact owner decision text (example only, not yet received)

> I approve the recommended **Phase 3 technical design directions M3-D01–M3-D10** for Qaryati, subject to resolving F02–F05 in the ERD, API, authentication and audit contracts before final M3 PASS. I understand this does not approve privileged grants, public-field publication, real-source import, formal Phase 2 Exit, or backend implementation.

This is **optional sample language**, not a quote of any owner decision or a claim that the owner approved it.
