# Member 4 — TEST-01 Permission Matrix & T_C/G Regression Evidence

Scope: [Plan 4 issue #29](https://github.com/Qaryati-Team/Qaryati/issues/29); D09/D11/D14/S23-F05, PA-21/22/23/33/34 and the 56 **PM specification cells**.

The synthetic tests check the current `permissionFor` mapping for all 14 operations × 4 profiles, exact operation/type/Village/object scope, real policy default-deny of privileged `T_C` in ordinary runtime, separate approved synthetic T_C in expressly privileged development fixture mode, lack of Contributor/Verifier/Maintainer role inheritance, independence of audit `G` from retirement `T_C`, and missing/invalid human-approval proof. Session/grant/role histories are synthetic and may not be used to issue real credentials.

**These are regression tests of a pure matrix and the existing IAM boundary, not execution of 56 end-to-end PM acceptance flows.** They demonstrate neither actual independent human U01 appointments nor allowed production retirement, nor retired public-visibility enforcement, typed D11 retirement audit, immutable retention/storage or source/public data classification. Actual U01, U02 and U04 evidence and a separately accepted retirement target/audit contract remain mandatory.

Run `npm test -- --runTestsByPath test/retirement-permission-matrix.spec.ts`, project CI, and report only the tests actually executed. Do not mark the parent Issue #29 complete on the basis of these tests.
