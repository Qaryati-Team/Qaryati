# ADR-003 — Authentication, Scoped Authorization and Protected Audit

- **Status: ACCEPTED — TECHNICAL DIRECTION ONLY (E13, November 8, 2026).** Owner selected trusted identity adapter, opaque bearer credentials + revocable server-side sessions, scoped default-deny access and protected atomic audit. Provisioning details, operational grants and final M3 review remain pending.
- **Originally proposed:** November 6, 2026
- **Actual owner decision:** [E13 approved technical direction](../../planning/PHASE_3_M3_OWNER_TECHNICAL_APPROVAL_E13.md) on November 8, 2026. Not Phase 2 Exit PASS or code authorization.
- **Historical authority:** [E12 limited Phase 3 design authorization](../../planning/PHASE_3_DESIGN_AUTHORIZATION.md) originally covered design documentation only; later E17-A2 policy enabled assignment-aligned implementation.
- **Internal inputs:** [D01–D16 and canonical 56-cell permission matrix](../../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md), [37 PA/56 PM acceptance specifications](../../analysis/domain/STEP_2_3_POLICY_ACCEPTANCE_CASES.md), [15-group initial field inventory](../../analysis/domain/FIELD_CLASSIFICATION_INVENTORY.md), [API design](../api/REST_API_CONTRACT.md) and [security threat model](../SECURITY_ARCHITECTURE_AND_THREAT_MODEL.md).
- **Requirements:** FR-021–026; BR-006/007/013/014; CON-005; NFR-007/011/012/013; UC-010/011/013/014/015; D09/D11/D13/D14/D15/D16.

## Current implementation checkpoint — 2026-12-04

The global `AuthenticationGuard` and opaque bearer-session validation are implemented for protected Village creation, update and candidate lookup. The protected use cases still enforce exact operation/type/object scope and atomic Audit requirements. There is no login/token-issuance or real principal/grant provisioning endpoint. Positive integration evidence uses synthetic test sessions/grants. Village list/detail remain fail-closed without an approved visibility provider. U01/U02/U04 and formal Phase 2/M3 acceptance remain unresolved. See the [runtime implementation status](../RUNTIME_IMPLEMENTATION_STATUS.md).

## 1. Mandatory Phase 2 policy (not reopened)

Qaryati exposes potentially eligible public village knowledge plus protected content writing, verification and audit operations. The Consumer is a public-read **profile**, not another role. Contributor, Verifier and Access-Control Maintainer are the three scoped responsibilities, but no login or responsibility grants authority merely from a role label.

The sole permission policy is the 14-operation × 4-profile matrix under D09:
- **R:** eligible, reviewed public record and field projection; exclude protected/unclassified and retired information.
- **W:** authenticated Contributor with exact operation, information-type and village/object scope.
- **V:** authenticated Verifier with scope and independence; deny own authored/materially modified claim even with overlapping responsibilities, assess an exact meaning/version.
- **S:** bounded delegated Maintainer execution of a separately human-approved assignment, never independent grant approval.
- **T_C:** Contributor **plus** a separately issued, independently human-approved retirement grant matched to scope; not erasure.
- **G:** actual independently approved recipient + evidence/field scope, never blanket archive access from a profile.
- **D:** denial for that profile alone. An overlapping explicitly authorized responsibility must still satisfy its own guards.
- **N:** no standalone manual conflict-resolution or external-enrichment operation; supported host operations still apply.

D14 U01 approval authority/executor/recipient evidence is **not recorded**, U02 field approval is **not recorded**, and U04 rights are **not reviewed**. This ADR supplies neither appointments nor a synthetic authorization that can operate on real data. Full Phase 2 Exit remains NOT READY/FAIL.

## 2. Recommended architectural approach (candidate)

**Recommend a replaceable trusted identity adapter plus a single application-policy decision contract, enforced inside each protected use case.**

E13-selected authentication direction for this API-centric university backend: **opaque, short-lived bearer credential backed by a server-side revocable session**, with explicitly provisioned principals, no mandatory public registration, and no automatic scope from credentials. **The technical design direction is approved; exact credential format, enrollment/issuance, protocol settings and operational token endpoint remain unapproved.**

