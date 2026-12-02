# KnowledgeRetired — isolated typed D11 retirement evidence

Scope: [Issue #29](https://github.com/Qaryati-Team/Qaryati/issues/29). This is a **bounded, unregistered** Member 4 adapter for the pre-existing `RetireKnowledgeApplication` and `PostgresRetirementStore`, not a new retirement host or production permission.

- Exact action: `KnowledgeRetired` → immutable `knowledge_retirement(claim_id)`.
- The independent protected retirement row already binds the exact Knowledge claim, Village, meaning revision, trusted `retired_by` and nonblank reason with restrictive FKs. The new D11 event has a **direct restrictive typed FK** to that row and copies the exact claim/Village/revision/actor/reason for auditing.
- The PostgreSQL trigger validates all of those against the actual persisted retirement row **inserted in the owning current transaction**. Duplicate event targets are unique. PostgreSQL supplies `occurred_at`, and UPDATE/DELETE/TRUNCATE are forbidden.
- `PostgresKnowledgeRetirementD11Audit` uses the existing `RetirementAudit` port and the real `AuthenticationService.actor()` and `IdentityUnitOfWork.manager(tx)`; it does not accept caller-supplied actor IDs, start its own transaction or create any grants. Mismatch, forged actor, duplicate, invalid reason or SQL error marks that owner rollback-only, including caught failures.
- The explicit forward-only migration `KnowledgeRetirementD11Audit1795930000000` is **not** registered in runtime migration lists or app modules. Opt-in synthetic isolated PostgreSQL tests compose real retirement storage and D11 provider; they check success, caught-error rollback, direct-SQL FK/guard, immutable retention and no deletion of Knowledge revisions.

**Unresolved:** actual independent U01/T_C appointment and approval/delegation, separate Member 1 operational policy, Member 3 retirement/revision lock-protocol acceptance, user-visible U02 publication exclusion, full real host composition and end-to-end authorization/correctness evidence. A test-only human session is **not** an operational retirement authority. No public endpoint, production migration, runtime registration or Issue #29 closure is authorized by this slice.

All exact-head results remain **unverified until GitHub Actions runs successfully**. If CI job logs are unavailable or the runner fails before steps, do not claim either formatting or PostgreSQL cases passed.