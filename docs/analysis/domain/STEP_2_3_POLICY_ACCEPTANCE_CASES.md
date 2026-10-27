# Step 2.3 — Policy acceptance specifications

**NOT EXECUTED — SPECIFICATION ONLY.** All 37 PA scenarios and all 56 PM permission specifications below are proposed future behavioral checks against [adopted policies](STEP_2_3_DOMAIN_POLICY_DECISIONS.md). They are not application tests, implementation evidence or team acceptance. D14–D16 refine grant, disclosure and historical-admission guards; former P01 is adopted through D16. IDs identify specifications, not routes, physical records or required separate endpoints.

## Synthetic fixtures and outcome conventions

VA and VB are fictional village subjects; both may use the text **Example Village** with distinct place contexts. Names, counts and year 2000 below are synthetic reasoning data, not Palestinian historical claims. S-Alpha is the fictional *Training Population Report*, Training Publisher, 2020, table 1/page 4; S-Beta is the fictional *Training Locality Study*, Example Research Group, 2021, table 2/page 7. Their claimed reference period is a separate meaning from publication date. Values 1200, 1250 and 1450 are not limits. Source fixtures illustrate traceability, not real rights approval.

P-CV-A has only the specified Contributor write scope unless a scenario explicitly adds Verifier responsibility. P-V is an independently authorized Verifier; P-M has only bounded assignment authority. P-T means a hypothetical Contributor **plus** a separately valid retirement grant; P-A means a hypothetical separately authorized audit recipient. These are no real appointments or grants: D14 approval/execution separation applies and U01 actual approver/executor/recipient/scope evidence must exist before affected actual use. Human grant/classification decision responsibilities are scenario preconditions, not additional product roles. VA/VB and fixture labels are not chosen physical keys. Public eligibility/field classification is an explicit scenario precondition, not presumed for unknown fields (U02).

**Accept** retains valid meaning without automatic verification/publication. **Accept incomplete** retains known data and explicit absence/verification meaning. **Reject/deny** leaves the requested mutation/disclosure unapplied. **No unnecessary extra observation** is an equivalence outcome, not a physical deduplication mechanism. All effective D01–D16 admission outcomes below follow owner-approved policies; historical P01 is no longer an unapproved outcome. All cases include applicable authentication, type/object scope, validation and required important-change evidence; operational failures cannot establish success. Runtime representation/errors/consistency mechanics remain Phase 3.

## Policy scenarios

### PA-01 — Stable identity across name changes

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** VA has documented current, alternative and historical names in one identified context.

**When:** an authorized Contributor adds a documented historical name and a permitted consumer retrieves VA.

**Then:** Accept the name use without changing village identity; retain its supported role/period and source context.

**Trace:** D01/D02; FR-001–FR-004; BR-001/BR-002; UC-002/UC-005; DI-001/DI-002.

### PA-02 — Same name, distinct villages

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** VA and VB share the fictional current name Example Village but have distinct documented place contexts.

**When:** creation/matching is evaluated with those contexts.

**Then:** Preserve the two distinguishable subjects; do not merge solely on matching names.

**Trace:** D01; FR-001; BR-001; UC-004; DI-001.

### PA-03 — Ambiguous village identity

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** a submission cannot distinguish VA from a similarly named place using available evidence.

**When:** the create/match operation evaluates identity.

**Then:** Request clarification or explicitly reject the ambiguous submission; do not silently merge. This specifies the permitted outcome set, not a UI or duplicate-review queue.

**Trace:** D01; FR-001/FR-024; BR-001/BR-008; UC-004/UC-012; DI-001/DI-006.

### PA-04 — Valid historical count, including zero

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** P-CV-A has the required write scope, VA exists and observation context/source are traceable.

**When:** it adds the synthetic non-negative integer 1200, or separately zero, with the supported period.

**Then:** Accept each valid observation in its historical context; retain value/date precision/source; neither zero nor a later addition establishes a permanent Village total or automatic verification.

