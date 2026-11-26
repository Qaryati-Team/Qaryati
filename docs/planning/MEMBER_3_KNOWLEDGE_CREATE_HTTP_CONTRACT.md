# Knowledge creation request contract foundation

**PROPOSED / UNREGISTERED. No implemented or activated HTTP route.** Member 3, [Issue #28](https://github.com/Qaryati-Team/Qaryati/issues/28). Branch `feature/member3-knowledge-create-http-contract`; verified implementation base `43fb57d276446a5418801c96434fb656e69afc02`.

## Scope and exact mapping

This transport-only foundation consumes the actual merged [CreateKnowledgeCommand](../../src/modules/knowledge/application/knowledge-admission.ports.ts), [KnowledgeAdmission](../../src/modules/knowledge/application/knowledge-admission.ts) and existing [HTTP configuration](../../src/config/configure-app.ts). It does not duplicate admission, authenticate an actor, authorize a target, resolve a Source or own a transaction. No unmerged #106 code is imported. The Initial Population preflight stash and implementation pause are unaffected.

| Input                              | Required shape                                                | Application mapping                                     |
| ---------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------- |
| Separate intended path `villageId` | Opaque string accepted by VillageId factory; not a body field | `VillageId.from(villageId)`                             |
| Body `statement`                   | String, nonblank when mapped                                  | `KnowledgeStatement.from(statement)`                    |
| Body `origins`                     | Nonempty array of objects                                     | New immutable `InitialKnowledgeOrigin[]`                |
| `origins[].sourceId`               | Existing opaque Source reference string, nonblank when mapped | `SourceId.from(sourceId)`                               |
| `origins[].locator`                | Optional string; omitted is allowed, null/blank is invalid    | Supplied locator copied without normalization           |
| `origins[].usageContext`           | Optional string; omitted is allowed, null/blank is invalid    | Supplied use context copied without normalization       |
| Body `reason`                      | String, nonblank when mapped                                  | Existing nonblank text invariant, then `command.reason` |

The nonempty origins list mirrors the existing bounded important-creation handler's requirement for initial citations. It is not a universal policy for every historical workflow and does not decide D16 adequacy. No maximum size, taxonomy, identifier normalization, UUID-only rule or deduplication policy is invented. Repeated supplied uses and their order are retained. Actual body/parser operational limits remain a separate application-wide concern.

The [request classes](../../src/modules/knowledge/interface/http/create-knowledge.request.ts) use the repository's existing class-validator/class-transformer conventions. The [mapper](../../src/modules/knowledge/interface/http/create-knowledge.mapping.ts) captures supported own data properties, creates actual domain values and returns a fresh immutable allowlisted command. It never freezes caller-owned objects. It cannot return an admission receipt, evidence version, timestamp or publication decision.

Origins capture requires an ordinary dense array. It inspects its own length, keys and indexed data descriptors, checks key cardinality before length-driven iteration, and copies entries in index order. Sparse arrays, indexed accessors, extra string/symbol properties, own custom iterators and custom array prototypes are rejected without invoking indexed getters or the supplied iterator. Repeated Source references remain ordered and distinct. No arbitrary maximum length is added; caller-owned records and arrays are neither mutated nor frozen.

## Validation and authority ordering

Tests obtain the actual global ValidationPipe by invoking configureApp with a configuration-only app double. They do not define a weaker replacement pipe or create a controller/listener. The pipe uses whitelist, forbidNonWhitelisted, transform and suppressed validation target/value output. Ordinary unknown top-level/nested fields and unsupported authority fields that reach whitelist validation are rejected, as are missing fields, null and wrong types. Special-key stripping before transformation is described below; not every raw unknown property produces a rejection. Required text and identity semantics are checked by the existing factories/nonblank helper during mapping.

**Actual special-property behavior:** the installed Nest ValidationPipe runs `stripProtoKeys` before class transformation. It recursively removes own `__proto__` and `prototype` properties and non-built-in `constructor` values, including the object-valued JSON examples tested at body and origin level. These examples validate successfully after stripping; they are not rejected as unknown fields. The parsed input objects are modified by this existing pipeline, while transformed DTOs and mapped commands do not retain those fields or gain the supplied prototype. Direct mapper calls with those own extra properties are rejected. No global validation option or dependency behavior is changed here.

**Boundary limitation:** data-descriptor and array regressions exercise the mapper directly, after or separately from transformation. They do not prove that class-transformer/ValidationPipe validates every raw property before reading it. Ordinary JSON cannot encode JavaScript getters, custom iterators or Proxy objects. Reflective operations such as getPrototypeOf, ownKeys and getOwnPropertyDescriptor can themselves execute Proxy traps or throw; the mapper is not a sandbox and does not promise protection against arbitrary JavaScript behavior or global prototype tampering. The no-mutation guarantee applies to mapping, not the existing pipe's special-key stripping.

No actor, role, principal, scope, grant, approval, verification, importance or publication value is accepted. Village/claim identities, current revision, evidence version and server time cannot be injected through extra body properties. Inline Source descriptions and alternate Source-registration input are rejected; a SourceId remains intent, not rights or adequacy evidence.

**Ordering limitation:** a future real HTTP host must first use the existing trusted AuthenticationGuard/context boundary. Structural DTO validation and domain-factory mapping then occur before KnowledgeAdmission's exact scoped authorization. Therefore this foundation does not promise CreateVillage's exact domain-error-versus-denial ordering. It introduces no controller policy shortcut to mimic that ordering. No protected lookup occurs in the DTO or mapper.

KnowledgeAdmission and its merged creation composition retain application-owned Knowledge W, independent Source Attribution W, trusted D10/D16 admission, Source-use eligibility, mandatory typed Knowledge/Citation Audit, physical transaction ownership and SEC-02 final authorization. Valid transport input neither bypasses nor satisfies those checks. Missing real dependencies must continue to fail closed.

## Differences from the existing OpenAPI draft

The [REST contract](../architecture/api/REST_API_CONTRACT.md) and [OpenAPI draft](../architecture/api/openapi-proposal.json) still classify Knowledge routes as PROPOSED. This foundation is not conformance to every draft field:

- Draft KnowledgeWrite requires `kind` and uses `citations`/`changeReason`; the narrow proposed request instead matches current application `origins`/`reason` and rejects unsupported taxonomy.
- Draft CitationInput permits `sourceRef` or an inline SourceDescriptor. This request supports only existing `sourceId` references; it never auto-registers a Source.
- Draft UUID formats are not imposed on the actual opaque VillageId/SourceId values. Future URL encoding and any further transport limits require their own review.
- Draft citations are optional; this bounded important-creation command requires initial origins. Their shape/count does not prove lawful use or adequate origin.
- No response schema is supplied. Draft KnowledgeWriteReceipt fields such as evidenceVersion/result are not manufactured from the current admitted result. No recordedAt, kind, uncertainty, verification or public eligibility is invented.
- Actual ProblemResponse and the richer proposed Problem remain distinct. This slice chooses no mapping from factory/application failures to 400/403/404/409/422/503. ValidationPipe's structural 400 is existing behavior; safe errors and concealed existence must be reconciled before a controller is added.

No OpenAPI operation is modified or marked implemented. API-Dog import and request/response execution evidence remain future work for the reviewed HTTP contract.

## Disclosure and operational boundaries

This is protected write input, not a public Knowledge or Citation view. A permitted locator/use-context input is not permission to return that metadata. D15 pre-query record/field eligibility, U02 classification, U04 actual Source rights and D16 admission remain independent. Unclassified/private information stays undisclosed. Neither valid DTOs nor successful admission establish public permission.

No controller, module/runtime registration, endpoint, public response DTO, migration, source registration, lifecycle/current-meaning implementation, real grant or production provider is added. Material Revision and Citation attachment are separate contracts. The Initial Population implementation pause remains respected.

## Tests and evidence

[Contract tests](../../test/knowledge-create-http-contract.spec.ts) exercise the actual configured pipe, factory mapping, required/optional fields, opaque identifiers, malformed input, unknown/authority fields, inline Source/taxonomy rejection, preservation and isolation of supplied text, and absence of database/policy/admission/transaction calls from mapping alone. All examples are synthetic. No PostgreSQL behavior is introduced or required; database tests are NOT EXECUTED / NOT APPLICABLE for this transport-only slice.

Final defensive regressions cover indexed and nested getters (never invoked), own/inherited custom iterators (never invoked), ordinary and very large sparse arrays, extra enumerable/non-enumerable/symbol array properties, ordered repeated Source references, DTO/JSON array mapping and immutable output without mapper mutation of inputs. Additional actual-pipeline tests record special-key stripping at both request and origin level; a deliberate Proxy-trap test records the reflection limitation rather than asserting an arbitrary-JavaScript sandbox.

Historical checkpoint before defensive array refinements: `npm.cmd run typecheck`, `npm.cmd run build` and `npm.cmd run lint` PASS. Focused command `npm.cmd test -- --runTestsByPath test/knowledge-create-http-contract.spec.ts --silent`: **71 passed / 1 suite**. Full `npm.cmd test -- --silent`: **1594 passed / 39 suites**. Changed-file Prettier, whitespace (including untracked files), exact four-file scope and local documentation links PASS. These historical local results do not validate the later refinements or represent independent CI, PostgreSQL or activated endpoint evidence.

Final local results after the defensive refinements: typecheck, build and ESLint PASS; focused contract suite **91 passed / 1 suite**; full Jest **1614 passed / 39 suites**. Changed-file Prettier, whitespace including untracked files, exact four-file scope and local links PASS. PostgreSQL remains **NOT APPLICABLE / NOT EXECUTED**. No independent CI or activated HTTP route is claimed.

Before any HTTP activation: reconcile the proposed request with OpenAPI, accept minimal protected receipt and safe error mapping, supply real D16/Source-use/typed Audit dependencies, and demonstrate integrated HTTP/PostgreSQL authorization and rollback. This foundation does not complete Issue #28 or approve publication.
