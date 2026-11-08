# Phase 3.6 — External API Integration and Reliability Design

- **Status: PROPOSED.** No provider, license, data import or production connection is approved or implemented.
- **E13 (November 8, 2026):** Owner **approved deferring provider selection M3-D08** until rights/terms and useful host review. This does **NOT** approve U04 rights, a rights deferral, actual provider access or public content. [E13 record](../planning/PHASE_3_M3_OWNER_TECHNICAL_APPROVAL_E13.md).
- **Date:** November 6, 2026
- **Authority:** [E12 design-only authorization](../planning/PHASE_3_DESIGN_AUTHORIZATION.md); [Phase 2 Exit](../analysis/PHASE_2_EXIT_REVIEW.md) remains NOT READY / FAIL.
- **Requirements:** FR-020, UC-009, CON-007; NFR-001–005; D01/D04/D07/D09/D10/D15/D16 and U04 source/rights gate.
- **Related:** [Component architecture](COMPONENT_AND_MODULE_ARCHITECTURE.md), [REST API design](api/REST_API_CONTRACT.md), [security threat model](SECURITY_ARCHITECTURE_AND_THREAT_MODEL.md), [verification plan](VERIFICATION_AND_PERFORMANCE_PLAN.md).

## 1. Goal and bounded integration choice

The assignment requires **at least one actual external API integration that improves village information**; it does **not** require a specific geocoder, maps UI, an extra external API endpoint or automatic publication. The team must ultimately demonstrate a useful provider result, fail-safe handling, provider substitution and compliant use.

**Recommended candidate host:** a village/geography information-enrichment **candidate lookup** invoked from an existing guarded host operation (UC-009), returning normalized place context such as a possible geographic reference. The returned suggestion must be matched against the stable internal Village identity, must never silently merge villages with the same name and must never manufacture coordinates or administrative affiliation (D01/D07). Provider data are **untrusted suggestions**, not admitted facts or verified content.

This proposal evaluates providers only; whether the required integration is read enrichment or a contributor-scoped maintenance host remains an open design decision. No standalone enrichment CRUD or automatic import is introduced.

## 2. Provider alternatives — no selection yet

| Provider candidate | Potential village-information benefit | Policy/engineering concern | Decision |
|---|---|---|---|
| **OpenStreetMap Nominatim public instance** | Contextual place lookup/geocoding candidate | Public server's documented rate cap, identifiable User-Agent/Referer, attribution, caching restrictions and no bulk usage; geocoding identity can be ambiguous and reuse rights must be checked | **Evaluate only**, not production-approved |
| **Wikidata knowledge/query APIs** | Possible village identifiers and multilingual/place descriptions | Coverage and claim quality are uneven; query/API policies, provenance, licensing and object matching require explicit review | Alternative for structured knowledge; not selected |
| **Approved institutional/geospatial provider** | Potential region-specific coordinates or historical references | Provider agreement, API keys, licensing, quotas, data quality and continuation risk unknown | Conditional alternative |
| **No external integration** | Simplest runtime boundary | Does **not** meet FR-020/CON-007 | Rejected as final outcome; acceptable as a temporary synthetic design state only |

For Nominatim's **OSMF-operated public service specifically**, the official policy currently describes an absolute maximum of one request/second, distinct identification and attribution requirements. **Do not generalize these terms to self-hosted or other commercial Nominatim installations.** They must be rechecked at the date of actual use. See [official usage policy](https://operations.osmfoundation.org/policies/nominatim/). This document does not accept source or data redistribution rights on behalf of U04.

## 3. Logical provider boundary and data contracts

```mermaid
flowchart LR
    Host["Authorized Qaryati host use case"]
    Lookup["ExternalVillageContextPort"]
    Adapter["Provider adapter / normalization"]
    Remote["Selected provider (future)"]
    Rules["D01/D07 matching + D15/U04 gate"]
    Domain["Local admitted village/knowledge state"]
    Host --> Lookup
    Lookup --> Adapter
    Adapter -->|HTTPS bounded request| Remote
    Remote -->|Untrusted response| Adapter
    Adapter -->|Normalized candidate| Rules
    Rules -->|Only after valid host authorization and rights| Domain
```

Proposed application-facing port (contract only, not executable source code):

- Input: stable internal village reference, approved non-sensitive lookup context and optional candidate query; a client cannot provide an arbitrary outbound URL or grant identity. Do **not** transmit private source contacts, protected audit evidence, internal grants or unclassified fields.
- Output success: one or more `CandidatePlaceContext` values with external provider identity, provider-specific reference, candidate name, applicable location/context **if present**, retrieved-at time, provenance pointer, uncertainty and explicitly stated permitted-use status (**unknown** until U04 review).
- Output failure: `ProviderUnavailable`, `Timeout`, `RateLimited`, `InvalidResponse`, `NoMatch`, `AmbiguousMatch` or `RightsUncleared`, each preserving a safe structured reason for the host operation.
- Candidate normalization **does not** imply internal Village merge, verification, public eligibility, rights to import/publish or content mutation.
- Provider-specific DTOs/HTTP status handling remain inside the adapter, never exposed as core domain entities.

## 4. Failure policy and resilience decisions

