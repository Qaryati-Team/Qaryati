# SEC-02 acceptance for Issue #70

The approved baseline is [`69a2175b3a2de95a19216235e0eec631592d177e`](https://github.com/Qaryati-Team/Qaryati/commit/69a2175b3a2de95a19216235e0eec631592d177e),
the merge of #149. The [December 2 checkpoint](https://github.com/Qaryati-Team/Qaryati/issues/70#issuecomment-7346441745)
calls for isolated Population host verification. The follow-up extends the
existing reservation suite to use the real reservation, native initial Citation,
and both typed D11 Audit providers for the same known-period admission.
The complete protected-evidence composition still requires a shared Source-use
decision contract.

| Original [Issue #70](https://github.com/Qaryati-Team/Qaryati/issues/70) criterion     | Evidence                                                                                                                                                                                                                                                                                                             | Status                                                                                                            |
| ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Agree on transaction ownership, expiry, revocation, commit uncertainty and rollback   | [Identity transaction contract](IDENTITY_ACCESS.md#transaction-consistency-and-remaining-joint-decisions), [bounded POP-02 approval](https://github.com/Qaryati-Team/Qaryati/issues/71#issuecomment-7216124211), and [lifecycle ordering](https://github.com/Qaryati-Team/Qaryati/issues/71#issuecomment-7226469825) | Partial. The remaining protected-evidence Source-use handoff needs scoped agreement.                              |
| Harden protected CreateVillage                                                        | `village-http.integration.ts`, `audit.integration.ts` exercise the existing Identity, Village and typed Audit composition.                                                                                                                                                                                           | Covered                                                                                                           |
| Wire available scoped host adapters                                                   | `population-authorization.integration.ts` covers [#106](https://github.com/Qaryati-Team/Qaryati/pull/106). `population-reservation.integration.ts` composes native Citation, reservation and both Audit providers.                                                                                                   | Partial. Protected-evidence participation in that host is still pending.                                          |
| Require real Audit and fail closed on failure                                         | `audit.integration.ts`, `population-d11-audit.integration.ts`, and `population-reservation.integration.ts` exercise typed Audit and rollback.                                                                                                                                                                        | Covered for these hosts                                                                                           |
| Trace executable host evidence to PM, PA and ST                                       | [Coverage limits and traceability](IDENTITY_ACCESS.md#executable-validation-and-coverage-limits). `identity.spec.ts` and #94 cover the permission matrix at the policy layer.                                                                                                                                        | Covered for these hosts                                                                                           |
| Record provisioning and disclosure gates                                              | [Identity runtime boundaries](IDENTITY_ACCESS.md#runtime-boundaries) and the [D15/U02 disposition](https://github.com/Qaryati-Team/Qaryati/issues/27#issuecomment-7346440586)                                                                                                                                        | Covered                                                                                                           |
| Exercise security negatives                                                           | `identity.spec.ts`, `identity-http.spec.ts`, `audit.integration.ts`, `population-authorization.integration.ts`, and `population-reservation.integration.ts` cover forgery, scope, revocation, expiry and required Audit failures.                                                                                    | Covered                                                                                                           |
| Prove PostgreSQL ordering, expiry, owner closure and atomic rollback                  | `audit.integration.ts` covers owner closure and lost commit acknowledgement without replay. `population-reservation.integration.ts` covers revocation and consumption ordering and rollback with the real native Citation path.                                                                                      | Covered for these hosts                                                                                           |
| Keep one transaction and avoid independent Audit commits, provisioning and disclosure | The Audit and reservation suites verify transaction ownership and visibility. The reservation success case checks from another connection before releasing the admission.                                                                                                                                            | Covered for these hosts                                                                                           |
| Run the checks and report exact evidence                                              | See verification below. Hosted baseline evidence is recorded separately from the follow-up run.                                                                                                                                                                                                                      | Local checks passed on the test commit. Hosted checks for the follow-up and the human merge decision are pending. |
| Preserve parent #26 acceptance history                                                | Parent #26 was administratively closed with outstanding documented criteria.                                                                                                                                                                                                                                         | Covered                                                                                                           |

## PostgreSQL coverage and runtime boundaries

- **Reservation and native Citation.** [#132](https://github.com/Qaryati-Team/Qaryati/pull/132)
  covers the exact original grant, independent issuance approval and consumption
  provenance. [#141](https://github.com/Qaryati-Team/Qaryati/pull/141) persists
  the fresh, operation-specific revocation receipt and exercises rollback with
  real lifecycle Audit. The follow-up uses [#131](https://github.com/Qaryati-Team/Qaryati/pull/131)'s
  native Citation participant in the existing success, staged failure and
  concurrency cases. A single owning admission commits Observation, Citation,
  evidence head version 1, both typed Population Audit events and reservation
  consumption with its typed Audit event. The separate connection sees only
  prior issuance while admission is paused. Grant/reservation expiry, final
  Source-use rejection, caught SQL error and consumption Audit failure roll
  back all admission effects. The existing cases exercise both IAM revocation
  orderings, concurrent single consumption and the fresh-receipt SQL guard.
  Assignment approval and intended-target Source-use decisions use synthetic
  fixtures with exact bindings.
- **Protected evidence and PA-08.** [#140](https://github.com/Qaryati-Team/Qaryati/pull/140)
  proves final assessment failure rolls back staged admission effects in the
  initial-admission harness. The native Citation suite tests prepared evidence
  and receipt substitution with fixture evidence. [#135](https://github.com/Qaryati-Team/Qaryati/pull/135)
  proves the real protected-evidence provider's original decision, snapshot,
  owner and final revalidation on PostgreSQL in a separate suite. Its current
  `prepare()` obtains Source-use through `permits()`; the native Citation
  evidence seam passes the binding and planned event ID without its original
  `CitationSourceUseParticipation` handle. The
  [merged provider decision](../planning/MEMBER_3_POPULATION_PROTECTED_EVIDENCE.md#deferred-131-and-assessor-composition)
  requires reuse of the original participation. Members 1–3 need to agree on
  how the evidence provider recognizes and revalidates that exact decision in
  the owning transaction while preserving independent assessor protected-read
  rights and the established IAM → reservation → observation → evidence head
  lock order. The separate PA-08 disposition and persisted receipt checks must
  remain bound to the original evidence and candidate. The follow-up leaves
  this contract pending.
- **Knowledge.** [#145](https://github.com/Qaryati-Team/Qaryati/pull/145) and
  [#148](https://github.com/Qaryati-Team/Qaryati/pull/148) exercise bounded
  creation, the exact revision-1 current pointer and mandatory Audit.
  [#149](https://github.com/Qaryati-Team/Qaryati/pull/149) exercises bounded
  material revision through HTTP, including commit-before-success. These test
  compositions run with synthetic external decisions.
- **Operational gates.** `AppModule` registers the Village integration with
  Audit. Protected Population and Knowledge compositions and their opt-in
  migrations remain outside `AppModule` and `DATABASE_MIGRATIONS`.
  F04 credential provisioning, U01 appointments and delegation, U04 Source-use
  and protected-read rights, and U02 public classification remain pending.
  Production PA-08 also requires the authorized assessor disposition and
  durable Citation-to-evidence-version linkage. PA-07 stays outside this scope.
  Keep #70 open for the outstanding integration, with parent #26's existing
  acceptance history.

## Verification

The [#149 hosted backend run](https://github.com/Qaryati-Team/Qaryati/actions/runs/46884530157)
and [Village read run](https://github.com/Qaryati-Team/Qaryati/actions/runs/46884530133)
reported 2,149 Jest passes across 60 suites and 324 dedicated PostgreSQL passes
with zero dedicated skips. The dedicated checkout was the #149 PR head
`8bcbf983c5c0ad2914a6e67c091a770fd8dc0385`.

Local verification used test commit
`ebc9c2c0ea98c59dcc76bdf12d17c43a8f679cc2` and isolated PostgreSQL 18.7.
The existing workflow verifiers checked suite paths, required regression names,
counts, and zero dedicated failures or skips.

| Local check                                                         | Result                                                                                          |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Typecheck, build, ESLint, repository formatting, Git whitespace     | Passed                                                                                          |
| Full Jest, including security regressions                           | 2,149/2,149 passed across 60 suites                                                             |
| Dedicated SEC-02 PostgreSQL                                         | 215/215 passed across nine suites, including 27 native Citation and 20 protected-evidence cases |
| Population reservation PostgreSQL                                   | 58/58 passed                                                                                    |
| Initial Population admission PostgreSQL                             | 16/16 passed                                                                                    |
| Village Read, Knowledge Read HTTP, Knowledge Create HTTP PostgreSQL | 7/7, 13/13, 15/15 passed                                                                        |
| Dedicated PostgreSQL total                                          | 324/324 passed with zero failures or skips                                                      |
| Selected general PostgreSQL security suites                         | 44/44 passed across Identity, Village Audit and Population D11 Audit, with zero skips           |

The first focused run failed six cases because the fixture compared the trusted
handle returned by initial authentication to the fresh handle returned by principal
resolution. The corrected fixture checks the authenticated actor on entry and
retains the original handle for rechecks. Preliminary suite runs also hit
loopback and process-spawn sandbox limits or a missing inherited schema opt-in
in the local CI runner. The counts above are from the corrected runs.