**Trace:** D03/D08; FR-010/FR-011/FR-012/FR-025; BR-003/BR-004; UC-006; DI-003/DI-010.

### PA-05 — Independent competing observations

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** S-Alpha supports 1200 and S-Beta supports 1450 for comparable VA/year-2000 population contexts.

**When:** an authorized Contributor records and a permitted consumer retrieves both.

**Then:** Preserve independent source-attributed disagreement without an automatic winning value, silent overwrite or village/year uniqueness rejection. Public disclosure still requires eligibility.

**Trace:** D03/D04/D08; S23-F03; FR-010/FR-019/FR-024; BR-003/BR-005/BR-008; UC-003/UC-006/UC-012; DI-003/DI-006.

### PA-06 — Invalid numerical population

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** the population subject and other context are identifiable.

**When:** an otherwise authorized write supplies -1 or 1200.5 as a count.

**Then:** Reject the negative or non-integer count without changing observations; this is adopted team validation, not a reclassification of FR-011.

**Trace:** D08; FR-011/FR-025; BR-004; UC-006/UC-012; DI-010.

### PA-07 — Known date, unknown source

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** an authorized submission identifies VA, an actual value and known reference year 2000; source is unknown or merely a vague label.

**When:** all other applicable validation and authorization rules pass.

**Then:** Accept as incomplete. Preserve unknown-source status and do not mark the observation as verified. A vague label does not become a traceable citation. Public eligibility is checked separately.

**Trace:** D08/D10; FIX-01; FR-011/FR-019/FR-024/FR-025; BR-004/BR-005/BR-008; UC-006/UC-012; DI-004/DI-006/DI-010.

### PA-08 — Unknown date, sufficient traceable source

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** a count has an identifiable village and traceable source/citation but no known reference date.

**When:** an authorized submission is evaluated against available contextual evidence.

**Then:** May accept as incomplete only when sufficient contextual evidence exists; preserve the unknown date, never substitute entry time or fabricate a year. If context is insufficient, do not treat the acceptance condition as satisfied; obtain clarification or reject.

**Trace:** D08/D10; FR-011/FR-024/FR-025; BR-003/BR-004/BR-008; UC-006/UC-012; DI-006/DI-010.

### PA-09 — Unknown date and unknown source

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** a population count and VA are supplied without either usable date or traceable source.

**When:** the authorized population write is evaluated.

**Then:** Reject; do not fabricate context or silently amend prior observations.

**Trace:** D08; FR-024/FR-025; BR-004/BR-008; UC-006/UC-012; DI-006/DI-010.

### PA-10 — Missing population value

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** a request has village/date/source but no actual population value.

**When:** it attempts population admission.

**Then:** Reject the missing value, even with complete provenance; do not invent zero or treat the metadata alone as a population observation.

**Trace:** D08; S23-F02; FR-011/FR-025; BR-004; UC-006; DI-010.

### PA-11 — Exact unchanged resubmission

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** an existing observation matches village, period/precision, population basis, value and source/citation context; intent is unchanged resubmission.

**When:** the authorized Contributor submits the same meaning/evidence again.

**Then:** Create no unnecessary additional observation; preserve existing information. No database uniqueness constraint or idempotency mechanism is selected.

**Trace:** D03/D08; S23-F03; FR-010/FR-024/FR-025; BR-004/BR-008; UC-006/UC-012; DI-003/DI-010.

### PA-12 — Same value/year, distinct evidence or basis

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** two submissions share VA, year 2000 and value 1200, but independent provenance, period precision or population coverage differs.

**When:** semantic equivalence is evaluated.

**Then:** Do not discard the independent evidence or collapse distinct meanings solely because value/year match. Retain corroboration or distinct observation context as appropriate; physical representation stays deferred.

**Trace:** D03/D04/D08; S23-F03; FR-010/FR-019/FR-024; BR-004/BR-005/BR-008; UC-006/UC-008/UC-012; DI-003/DI-004/DI-006.

