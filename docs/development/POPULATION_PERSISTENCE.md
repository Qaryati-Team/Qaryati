# Population application and persistence (POP-02)

This Issue #71 slice (parent #27) adds the initial Population admission use
case and its PostgreSQL persistence. It does not register a NestJS module, add
an HTTP endpoint or public projection, or implement the deferred correction and
additional-evidence workflows.

## Application use case

`AdmitPopulationObservationHandler` builds every value through the existing
Population Domain Core. D08 admission, exact counts, precision and source
semantics are not reimplemented.

- **`new-observation`** always inserts a separate, immutable assertion, even
  when it matches an existing observation (D03, PA-12). It needs exact
  village-scoped `Add / Correct Population` W authority and D11 audit evidence
  in the same transaction.
- **`unchanged-resubmission`** writes nothing (PA-11).
  - It reads the referenced observation only within the authorized Village and
    classifies the submission.
  - Only `exact-resubmission` returns the existing observation ID.
  - A different, indeterminate or missing-information submission is rejected.
    Nothing is overwritten or silently re-created.
- **`additional-evidence` and `correction`** are rejected as unsupported
  before any identity or transaction work.
- **Unknown reference periods** require the reserved PA-08 path and trusted
  evidence assessment for a new observation. The caller's
  `contextualEvidence` cannot supply sufficiency. The standalone path still
  fails closed for an otherwise admissible unknown period. Known periods
  and unchanged resubmissions keep their existing behavior.

Actor, authority and time never come from the command. The trusted principal
comes from `TrustedPrincipalResolver`. Authorization goes through
`PolicyPopulationAuthorization`, which delegates to the existing
`PolicyDecision` (exact grant, default deny, commit revalidation). Writes run
in the shared `UnitOfWork`, and success is returned only after commit.

## Fail-closed audit boundary

`PopulationObservationAudit` is a Member 2 consumer port for the bounded D11
event semantics in Issue #71. A production Population Audit adapter is still
required. With no audit dependency, every `new-observation` write fails as `unavailable`
before any persistence. Tests use synthetic same-transaction doubles, which
are not production audit evidence.

## Source boundary

The source is the domain's asserted `PopulationSourceContext`: a supplied
reference and citation context, or explicitly unknown. It is stored exactly as
supplied.

It is **not** a verified `SourceId`, a citation evidence event, a source-rights
(U04) decision or a publication permission. No accepted Source identity or
evidence contract links Population to `sources`, so no source FK exists yet.

## Reserved initial admission

