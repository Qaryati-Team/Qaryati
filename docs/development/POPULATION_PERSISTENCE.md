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
- **Unknown reference periods** cannot be admitted through this command.
  - The command's `contextualEvidence` is an untrusted caller assertion, not an
    authoritative assessment.
  - D08 admits an unknown period only with sufficient contextual evidence, so
    an unknown-period observation that D08 would accept fails as `unavailable`
    before any persistence or audit.
  - D08 rejections are still reported as rejections.
  - Known periods do not depend on that assessment and are unchanged.
  - This stays in place until an accepted authoritative assessment contract
    exists.

Actor, authority and time never come from the command. The trusted principal
comes from `TrustedPrincipalResolver`. Authorization goes through
`PolicyPopulationAuthorization`, which delegates to the existing
`PolicyDecision` (exact grant, default deny, commit revalidation). Writes run
in the shared `UnitOfWork`, and success is returned only after commit.

## Fail-closed audit boundary

`PopulationObservationAudit` is a proposed Member 2 consumer port. No accepted
Member 4 Population audit contract or production adapter exists, and the
existing `ImportantChangeEvidence` seam supports only `VillageCreated`. With
no audit dependency, every `new-observation` write fails as `unavailable`
before any persistence. Tests use synthetic same-transaction doubles, which
are not production audit evidence.

## Source boundary

The source is the domain's asserted `PopulationSourceContext`: a supplied
reference and citation context, or explicitly unknown. It is stored exactly as
supplied.

It is **not** a verified `SourceId`, a citation evidence event, a source-rights
(U04) decision or a publication permission. No accepted Source identity or
evidence contract links Population to `sources`, so no source FK exists yet.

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