A managed **OIDC** issuer is also suitable if the team has a reliable, approved provider; it may avoid maintaining passwords. E13 selects the opaque bearer/session direction, but the team still must decide an actual issuer/enrollment/recovery, credential verification, protocol settings, lifecycle, revocation, key rotation, timeout and safe client storage. The OpenAPI ProposedBearer scheme is a **placeholder**, not a token already implemented or issued.

Design boundaries:
1. **TrustedPrincipalResolver:** validate proof; resolve the stable trusted principal, active state and kind (human/client), never a caller-supplied actor ID.
2. **PolicyDecision:** decide exact operation/type/object or village/evidence/field scope using active effective grants and default deny; do not use global admin, role-only or tenant-only shortcuts.
3. **PublicEligibility:** positively select authorized record and field values before DB query/filter/sort/count/cursor/serialization, not after pagination.
4. **VerificationIndependence:** use historical authors and material editors of the current claim meaning, not only a last-editor field; disallow same-principal self-verification across responsibilities.
5. **ImportantChangeAudit:** append trusted actor/time/action/target/explanation in the **same transaction** as important accepted changes; failure aborts content.
6. **PrivilegedGrantAuthority:** enforce actual independent human-approved recipient, exact scope and separately delegated assignment executor for T_C and G; disabled until U01.

No public signup, password reset, separate editorial approval queue, universal grant API, mandatory frontend or new product actor is introduced.

### M3-F04 E13-selected authentication direction — implementation trust path pending

**Direction accepted in E13; concrete provisioning remains pending.** The [M3 focused contract review](../M3_CONTRACT_INTEGRITY_REFINEMENT.md) proposed opaque bearer + revocable server-side sessions, which the owner has now selected. Managed OIDC remains a documented alternative, **not** the selected implementation. Before **final detailed ADR-003/M3 security acceptance**, the owner/team must explicitly decide:

- Principal provisioning and disabling, independently of content roles; no implied public registration.
- Credential trust/issuer, access-token format, optional cookie vs bearer, issuance and validation, storage, active/expired/revoked session checks, credential lifecycle and incident handling. No credential is created by this document.
- Exact operation/type/village and evidence/field scope checks **after** trusted identity resolution, plus D14 real independently approved grants (U01 still missing).
- The compatibility update to the [OpenAPI draft](../api/openapi-proposal.json): its `ProposedBearer` declaration is a **placeholder** with no selected login endpoint, token TTL or issuer.
- Synthetic contract tests for missing/revoked token, forged actor/role headers, privilege escalation and same-principal verification prohibition, without treating synthetic principals as real authorization.

No independent human signoff, U01 appointment, U02 field approval, U04 rights or Phase 4/5 code authorization is inferred from this recommendation.

## 3. Authentication alternatives and trade-offs

| Option | Benefits | Risks / costs | Proposed disposition |
|---|---|---|---|
| **A. Short-lived opaque bearer + server-side session** | Simple API clients, server-side revoke and current active-principal checks, avoids trusted role claims in token | Session persistence and safe issuance/revocation/secret handling required; stolen bearer remains powerful until revoked/expired | **E13-selected direction; actual provisioning, TTL, revocation and credential implementation pending** |
| **B. Managed OIDC with validated access token** | Outsourced identity verification and potentially mature multifactor support | Approved provider and deployment availability needed; issuer/audience/signature/key-rotation checks and local scopes still required | **Documented alternative, not E13-selected** |
| **C. Local stateless JWT** | Easy distributed signature verification | Revocation and stale scopes, key rotation, alg/issuer/audience handling; still requires DB authorization lookup | Viable, not unconditional default |
| **D. Server-managed secure browser cookie session** | Browser workflow with revocation | Needs CSRF defenses, cookie security and a browser-client decision not mandated by the assignment | Conditional alternative |
| **E. Shared permanent API key for human operations** | Little setup | Cannot reliably attribute separate humans and enforce bounded grant scopes | Reject |

These trade-offs are qualitative, not benchmark results. **No token TTL, identity provider, encryption key, MFA requirement or password policy is selected here.** If local credentials are later chosen, apply an established password hashing design, login throttling and secure credential storage; use OWASP/NIST guidance during implementation review. If opaque bearer is selected, generate credentials using a CSPRNG, store a suitably protected token digest/server session, send over TLS in authorization headers rather than URLs, expire/revoke them, and never log raw credentials.