| Failure/condition | Proposed behavior | Test evidence required later |
|---|---|---|
| Timeout, DNS/connection failure | Bounded connect/read/overall timeout, typed failure to host, no backend crash | Inject timeout/unavailable provider; verify application stays responsive |
| Provider HTTP 429 | Respect provider rules and any valid Retry-After; pause/defer rather than exceed quota | Fake 429 and concurrency load; verify outbound rate and no retry storm |
| Provider HTTP 5xx | Optional **bounded retry** for safe idempotent reads only, with backoff/jitter and budget; fail after limit | Controlled repeated 503; verify bounded request count |
| Provider HTTP 4xx other than 429 | Do not blindly retry; surface safe typed failure and validate request/permission | Fake 4xx and malformed query |
| Empty/ambiguous result | Return no candidate/ambiguity; ask for existing village context, never auto-merge | Two villages sharing a name; provider ambiguity |
| Invalid JSON/schema/oversized response | Validate and reject, enforce byte/field limits and safe content encoding | Malformed JSON, nested oversized object and unexpected types |
| Redirect to private/internal address or arbitrary host | Reject; fixed allowlisted provider origins and bounded redirect policy to limit SSRF | Fake redirect to loopback/private network |
| Provider has unclear rights/source provenance | No real admission/redistribution/public release; keep design synthetic until U04 | Attempt real import under unresolved U04 fails closed |
| External provider is slow during a database write | Resolve candidate **outside** the transactional write; no DB locks while waiting | Instrument transaction duration and provider timeout |

**Retry choice is not final:** default recommendation is **no retry for mutations** and bounded retries for clearly safe, quota-compliant idempotent lookup failures. The exact retry count/delay/timeout must follow the selected provider contract and be decided/tested, not guessed here. If retries are not suitable for a provider, document a deliberate no-retry path.

## 5. Provider rate policy and caching/no-caching decision

A mandatory NFR-004 **caching decision** is required, but a cache is **not automatically mandatory**. Candidate design:
- Cache only **approved, non-sensitive** normalized external lookup context when provider terms allow caching. Key by provider, normalized query/context, locale/precision and effective rights/eligibility scope; choose TTL per freshness/correctness requirements **after** actual provider selection.
- Do not cache passwords, token/session proof, grants, audit evidence, private source contacts or unreviewed source payloads in a shared public cache.
- Avoid negative caching of transient 429/5xx beyond approved backoff policy; distinguish true `NoMatch` from outage.
- On provider change, source-rights status change or approved village context change, invalidate affected cached context. Never hide provider provenance/uncertainty.
- Use **no persistent/shared cache** initially if integration usage is small and provider policy/data freshness make caching unsuitable, with documented rationale; this is still an NFR-004 decision.

For Nominatim public instance, do not implement high-volume/bulk requests or use a shared public instance as a stress-test target. Exercise heavy failure and performance scenarios against a controlled **local stub**, never a real third-party service.

## 6. Privacy, provenance and trust

- Use HTTPS and secure provider credential handling; no API keys in Git, logs, query parameters or public schemas if the provider prohibits them. Review provider authentication and URL construction per adapter.
- D10/D04: preserve source identity, locator/context and uncertainty for any evidence that may later be admitted. A provider name alone is not sufficient evidence; a provider response does not prove historical truth.
- D15: field eligibility must be approved by an authorized human, and sensitive location precision/source contacts must not leak via public projection or outbound enrichment query.
- D16: important new/material historical assertions require adequate lawful origin evidence **separately** from provider suggestions. D08 population exceptions are unchanged.
- U04: actual source-rights review or correctly bounded human-approved deferral **still missing**. No live import, redistribution or public publishing; do not imply that a retrieved coordinate has an approved license.
- U01: any protected host operation requires independently granted appropriate W scope before real execution.

## 7. Integration test and demonstration contract (future)

| Case | Expected future observation |
|---|---|
| INT-01 valid stubbed lookup | Candidate maps to stable Village identity context with traceable provider reference; no auto-verified/admitted data |
| INT-02 same-name village candidates | Ambiguous matches remain separate; matching requires contextual disambiguation |
| INT-03 timeout and connection failure | Host returns controlled error/fallback; backend remains running |
| INT-04 429 and 5xx | Quota-aware bounded retry/no-retry policy followed, no burst or provider overload |
| INT-05 invalid/oversized response and redirect | Rejected safely without SSRF or unsafe domain write |
| INT-06 provider schema change | Adapter boundary contains incompatibility; domain unaffected |
| INT-07 stale cache and rights revocation | No stale rights-unauthorized result; chosen invalidation policy works |
| INT-08 source/rights and scope denial | No live import, publish or unauthorized W from unapproved data |

All cases are **NOT EXECUTED — SPECIFICATION ONLY**. Use deterministic fake provider responses and synthetic village data before ever exercising an approved external provider. Record provider policy snapshot, attribution and actual measured integration benefit for CON-007 once implemented.

## 8. Decisions to obtain before implementation

- [ ] Team/owner selects one provider and a genuine village-information benefit, plus the specific host and actor (read-only or protected maintenance).
- [ ] U04 owner/steward and rights reviewer approve source provenance, allowed reuse, attribution and provider terms or a genuinely documented bounded deferral; no automatic real import.
- [ ] Agree exact provider hosts, rate limits, transport authentication, timeout, redirects, retry/no-retry and caching/no-caching decisions.
- [ ] Review identity match ambiguity and public-field rights/precision under D01/D07/D15/U02.
- [ ] Approve adapter/candidate contracts and how successful information is actually used through normal admission and audit controls.
- [ ] Confirm synthetic test double and eventual reproducible integration evidence. **No live provider call was executed by this document.**
- [ ] Confirm formal Phase 2 Exit and distinct implementation authorization gates; E12 is **design-only**.

## References

- [Qaryati requirements](../requirements/FUNCTIONAL_REQUIREMENTS.md), [NFRs](../requirements/NON_FUNCTIONAL_REQUIREMENTS.md), [constraints](../requirements/CONSTRAINTS.md)
- [D01–D16 adopted policies](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md)
- [OSMF Nominatim Usage Policy](https://operations.osmfoundation.org/policies/nominatim/)
- [k6 testing strategy](VERIFICATION_AND_PERFORMANCE_PLAN.md)