The unregistered Member 2 orchestration for [Issue #71](https://github.com/Qaryati-Team/Qaryati/issues/71)
adds `allocateInitialObservationId()` and `executeReserved()` to the internal
Population boundary. A trusted host preallocates the native ID before the
protected transaction and passes that same ID, the typed Source ID and the
independently issued reservation identifier. The asserted source context is
preserved separately. The standalone POP-02 behavior remains available for
the existing isolated composition. A handler composed with reservation
participation requires the reserved path for new writes.

1. Resolve the trusted principal with the existing resolver. In the owning
   transaction, the canonical Population W adapter locks IAM and checks the
   live session, principal and exact Village grant. SEC-02 rechecks that
   authority before commit.
2. Lock the reservation and require the provider to validate its original
   exact-object Source Attribution W grant. Match the returned reservation
   against the principal, Village, Source, observation, purpose and reservation
   identifier supplied to the use case.
3. Prepare Citation participation with independent Source-use approval before
   protected Source lookup or insertion. Insert the reserved observation,
   verify its persisted Village association, and append initial Citation
   Evidence from head 0 to 1 with its required typed Audit.
4. Append the separate mandatory Admission Audit and stage single-use
   consumption. The providers supply required pure final rechecks for
   Source-use and the exact staged consumption. The Member 2 transaction
   adapter registers them in the existing SEC-02 final phase after deferred
   constraints and verifies the PostgreSQL transaction stays live.
5. Return the actual Citation event identity only after the owner commits.
   The use case never retries an uncertain commit.

All participants must use the same physical transaction and poison it on
caught required failures. Synthetic providers prove orchestration and
rollback in tests. Runtime activation requires Member 1's trusted reservation
and original-grant provider, Member 3's pre-insert Source-use and initial
Citation participants, and Member 4's real typed Audit providers. U01/F04,
U04 and U02 remain separate gates. An unknown-source assertion cannot use
this reserved path because the accepted Citation contract requires an exact
Source binding.

### PA-08 contextual evidence

The Member 2 `PopulationContextualEvidenceAssessmentPort` evaluates an
immutable normalized candidate against the protected snapshot from Citation
preparation. The trusted provider applies D08/D10 traceability and checks
that the evidence supports the exact Village, count and any supplied
definition or coverage. The assessment request binds the principal, Village,
native observation, Source, reservation, purpose and owning transaction to
the snapshot. The snapshot identifies evidence independently of the new
observation's Citation head.

A matching `sufficient` decision with a provider-issued proof permits domain
admission as `accepted-incomplete` with `unknown-reference-period`. The period
remains unknown. `insufficient` maps to the D08 `insufficient-context`
rejection. `denied` maps to the existing authorization failure. Missing
providers or snapshots, malformed or substituted proofs, `unavailable` and
`stale-or-mismatched` fail closed. Both unknown remains a domain rejection.

The owning transaction checks Population W, then the reservation and its
original Source Attribution W before independent Source-use and evidence
preparation. Assessment precedes observation insertion. Citation appends
against the assessed snapshot and initial head 0, returns its actual event
at head 1 and stages its typed D11 Audit. Admission Audit and reservation
consumption remain in the same unit. After deferred constraints, the
registered, read-only assessment recheck validates the original proof,
snapshot and staged Citation receipt. Final callbacks acquire no new
locks or transactions and register no further checks. The evidence provider
must make the snapshot immutable or serialize mutations during the
business phase. Recheck failure aborts observation, Citation, Audit and
consumption together.

This is an unregistered consumer boundary. PostgreSQL tests use synthetic
assessment, Source/Citation, reservation and Audit participants. Member 3
still needs the real scoped snapshot and Source-use integration, and the
team needs the authoritative assessment criteria and provider. Member 1
owns the reservation issuer and original-grant IAM integration. Member 4
owns the typed D11 providers and reservation/assignment lifecycle Audit.
U01/F04 provisioning, U04 rights and U02 disclosure remain separate.

The dedicated PostgreSQL suite requires `POPULATION_INITIAL_TEST_ALLOW_SCHEMA=true`,
the existing `DB_*` variables, a disposable loopback `qaryati_pop_initial_test`
database and the restricted `qaryati_test_user` role with schema creation only
in the dedicated database. Run it with
`npm run test:integration -- --runTestsByPath test/population-initial-admission.integration.ts`.

## Persistence

`PopulationObservationPersistence1794780000000` is a forward-only migration,
registered in `DATABASE_MIGRATIONS` last, after the Village migrations and
`AuditVillageCreated1794770000000`. Its timestamp is unique, so TypeORM's
timestamp sort keeps that order. It creates
`population_observation`, one row per independent assertion:

- **Village foreign key:** a real FK to `village(id)`, with `ON DELETE/UPDATE
RESTRICT`.
- **No uniqueness on Village and period:** there is deliberately no unique
  constraint on Village and reference period.
- **Count:** `population_count numeric`, written and read as a decimal string,
  checked as a nonnegative, finite integer.
- **Row-local checks:**
  - reference-period precision shape;
  - for day precision, calendar validity matching the domain (month lengths
    and the Gregorian leap-year rule, using integer arithmetic rather than
    permissive date parsing);
  - source and evidence consistency;
  - nonblank optional definition and coverage;
  - the D08 rule that an unknown period requires a traceable source with
    sufficient context;
  - explicit `IS NOT NULL` guards, so a known period without a precision or
    value, or a traceable source without a reference or citation, is rejected.
    A CHECK accepts NULL, so these rows would otherwise get through.
- **`recorded_at`:** trusted server time, never supplied by the caller.
- **Immutability:** UPDATE, DELETE and TRUNCATE are rejected (SQLSTATE
  `0A000`). Corrections need the deferred revision workflow.
- **Transaction requirement:** like the Village forward migration, it must run
  inside a migration transaction.
- **Reversal:** `down()` refuses to run while any observation exists, so
  historical evidence is never destroyed.

### Initial revision persistence (POP-REV-02)

`PopulationInitialRevision1800000000000` is an opt-in migration. It locks
observation writes during backfill, validates original observation meaning
through `PopulationObservationMapper` and `PopulationRevision.initial()`, then
copies the stored values and exact `recorded_at` in SQL. Any invalid historical
state aborts the migration transaction.

`population_revision` stores the immutable snapshot under
`(observation_id, revision_number)`. `population_revision_head` references that
exact pair. The schema accepts only Revision 1 and protects the initial head
from mutation. An observation insert stages both rows in the existing SQL
transaction before Citation and Admission Audit run. Reservation and final
participant rechecks retain their existing order and roll back all staged rows
on failure. Initial storage does not include actor or Citation membership
fields. Existing observation-level Citation evidence stays attached to its
original target.

Internal list and detail queries read meaning through the current head and
treat a missing revision as a repository failure. Result shapes, exact
decimal counts and reference-period semantics are preserved. The optional
value-kind and mid-year projection fields remain supported by the read
contract and absent for rows without persisted projection metadata.

The migration is outside `DATABASE_MIGRATIONS`. Successor corrections,
exact-revision Citation membership, correction Audit and runtime activation
remain separate work.

The PostgreSQL suite (`test/population-persistence.integration.ts`) runs only
against a database whose name ends in `_test`. Each lifecycle uses a uniquely
named schema. It is created together with a random ownership marker (its
schema comment) in one statement, and it is dropped only when it carries that
exact marker, so a schema it cannot prove it owns is never dropped.

The real PostgreSQL suite also exercises both ownership-refusal SQLSTATEs. A
server-side marker change must produce `QP001` without dropping the schema, and
a previously confirmed owned schema that disappears must produce `QP002`.
Each case uses a fresh empty POP-02 schema name and completes safe cleanup; it
never reuses or drops an unrelated schema.