**Detailed review checkpoints:** [M3 contract conformance specification](../M3_DETAILED_CONTRACT_REVIEW.md) AUTH-01–07 defines future negative-test oracles. E13 technology acceptance does **not** approve an operational token issuer, default principal, token storage implementation or U01 grants.

## 4. Authentication is not authorization

Proposed request path:
1. A public R operation is evaluated for *actual U02-approved eligible content* and needs no mandatory login if fully eligible; while U02 is missing, **fail closed** for real content.
2. A protected operation first validates proof and resolves a trusted principal. Invalid/unusable proof means no protected identity and a safe 401.
3. Resolve the target and effective operation/type/object or village/evidence/field scope. Deny on missing, expired, disabled or mismatched grant; do not trust client-provided role, approval, publication, audit actor/time or verified state.
4. Evaluate D08/D16 data rules, D09 independence when relevant, D14 separation for privileged operations and D15 public eligibility for every public response.
5. For important accepted writes, persist revision/citation changes + D11 audit in **one physical DB transaction**, including rechecking commit-critical grants/versions. An audit failure rolls back content.
6. Return only the authorized response fields; safe errors must not leak protected identifiers, counts, scope, source contacts or audit payloads.

HTTP middleware/guards may reject obvious missing credentials or malformed input, but **object- and field-level checks occur in the application use case and query layer**, not solely in a decorator. All 56 PM outcomes must be checked against this contract, including negative tests.

## 5. D14 U01 privileged grant design — presently non-operational

The approved policy separates **human Grant Approval Authority** from **delegated Access-Control Maintainer execution**. No authority, executor, Security Reviewer, recipient, scope, approval reference or operational grant has been evidenced; this document **does not appoint anyone**.

A proposed future trustworthy approval contains: authorized human decision identity; intended recipient/responsibility; specific operation/type/object-village/evidence and allowed field scopes; time/effective limits and actual evidence reference. A separate execution record contains the assigned Maintainer, delegation authority and exact approved scope. A real assignment can occur only if these match and are still valid. Neither an executor nor a token-holder can self-approve, widen, reassign or inherit a retirement/audit grant.

- **T_C:** Contributor responsibility and separate retirement grant; keep needed record/source/audit history. Exceptional permanent deletion is not implied.
- **G:** a real approved recipient for exact evidence scope and permitted fields, not full protected archives; Contributor/Verifier/Maintainer titles alone are insufficient.
- **S:** executor can only perform approved assignments within delegation; no generic superuser.
- Expired/revoked grants fail closed; affected access decisions must not rely on indefinitely stale cached permissions.
- U01 must be independently completed before any operational privileged exercise or affected implementation.

A new API route for grant approval/assignment or audit inspection is **not mandated**: an authorized operational process may be chosen instead during security/API review.

## 6. D15 U02 disclosure and lifecycle design

The [15 field-group inventory](../../analysis/domain/FIELD_CLASSIFICATION_INVENTORY.md) is a **review baseline, not an approved public allowlist**. Unknown/unclassified fields, private source contacts, principal identity, internal notes, grant/delegation evidence and audit records remain non-public by default. Coordinates/locators may carry sensitive precision/rights restrictions.

Use **positive** per-field authorization and per-record eligibility, including rights context; only approved public projections can be queried by public R operations. Enforce record AND field predicates **before** public search, filter, sort, aggregate/count, pagination and serialized DTO mapping. A field appearing in an OpenAPI response schema is **not** U02 approval. A citation, incomplete observation or successful verification does not publish a field.

Retirement is a **separate lifecycle/visibility condition**, not a sensitivity value: retired content is excluded from ordinary R while necessary provenance, old revisions and audit remain protected internally. A separate protected read is never automatically authorized from general R or G.

Do not leak protected existence through search hints, sort keys, exact counts, cursor positions, different error texts or unnecessary private IDs. Public R results remain equal across the four profiles; holding extra write responsibilities is not a blanket public-disclosure grant.

## 7. D09 verification, D11 audit and protected observability

