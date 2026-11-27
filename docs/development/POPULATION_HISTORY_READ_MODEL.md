# Internal Population history read model

These framework-independent queries read the initial Population observations
stored for a stable Village. They are an internal application foundation for
Issue #27.

## Query contracts

| Handler                                                             | Result                                                                                                                                     |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `ListPopulationHistoryHandler.execute(villageId)`                   | `found` with an ordered `observations` array, including an empty array for an existing Village. `village-not-found` for an absent Village. |
| `GetPopulationObservationHandler.execute(villageId, observationId)` | `found` with one `observation` when both IDs match. `observation-not-found` covers an absent observation or a Village mismatch.            |

The handlers validate IDs through the existing Domain Core before accessing the
repository. Invalid input returns `invalid-village-id` or
`invalid-observation-id`. A database or row-mapping failure returns
`repository-failure` without exposing the underlying exception. Results and
their nested values are immutable. The read repository port is separate from
the admission and write repository interfaces.

## Read-model fields

| Field                        | Meaning                                                                                                                                |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `observationId`, `villageId` | Stable stored identifiers.                                                                                                             |
| `populationCount`            | Exact nonnegative decimal integer string, including zero.                                                                              |
| `referencePeriod`            | Original known calendar value with year, month or day precision, or explicit unknown state.                                            |
| `definition`, `coverage`     | Exact supplied text when present.                                                                                                      |
| `incompletenessReasons`      | `unknown-source` for a known period with unknown source, `unknown-reference-period` for an admitted unknown period, or an empty array. |
| `recordedAt`                 | Server recording timestamp in UTC with PostgreSQL microsecond precision. It is independent of the reference period.                    |

The projection excludes source references, citation context, contextual
evidence, raw source records, private metadata, audit payloads, authorization
metadata and creator or principal information. The adapter uses only the
stored source state to derive the D08 reasons. Traceability establishes neither
verification nor publication eligibility. The existing database and admission
rules enforce the evidence requirement for an unknown reference period.

## PostgreSQL behavior

The TypeORM adapter uses parameterized reads and an explicit column allowlist
over the existing schema. A collection statement left-joins `village` to
`population_observation` to determine Village existence and history from the
same statement. Detail uses both IDs in its predicate. The adapter casts
`population_count` to text in SQL and validates projected values with domain
constructors. It orders collections by `recorded_at ASC, id ASC`. This is
recording order. Every stored row remains independent, including conflicting
and corroborating rows for the same reference period under D03.

The queries make no schema or data changes. Existing append-only protection and
D08 admission rules govern stored observations.

## Validation

- Focused Jest query suite. 16 passed.
- PostgreSQL 18.7 persistence suite. 25 passed, including three new query
  cases using the existing dedicated database and ownership-checked schemas.
- Full Jest. 1,726 tests passed across 44 suites.
- Typecheck, lint, build, format and Git whitespace checks passed.

## Integration limits

The read model has no HTTP routes, NestJS registration, pagination, filtering,
revision or additional-evidence workflow. It provides no public projection or
access policy. Exposure through a future API requires reviewed access and
visibility rules, U02 field-level classification under D15 and applicable
source-rights decisions under U04. Verification or citation disclosure needs
the respective approved contracts and authority.
