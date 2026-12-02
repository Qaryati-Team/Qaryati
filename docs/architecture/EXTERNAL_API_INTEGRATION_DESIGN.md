# Phase 3.6 — External API Integration and Reliability Design

- **Provider selected for the bounded lookup:** OpenStreetMap Nominatim Public API. Live access is opt-in.
- **Requirements:** FR-020, UC-009, CON-007, NFR-004 and Issue #27.
- **Authority:** E13 deferred selection until the team chose a useful host and reviewed the provider's policy. The selected lookup is for unverified, temporary suggestions. Production import, redistribution and public eligibility still require their own decisions. [E13 record] · [Issue #27]

## 1. Village candidate lookup

An authenticated contributor can explicitly submit the name of a public settlement, optionally with a public regional qualifier. The result can help the contributor distinguish same-name places and review possible coordinates. Keep competing matches separate. Existing Village creation, identity, verification and publication workflows remain separate.

`POST /api/v1/villages/candidate-lookup` accepts JSON containing `query` and `publicPlaceOnly: true`. The latter confirms the user has submitted only public place names. The server accepts 2–120 characters after normalization and rejects contact details, street numbers, supplied provider URLs, and additional fields. Clients must prevent submission of personal names or confidential text. The server cannot establish the sensitivity of arbitrary names, so this host is limited to deliberate public-place searches by authorized contributors. Avoid putting lookup request bodies in application or proxy logs.

Use the existing opaque bearer session and exact Village creation W authority. The short authorization unit of work finishes its final policy checks before any cache access or external HTTP call. The lookup never writes a Village, coordinates, Population, a Citation or a business Audit event. No external request includes a session, principal, internal Village ID, authorization or Audit information.

A successful response contains the provider identity, `verification: "unverified"`, attribution and up to five candidates. Each candidate has a display name and stable OpenStreetMap object reference, with latitude and longitude when supplied. An empty search result is a successful empty candidate list. Responses use `Cache-Control: no-store`.

| Status | Meaning                                                                    |
| ------ | -------------------------------------------------------------------------- |
| 200    | Candidate list, possibly empty                                             |
| 400    | Invalid or unconfirmed public-place input                                  |
| 401    | Missing or invalid authentication                                          |
| 403    | Missing or denied scoped Village creation authority                        |
| 429    | Local throttle or provider rate limit                                      |
| 503    | Integration disabled, authority cannot be revalidated, or provider failure |

## 2. Provider, rate and caching

Set `VILLAGE_NOMINATIM_ENABLED=true` to opt in for a deployment that has reviewed and can satisfy the [official Nominatim usage policy]. Set server-side `VILLAGE_NOMINATIM_BASE_URL` to switch to a compatible HTTPS provider without a code change. The default base is `https://nominatim.openstreetmap.org`. Use one enabled application instance for the public service. Multiple instances require one shared rate gate or an alternative provider before activation, since the public limit covers combined application traffic.

The singleton adapter sends an identifying Qaryati User-Agent, requests settlement matches, and permits at most one outbound start per second and one in-flight request. It rejects redirects, does not retry, and respects a valid provider `Retry-After` on 429. Outbound timeout is three seconds. The response parser enforces a 64 KiB limit and validates the result count, coordinates and external references before returning normalized suggestions.

A bounded process-memory cache keeps up to 128 normalized successful lookups, including empty results, for ten minutes. It holds no raw provider payloads, session material or authorization results. Failed requests are never cached. The feature uses no persistent or shared cache.

Use the public service only for moderate, user-triggered lookups. The host provides no autocomplete, bulk, systematic or background requests. Clients must render the response attribution before showing results, **© OpenStreetMap contributors**, linking to [OpenStreetMap copyright]. Automated tests and performance checks use mocks or local stubs.

## 3. Trust, rights and acceptance

Provider coordinates and labels are suggestions. The lookup never persists a result, links it to an internal Village, merges records, verifies it or publishes it via a public route. D15/U02 and U04 still govern any future reuse, import, redistribution or public projection. U01 still governs operational grants. The opt-in setting supplies no credential, grant or data-use clearance.

Use focused tests for input and rights denial, empty and ambiguous results, limits, attribution, caching, redirects, provider failures and read-only behavior. The tests use synthetic input and make no public Nominatim calls.

The [INT-01 live integration evidence] records the approved single-request demonstration on November 30, 2026. Qaryati and Nominatim returned HTTP `200` in 494 ms end to end, with an empty candidate list and OpenStreetMap attribution. The trial demonstrated live connectivity and successful empty-result handling. It returned no geographic match or coordinates. The bounded course evidence is **ACCEPTED WITH EXPLICIT LIMITATION**. [Project Lead decision]

[E13 record]: ../planning/PHASE_3_M3_OWNER_TECHNICAL_APPROVAL_E13.md
[Issue #27]: https://github.com/Qaryati-Team/Qaryati/issues/27
[official Nominatim usage policy]: https://operations.osmfoundation.org/policies/nominatim/
[OpenStreetMap copyright]: https://www.openstreetmap.org/copyright
[INT-01 live integration evidence]: INT01_LIVE_INTEGRATION_EVIDENCE.md
[Project Lead decision]: https://github.com/Qaryati-Team/Qaryati/issues/27#issuecomment-7343016461