### PA-13 — Authorized correction

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** P-CV-A identifies an observation with synthetic transcription error 1250 where its relied-upon source says 1200.

**When:** it requests an in-scope correction identifying target and changed meaning.

**Then:** Apply the valid correction with trusted actor/time/action/target/explanation and interpretable prior-change evidence; do not relabel independent disagreement as correction or auto-carry verification to changed meaning.

**Trace:** D08/D11/D13; S23-F03/F04; FR-023/FR-024/FR-025; BR-004/BR-007/BR-008; UC-006; DI-005/DI-010/DI-013.

### PA-14 — Contributor outside assigned scope

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** P-CV-A may maintain VA population but not VB or VA geography.

**When:** it attempts either out-of-scope edit.

**Then:** Deny without the requested mutation; authenticated identity or one content grant does not imply global write authority.

**Trace:** D09; FR-021/FR-022; BR-006; UC-005/UC-006; DI-009.

### PA-15 — Equal public reading across profiles

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** an authorized human classification responsibility has approved eligible non-sensitive VA knowledge/history for public disclosure, with uncertainty context; protected/unclassified fields and retired content are excluded.

**When:** Consumer, Contributor, Verifier and Maintainer profiles independently request it.

**Then:** Allow the same public-reading baseline for all four, conveying conflict/incomplete/unverified meaning. No profile gains protected/unclassified metadata, private actor details or audit evidence through R. Incomplete, disputed or unverified information can be public only when applicable admission/disclosure rules permit; neither source attribution nor acceptance/verification alone grants publication.

**Trace:** D09/D15; S23-F01; FR-001/FR-006/FR-012/FR-022/FR-024; BR-006/BR-008; UC-001–UC-003; DI-006/DI-009.

### PA-16 — Role alone cannot inspect audit evidence

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** a principal holds Contributor, Verifier or Maintainer responsibility but no separately authorized audit grant.

**When:** it requests protected important-change evidence.

**Then:** Deny disclosure; content reading, writing or maintaining assignments is insufficient. D14 requires independently human-approved G scope and trustworthy approval/assignment evidence before protected inspection; D15 classification does not bypass that authority.

**Trace:** D09/D11/D14/D15; FR-022/FR-023; BR-006/BR-007; UC-014; DI-005/DI-009.

### PA-17 — Same-principal self-verification

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** P-CV-A authored or materially modified a claim and also has a Verifier assignment.

**When:** that same trusted principal tries to verify it.

**Then:** Deny self-verification despite multiple assignments or a different client; retained authorship/material-modification meaning cannot be bypassed by role switching.

**Trace:** D09/D13; S23-F04; FR-022; BR-006/BR-014; UC-011; DI-009/DI-013.

### PA-18 — Independent current-meaning assessment

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** P-V has valid Verifier scope, did not author/materially modify the target and can inspect sufficient permitted evidence for its identified current meaning/version.

**When:** it supplies an assessment under that authority.

**Then:** Allow the valid lightweight assessment and retain required important-change evidence. The result is neither guaranteed truth nor publication approval; no separate queue/record is mandated.

**Trace:** D09/D11; S23-F04; FR-019/FR-022/FR-023; BR-006/BR-007/BR-014; UC-011; DI-005/DI-013.

### PA-19 — Unsupported important historical admission and assessment

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** a new or materially revised important non-population historical assertion lacks adequate identifiable/traceable origin; a Contributor otherwise has W scope, and independently P-V has assessment scope.

**When:** the Contributor requests admission/update as an established claim, or P-V attempts positive assessment on that insufficient evidence.

**Then:** Reject the requested new/substantive admission under D16 without silently changing existing accepted information. A vague source label is insufficient. Do not positively verify on insufficient evidence. Former P01 is adopted; U03 core policy is resolved, with implementation/formal review pending. D08 population exceptions remain intact and do not extend to this assertion; no queue or automatic cleanup is introduced.

