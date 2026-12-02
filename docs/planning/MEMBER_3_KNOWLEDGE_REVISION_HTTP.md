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
These cases require actual isolated execution. The merged Writer's underlying
38 cases remain in the gate, including watermark conflict/rollback. Current
standalone dedicated target: 320 (SEC-02 215, Reservation 54, Initial Admission
16, Village Read 7, Knowledge Read HTTP 13 and Knowledge Create HTTP 15).
The separate Knowledge Citation Audit SourceId issue remains unresolved.
This slice does not register an endpoint or grant operational authority.

Validation at this local checkpoint: focused HTTP Jest 7/7 PASS; full Jest
2149/2149 PASS across 60 suites; typecheck, build, ESLint, changed-file
Prettier and whitespace PASS. YAML, nine Bash scripts, two embedded JavaScript
blocks and strict verifier fixtures (one positive, 83 negative) PASS. The Writer
PostgreSQL suite discovers 46 cases, all skipped without credentials; no real
PostgreSQL execution is claimed. The dedicated inventory is 320: SEC-02 215,
Reservation 54, Initial Admission 16, Village Read 7, Knowledge Read HTTP 13 and
Knowledge Create HTTP 15. Operator execution and independent CI remain necessary.
