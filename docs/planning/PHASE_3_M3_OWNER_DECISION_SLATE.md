# M3 — Owner-Approved Technical Direction Slate (E13; Final M3 Pending)

- **Originally prepared:** November 7, 2026. **E13 owner technical directions approved:** November 8, 2026. **Final M3 acceptance remains pending**.
- **Engineering basis:** [Assistant-led M3 assessment](PHASE_3_M3_ENGINEERING_ASSESSMENT.md) and [existing M3 review packet](PHASE_3_M3_DESIGN_REVIEW.md).
- **Actual owner decision:** [E13, November 8, 2026](PHASE_3_M3_OWNER_TECHNICAL_APPROVAL_E13.md), explicitly approves all M3-D01–M3-D10 **technical directions**. E12 **still** permits design documentation only; this is not formal Phase 2 Exit PASS, full M3 signoff or Phase 4/5 implementation.
- **Related gate:** [Issue #8](https://github.com/Qaryati-Team/Qaryati/issues/8) and [Phase 2 Exit ledger](../analysis/PHASE_2_EXIT_REVIEW.md). U01/U02/U04/U05 real evidence remains outstanding.

## A. E13-approved design directions; final details still for review

| ID | Owner-approved technical direction (E13) | Remaining details / alternative evaluation |
|---|---|---|
| **M3-D01** | Adopt a **Modular Monolith with layered business-capability modules**, initially one deployable service | Seven proposed logical boundaries, explicit ports and lower operational complexity than microservices; [ADR-001](../architecture/adr/ADR-001-BACKEND-ARCHITECTURE-AND-FRAMEWORK.md) |
| **M3-D02** | Adopt **NestJS + TypeScript** for the backend | Consistent controllers/DI/testing with stated JavaScript preference; Express/Spring/Python alternatives remain evaluated in ADR-001 |
| **M3-D03** | Adopt **PostgreSQL + TypeORM** as selected database/ORM design direction; confirm compatible pinned versions, migrations and exact physical schema later | Revision/citation FK constraints, transactional audit, migration strategy, ORM plus justified native SQL (CON-002/003); [ADR-002](../architecture/adr/ADR-002-PERSISTENCE-AND-TRANSACTIONS.md) |
| **M3-D04** | Use a **trusted identity adapter with opaque bearer credentials and revocable server-side sessions** as the initial auth design, provided real principal enrollment and credential issuance/revocation design is approved | No public self-registration requirement. OIDC is a strong alternative if a real approved provider exists. No operational credential, grant authority or privilege is approved by this selection; [ADR-003](../architecture/adr/ADR-003-AUTHENTICATION-AUTHORIZATION-AND-AUDIT.md) |
| **M3-D05** | Resolve citation-only changes as **append-only, audited evidence events tied to exact immutable claim meaning/revision** | Preserve the as-of evidence state; require expected current revision, trusted actor/time, D11 atomic audit; record how materiality and D09 verification relate to added evidence. Alternative: create new claim revision with explicit non-material semantics. **Focused ERD/OpenAPI amendments needed before accepted contract.** |
| **M3-D06** | Prefer **typed audit target references** wherever practical, with integrity and historical preservation tested | Avoid unverified generic kind/ID links; do not invent a universal InformationTarget table. A validated immutable context approach is acceptable if justified and tested. **Focused physical design amendment needed.** |
| **M3-D07** | Use **API-Dog** as the documented API tool and **k6** as load-test tool | Both named by assignment. No alternative agreement required if approved; actual import of final OpenAPI and actual measured k6 results are future work |
| **M3-D08** | Keep external provider **NOT SELECTED** pending source-rights/terms and host choice; evaluate bounded geography enrichment only | FR-020 requires one genuinely useful integrated API before final delivery, but U04 prohibits real use now. A deferred provider choice must have actual assigned steward/reviewer, exact blocked activities and checkpoint |
| **M3-D09** | Approve **one API service + relational DB** as the future Docker topology design, without selecting a public cloud host | A deployment and clean start are required later, but E12 prohibits infrastructure now; [Docker design](../architecture/DEPLOYMENT_CONFIGURATION_DESIGN.md) |
| **M3-D10** | Return the 16-operation OpenAPI to **focused contract refinement**, not to an extra requirements phase | Tighten per-operation status codes and cursor semantics; decide citation-host routes and multi-village claim relevance; never expose U02 candidate fields or real-source data |

**E13 is an actual owner approval of M3-D01–M3-D10 design directions.** It does not waive detailed contract review, complete M3 acceptance, licensing/rights, human technical review, operational appointments or implementation restrictions. Read [E13's decision-by-decision scope](PHASE_3_M3_OWNER_TECHNICAL_APPROVAL_E13.md).

## B. Recommended dispositions of remaining material findings

| Finding | Proposed owner decision | M3 closure condition |
|---|---|---|
| F01 ADR stack | **E13 owner technical direction accepted** for D01–D04; ADR statuses updated to direction-only acceptance | Final reviewed versions, team/independent reviewers and full M3 signoff remain pending |
| F02 immutable citation evidence | **E13 accepted M3-D05 direction** | New/updated approved ERD + API semantic contract with exact revision/evidence history and tests described |
| F03 audit target integrity | **E13 accepted M3-D06 direction** | ERD/ADR-002 explicit typed-link or validated context strategy, integrity and retirement behavior |
| F04 authentication flow | **E13 selected M3-D04 opaque bearer + revocable session direction** | Actual provider/enrollment, token/session, revocation and safe-error design in ADR-003/API |
| F05 REST precision | **E13 accepted focused-refinement direction M3-D10** | Updated endpoint response codes, cursor and citation/multi-village routes aligned |
| F06 provider/tools | **E13 selected API-Dog + k6 and deferred only provider selection**; do not clear real source use | Recorded tool selection; provider selection, terms and real rights remain a separate explicit checkpoint |

**Formal M3 disposition after E13:** **REVIEW REQUIRED**, not PASS. Owner technical directions are now approved, but details of F02/F03/F04, human review and gate evidence still need acceptance. Provider-choice deferral does **not** satisfy U04.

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

## D. Owner response now received — technical scope only

The Project Owner gave this actual instruction on **November 8, 2026** and it is recorded verbatim in [E13](PHASE_3_M3_OWNER_TECHNICAL_APPROVAL_E13.md):

> I approve Qaryati M3-D01–M3-D10 recommended technical design directions, including NestJS, TypeScript, PostgreSQL, TypeORM, opaque bearer sessions, typed audit references, append-only citation evidence, API-Dog and k6. The external provider remains deferred pending rights review. This is not approval of Phase 2 Exit PASS or backend implementation. Please record the technical decision in GitHub and update the relevant ADRs.

The owner selection is **not** an independent human technical review or authorization to implement. Remaining checks and operational evidence are enumerated in [M3 acceptance review](PHASE_3_M3_DESIGN_REVIEW.md). No statement in this slate should be read as U01 grants, U02 disclosure approval, U04 rights clearance, U05 human signoff, Phase 2 Exit PASS or Phase 4/5 authorization.