**Trace:** D10/D16; S23-F04; U03/former P01; FR-018/FR-019/FR-022/FR-024/FR-025; BR-005/BR-008/BR-014; UC-007/UC-008/UC-011; DI-004/DI-006/DI-009/DI-013.

### PA-20 — Material change versus formatting

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** an identified claim has an earlier assessment.

**When:** its value, village subject, temporal meaning, population basis or relied-upon evidence changes; separately, only cosmetic formatting changes.

**Then:** Materially changed meaning must not inherit earlier verification. Cosmetic formatting alone is not automatically material. A source change can be material; do not equate unchanged numeric value with unchanged meaning. Version implementation is deferred.

**Trace:** D09; S23-F04; FR-022/FR-023; BR-007/BR-014; UC-005–UC-008/UC-011; DI-005/DI-013.

### PA-21 — No automatic retirement eligibility

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** a principal has only Contributor, Verifier or Maintainer responsibility and no contributor-scoped retirement grant.

**When:** it requests retirement.

**Then:** Deny. Contributor alone is insufficient; Verifier/Maintainer alone never gain retirement authority from the matrix. Multiple responsibilities only help when a separately approved Contributor responsibility and real valid retirement grant are present. D14 requires independent human approval and bounded delegated execution; no actor can self-approve a privileged grant through assignment responsibility.

**Trace:** D09/D11/D14; QP-04; FR-022; BR-006; UC-013; DI-009/DI-012.

### PA-22 — Controlled retirement with real separate authority

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** P-T has Contributor scope and a real valid contributor-scoped grant approved by an independently authorized human with trustworthy recipient/type/village evidence, then assigned within independent D14 delegation; U01 actual evidence is a hypothetical satisfied precondition, not a real appointment here.

**When:** it retires identified important information within that grant.

**Then:** Exclude the retired item from ordinary public presentation. Preserve necessary interpretable history/provenance/audit with trusted change evidence; no shared-source cascade, unrestricted archive access or permanent deletion. This specification does not issue P-T a real grant.

**Trace:** D11/D14/D15; S23-F05; FR-022/FR-023/FR-024; BR-006/BR-007/BR-013; UC-013; DI-005/DI-012.

### PA-23 — Bounded protected evidence inspection

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** P-A is independently authorized for a particular evidence scope and permitted fields, with independently authorized human approval and bounded D14 assignment, including trustworthy issuer/recipient/scope evidence (hypothetical satisfied U01 preconditions).

**When:** it inspects that evidence and separately requests unrelated archive content/fields.

**Then:** Allow only the permitted evidence disclosure; deny the unrelated scope/fields. G is not unrestricted archive access, publication authority or deletion authority. D15 retired visibility does not disappear because evidence inspection is authorized; disclose only the separately permitted evidence/fields.

**Trace:** D09/D11/D14/D15; S23-F05; FR-022/FR-023; BR-006/BR-007; UC-014; DI-005/DI-009/DI-012.

### PA-24 — Unknown geography, identifiable village

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** VA has identifiable context and current/common name but unknown coordinates or administrative affiliation.

**When:** an otherwise valid in-scope submission records that absence.

**Then:** Preserve explicit unknown meaning; do not fabricate 0,0, a governorate or a proximity-derived affiliation. Unknown input cannot silently erase previously established information. Required geographic capabilities remain, with encoding/conventions deferred.

**Trace:** D07; FR-005/FR-007/FR-008/FR-024; BR-008/BR-009; UC-004/UC-005/UC-012; DI-006/DI-007.

### PA-25 — Unavailable English or historical dates

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** a valid village has a current/common name but no available English representation or exact historical-name dates.

**When:** an authorized operation records/retrieves its names.

**Then:** Accept those absences alone; preserve known roles/script/context and optional supported time precision without fabricated English, dates or placeholder names.

**Trace:** D02/D07; FR-002/FR-003; BR-002; UC-002/UC-004/UC-005; DI-002.

### PA-26 — Optional unreliable elevation/area

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** elevation/area is omitted or evidence is unreliable.

