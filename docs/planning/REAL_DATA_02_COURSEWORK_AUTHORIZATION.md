# REAL-DATA-02 coursework demonstration amendment

**Proposed. Awaiting Project Owner approval and human merge.**

This amendment gives the Project Owner one decision to approve a fixed,
five-record university demonstration. It consolidates the local U01, U02,
U04 and F04 decisions below. It applies solely to the isolated coursework
runtime defined here. See the [REAL-DATA-01 research packet](../development/REAL_VILLAGES_DATASET.md)
and [standing feature policy](PHASE_4_STANDING_FEATURE_IMPLEMENTATION_POLICY_E17.md).

## Approval and effective scope

The Project Owner, `@Ahmad501-ai`, approves the exact amendment in its GitHub
PR. An authorized human then merges the approved text into `main`. The
approval and merge can be recorded together if the Project Owner explicitly
records approval in the merge record. Use the PR and merged commit as the
decision reference. Verify both the owner decision and its presence on
approved `main` before implementing the loader on a separate feature branch.

Once effective, the amendment supplies the following decisions for this
sample. Each deliberate local run uses the same decision reference.

- **U01 and D14.** The Owner authorizes one `Create Village Information / W /
Village Information` grant for a fresh coursework software principal in a
  dedicated pre-object creation scope. The fixed bootstrap executes the
  Owner's decision, with one principal and one grant per disposable
  instance. The operator has no independent assignment authority. This
  replaces per-run appointments and grant approvals for that bootstrap.
- **F04.** The Owner authorizes the bootstrap to use the existing session
  issuer and store for that software principal. The loader holds at most
  one active short-lived opaque session and revokes it after use. This
  replaces per-run human enrollment and issuance decisions for that client.
- **U02 and D15.** The Owner approves the five Arabic display values and
  their admitted opaque IDs for loopback-only listing and detail reads.
  The approval covers query use of `id`, `displayName` and `names.roles`
  for the existing membership, search, filtering, sorting and pagination
  rules. This is the field and record decision for the demo.
- **U04.** The Owner accepts the pinned structured-data fields below for
  storage in the disposable database and the specified local reads. The
  PR supplies the project source-use decision. The runtime retains evidence
  for each record.

D09 authorization, default deny, D11/D13 trusted actor attribution and
atomic Audit, and D15 field and record eligibility apply in the demo.
The amendment supplies no standalone `S`, `V`, `T_C` or `G` grant.
Operational provisioning, independent approvals for privileged operations,
production access and all other source and disclosure decisions continue
under the existing policies.

## Fixed source inventory

Wikidata and its contributors publish item-namespace structured data under
[CC0 1.0][cc0]. The table records Arabic and English labels and the `P131`
statement for [Nablus Governorate][nablus], verified on 6 December 2026
against the listed revisions. REAL-DATA-01 corroborates locality identity.
The approved data excludes linked media, descriptions, and data from other
publishers. Preserve attribution and the exact evidence even where CC0
allows reuse without attribution. [Wikidata copyright policy][wikidata].

| Locality | Arabic display name | English name to store | Pinned source revision            | Revision date (UTC) |
| -------- | ------------------- | --------------------- | --------------------------------- | ------------------- |
| Burin    | بورين               | Burin                 | [Q2896916 · 2569825355][burin]    | 2026-11-15          |
| Beita    | بيتا                | Beita                 | [Q275915 · 2569214983][beita]     | 2026-11-14          |
| Sebastia | سبسطية              | Sebastia              | [Q2918480 · 2570031437][sebastia] | 2026-11-15          |
| Awarta   | عورتا               | Awarta                | [Q2905293 · 2570071410][awarta]   | 2026-11-16          |
| Tell     | تل                  | Tell                  | [Q7697359 · 2529690575][tell]     | 2026-08-10          |

Use the labels as shown. For Tell the source labels are `تِل، نابلس` and
`Tell, Nablus`. Remove the qualifiers and Arabic diacritics to obtain
`تل` and `Tell`. Store only the generated opaque ID, these names and their
language roles, governorate and the required resolved identity context.
Geographic proximity stays unknown. Preserve the title, publisher, revision
URL and field locator, revision and access dates, license, any transformation,
and this decision reference in protected admission evidence. Reference the
matching source and decision from the existing typed Village-created Audit
reason. English names, governorate, provenance locators and Audit evidence
stay outside the response projection. Coordinates, Population and Knowledge
are outside the approved dataset.

## Loader and read boundary

- Enable only through an explicit command for a separate, disposable
  PostgreSQL database and local API instance. The database has no published
  port. The API is reachable from the operator's machine through loopback
  only. Use a least-privileged database application account, a private
  demo network when containerized, and fresh local credentials. Decline
  production, shared or unrecognized database targets. The standard and
  synthetic entry points retain their existing configuration.
- Reuse `AuthenticationService`, `SessionIssuer`, the existing scoped
  authorization policy, `CreateVillageHandler`, validation, persistence and
  Audit. Keep the session in the loader, with an expiry no later than grant
  expiry or 30 minutes. Keep the scope, principal and content fixed by this
  approval. The opt-in flag selects the mode. Actual authority comes from the
  bounded grant tied to the merged amendment and ordinary authenticated
  policy checks. Before admission, the loader checks the exact five
  revision/value mappings.
  The HTTP demonstration exposes the existing read routes only. This
  restricts the local grant to the fixed loader workflow.
- Admit only through the existing use case. Each new Village and its
  mandatory Audit event commit together. Use a stable identity mapping for
  each pinned source, independent of its displayed names and external IDs.
  Repeat and concurrent runs must reconcile exact committed receipts
  without creating duplicate Villages or Audit events. A conflict, an
  unexpected revision or incomplete evidence must fail closed. Avoid
  overwrites and protected-table shortcuts.
- Reuse `PublicEligibility` and the Village read repository. Start the
  demonstration only after verifying the five exact persisted ID/name pairs
  and their admission evidence. Absent, changed, retired or withdrawn records
  remain ineligible. The existing list and detail routes return only `id`
  and Arabic `displayName` to callers on the authorized local listener.
  Record the demo result, revoke the session on completion or error, stop
  the listener and remove the disposable database at the end of the run.

The implementation PR must show opt-in and denied cases, repeated admission
without duplicates, provenance and Audit persistence, rollback on required
Audit failure, exact five-record collection and detail retrieval, and the
unapproved-record denial. Include local Apidog examples for list, search,
pagination and detail. Run relevant regression checks and the existing
synthetic HTTP smoke without changing its fixtures or tests. Publication of
the follow-up PR leaves merge to an authorized human.

[cc0]: https://creativecommons.org/publicdomain/zero/1.0/
[wikidata]: https://www.wikidata.org/wiki/Wikidata:Copyright
[nablus]: https://www.wikidata.org/wiki/Q1074138
[burin]: https://www.wikidata.org/w/index.php?title=Q2896916&oldid=2569825355
[beita]: https://www.wikidata.org/w/index.php?title=Q275915&oldid=2569214983
[sebastia]: https://www.wikidata.org/w/index.php?title=Q2918480&oldid=2570031437
[awarta]: https://www.wikidata.org/w/index.php?title=Q2905293&oldid=2570071410
[tell]: https://www.wikidata.org/w/index.php?title=Q7697359&oldid=2529690575
