# SEC-02 acceptance for Issue #70

The approved baseline for the combined PostgreSQL verification is
[`889ec7f515265e56663d90d8d0aebe1f32fcda12`](https://github.com/Qaryati-Team/Qaryati/commit/889ec7f515265e56663d90d8d0aebe1f32fcda12).
This baseline includes guarded Knowledge Citation HTTP [#159](https://github.com/Qaryati-Team/Qaryati/pull/159),
Controlled Retirement regressions [#160](https://github.com/Qaryati-Team/Qaryati/pull/160),
Population projection semantics [#162](https://github.com/Qaryati-Team/Qaryati/pull/162),
Population History authentication [#164](https://github.com/Qaryati-Team/Qaryati/pull/164),
Knowledge detail projection privacy [#165](https://github.com/Qaryati-Team/Qaryati/pull/165),
initial Population revision persistence [#166](https://github.com/Qaryati-Team/Qaryati/pull/166),
native composed reservation verification [#167](https://github.com/Qaryati-Team/Qaryati/pull/167),
Population successor persistence [#168](https://github.com/Qaryati-Team/Qaryati/pull/168)
and Controlled Retirement D11 provenance rollback [#169](https://github.com/Qaryati-Team/Qaryati/pull/169).
It includes the [#154 Source-use handoff merge](https://github.com/Qaryati-Team/Qaryati/pull/154)
at `9591196c1643a33a56a264bdf3013ee6a66fa826`.
The [Project Lead's Issue #70 decision](https://github.com/Qaryati-Team/Qaryati/issues/70#issuecomment-7354850764)
authorizes Member 1's synthetic-only verification and assigns the independent
persisted Audit and receipt integrity review to Member 4.

| Original [Issue #70](https://github.com/Qaryati-Team/Qaryati/issues/70) criterion     | Evidence                                                                                                                                                                                                                                                                                                             | Status                                                                                                            |
| ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Agree on transaction ownership, expiry, revocation, commit uncertainty and rollback   | [Identity transaction contract](IDENTITY_ACCESS.md#transaction-consistency-and-remaining-joint-decisions), [bounded POP-02 approval](https://github.com/Qaryati-Team/Qaryati/issues/71#issuecomment-7216124211), and [lifecycle ordering](https://github.com/Qaryati-Team/Qaryati/issues/71#issuecomment-7226469825) | The combined case exercises the approved handoff and original decision expiry and revocation.                              |
| Harden protected CreateVillage                                                        | `village-http.integration.ts`, `audit.integration.ts` exercise the existing Identity, Village and typed Audit composition.                                                                                                                                                                                           | Covered                                                                                                           |
| Wire available scoped host adapters                                                   | `population-authorization.integration.ts` covers [#106](https://github.com/Qaryati-Team/Qaryati/pull/106). `population-reservation.integration.ts` composes native Citation, reservation, protected evidence, PA-08 and both Audit providers.                                                                                                   | Verified for the isolated combined host; Member 4 independent review [APPROVED on final head](https://github.com/Qaryati-Team/Qaryati/pull/158#pullrequestreview-6176843132).                                          |
| Require real Audit and fail closed on failure                                         | `audit.integration.ts`, `population-d11-audit.integration.ts`, and `population-reservation.integration.ts` exercise typed Audit and rollback.                                                                                                                                                                        | Covered for these hosts                                                                                           |
| Trace executable host evidence to PM, PA and ST                                       | [Coverage limits and traceability](IDENTITY_ACCESS.md#executable-validation-and-coverage-limits). `identity.spec.ts` and #94 cover the permission matrix at the policy layer.                                                                                                                                        | Covered for these hosts                                                                                           |
| Record provisioning and disclosure gates                                              | [Identity runtime boundaries](IDENTITY_ACCESS.md#runtime-boundaries) and the [D15/U02 disposition](https://github.com/Qaryati-Team/Qaryati/issues/27#issuecomment-7346440586)                                                                                                                                        | Covered                                                                                                           |
| Exercise security negatives                                                           | `identity.spec.ts`, `identity-http.spec.ts`, `audit.integration.ts`, `population-authorization.integration.ts`, and `population-reservation.integration.ts` cover forgery, scope, revocation, expiry and required Audit failures.                                                                                    | Covered                                                                                                           |
| Prove PostgreSQL ordering, expiry, owner closure and atomic rollback                  | `audit.integration.ts` covers owner closure and lost commit acknowledgement without replay. `population-reservation.integration.ts` covers revocation and consumption ordering and rollback with the real native Citation and protected-evidence path.                                                                                      | Covered for these hosts                                                                                           |
| Keep one transaction and avoid independent Audit commits, provisioning and disclosure | The Audit and reservation suites verify transaction ownership and visibility. The reservation success case checks from another connection before releasing the admission.                                                                                                                                            | Covered for these hosts                                                                                           |
| Run the checks and report exact evidence                                              | See verification below and the hosted results in the PR description.                                                                                                                                                                                                                                                 | Local and hosted evidence below; Member 4 independent review completed on the integrated head. |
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
- **Population Revision 1 and current head.** The reservation DataSource uses
  `PopulationInitialRevision1800000000000` through its opt-in test migrations.
  The native success case preserves a count above the safe JavaScript integer
  range, the exact day `2024-02-29` and the original `recorded_at`. The combined
  snapshot checks the admitted Observation, immutable Revision 1 and the
  `population_revision_head` row for the same ObservationId and revision number.
  It compares the exact count and unknown-period fields, and compares
  `recorded_at` in PostgreSQL at microsecond precision.
- **Protected evidence and PA-08.** [#154](https://github.com/Qaryati-Team/Qaryati/pull/154)
  connects native initial Citation from [#131](https://github.com/Qaryati-Team/Qaryati/pull/131)
  to the protected-evidence provider from [#135](https://github.com/Qaryati-Team/Qaryati/pull/135).
  The new reservation-suite cases run the real Identity, reservation, protected evidence,
  Citation persistence and typed D11 participants under one
  `IdentityUnitOfWork`. The PA-08 case uses a traceable, unknown-period
  candidate and a synthetic independent human disposition through the existing
  assessment port. Its final receipt check joins the actual staged Citation
  event, evidence head and Observation to verify actor, Source, Village and
  Observation binding, planned event identity and evidence version 1.
  - One original Source-use evaluation binds the principal, actor, Source,
    Village, Observation, `InitialPopulationBinding` and planned event. The
    protected-evidence provider recognizes the original opaque handoff and
    adds only its own final check. The test traces PostgreSQL backend and
    transaction identity and the IAM → reservation → observation → evidence
    head order, including the original decision's final revalidation.
  - Denial of protected-read rights and assessor disposition are independent.
    The suite exercises original expiry on the PostgreSQL clock, revocation
    during retrieval and before final authorization, copied, forged, foreign
    and substituted handoffs, and invocation from a second physical owner.
    It also verifies changed candidates and evidence versions, invalid
    assessment or receipt bindings, mandatory Audit failure and a caught
    required provider failure.
  - An independent connection sees only prior issuance and assignment while
    admission is staged. Every rejection compares durable state with the
    pre-admission snapshot, including Observation, Revision 1, the revision
    head, Citation and its stored receipt fields, the Citation evidence head,
    typed D11 events and reservation consumption. Staged-write cases check
    both actual revision rows on the owning connection before showing their
    absence after rollback. This includes a required Audit failure and a
    required protected-evidence failure caught inside the owning transaction.
    The original grant and the committed issuance and assignment Audit rows
    remain intact.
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
  Member 4's independent persisted Audit and receipt integrity review is
  [COMPLETE for the bounded synthetic combined test composition](https://github.com/Qaryati-Team/Qaryati/pull/158#pullrequestreview-6176843132).
  This does not remove the operational authorization, real-source or runtime
  blockers. Keep Issue #70 open and preserve parent #26's acceptance history.
  The final [Population course disposition](https://github.com/Qaryati-Team/Qaryati/issues/27#issuecomment-7375406543)
  keeps real-data U02/D15 unapproved and U04 restricted to internal research.
  The final [Knowledge course disposition](https://github.com/Qaryati-Team/Qaryati/issues/28#issuecomment-7375408121)
  keeps operational authority and runtime composition blocked.

## Combined local verification

The combined tests originated in `32ddc5a31a6d78df0908ab5584c3bb464d42a2b3`.
The branch reconciled #167 in `a3e454d726ded0d6ed403e1c730c8e40dedb1335` and
incorporated #168. Local verification used `6e7201e01f43369a3d414de535fd343d8398a1c8`,
which brings the #169 baseline into the existing branch and retains the previous
PR head `61ed7bca7a68eefc89ca37e2e78acc1eb13a77b4` as its first parent.
The CI gate retains all 76 reservation cases, the 18 named combined regressions,
and the required Knowledge Citation HTTP regressions. The general PostgreSQL
run includes #169's four Controlled Retirement rollback cases for mismatched
D11 actor, reason, Village and meaning revision.
PostgreSQL 18.7 ran in a disposable container with a private loopback network,
no published ports, and temporary database storage. The CI database and role
checks ran before the suites. The dedicated CI report verifiers checked
suite paths, exact counts, required regression names and zero skips.

Typecheck, build, ESLint, repository formatting and Git whitespace checks passed.

| Local test group | Executed | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: | ---: |
| Full Jest (64 suites) | 2,254 | 2,254 | 0 | 0 |
| Population History collection HTTP (included in full Jest) | 44 | 44 | 0 | 0 |
| Population History query and projection (included in full Jest) | 22 | 22 | 0 | 0 |
| Knowledge Read HTTP and projection privacy (included in full Jest) | 26 | 26 | 0 | 0 |
| Dedicated SEC-02 PostgreSQL (ten suites) | 231 | 231 | 0 | 0 |
| Knowledge Citation HTTP from PR #159 (included in the 231 above) | 16 | 16 | 0 | 0 |
| Native initial Citation (included in the 231 above) | 27 | 27 | 0 | 0 |
| Protected evidence (included in the 231 above) | 20 | 20 | 0 | 0 |
| Full Population reservation PostgreSQL | 76 | 76 | 0 | 0 |
| Combined regressions (included in the 76 above) | 18 | 18 | 0 | 0 |
| Initial Population admission PostgreSQL | 16 | 16 | 0 | 0 |
| Knowledge Read HTTP PostgreSQL | 13 | 13 | 0 | 0 |
| Knowledge Create HTTP PostgreSQL | 15 | 15 | 0 | 0 |
| Village Read PostgreSQL | 8 | 8 | 0 | 0 |
| **Dedicated PostgreSQL total (15 suites)** | **359** | **359** | **0** | **0** |
| General PostgreSQL (15 enabled suites out of 36) | 278 | 278 | 0 | 436 |
| Population persistence and projection (included in general PostgreSQL) | 31 | 31 | 0 | 0 |
| Controlled Retirement persistence, including all four #169 cases (included in general PostgreSQL) | 32 | 32 | 0 | 0 |
| Identity, Village Audit and Population D11 (included in general PostgreSQL) | 44 | 44 | 0 | 0 |
| Additional opt-in Citation and Knowledge PostgreSQL (seven suites) | 111 | 111 | 0 | 0 |

The backend dedicated job accounts for 351 passes, and the separate Village
Read job accounts for the other eight. The general run follows the standard
CI opt-ins. Its 436 skips each ran in a dedicated or additional opt-in run.
Matching test paths and names across runs verified that all 714 distinct
PostgreSQL cases passed at least once across all 36 suites.

[PR #158](https://github.com/Qaryati-Team/Qaryati/pull/158) is **MERGED** after
current-base hosted verification and Member 4's [independent APPROVED review](https://github.com/Qaryati-Team/Qaryati/pull/158#pullrequestreview-6176843132)
on exact head `1dd30bee604dfa7afc6e9a5404a0f487ab744e6b` against
approved baseline `889ec7f515265e56663d90d8d0aebe1f32fcda12`.
The review confirms the persisted PA-08 receipt's Citation event, evidence head,
actor, Source, Village and Observation binding, plus owning-transaction
commit/rollback of both typed D11 Audit writes, reservation consumption,
Revision 1 and its current head, including caught required failures.
The [Project Lead's post-merge checkpoint](https://github.com/Qaryati-Team/Qaryati/issues/70#issuecomment-7389769999)
confirms the accepted test-only scope and requires this documentation update.
The review and merge do **not** establish operational U01/U02/U04 authority,
production source rights, actual runtime activation or full Issue #70 acceptance.
[Historical Member 4 checkpoint](https://github.com/Qaryati-Team/Qaryati/pull/158#pullrequestreview-6176519255)

## Prior verification

The [previous integrated checkpoint](https://github.com/Qaryati-Team/Qaryati/pull/158#issuecomment-7388582585)
recorded 2,254 Jest passes, 359 dedicated PostgreSQL passes and 274 general
PostgreSQL passes with 436 general skips on `61ed7bc` against `c8343c9`.

The [previous hosted checkpoint](https://github.com/Qaryati-Team/Qaryati/pull/158#issuecomment-7377916556)
confirmed 2,251 Jest passes and 359 dedicated PostgreSQL passes for
`cb714d0f99ff921c9c433f4e32e5585ec170fa88` on `02ac8fd`.

The [previous synchronization report](https://github.com/Qaryati-Team/Qaryati/pull/158#issuecomment-7369984316)
recorded 2,232 local Jest passes, 359 dedicated PostgreSQL passes and 44 additional
Identity and Audit PostgreSQL passes at the `884f1fe` baseline.

The [Project Lead's pre-synchronization review](https://github.com/Qaryati-Team/Qaryati/pull/158#issuecomment-7368577171)
recorded hosted evidence for `5bb5538da08fbde9dd6763f9aa6073738dd6ddf5`.
That checkpoint recorded 2,186 Jest passes, 76 reservation passes, 215 SEC-02
passes and 270 general integration passes with 420 general integration skips.

The [#149 hosted backend run](https://github.com/Qaryati-Team/Qaryati/actions/runs/46884530157)
and [Village read run](https://github.com/Qaryati-Team/Qaryati/actions/runs/46884530133)
reported 2,149 Jest passes across 60 suites and 324 dedicated PostgreSQL passes
with zero dedicated skips. The dedicated checkout was the #149 PR head
`8bcbf983c5c0ad2914a6e67c091a770fd8dc0385`.

The native-only follow-up used baseline
`69a2175b3a2de95a19216235e0eec631592d177e` and test commit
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