**When:** an operation evaluates optional geographic measurements.

**Then:** Do not require or present an unsupported measurement as established, or force a default replacement. Omission does not fail the mandatory baseline; reliable existing information is not silently erased.

**Trace:** D07; FR-009 Could; BR-010; UC-002/UC-004/UC-005; DI-011.

### PA-27 — Trusted actor attribution

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** a managed authenticated human/software/delegation context identifies the actual actor, while a request also supplies an arbitrary username/source author.

**When:** an important change is accepted.

**Then:** Attribute using trusted authentication/delegation context and record required change evidence; the caller-supplied label cannot forge actor identity. No token/provisioning mechanism is selected.

**Trace:** D11/D13; FR-021/FR-023; BR-007; UC-010 and important writes; DI-005/DI-009.

### PA-28 — Bounded assignment maintainer

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** P-M has assignment authority within a documented delegation but no Contributor or Verifier responsibility.

**When:** it attempts to approve its own retirement grant without independent approval authority, execute an unapproved/out-of-delegation privileged assignment, escalate its access or modify content without separate responsibility.

**Then:** Deny each unauthorized action without approving/assigning the requested privileged grant. Assignment responsibility alone is not Grant Approval Authority. Within-delegation execution needs independent human approval with matching recipient, operation, type and object/evidence/field scope; it does not imply content, verification, retirement or audit powers. PA-34 covers the valid execution path.

**Trace:** D09/D13/D14; FR-021/FR-022; BR-006; UC-015; DI-009.

### PA-29 — Host capabilities without standalone operations

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** the matrix marks standalone manual resolution and standalone enrichment N for all profiles.

**When:** an authorized host write encounters conflicting/incomplete input or a selected host integration invokes FR-020.

**Then:** Retain UC-012 explicit handling and required useful UC-009 integration under host guards. N adds no standalone permission/interface and removes neither FR-024 nor FR-020; provider/failure contracts remain Phase 3.

**Trace:** D03/D08/D09; QP-01; FR-020/FR-024; BR-008; UC-009/UC-012; DI-006/DI-009.

### PA-30 — New village missing current/common name

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** a new-village submission lacks a current/common name despite other supplied context.

**When:** it attempts creation.

**Then:** Reject under adopted S23-F02; do not fabricate a placeholder. This differs from accepted missing English alone and does not impose exactly one current name.

**Trace:** D02/D07; S23-F02; FR-001/FR-002/FR-025; BR-001/BR-002; UC-004; DI-001/DI-002.

### PA-31 — No invented broader organizational independence

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** two trusted distinct principals are involved, one editing and one verifying; their organizational relationship is known.

**When:** verification independence is evaluated.

**Then:** Enforce approved scope, same-principal authorship/material-modification denial and sufficient evidence. Do not claim an unapproved organization-wide/cross-principal exclusion rule; any broader independence policy needs a new explicit decision.

**Trace:** D09/D13; S23-F04; FR-022; BR-006/BR-014; UC-011; DI-009/DI-013.

### PA-32 — Real-data import requires source/rights evidence

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** a candidate real dataset has no completed provenance/usage-rights review or accepted evidence disposition.

**When:** real content import is proposed.

**Then:** Do not import on the strength of this plan or synthetic fixtures. Require S23-F06 source inventory, attributable claim context, usage/attribution-rights evidence and recorded human review; bounded deferral cannot authorize import.

**Trace:** D12; QP-07; S23-F06; BR-012; NFR-014; OQ-010; UC-002/UC-007 data dependency; DI-008.

### PA-33 — Exceptional permanent deletion is separate

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** P-T or P-A has only retirement or scoped audit authority.

**When:** it requests permanent deletion of content/evidence or a shared source.

**Then:** Do not treat T_C/G or D14 grant approval/assignment authority as deletion authority. Exceptional deletion requires independent documented authorization and justification plus evaluation of history/provenance/privacy/evidence consequences. Do not cascade shared-source loss; no physical deletion mechanism is selected.

