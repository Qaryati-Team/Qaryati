# E17 — Proposed Standing Feature Implementation Policy

**Status: PROPOSED — NOT EFFECTIVE.** Prepared November 15, 2026 for explicit Project Owner review. This is a proposal drafted by the repository contributor, **not** a Project Owner approval, independent review, Phase 2 Exit PASS, final M3 PASS, operational authorization, or permission to bypass repository protections.

- Proposed decision authority: [@Ahmad501-ai](https://github.com/Ahmad501-ai), as recorded in existing E15/E16 decisions.
- Applies, only after activation, to the four-member Qaryati engineering backlog and paired frontend issues.
- Existing mandatory Git/PR workflow: [AGENTS.md](../../AGENTS.md).
- Earlier bounded exceptions: [E14](PHASE_4_SETUP_AUTHORIZATION_E14.md), [E15](PHASE_4_VIL01_DOMAIN_IMPLEMENTATION_EXCEPTION_E15.md), [E16](PHASE_4_VIL01_CREATE_APPLICATION_EXCEPTION_E16.md).
- Baseline policies: [D01–D16](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md), [architecture](../architecture/COMPONENT_AND_MODULE_ARCHITECTURE.md), [team plan](TEAM_IMPLEMENTATION_PLAN.md).

## 1. Problem and goal

E12–E16 intentionally authorized design, foundation and narrowly bounded Village code while their original phase gates remained unresolved. Issues #26–#29 and #31–#34 still say planning-only, so an agent reads them as a prohibition on virtually every subsequent feature. Repeating a new owner exception for each ordinary feature creates unnecessary administrative friction.

**Proposed change:** establish one standing, **development-only** implementation authorization. Once genuinely activated, an assigned contributor can implement a backlog-aligned feature without obtaining another feature-by-feature Project Owner coding authorization. This does not waive technical contracts, independent review or security requirements.

## 2. Activation — one explicit owner decision, not an inferred merge

E17 becomes effective only when **all** of the following are retrievably evidenced:

1. The actual Project Owner explicitly records **ACCEPT E17** (or an equally unambiguous adoption of this exact scope and exclusions), with date, on the governance PR or in an owner-attributed decision record; a contributor's request or repository admin permission is not evidence of owner approval.
2. A distinct qualified human reviewer reviews the actual E17 governance diff and the disposition is recorded. Do not attribute AI analysis or a merge event to an independent reviewer.
3. An authorized human merges the E17 PR into the verified approved main following GitHub protections and AGENTS.md.
4. Any owner-requested changes are resolved and accurately reflected in the merged document.

Until these conditions are met, **E17 does not authorize coding**, and E12–E16 continue to govern. After activation, agents must verify the recorded owner decision and merged revision once, then use this standing policy for eligible features without asking again for a separate owner implementation approval.

This policy is intentionally **not** a formal Phase 2 Exit PASS or M3 PASS. The existing Phase 2 Exit remains NOT READY / FAIL and final M3 remains NOT ACCEPTED / REVIEW REQUIRED until their own evidence-based processes change those statuses.

## 3. Standing development scope (only after E17 activation)

The authorization covers **synthetic/test/local development** of existing assignment-aligned backlog functionality, using the selected Modular Monolith / NestJS / TypeScript / PostgreSQL / TypeORM direction, plus the agreed React / TypeScript frontend direction where the final UI/tooling decision is accepted.

Permitted in a focused branch and PR, when the relevant technical preconditions in section 4 are met:

- Domain models, application services/use cases, framework-independent consumer/provider ports and interfaces.
- NestJS modules, adapters, guards, validation, DTOs, controllers and versioned REST routes consistent with accepted operation contracts.
- TypeORM entities/repositories, reviewed incremental migrations and transactional PostgreSQL persistence **in isolated local/test databases**, with no automatic schema synchronization or unreviewed destructive migration.
- Synthetic test fixtures, unit/HTTP/integration/security/concurrency tests, local CI and approved development tooling.
- React/TypeScript accessible, responsive frontend pages and API clients for issues #31–#34, using approved designs; safely labeled synthetic data where live routes are not yet authorized.
- Focused refactoring, bug fixes, performance measurements and documentation for the same authorized scope.

This is **one standing implementation authorization for the development class of work**. For ordinary in-scope features, reviewers should not demand a new E18/E19 or a separate Project Owner exception merely because the issue originally said planning-only.

### Work-package coverage

| Issues / owner | Scope that becomes eligible under E17 | Primary technical prerequisites |
|---|---|---|
| #26 / Member 1 | Identity, access and classification code, shared integration, protected projections | F04 security/credential protocol; exact scope/default-deny decisions; U01/U02 before affected privileged or disclosure behavior |
| #27 / Member 2 | Village application, geography and population, persistence and accepted REST contracts | Member 1 scoped policy; Member 4 atomic audit; approved transaction/ERD/API details |
| #28 / Member 3 | Historical claims, sources, citations and immutable evidence heads | Accepted F02/F05, trusted scope, same-transaction audit; no real source usage without U04 |
| #29 / Member 4 | Typed audit, independent verification and security/integration tests | Accepted F03 target integrity, shared UnitOfWork/TransactionContext, trusted identity and revision/evidence consistency |
| #31–#34 / Members 1–4 | Shared shell and member-owned frontend screens and integration | Accepted final Figma/design/tooling decisions, approved API shapes and secure states; no fake operational auth |

The external provider capability stays a separate decision: concrete provider choice, terms, rights, beneficial host, data transfer and deployment need explicit approval. A hypothetical stub with synthetic responses may be tested internally, not claimed to be live.

## 4. Practical start rule for future Codex sessions

**Do not stop merely because an old planning issue says BLOCKED FOR BUSINESS IMPLEMENTATION** if E17 is demonstrably effective and the task fits this policy. Instead:

1. Verify that E17 has an explicit owner adoption and human-merged governance PR; read AGENTS.md and current issue/contract state.
2. Confirm the requested feature maps to an existing approved requirement/use case/backlog item and the correct member/module ownership. Do not invent new product roles or workflows.
3. Check relevant **accepted** cross-module consumer contracts, F02/F03/F04/F05 decisions, D09/D11/D13/D14/D15 policies, and reviewed API/ERD details **for the specific code being connected**. A proposal does not become accepted through this policy.
4. If an integration contract is missing, **implement the maximum safe independent slice** (pure domain code, isolated application logic, synthetic tests or a proposed contract) without guessing the missing interface, changing another module's ownership or exposing an unapproved endpoint. State the precise technical dependency rather than a blanket "coding not authorized".
5. For a slice touching authorization, external exposure, audit, migrations or real identities, implement only once its precise dependent contract is accepted by the responsible humans. Fail closed; no mock authorization is described as real security.
6. Create a dedicated branch, validate actual behavior, open one focused PR, and stop. A different human reviews; only a human may merge.

Separate owner authorization is still required for an **out-of-scope feature or materially expanded product requirement**, not for every routine implementation task within this policy.

## 5. Security, evidence and operations excluded

E17 **never** grants or certifies:

- Actual principal enrollment, production credentials, real password handling or production-issued sessions without a reviewed F04 trust/provisioning decision and operating controls.
- Operational privileged grants or human authority appointments under U01 (especially G / T_C), role-only authorization, a universal grant-admin API, or synthetic evidence masquerading as genuine approval.
- Public disclosure of unknown, unclassified or protected fields; U02 public eligibility and D15 record/field selection before filtering, search, count, cursor and pagination remain mandatory.
- Imports, publishing, redistribution or live use of real village/history/source datasets or provider calls without U04 rights, provenance and restrictions.
- Production hosting, secrets, irreversible database changes, destructive data migrations or unreviewed environment/network exposure.
- Relaxed D09 exact scoped permission checks, D11 same-transaction audit/rollback, D13 trusted attribution, independent verification or retirement history.
- Invented test results, human signatures, passing gates or retrospective evidence; formal Phase 2 and M3 statuses remain independent.

Tests may use synthetic identities, evidence, scenarios and local data with explicit demo/test marking. Such fixtures neither provision real accounts nor represent U01/U02/U04 sign-off.

## 6. Interaction with E12–E16 and older issue wording

- E12/E13 remain historical design-direction decisions; E14 remains the completed setup exception; E15 remains the valid bounded Village Domain Core permission.
- Once effective, **E17 supersedes the earlier blanket prohibition on additional local/synthetic application and frontend coding for the feature class in section 3**. It does not rewrite earlier decisions, fabricate completion of their formal gates, or waive section 4 prerequisites.
- E16 remains recorded as a **PROPOSED, NOT EFFECTIVE** decision; E17 does not mark E16 activated. For a covered CreateVillage development slice, effective E17 is an **alternative standing coding authority**, **only after** Member 1's creation-scope/commit-consistent policy contract, Member 2's accepted contracts, Member 4's audit/transaction contract, shared UnitOfWork ownership and relevant review are actually accepted. E16's unresolved technical decisions cannot be bypassed by citing E17.
- Existing issue descriptions remain historical planning packages. After E17 activation, interpret their old "planning only" language together with this later scoped authorization, not as an absolute ban on an otherwise eligible implementation task. The team may update issue descriptions in a **separate reviewed coordination task**; no issue is silently closed or relabeled by E17.
- If E17 has not been activated, **no changed permission** exists. Preserve all older restrictions and do not treat this proposal as the standing authorization.

## 7. Ownership, PR review and acceptance evidence

Each developer implements and tests their own module. Member 1 coordinates policy/shared conventions; Member 2 owns Village/Population; Member 3 owns History/Sources; Member 4 owns Audit/Verification and quality coordination. Cross-module changes require the affected contract owner to accept precise interfaces. Shared transaction ownership remains an explicit team decision, not something inferred from the coordinator role.

A complete feature PR must name the feature/issue and E17 authority, scope and accepted dependencies, decisions, files, tests with real results, security concerns and known limitations. Use the normal independent human review, protection and human-only merge process.

**Decision pending:** Project Owner adoption, independent governance review and human merge. This document provides a repeatable future path, not an authorization already in force.
