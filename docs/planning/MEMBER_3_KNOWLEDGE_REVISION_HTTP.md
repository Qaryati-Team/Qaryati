# Knowledge Material Revision HTTP checkpoint

**PROPOSED / UNREGISTERED / SYNTHETIC-ONLY.** The protected adapter accepts
`expectedRevision`, `statement`, `citations` and `changeReason` at
`POST /api/v1/villages/:villageId/knowledge-claims/:claimId/revisions`.
Native identities and existing source-reference validation are reused. The
Writer owns authorization, transaction, locked claim-wide evidence watermark,
CAS, D16, Source-use and typed Audit. Client-selected revision numbers and
`expectedEvidenceVersion` are unsupported. The Writer's committed result
supports only `claimId` and `meaningRevision`; the proposed full receipt's
`evidenceVersion` is intentionally omitted because it is not returned by the
Writer. No post-commit head lookup is used.

The existing Writer PostgreSQL suite has eight additional HTTP-to-Writer cases: success with revision-then-read and
history retention, six rejection/rollback cases, and an actual commit barrier.
The historical operator execution below exercised these cases against isolated PostgreSQL. The merged Writer's underlying
38 cases remain in the gate, including watermark conflict/rollback. Current
standalone dedicated target: 320 (SEC-02 215, Reservation 54, Initial Admission
16, Village Read 7, Knowledge Read HTTP 13 and Knowledge Create HTTP 15).
The separate Knowledge Citation Audit SourceId issue remains unresolved.
This slice does not register an endpoint or grant operational authority.

Validation at this local checkpoint: focused HTTP Jest 7/7 PASS; full Jest
2149/2149 PASS across 60 suites; typecheck, build, ESLint, changed-file
Prettier and whitespace PASS. YAML, nine Bash scripts, two embedded JavaScript
blocks and strict verifier fixtures (one positive, 83 negative) PASS. The initial agent discovery skipped all 46 cases without credentials; that
historical discovery is distinct from the later operator execution below. The dedicated inventory is 320: SEC-02 215,
Reservation 54, Initial Admission 16, Village Read 7, Knowledge Read HTTP 13 and
Knowledge Create HTTP 15. Operator execution and independent CI remain necessary.

## Post-synchronization validation checkpoint

The human synchronized implementation commit **80e4021** with main
**0fa228d105c0d293d8fb43b5393cd796ebb9e9b7**, producing local HEAD
**468b408a2074db0f5a1bdbc741a49701e0ee4318**. Main is an ancestor and the
starting working tree was clean. The four original stashes are preserved.

The operator reports that the Writer PostgreSQL suite executed **46/46 PASS**,
zero failures/skips, **14.49 seconds**, before this synchronization. This is
historical local evidence, not an agent-run test or proof of execution on the
synchronized tree. No execution-time content fingerprint was supplied.

Incoming #143 adds a separate, unregistered Retirement D11 Audit adapter,
forward-only migration, documentation and retirement persistence tests. It does
not change the revision adapter, Writer, Writer tests or shared workflow. The
Writer retains its locked fresh Retirement read and current-pointer validation;
the new Audit adapter verifies the same-transaction retirement record and
poisons that owner on failure. Source review found no conflicting transaction or
lock change. This is not combined runtime PostgreSQL evidence or a claim that
the revision path runs the separate Retirement Audit provider.

Fresh synchronized-tree checks: **2149/2149 Jest PASS, 60 suites**, zero
failures/skips, **58.897 seconds**; typecheck, build and ESLint PASS. YAML,
**9 Bash and 2 embedded JavaScript blocks**, and strict verifier fixtures
(**1 positive / 83 negative**) PASS. Source recount preserves **320 dedicated**
tests: SEC-02 215, Reservation 54, Initial Admission 16, Village Read 7,
Knowledge Read HTTP 13 and Knowledge Create HTTP 15. The Writer suite remains
46, including eight HTTP cases. Its fresh database discovery reported **46
SKIPPED, zero executed**, one skipped suite, **26.769 seconds** because the
approved credentials/opt-in were unavailable. Skips are not passes.

Subsequent operator PostgreSQL execution and hosted checks are recorded against
their actual tested trees; no results are inferred from this checkpoint. The
endpoint remains **UNREGISTERED / SYNTHETIC-ONLY**, with no operational rights
or runtime activation. The independent Knowledge Citation Audit SourceId concern
remains open and is not resolved by Retirement Audit.