**Trace:** D11/D14; S23-F05; FR-022/FR-023/FR-024; BR-006/BR-007/BR-013; UC-013/UC-014; DI-005/DI-012.

### PA-34 — Approved bounded grant assignment execution

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** an independently authorized human decision authority has approved a synthetic Contributor retirement grant for VA population only, identifying recipient/responsibility, operation, type, village scope and trustworthy approval context; P-M has independent delegation to execute that assignment.

**When:** P-M executes the exactly approved assignment; separately it attempts a different recipient, broader village/type scope, unusable approval evidence or execution outside its delegation.

**Then:** Allow only execution whose approval, delegation, recipient and scope match and whose applicable authentication/validity guards pass. Deny each mismatched/unapproved/out-of-delegation variant without the requested assignment. Do not infer self-approval, privilege inheritance, archive or deletion authority. This specifies a hypothetical future case, not an actual grant.

**Trace:** D14/D09/D11/D13; FR-021/FR-022; BR-006; UC-015; DI-009; U01 operational evidence dependency.

### PA-35 — Protected/unclassified disclosure and retired visibility

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** a current VA item has public-eligible descriptive fields, protected source/principal fields and an unclassified metadata field; a separate otherwise public item has been validly retired while retaining its internal classification.

**When:** each profile makes ordinary public retrieval requests, including explicit requests for protected/unclassified fields and the retired item.

**Then:** Do not disclose protected or unclassified fields through R and exclude retired content from ordinary public presentation. Return only approved eligible public data with uncertainty where applicable (PA-15). Retirement overrides ordinary public visibility without changing sensitivity semantics or choosing a physical enum/field. A protected/retired access attempt still needs its separate authorization; no full archive grant is inferred.

**Trace:** D15/D09/D11; S23-F01/F05; FR-022/FR-023/FR-024; BR-006/BR-007/BR-008/BR-013; UC-001–UC-003/UC-013/UC-014; DI-005/DI-006/DI-009/DI-012; U02 concrete inventory dependency.

### PA-36 — Adequate historical origin permits guarded admission

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** P-CV-A has W scope and proposes a new or materially revised important naming-origin/event claim with suitable identifiable traceable evidence. Synthetic variants use an archival reference with locator or documented oral testimony with attributable origin/context and suitable lawful use; no real rights are asserted.

**When:** the important historical assertion is evaluated under D16 and all applicable authorization, validity and village/context guards pass.

**Then:** The claim is eligible for admission as an established claim on adequate evidence. Preserve claim-level attribution; evidence does not guarantee truth, verification or D15 public eligibility. Do not reject solely because suitable evidence is not a written book or impose academic citations on all ordinary descriptions. Inadequate/vague evidence follows PA-19; D08 population exceptions remain unchanged.

**Trace:** D16/D04/D10/D15; FR-004/FR-013/FR-018 Should/FR-019 Must/FR-022/FR-024/FR-025; BR-002/BR-005/BR-006/BR-008; UC-005/UC-007/UC-008/UC-012; DI-004/DI-006/DI-009.

### PA-37 — Existing unsupported history has no automatic cleanup

**Status:** NOT EXECUTED — SPECIFICATION ONLY.

**Given:** previously accepted important historical information has incomplete origin evidence when D16 is adopted, and no new or material-update admission is requested.

**When:** the documentation policy takes effect or the record is encountered during an evidence review.

**Then:** Do not automatically delete, retire or modify the existing information merely because D16 was adopted. Any separate review/change needs its own documented authority and applicable guards; D16 supplies no cleanup permission. A later materially revised assertion must meet D16. Public eligibility remains an independent D15 question, so this no-cleanup rule does not authorize disclosure of protected/unclassified/retired content.

**Trace:** D16/D11/D15; FR-019/FR-022/FR-023/FR-024; BR-005/BR-006/BR-007/BR-008/BR-013; UC-007/UC-012/UC-013; DI-004/DI-005/DI-006/DI-012.

## Permission test specifications

