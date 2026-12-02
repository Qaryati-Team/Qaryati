# Population Source-use handoff

Status: **UNREGISTERED / SYNTHETIC-ONLY**. This is the bounded Member 3
implementation for [Issue #70](https://github.com/Qaryati-Team/Qaryati/issues/70),
on baseline `782566095c108aafe9eb2d11eb53986003cfdac6`. The approved contract
reuses the original initial Citation Source-use participation for protected
evidence instead of issuing a second decision. It does not establish operational
U04 rights or PA-08 assessor authority.

## Participation

Trusted server-side composition supplies one `TransactionalCitationSourceUse`
instance and the same Population Source-use authority to the Citation and
protected-evidence participants. The original authority receives the exact
`InitialPopulationBinding` during its one evaluation and subsequent rechecks.
The provider privately recognizes the issued participation and opaque handoff,
retaining the original reservation binding, principal, actor, Source, Village,
observation, planned Citation event and independently supplied transaction.
Generic Citation decisions cannot be promoted to reservation-bound handoffs.

The combined path rejects missing, copied, substituted or foreign handoffs and
rechecks the original decision before protected content access and around
evidence recognition and final authorization. It does not register a second
Source-use final callback. The protected-evidence participant independently
checks the assessor and protected-read rights and retains its immutable evidence
recognition. Physical manager, connection and transaction identity are checked;
required failures poison the invoking owning transaction even if caught. A
foreign invocation does not acquire authority to poison the original owner.
The separately supported standalone protected-evidence path retains its own
authorization. No production provider, permission, migration or runtime
registration is introduced.

## Verification checkpoint

- Local Jest: **2,183 passed across 61 suites**. The new combined-provider tests
  use synthetic authorities and SQL/transaction doubles; they exercise both
  provider classes, including one Source-use evaluation and denial, expiry,
  revocation and handoff-substitution cases.
- Typecheck, build, ESLint, changed-file Prettier and Git whitespace checks:
  **PASS** at the local implementation checkpoint.
- Operator-reported local isolated PostgreSQL execution: **47 passed, 0 failed,
  0 skipped across 2 suites**, in **33.245 seconds**. The existing Initial
  Population Citation suite passed **27/27**; the existing Protected Evidence
  suite passed **20/20**. These are existing regression suites; they do not
  demonstrate a full combined-provider PostgreSQL composition.

Independent exact-head hosted CI remains to be established for a published
change. Member 1's combined PostgreSQL composition verification and Member 4's
independent Audit/receipt integrity confirmation remain required for combined
acceptance. The synthetic providers are not operational authorization, and
this checkpoint does not close Issue #70 or reopen Issue #71.