- Assessment targets exact known claim meaning/version and real scoped V authorization. Compare verifier ID against original author and **all material editors**; overlapping Contributor+Verifier roles cannot circumvent PA-17.
- When a material revision is admitted, prior verification remains associated with its old meaning; it does **not** become verification of the new revision. Require version checks on concurrent verification/edits.
- Important changes need trustworthy actor, timestamp, action, target and interpretable explanation. Content/audit/citation commit is atomic; audit is not a best-effort post-commit log.
- Restrict audit evidence separately from operational diagnostics. Normal logs omit tokens, private source contact, sensitive actor details, protected evidence and unrestricted payload snapshots.
- Retire rather than silently erase; no cascade-deletion of shared provenance and no assumed retention duration or full archive exposure.
- Review actual audit target referential design in [ADR-002 and proposed ERD](../DATABASE_ERD_AND_DATA_INTEGRITY.md), including integrity limitations of polymorphic IDs.

## 8. Security configuration, API and external provider interactions

- Require TLS for credentials, bounded request bodies and query parameters, parameterized database access and safe validation/structured errors in later implementation.
- If a **cookie** method is chosen, design CSRF protection and strict cookie settings. If bearer is chosen, design client token storage and theft/replay controls. CORS must be a reviewed allowlist, not a security/authorization substitute.
- Use stable 401 for unusable identity and scoped 403 or privacy-preserving 404 without leaking protected record existence. Do not reveal tokens, grant scope, SQL errors or private field lists in errors.
- External API responses are untrusted input; choose trusted hosts, bounded requests/redirects/timeouts and no arbitrary client-supplied URL fetches. Do not import, redistribute or publish real information before U04 rights/source review.
- The proposed [REST/OpenAPI](../api/REST_API_CONTRACT.md) security scheme is a placeholder. Update it once the actual authentication option is accepted, not while this ADR is merely proposed.

## 9. Alternatives explicitly rejected

- Global administrator bypass or role-only access as a substitute for operation/type/object grants.
- Default public exposure of any field labeled “Public candidate” in U02.
- Blind list query followed by redaction during serialization.
- A single claim-level verified boolean that survives material revision.
- Same-principal self-verification through a second client, role or token.
- Executing grant assignments without actual independent approval/delegation.
- Automatic DELETE of retired records or public audit inspection.
- Best-effort asynchronous logging instead of transactional important-change evidence.
- Trusting external-provider content or source citations as automatically licensed or published.

These are rejected **design patterns**, not claims that the unimplemented application already has these vulnerabilities.

## 10. Review / decision checklist

- [ ] Project Owner/team select the actual authentication/provisioning/session or token approach with rationale and implementation ownership.
- [ ] Approve the trusted identity and default-deny scope interfaces, including the **entire 56-cell permission matrix** and no inheritance.
- [ ] Approve D15 pre-query public projection and U02 field authority workflow; do **not** claim field-level decisions before real signoff.
- [ ] Approve D09 verification independence, version binding and D11 atomic audit/retirement boundaries.
- [ ] Decide any actual G/S operational route versus an authorized operational procedure, without inventing new mandatory admin workflows.
- [ ] Complete U01 human grant authority/executor/recipient/scope evidence before live privilege use; U04 real content rights before import.
- [ ] Review [threat model](../SECURITY_ARCHITECTURE_AND_THREAT_MODEL.md), security tests, secrets handling and incident response plan; no security tests executed yet.
- [x] Project Owner selected opaque bearer + revocable server-side sessions as E13 technical direction on November 8, 2026. Actual credential-flow details, independent human technical review and final M3 signoff remain open.
- [ ] Track U05 independent human findings and closure evidence truthfully; the owner's acceptance of the AI engineering review permits design progression but is **not** a human-independent signoff. Formal Phase 2 Exit remains **NOT READY / FAIL**.
- [ ] Keep formal Phase 2 Exit **NOT READY/FAIL** and separate implementation gate; E12 permits **design only**.

## External reference guidance (not a certification claim)

- [OWASP Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)
- [OWASP API Security Top 10 2023](https://owasp.org/API-Security/editions/2023/en/0x11-t10/)
- [NIST SP 800-63B-4 — Authentication and Authenticator Management (2025)](https://csrc.nist.gov/pubs/sp/800/63/b/4/final)
- [OWASP Session Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
