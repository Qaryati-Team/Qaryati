# SEC-02 acceptance for Issue #70

The Member 1 security adapters and shared transaction checks cover the bounded
CreateVillage, Population authorization, and Knowledge creation boundaries
described below. The baseline is `43fb57d276446a5418801c96434fb656e69afc02`.
The matrix evaluates each original checkbox in [Issue #70](https://github.com/Qaryati-Team/Qaryati/issues/70).
Status refers to the available evidence for this follow-up. Delivery of the
follow-up changes requires human merge and exact-head CI.

| Original requirement | Implementation and code reference | Merged PRs | Executable evidence | Status | Remaining owner and dependency |
| --- | --- | --- | --- | --- | --- |
| Document and obtain scoped agreement on UnitOfWork/TransactionContext ownership, one transaction, expiry, revocation, uncertainty and rollback with Members 2 and 4 | [Transaction contract](IDENTITY_ACCESS.md#transaction-consistency-and-remaining-joint-decisions). #71 records the bounded Population IAM/finalization decision, conditional Population admission orchestration, and conditional typed Admission Audit participation. | #61, #75, #86, #103 | `audit.integration.ts`, `population-authorization.integration.ts`, `knowledge-creation-integration.integration.ts` | PARTIAL | Members 2–4 and Member 1 must reconcile joint lock/revocation rules for the remaining host compositions. The recorded approvals cover the named Village and Population slices. |
| Harden protected CreateVillage with the existing identity, policy, UnitOfWork, repository and evidence bridge | `create-village.handler.ts`, `village-integration.module.ts`, `village-audit.bridge.ts`, and the protected REST adapter. | #54, #61, #75, #85, #86 | `village-http.integration.ts`, `audit.integration.ts` | COMPLETE | Village slice evidenced. Operational provisioning remains under F04/U01. |
| Prepare/refine narrow scoped adapters and wire only available, accepted host operations | `population-policy.adapter.ts` is the canonical IAM port. `citation-identity-policy.ts` checks independent Source Attribution W and `citation-source-use.ts` rechecks the original decision after constraints. Knowledge creation composes these under its shared transaction. | #84, #86, #89, #92, #103 | `population-authorization.integration.ts`, `citation-security-integration.spec.ts`, `knowledge-creation-integration.integration.ts` | PARTIAL | Member 2 owns initial Population orchestration, Member 3 owns trusted Source-use and native Citation, Member 4 owns typed Audit. Verification still needs authoritative current meaning, V provenance and typed Audit. |
| Coordinate real AUD-01 and fail closed when required audit is absent | `audit.module.ts` and `postgres-important-change-evidence.ts` write real typed VillageCreated under the caller's transaction. Other operations require their own providers. | #61, #75, #85 | `audit.integration.ts`, `village-http.integration.ts`, `identity.integration.ts` | COMPLETE | Member 4 owns the distinct Population/Knowledge/Citation/Verification/Retirement events under #29. |
| Trace host-operation tests to PM/PA/ST and bound the 56-PM claims | [Executable validation and coverage limits](IDENTITY_ACCESS.md#executable-validation-and-coverage-limits) maps test layers and specific cases. | #86, #92, #94, #103 | `identity.spec.ts` and #94 cover PM rules. Village, Population and Knowledge suites exercise the named integration boundaries. | COMPLETE | Host acceptance for unavailable operations remains with their owners. |
| Document F04/U01/U02 and withhold unapproved public disclosure | [Authentication and session lifecycle](IDENTITY_ACCESS.md#authentication-and-session-lifecycle) and [public eligibility](IDENTITY_ACCESS.md#public-eligibility-before-query-execution). | #54, #86, #94 | `identity.spec.ts`, `identity-http.spec.ts` and #94 privileged-denial tests | COMPLETE | Operational provisioning, actual permissions and public field decisions require their own F04/U01/U02 evidence. |
| Execute security negatives for forgery, wrong operation/type/scope, disabled/revoked identity/session, expired authority and failed audit | `policy.ts`, `population-policy.adapter.ts`, `citation-source-use.ts` and the real Village Audit boundary. | #54, #75, #86, #89, #92, #94, #103 | `identity.spec.ts`, `identity-http.spec.ts`, `audit.integration.ts`, `population-authorization.integration.ts`, `citation-security-integration.spec.ts`, `knowledge-creation-integration.integration.ts` | COMPLETE | Population and Knowledge negative cases use synthetic Audit/rights where real providers are unavailable. |
| Prove revocation ordering, logical expiry, transaction closure/reuse denial and audit/content rollback on real PostgreSQL | `unit-of-work.ts`, `identity-store.ts`, `postgres-important-change-evidence.ts` and real Village persistence. | #75, #86, #90, #92, #103 | `audit.integration.ts` proves both IAM revocation orderings and real audit rollback. Knowledge claim locking and the Population suite exercise additional transaction interleavings. | COMPLETE | Member 4 owns rollback evidence with each future real typed Audit provider. |
| Avoid duplicate transactions, independent audit commits, credential provisioning and public exposure | `security-context.ts`, `unit-of-work.ts`, the Village integration module and [runtime boundaries](IDENTITY_ACCESS.md#runtime-boundaries). | #54, #61, #75, #85, #86, #92 | `audit.integration.ts`, `village-http.integration.ts`, `knowledge-creation-integration.integration.ts`, plus synthetic/controlled-transaction tests. | COMPLETE | New external adapters must demonstrate the same manager, runner and physical transaction before activation. |
| Pass typecheck, build, lint, formatting, Jest, PostgreSQL and Actions with precise evidence | `.github/workflows/ci.yml` verifies exact head, restricted database role, required suite paths and named regressions. | #86, #92, #103 | The feature PR and Issue #70 progress comment record local results and independently verified exact-head Actions counts. | PARTIAL | Member 1 records final exact-head CI for this follow-up in the PR and issue comment. |
| Preserve the parent #26 acceptance status | The parent was administratively closed with documented integration criteria outstanding. This follow-up preserves that history. | #54, #61, #86 | Issue state and linked delivery records. | COMPLETE | Parent acceptance remains governed by its original criteria. |

Issue #70 should remain open after this follow-up if the outstanding shared
integration criteria still apply. The bounded Member 1 implementation is
reviewable independently. The real Population source and Audit participants,
authoritative D08 assessment, Knowledge D16/U04 and typed Audit providers,
and Verification/Retirement current-meaning, lifecycle, Audit and authority
contracts remain with their owning work packages. The acceptance criteria stay
in Issue #70. [Population #71](https://github.com/Qaryati-Team/Qaryati/issues/71) · [Sources #72](https://github.com/Qaryati-Team/Qaryati/issues/72) · [Audit and Verification #29](https://github.com/Qaryati-Team/Qaryati/issues/29)

## Population reservation integration

The [Member 1 reservation security slice](POPULATION_RESERVATION_SECURITY.md)
adds the exact-original-grant policy and the unregistered reservation consumer.
The isolated PostgreSQL suite exercises the merged Population handler, Citation
persistence and both real typed Population D11 Audit events. Assignment,
lifecycle Audit and intended-target Source-use use synthetic participants.
Existing host coverage supports nine of eleven bounded criteria, including the
focused CI gate. Joint integration and real host adapter composition remain
partial until the concrete lifecycle Audit and Source-use participants are
accepted and verified with Members 2–4. Issue #70 remains open.
