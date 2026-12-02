# INT-01 live Nominatim integration evidence

The bounded INT-01 course evidence is **ACCEPTED WITH EXPLICIT LIMITATION**. The single approved lookup on November 30, 2026 demonstrated live connectivity and successful empty-result handling for FR-020 / UC-009 / CON-007. It returned no geographic match or coordinates. [Project Lead decision] · [Issue #27] · [Live evidence checkpoint]

## Authorization and test scope

[PR #139] merged the bounded lookup described in the [external API integration design]. The [Project Lead's approval] covered one user-triggered lookup of `Burqah, Nablus` for internal course evidence, under the [Nominatim usage policy]. The operator used one local Qaryati instance with the provider temporarily enabled, an isolated disposable PostgreSQL database, and an authenticated test-only Contributor session with scoped Village creation W. The retained invocation recorded one outbound request and no retry. The temporary services were removed after the trial.

| Item                  | Recorded value                                              |
| --------------------- | ----------------------------------------------------------- |
| Tested commit         | [`e16266b6b720fc1bd42ddbcbe07a7301eb97ccb8`][Tested commit] |
| Trial start           | 2026-11-30 20:00:05 Gaza time (UTC+02:00)                   |
| Qaryati endpoint      | `POST /api/v1/villages/candidate-lookup`                    |
| Request body          | `{"query":"Burqah, Nablus","publicPlaceOnly":true}`         |
| Qaryati HTTP status   | `200`                                                       |
| Nominatim HTTP status | `200`                                                       |
| End-to-end latency    | **494 ms**                                                  |
| Cache-Control         | `no-store`                                                  |

Sanitized Qaryati response, with attribution to [© OpenStreetMap contributors] via Nominatim.

```json
{
  "provider": "openstreetmap-nominatim",
  "verification": "unverified",
  "attribution": {
    "text": "© OpenStreetMap contributors",
    "url": "https://www.openstreetmap.org/copyright"
  },
  "candidates": []
}
```

The empty list is a valid successful response under the endpoint contract. The lookup returned zero candidates, so there were no coordinates or OpenStreetMap object references to evaluate against a Village identity.

## Database row counts

All eight Village and Audit tables checked had zero rows before and after the live lookup.

| Table                                | Before | After |
| ------------------------------------ | -----: | ----: |
| `change_audit_event`                 |      0 |     0 |
| `village`                            |      0 |     0 |
| `village_administrative_affiliation` |      0 |     0 |
| `village_geographic_proximity`       |      0 |     0 |
| `village_geographic_proximity_place` |      0 |     0 |
| `village_identity_fact`              |      0 |     0 |
| `village_name`                       |      0 |     0 |
| `village_name_role`                  |      0 |     0 |

## Evidence reviewed

The live results above were cross-checked against the retained local command output, including the provider HTTP status and before/after counts, and the operator's [live evidence checkpoint]. The run was a single historical observation. The earlier local rehearsal at the same tested commit applied seven migrations and recorded readiness `200`, missing session `401`, missing Village creation W `403`, and disabled provider `503` in 55 ms. All 34 focused regression tests passed in that rehearsal.

The single-request approval was used for this trial. Production activation, import, public disclosure and U04 rights remain outside its scope. [Project Lead's approval]

[Issue #27]: https://github.com/Qaryati-Team/Qaryati/issues/27
[Live evidence checkpoint]: https://github.com/Qaryati-Team/Qaryati/issues/27#issuecomment-7342842085
[PR #139]: https://github.com/Qaryati-Team/Qaryati/pull/139
[external API integration design]: EXTERNAL_API_INTEGRATION_DESIGN.md
[Project Lead's approval]: https://github.com/Qaryati-Team/Qaryati/issues/27#issuecomment-7286913331
[Project Lead decision]: https://github.com/Qaryati-Team/Qaryati/issues/27#issuecomment-7343016461
[Nominatim usage policy]: https://operations.osmfoundation.org/policies/nominatim/
[Tested commit]: https://github.com/Qaryati-Team/Qaryati/commit/e16266b6b720fc1bd42ddbcbe07a7301eb97ccb8
[© OpenStreetMap contributors]: https://www.openstreetmap.org/copyright