**NOT EXECUTED — SPECIFICATION ONLY.** The canonical matrix lives only in [the decision record](STEP_2_3_DOMAIN_POLICY_DECISIONS.md#canonical-permission-matrix); this ledger derives one test specification per cell, not a second policy authority. Row order matches its 14 operations. Profile suffixes: P = Consumer profile, C = Contributor, V = Verifier, M = Access Maintainer.

For **each** PM row: **Given** the listed profile and a target in the operation's domain; **When** that operation is attempted; **Then** apply the listed code's following oracle. Each W/V/S/T_C/G specification includes both a guard-satisfied and a missing/invalid/out-of-scope-guard variant. None claims those real grants/configuration exist.

| Code | Per-cell oracle and negative variant |
|---|---|
| R | Allow eligible non-sensitive public knowledge without mandatory login; D15 excludes protected/unclassified fields and retired content and conveys uncertainty. Actual human classification authority/inventory remains U02; admission, citation or verification alone cannot widen R. |
| W | With valid authentication and explicit operation/type/object scope, allow a valid host write with required audit evidence. For new/materially revised important non-population history, apply D16 traceable-origin admission; do not alter D08 population exceptions. Missing identity/scope, invalid input or inadequate required origin must leave the requested mutation unapplied. |
| V | With valid independent Verifier scope and sufficient evidence for current identified meaning, allow assessment. Deny same-principal authorship/material modification even with multiple roles; missing scope or insufficient evidence cannot yield positive verification. |
| S | Allow only authenticated execution of independently human-approved grants within separate D14 delegation, matching recipient/operation/type/object or evidence/field scope and trustworthy evidence. Deny self-approved privileged grants, arbitrary approval, mismatched/unapproved assignments and unauthorized escalation. Content powers are not inherited. |
| T_C | Contributor responsibility alone denies retirement. Only a real separately human-approved contributor-scoped grant assigned within D14 delegation can allow bounded retirement; U01 actual appointments/recipient/scope/evidence remain prerequisites. Missing grant denies. Preserve evidence, exclude public presentation, never infer erasure rights. |
| G | Profile alone denies evidence access. Only a separately human-approved recipient and valid evidence/field scope assigned within D14 delegation allow bounded inspection after actual U01 evidence exists; missing scope/fields deny. No full archive or deletion authority. |
| D | With only the listed profile, deny the requested protected operation; no mutation/disclosure. Never auto-assign another responsibility to satisfy it. |
| N | Do not expose/authorize a standalone operation from this profile. Verify host UC-012/UC-009 capabilities remain available under their own guards, with no unsupported standalone endpoint requirement. |

| Specification | Operation | Profile | Expected code |
|---|---|---|---|
| PM-01-P | View Village Knowledge | Consumer | R |
| PM-01-C | View Village Knowledge | Contributor | R |
| PM-01-V | View Village Knowledge | Verifier | R |
| PM-01-M | View Village Knowledge | Access Maintainer | R |
| PM-02-P | Search / Filter / Sort / Page | Consumer | R |
| PM-02-C | Search / Filter / Sort / Page | Contributor | R |
| PM-02-V | Search / Filter / Sort / Page | Verifier | R |
| PM-02-M | Search / Filter / Sort / Page | Access Maintainer | R |
| PM-03-P | Retrieve Population History | Consumer | R |
| PM-03-C | Retrieve Population History | Contributor | R |
| PM-03-V | Retrieve Population History | Verifier | R |
| PM-03-M | Retrieve Population History | Access Maintainer | R |
| PM-04-P | Create Village Information | Consumer | D |
| PM-04-C | Create Village Information | Contributor | W |
| PM-04-V | Create Village Information | Verifier | D |
| PM-04-M | Create Village Information | Access Maintainer | D |
| PM-05-P | Edit Village / Geography / Economy | Consumer | D |
| PM-05-C | Edit Village / Geography / Economy | Contributor | W |
| PM-05-V | Edit Village / Geography / Economy | Verifier | D |
| PM-05-M | Edit Village / Geography / Economy | Access Maintainer | D |
| PM-06-P | Add / Correct Population | Consumer | D |
| PM-06-C | Add / Correct Population | Contributor | W |
| PM-06-V | Add / Correct Population | Verifier | D |
| PM-06-M | Add / Correct Population | Access Maintainer | D |
| PM-07-P | Maintain Historical Knowledge | Consumer | D |
| PM-07-C | Maintain Historical Knowledge | Contributor | W |
| PM-07-V | Maintain Historical Knowledge | Verifier | D |
| PM-07-M | Maintain Historical Knowledge | Access Maintainer | D |
| PM-08-P | Maintain Source Attribution | Consumer | D |
| PM-08-C | Maintain Source Attribution | Contributor | W |
| PM-08-V | Maintain Source Attribution | Verifier | D |
| PM-08-M | Maintain Source Attribution | Access Maintainer | D |
| PM-09-P | Verify Information | Consumer | D |
| PM-09-C | Verify Information | Contributor | D |
| PM-09-V | Verify Information | Verifier | V |
| PM-09-M | Verify Information | Access Maintainer | D |
| PM-10-P | Standalone Manual Conflict Resolution | Consumer | N |
| PM-10-C | Standalone Manual Conflict Resolution | Contributor | N |
| PM-10-V | Standalone Manual Conflict Resolution | Verifier | N |
| PM-10-M | Standalone Manual Conflict Resolution | Access Maintainer | N |
| PM-11-P | Retire Information | Consumer | D |
| PM-11-C | Retire Information | Contributor | T_C |
| PM-11-V | Retire Information | Verifier | D |
| PM-11-M | Retire Information | Access Maintainer | D |
| PM-12-P | Inspect Protected Audit Evidence | Consumer | D |
| PM-12-C | Inspect Protected Audit Evidence | Contributor | G |
| PM-12-V | Inspect Protected Audit Evidence | Verifier | G |
| PM-12-M | Inspect Protected Audit Evidence | Access Maintainer | G |
| PM-13-P | Manage Access Assignments | Consumer | D |
| PM-13-C | Manage Access Assignments | Contributor | D |
| PM-13-V | Manage Access Assignments | Verifier | D |
| PM-13-M | Manage Access Assignments | Access Maintainer | S |
| PM-14-P | Standalone External Enrichment | Consumer | N |
| PM-14-C | Standalone External Enrichment | Contributor | N |
| PM-14-V | Standalone External Enrichment | Verifier | N |
| PM-14-M | Standalone External Enrichment | Access Maintainer | N |

There are **56 distinct PM specifications**, covering all 14 rows × 4 profiles. PM-11-V/M are D, never T_C. PM-12-C/V/M are G, never automatic grants. A holder of several responsibilities must meet each operation's actual authority and cannot bypass PA-17. R does not expose sensitive evidence or confer verification/publication authority.

## Execution dependencies and traceability

Per-scenario references link to [requirements](../../requirements/FUNCTIONAL_REQUIREMENTS.md), [rules](../../requirements/BUSINESS_RULES.md), [UCs](../USE_CASES.md), [DIs](DOMAIN_RELATIONSHIPS.md) and the canonical D/QP/S23 decisions. Cases support requirements; they do not exhaust search/pagination, external failure, security configuration, consistency or mandatory performance testing. FR-011/FR-018 remain Should and FR-009 Could.

Before future execution, select the contract/tooling in the appropriate phase, implement behavior, resolve actual grant/field boundaries where needed and record test data, commands and outcomes. D16 resolves former P01/U03 core admission policy; application implementation and formal review remain pending. Actual D14 appointments/grants and D15 field classifications remain U01/U02 prerequisites for dependent execution. U04 requires real source/right evidence rather than these fixtures. [The review](STEP_2_3_POLICY_REVIEW.md) records documentation checks separately from future application execution. No coverage percentage, test pass count, load result or implementation success is inferred from this specification.
