# E17 — Equal-Admin Standing Feature Implementation Policy

**November 15, 2026 checkpoint: NOT EFFECTIVE — REQUIRED INDEPENDENT REVIEW MISSING.**
**Decision proposal recorded November 15, 2026.**
This proposal reflects an explicit team-governance direction given by the connected repository administrator `@alaa452`: all four Qaryati team members have equal repository administration and engineering authority. [PR #50](https://github.com/Qaryati-Team/Qaryati/pull/50) was merged, but its required independent review has not been recorded. That merge did not satisfy the activation conditions. The [review packet](E17_INDEPENDENT_REVIEW_REMEDIATION.md) records the gap and proposed prospective correction; neither this checkpoint nor an agent audit supplies human acceptance. This is **not** a formal Phase 2/M3 PASS.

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

## 2. Activation: one governance PR, then automatic standing authority

1. This E17 document, AGENTS.md and the related navigation text are reviewed by **a qualified human team admin other than the PR author**. The reviewer checks technical scope, data/security protections, and the accuracy of this equal-admin decision.
2. An authorized team admin performs the **human-only merge** of the governance PR into the verified approved `main`, respecting any GitHub branch protections/rulesets.
3. **That human-reviewed merge activates E17** for every verified team admin. No additional personal signature, separate sole-Project-Owner decision, recurring authorization PR or per-feature permission is required. Record the PR URL, reviewer and merge as evidence; do not invent them in advance.

Until verified valid activation, the older E12–E16 restrictions remain in effect. The unreviewed PR #50 merge does not supply standing authority. The corrective route below is itself **PROPOSED** until independently reviewed and human-merged; the current text does not declare E17 active.

### 2.1 PR #50 review gap — PROPOSED prospective corrective adoption

The original review-before-merge sequence was not fulfilled. This proposal does
not rewrite that history or count a later review as one performed before PR #50.
Instead, a corrective governance PR may adopt the standing policy prospectively
only when all of the following are verifiably satisfied:

1. A qualified human team admin other than the original PR #50 author and the
   corrective PR author reviews the original six-file E17 diff and current
   policy, plus the complete final corrective PR diff. The
   [review packet](E17_INDEPENDENT_REVIEW_REMEDIATION.md) pins the original
   revisions and identifies the required scope and protections.
2. That reviewer records an explicit **APPROVED** review on the corrective PR,
   identifying the original E17 head, final corrective head, actual review date,
   findings and independence. The review must expressly accept the standing E17
   scope and this prospective adoption route. A bare approval of status wording,
   a review request, authorship, merge, CI or an AI assessment is insufficient.
3. Findings are resolved, the approval applies to the final substantive content,
   and all applicable GitHub protections, required reviews and checks are
   satisfied without bypass. Substantive changes after review require renewed
   review before merge. No review waiver is supplied here.
4. An authorized human admin merges the corrective PR into verified approved
   main. The reviewed corrective merge is the prospective effective point;
   PR #50's earlier merge is not. Record the corrective PR/review URLs, reviewer,
   reviewed head, merger, timestamp and resulting merge SHA as the activation
   evidence. GitHub's retrievable review and merge records can supply this
   evidence; a further activation-only PR or per-feature authorization is not
   required once the conditions are actually met.

Before relying on E17, verify those records and that the reviewed policy is
present in current main. If review is absent, dismissed, stale or limited to
documentation wording, activation is not established. This proposal preserves
equal standing authority after activation, mandatory independent review and all
application security/operational boundaries in Sections 3–7.

This is an **implementation-sequencing policy**, not a retrospective formal Phase 2 Exit or M3 verdict. The canonical Phase 2 Exit currently remains NOT READY / FAIL, final M3 remains NOT ACCEPTED / REVIEW REQUIRED, and real-data, privileged access, classification and rights decisions remain evidence-dependent.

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

Existing technical proposals, including F02/F03/F04/F05, API and ERD proposals, may be developed, refined and submitted for ordinary team PR review. Designs that affect protected access, data visibility, security invariants, atomic audit or irreversible migrations require **explicit technical acceptance before they are merged or operated**, not permission before a developer may write and test a proposal.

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

1. Read AGENTS.md, confirm E17's human-reviewed merge, check the current clean branch/remote baseline, and identify the requirement/issue. **Do not return a generic "BLOCKED FOR BUSINESS IMPLEMENTATION" or "not authorized to implement" merely because an older planning issue says so.**
2. Start a dedicated branch from verified approved `main`; preserve existing work. Any admin may work across modules, coordinating affected interfaces to avoid conflicts.
3. Write and test the smallest complete assignment-aligned feature slice possible. If a dependency is undecided, propose the interface and use synthetic adapters/fixtures; do not invent actual grants, live provider rights, accepted public fields or completed audits.
4. Keep domain logic framework-independent where appropriate; align with existing D01–D16, ADRs, REST conventions and the accepted D09/D11/D13/D14/D15 invariants. Highlight exact unresolved technical contracts as **integration/review work**, not as an overall permission denial.
5. Run relevant typecheck/build/lint/format/unit/HTTP/PostgreSQL/security checks and report only results actually executed. If integration cannot be completed safely, identify the specific missing contract/test; deliver independent safe code where feasible.
6. Open a focused PR with scope, requirement/issue, design decisions, security, evidence, checks and limitations; request review by **another** qualified team member. Stop after PR creation; leave merge to a human admin.

No team member's equal GitHub Admin authority permits bypassing branch protection, merging their PR without required reviews, force pushing, claiming missing evidence as complete or expanding Qaryati's actual end-user privilege model.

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
- E16 retains its historically accurate **PROPOSED / NOT EFFECTIVE** status. An E17-covered CreateVillage **development** slice no longer needs E16 activation before code is written or tested. Member 1/2/4 contracts and shared UnitOfWork/audit semantics still require ordinary cross-owner technical review **before dependent code is merged/used**, not another permission to start.
- Backend Issues #26–#29 and Frontend Issues #31–#34 were created as planning work packages. After activation, any stale "planning-only" notice is **superseded for the development scope** by E17. Their issue bodies may be updated to point to E17 in a separate coordinated task once activation is verified. Historical wording must not override the later effective policy.
- Formal Phase 2 Exit and final M3 do not become PASS simply because code is allowed. Keep the documented actual verdicts and unresolved U01/U02/U04/U05 reviews accurate.

## 7. Accountability, code review and exceptions

All four team admins may create branches, assign themselves tasks, propose decisions, implement cross-module functionality and request PRs under equal authority. A primary module-owner label is a coordination aid, not a veto or an approval monopoly.

Review integration contracts collaboratively, especially shared transaction, authentication, audit, revision/evidence, REST and migration boundaries. Each PR author remains responsible for their own actual tests and accurate claims. Another qualified human reviews before merge; any authorized human admin may merge if all GitHub-enforced requirements are met. No agent automatically merges.

**No recurring feature authorization step.** Only work outside the assignment/backlog, or operations involving real access/rights, secrets or production deployment, requires a distinct explicit decision. This protects real users and data without blocking normal coding.

**At the recorded checkpoint, activation remains pending:** PR #50 merged without the required independent review. The proposed corrective route in Section 2.1 supplies no authority until its own independent review, explicit prospective adoption and human merge are verified. Once validly activated, historical planning-only issue wording is superseded for standing development; no recurring feature authorization is introduced.

## 8. Canonical policy and architecture references

- [Repository agent and Git workflow](../../AGENTS.md)
- [Earlier restricted setup E14](PHASE_4_SETUP_AUTHORIZATION_E14.md)
- [Earlier bounded Village Domain Core E15](PHASE_4_VIL01_DOMAIN_IMPLEMENTATION_EXCEPTION_E15.md)
- [Historical E16 CreateVillage proposal](PHASE_4_VIL01_CREATE_APPLICATION_EXCEPTION_E16.md)
- [Team responsibilities and coordination](TEAM_IMPLEMENTATION_PLAN.md)
- [Canonical D01–D16 policies](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md)
- [Component and module architecture](../architecture/COMPONENT_AND_MODULE_ARCHITECTURE.md)
