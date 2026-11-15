# E17 — Equal-Admin Standing Feature Implementation Policy

**E17-A2 equal-admin decision (November 15, 2026): MANDATORY INDEPENDENT HUMAN PR REVIEW WAIVED FOR FUTURE DEVELOPMENT.** The connected repository administrator `@alaa452` explicitly confirmed that independent human review is **not required** for the team workflow. The existing mandatory branch, actual validation, PR creation, **authorized human merge**, and GitHub-enforced protection rules are retained. **The new decision is effective prospectively only after an authorized human merges this amendment PR into approved `main`; it is not active merely because this text exists on a branch.**

[PR #50](https://github.com/Qaryati-Team/Qaryati/pull/50) and [PR #51](https://github.com/Qaryati-Team/Qaryati/pull/51) were merged without recorded independent human review. The former E17 review-before-merge condition was not satisfied; the historical [remediation packet](E17_INDEPENDENT_REVIEW_REMEDIATION.md) records that fact. This new administrator decision **changes the prospective review requirement**; it does not invent, backdate, or claim prior reviewer approval, or assert a formal Phase 2/M3 PASS.

The GitHub collaborator-permission check on November 15, 2026 confirmed the following four accounts hold the repository's **Admin** permission:

| Equal GitHub administrator | Repository permission |
| --- | --- |
| [@alaa452](https://github.com/alaa452) | Admin |
| [@Ahmad501-ai](https://github.com/Ahmad501-ai) | Admin |
| [@AmeerSawafta](https://github.com/AmeerSawafta) | Admin |
| [@Abdulrhman-Sawalmeh](https://github.com/Abdulrhman-Sawalmeh) | Admin |

This establishes **equal development and governance participation within this repository**; it does not establish a principal, authentication session, operational grant, public-classification authority, or business-level permission inside the Qaryati application.

## 1. Purpose: no blanket "implementation not authorized" for team features

Earlier E12–E16 decisions intentionally restricted source-code work to documentation, setup and a bounded Village Domain Core. The Backend Issues #26–#29 and paired Frontend Issues #31–#34 still contain historical planning-only warnings. Those warnings must not keep blocking ordinary project development once this later standing policy becomes effective.

**Standing rule after activation:** any of the four verified equal team admins may initiate, implement, test, refactor and submit **any assignment-aligned feature** in the existing Qaryati backend/frontend backlog. No feature-by-feature "Project Owner approval", extra E18/E19 exception, module-owner veto, or separate "permission to start coding" is required.

The listed primary module owners remain coordination contacts and default work assignments, not exclusive write permissions or a hierarchy between equal admins. An admin may work in another module; coordinate API/interface changes and invite its usual owner to review to prevent conflicts.

**A technical dependency is not an administrative denial.** If a contract is incomplete, propose and implement the appropriate bounded design/code and test seams in a focused PR; arrange review before integration rather than displaying a blanket "unauthorized to implement" status. Never treat a proposed business/security contract as proven safe for real access.

## 2. Activation — one explicit admin decision, no mandatory peer review

1. The connected repository administrator `@alaa452` has explicitly directed that the four verified Qaryati GitHub Admin members may develop covered project features and **need not obtain independent human PR review or another person's signoff as a prerequisite**. This is an actual user-provided workflow decision, **not** a statement about any previous reviewer.
2. The E17-A2 policy amendment must be submitted through a dedicated PR from the verified approved `main`, with the exact changes, checks and unresolved limitations disclosed.
3. An authorized **human** GitHub admin merges that amendment PR into `main` without bypassing any existing branch protection, repository ruleset, or GitHub-enforced required checks or approvals. The **human merge** is the prospective E17 activation point; no further review-only or authorization-only PR is necessary for routine covered work.
4. After verifying the merged amendment exists in approved `main`, agents may immediately implement any existing assignment-aligned backend/frontend feature under Sections 3–7. **Do not demand an independent review record for PR #50, PR #51, this amendment, or each future feature PR as an additional repository-policy permission gate.**
5. Peer review remains welcome and recommended for sensitive or cross-module changes, but it is **optional under team policy**. If GitHub actually enforces mandatory reviewers or specific approvals, those platform rules must still be satisfied; this document does not modify GitHub settings or authorize bypass.

**Before this amendment's human merge**, the former E17 review condition remains unresolved and prior E12–E16 limits control as applicable. **After that merge**, E17-A2 supersedes the earlier reviewer-as-activation-prerequisite language for prospective covered development. Historical missing reviews remain accurately recorded.

### 2.1 Historical PR #50 / #51 remediation

PR #50 first proposed equal-admin standing development and merged without a recorded independent review. PR #51 documented that gap and proposed independent corrective review, then also merged without a recorded independent review. Do **not** represent either original PR as independently approved.

The administrator's later E17-A2 workflow decision elects to remove the **mandatory peer-review condition prospectively** instead of creating another review-remediation loop. The technical/security constraints in Sections 3–6 and the human-only merge process remain unchanged. The [historical remediation file](E17_INDEPENDENT_REVIEW_REMEDIATION.md) remains available as evidence of the earlier, unmet condition, but is **not** an ongoing gate after E17-A2 activates.

This decision does **not** close outstanding formal Phase 2 Exit (`NOT READY / FAIL`) or final M3 (`NOT ACCEPTED / REVIEW REQUIRED`) findings. Those are separate documented assessment processes, not a universal refusal to write development code. Real grants/privileged access, field classification, external data rights, actual credentials, production deployment and unsafe migrations require their applicable security and operational safeguards.

## 3. Standing scope for all four team admins

After E17 activates, ordinary Qaryati **development** is allowed for all four equal admins, including:

- Domain entities, value objects, invariants, application handlers, use cases, ports and dependency injection.
- NestJS/TypeScript backend modules, controllers, services, validation/DTOs, scoped authorization guards, error handling and local API wiring.
- PostgreSQL/TypeORM entities, repositories, reviewed schema changes and migrations for **isolated development/test databases**; no automatic production schema synchronization, destructive migration or real-data import.
- Opaque bearer/revocable-session **development implementations using synthetic identities**, trusted-principal and policy interfaces, expiry/revocation and negative-security tests. Real credentials/operational provisioning remain separately protected.
- Transactional UnitOfWork, audit adapters, typed audit references, immutable evidence, concurrency, verification, population/history/source workflows and comprehensive automated tests with synthetic data.
- React/TypeScript frontend implementation for #31–#34, accessible responsive views, agreed visual conventions, mocked/synthetic states and integration with validated backend contracts.
- Documentation, refactoring, bug fixes, API documentation, test integration, local CI, performance tests and related assignment-aligned tooling.

**Work can start immediately after activation** without waiting for a final overall Phase 2/M3 sign-off or a special implementation permission for each feature. Keep those governance statuses honest and do not mistake implementation progress for their formal closure.

Existing technical proposals, including F02/F03/F04/F05, API and ERD proposals, may be developed, refined and submitted in ordinary team PRs. Technical acceptance of a safety-critical contract must be **recorded as part of the submitting admin's explicit design decision and objective test evidence before dependent integration is merged or operated**; optional peer review is encouraged but never a separate mandatory human reviewer gate under E17-A2. No decision may manufacture real grants, rights, credential approval or audit consistency.

### Four-member scope, no exclusive gatekeeper

| Team member | Default coordination focus | Authority under E17 |
| --- | --- | --- |
| Member 1 — @alaa452 | Identity, access, classification and shared integration | May implement any in-scope Qaryati feature |
| Member 2 — @Ahmad501-ai | Village, geography and population | May implement any in-scope Qaryati feature |
| Member 3 — @AmeerSawafta | Sources, provenance and history | May implement any in-scope Qaryati feature |
| Member 4 — @Abdulrhman-Sawalmeh | Verification, atomic audit and quality | May implement any in-scope Qaryati feature |

Frontend #31–#34 and backend #26–#29 are all eligible development tracks. No member is required to obtain a "Project Owner coding authorization" from another member before opening their feature branch.

## 4. Future Codex agent behavior

For eligible development tasks **after verified E17 activation**, agents shall:

1. Read AGENTS.md, verify E17-A2's authorized human merge, check the current branch/remote baseline, and identify the requirement/issue. **Do not return a generic "BLOCKED FOR BUSINESS IMPLEMENTATION" or "not authorized to implement" merely because an older planning issue says so.**
2. Start a dedicated branch from verified approved `main`; preserve existing work. Any admin may work across modules, coordinating affected interfaces to avoid conflicts.
3. Write and test the smallest complete assignment-aligned feature slice possible. If a dependency is undecided, propose the interface and use synthetic adapters/fixtures; do not invent actual grants, live provider rights, accepted public fields or completed audits.
4. Keep domain logic framework-independent where appropriate; align with existing D01–D16, ADRs, REST conventions and the accepted D09/D11/D13/D14/D15 invariants. Highlight exact unresolved technical contracts as **integration/review work**, not as an overall permission denial.
5. Run relevant typecheck/build/lint/format/unit/HTTP/PostgreSQL/security checks and report only results actually executed. If integration cannot be completed safely, identify the specific missing contract/test; deliver independent safe code where feasible.
6. Open a focused PR with scope, requirement/issue, design decisions, security, evidence, checks and limitations. Independent peer review is optional, not a prerequisite for submission or merge under the team policy. Stop after PR creation; leave merge to a human admin.

No team member's equal GitHub Admin authority permits bypassing branch protection, skipping GitHub-enforced required checks/approvals, force pushing, claiming missing evidence as complete or expanding Qaryati's actual end-user privilege model.

## 5. Development permission is not Qaryati application authorization

**GitHub Admin ≠ Qaryati authenticated user or privileged operator.** Equal rights to develop the system do **not** mean every future Qaryati user is authorized to view/edit/verify/audit every object.

Maintain these separate safeguards:

- D09: protected W/V/S/T_C/G operations require exact trusted identity, operation, information type and village/object/evidence/field scopes; default deny and verification independence apply. Never grant roles merely because a GitHub account is an admin.
- D11/D13: important changes require protected trusted actor/time/reason/typed target and atomic audit/rollback; no client-supplied actor authority.
- D14/U01: real privilege appointments, G and T_C grants, delegation and evidence require their actual human approval and separation. Synthetic test grants are not live authority.
- D15/U02: unknown/unclassified/protected fields are not public; reviewed eligibility applies before search, sort, count, pagination and serialization. Unreviewed real publication stays prohibited.
- U04: no unapproved real village/history/source data import, redistribution, live provider access or public source publication without rights/provenance.
- F04: no production credential enrollment, issuance or real user provisioning without approved actual security design and operating controls.
- No production deployment, real secrets, destructive migrations, or real-data changes without the relevant technical review and operational safeguards.

A real HTTP 401/403 response for unauthorized **application users** is correct security behavior and must not be suppressed by this contributor-workflow policy. The goal is to stop **administrative coding-permission warnings for equal developer admins**, not hide security failures.

## 6. Relationship with E12–E16, historical issues and formal gates

- E12–E15 remain historically accurate decisions governing earlier stages. On activation, **E17 supersedes their blanket prohibitions on local/test implementation** for the current assignment-aligned features.
- E16 retains its historically accurate **PROPOSED / NOT EFFECTIVE** status. An E17-covered CreateVillage **development** slice no longer needs E16 activation before code is written or tested. Member 1/2/4 contracts and shared UnitOfWork/audit semantics still require accurate documented technical acceptance and demonstrated tests **before dependent integrated behavior is merged/used**, without a mandatory independent peer-review gate.
- Backend Issues #26–#29 and Frontend Issues #31–#34 were created as planning work packages. After activation, any stale "planning-only" notice is **superseded for the development scope** by E17. Their issue bodies may be updated to point to E17 in a separate coordinated task once activation is verified. Historical wording must not override the later effective policy.
- Formal Phase 2 Exit and final M3 do not become PASS simply because code is allowed. Keep the documented actual verdicts and unresolved U01/U02/U04/U05 reviews accurate.

## 7. Accountability, optional peer review and exceptions

All four team admins may create branches, assign themselves tasks, propose decisions, implement cross-module functionality and request PRs under equal authority. A primary module-owner label is a coordination aid, not a veto or an approval monopoly.

Coordinate integration contracts collaboratively, especially shared transaction, authentication, audit, revision/evidence, REST and migration boundaries. Each PR author remains responsible for their own actual tests, design decisions and accurate claims. An independent human code review is **optional**, though strongly encouraged for security-sensitive or cross-module changes. Any authorized human admin may merge when all GitHub-enforced requirements are met; no agent automatically merges.

**No recurring feature authorization step.** Only work outside the assignment/backlog, or operations involving real access/rights, secrets or production deployment, requires a distinct explicit decision. This protects real users and data without blocking normal coding.

**Activation checkpoint:** PRs #50 and #51 were merged without a recorded independent review. The newer administrator-approved E17-A2 amendment would make peer review optional **prospectively at the human merge of the amendment PR**. Until that merge is verified, do not claim E17 has activated; afterward, old issue planning-only warnings and the historical review-remediation checklist are not separate coding blocks.

## 8. Canonical policy and architecture references

- [Repository agent and Git workflow](../../AGENTS.md)
- [Earlier restricted setup E14](PHASE_4_SETUP_AUTHORIZATION_E14.md)
- [Earlier bounded Village Domain Core E15](PHASE_4_VIL01_DOMAIN_IMPLEMENTATION_EXCEPTION_E15.md)
- [Historical E16 CreateVillage proposal](PHASE_4_VIL01_CREATE_APPLICATION_EXCEPTION_E16.md)
- [Team responsibilities and coordination](TEAM_IMPLEMENTATION_PLAN.md)
- [Canonical D01–D16 policies](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md)
- [Component and module architecture](../architecture/COMPONENT_AND_MODULE_ARCHITECTURE.md)
