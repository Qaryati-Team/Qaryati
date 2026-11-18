# HIS-01 independent Domain Core — local implementation notes

- Prepared: 2026-11-17; Member 3 / AmeerSawafta; Issue #28.
- Baseline: `837784bef02c5025b1a96a7806853b0da4c6cb47`, verified against live main before changes.
- E17-A2 is effective via human-merged PR #52. Its standing local/synthetic development authority supersedes historical per-feature coding restrictions; no formal Phase 2/M3 PASS or real rights are inferred.

## Independent scope delivered

`src/modules/knowledge/domain/` contains opaque supplied `KnowledgeClaimId`, immutable nonblank `KnowledgeStatement`, and immutable `KnowledgeRevision` capturing claim identity, positive safe-integer meaning revision and statement. These are structural values, **not admitted historical claims**, a revision manager, persistence records or public API contracts. Factories capture own data descriptors once, reject unsupported/accessor-backed input and require genuine factory-created nested values.

These are **PROPOSED local design choices**, not previously accepted cross-module signatures: text is preserved verbatim, unknown dates/context are not manufactured, revision numbers are supplied rather than allocated, and no category taxonomy, temporal shape, Village association or evidence snapshot is selected. No arbitrary maximum text length is imposed. The JS safe integer limit is a local numeric representation constraint, not a historical policy limit.

## Semantics and unresolved integration

- D04/D10 attribution and source adequacy remain dependent on Sources contracts. PR #56 (SRC-01 M1) and PR #57 (M2 review) were both OPEN / NOT MERGED when checked. No files or types are copied/imported from them.
- D16 admission is deliberately absent: important new/materially revised history must not be admitted without adequate lawful traceable origin. Constructing a structurally valid value does not satisfy that rule. Future admission requires explicit importance/materiality and adequacy contracts; no public admission factory is supplied here. Existing unsupported content is not purged.
- D08 Population exceptions remain with Member 2; this module contains no Population behavior.
- D11 trusted attribution/atomic audit, D09 independent assessment and D15/U02 publication eligibility are not implemented or implied by a revision value. No verified/public flag, actor trust, source rights or inherited verification is created.
- Village relevance (including multiple villages), context lookup, historical kinds, source/citation association, evidence head, retries, audit coordination and historical timestamps remain unresolved technical integration work. The independent values neither choose those contracts nor prove referenced entities exist.

Future use cases must enforce these rules before claiming admission or performing a protected write. This slice adds no application handler, repository, NestJS/TypeORM import, DB schema, migration, HTTP endpoint or real historical data. Focused synthetic tests check structural validity, immutability and runtime input safety; they do not execute future admission/security/DB contracts.

References: [Domain policies D04/D08/D10/D11/D15/D16](../analysis/domain/STEP_2_3_DOMAIN_POLICY_DECISIONS.md), [Component boundaries](../architecture/COMPONENT_AND_MODULE_ARCHITECTURE.md), [HIS-01 backlog](PHASE_3_IMPLEMENTATION_BACKLOG.md), [Source/Citation review](MEMBER_3_SOURCE_CITATION_CONTRACT_REVIEW.md), [E17-A2](PHASE_4_STANDING_FEATURE_IMPLEMENTATION_POLICY_E17.md).
