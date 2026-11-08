# Phase 3.6 — Docker, Configuration and Deployment Design

- **Status: PROPOSED — future implementation plan only.**
- **E13 owner direction:** A single API service + relational database with a future Docker-based reproducible topology is approved **as technical direction only**. Host/image versions, secrets and actual infrastructure remain unapproved; [E13](../planning/PHASE_3_M3_OWNER_TECHNICAL_APPROVAL_E13.md). No Dockerfiles, Compose files, infrastructure, deployment, domain, cloud account or working service have been created.
- **Date:** November 6, 2026
- **Authority:** [E12 restricted Phase 3 design permission](../planning/PHASE_3_DESIGN_AUTHORIZATION.md), not Phase 4 implementation authorization.
- **Requirement trace:** CON-006/013/015/016, NFR-009/011/012/013/014/016; [proposed ADR-001](adr/ADR-001-BACKEND-ARCHITECTURE-AND-FRAMEWORK.md), [ADR-002](adr/ADR-002-PERSISTENCE-AND-TRANSACTIONS.md) and [ADR-003](adr/ADR-003-AUTHENTICATION-AUTHORIZATION-AND-AUDIT.md).
- **Related:** [Integration design](EXTERNAL_API_INTEGRATION_DESIGN.md), [verification and k6 plan](VERIFICATION_AND_PERFORMANCE_PLAN.md), [REST API design](api/REST_API_CONTRACT.md).

## 1. Deployment objective and decision not yet made

The assignment requires **Docker** so that the application and required infrastructure start consistently, along with practical deployment/configuration instructions. It does **not** mandate a specific cloud host, public URL, Kubernetes cluster, reverse proxy, CI platform or frontend. Official submission/deployment expectations still need confirmation.

**Recommend a single backend service and one relational DB for the first delivery**, compatible with the **proposed** Modular Monolith / NestJS + TypeScript / PostgreSQL + TypeORM decisions. No technology is accepted solely by this plan. A replaceable external provider is reached outbound only after choosing and clearing rights. There is no required Redis, message broker, dedicated worker or production proxy unless later evidence justifies it.

### Conceptual deployment, not running infrastructure

```mermaid
flowchart TB
    Client["API client"]
    Edge["Controlled HTTP entry / optional TLS termination"]
    Backend["Single Qaryati API container (candidate)"]
    DB[("Relational database container (candidate)")]
    Remote["Approved external provider (future)"]
    Config["Injected secrets and environment config"]
    Client --> Edge
    Edge --> Backend
    Backend --> DB
    Backend -.->|Bounded outbound HTTPS only after approval| Remote
    Config -.-> Backend
    Config -.-> DB
```

This model separates **application and database network access** from untrusted clients; exposing the DB port to the public Internet is not an intended design. The real host/network, TLS termination and published port are **not selected** yet.

## 2. Proposed service configuration matrix

| Configuration area | Development | Test / CI candidate | Production-like candidate |
|---|---|---|---|
| API process | Approved single backend image with reload only if justified | Same build artifact or test-specific version; deterministic fixture/test process | Immutable pinned image digest/tag, no runtime code sync |
| Database | Approved relational database via local container; synthetic/approved dev data | Isolated disposable database and migration checks | Separate persistent volume/DB service, managed credentials and backups |
| Secrets | Local ignored environment/secret source, no repository token | Ephemeral injected test secrets and synthetic identities | Protected secret injection, least privilege, defined rotation |
| Outbound provider | Local stub by default until U04 and provider decision | Always local stub/fake, no test traffic to public third party | Allowlisted external provider hosts and approved terms/rights |
| Logs | Structured safe logs with local correlation | Structured output retained with test run/commit | Access-restricted rotation/retention after policy decision |
| Health | Readiness reflects DB connectivity; liveness minimal | Test startup/DB loss and recovery | Health accessible only as appropriate; no private configuration leaked |
| Public records | Not inferred from proposed U02 candidates | Only synthetic approvals/fixtures in isolated tests | Positive approved record+field policy required before publication |

Exact environment names, values, token/session configuration, connection pool limits, port mapping, backup location, retention, and TLS certificate/hosting provider are **open review decisions**, not placeholders to treat as production-ready.

## 3. Docker/Compose design requirements for later Phase 4

**Future service candidates:**
- `api` built from approved version-pinned Node/NestJS source, using a multi-stage build, minimal non-root runtime user, read-only filesystem where compatible, and no secrets embedded in image layers.
- `db` using an approved **pinned and reviewed** relational database image with durable volume and a dedicated least-privileged application account.
- Optional **one-off migrations job**, only after ADR-002/ERD/schema approvals and separate implementation authorization; **do not** run automatic schema sync in shared or production-like environments.
- Health/readiness support to avoid treating a started-but-unready database as ready. Docker Compose supports dependency conditions such as `service_healthy` based on a defined healthcheck; this is **a design option** and must be version-tested in the later environment. See [Docker official startup-order guidance](https://docs.docker.com/compose/how-tos/startup-order/).

**No Compose YAML, Dockerfile, executable migration, local DB startup or image pull is authored or executed by this document.**

A future authorized clean start should document: prerequisite Docker/Compose versions; how to generate **untracked** credentials; selected nonconflicting ports; image build; startup/health verification; safely approved migrations; API smoke GET/error; graceful shutdown; logs; test-data reset; and no-secrets cleanup. Use **human-reviewed instructions**, not commands that delete user volumes or real data by default.

## 4. Configuration and secret-management contract

Decide and document a validated configuration schema before implementation:

- **App:** environment/profile, bind address, trusted proxy/TLS behavior, public API base path `/api/v1`, max request body, timeouts and safe CORS origins.
- **DB:** separate host/port/database/user/secret and connection pool/timeouts; least privilege for application vs migrations; no root/superuser app credentials.
- **Identity:** the eventual ADR-003 issuer/session secret configuration, credential rotation, expiration, revocation and allowed browser/bearer use. No fake username/password defaults in submitted scripts.
- **Provider:** only approved known host/base URL/API credential; no arbitrary URL proxy, no unreviewed real source import; rate/retry/cache settings from selected provider policy.
- **Logs/telemetry:** safe request/correlation IDs, log levels, explicit redaction and no protected audit/source contact/token payload dumps.
- **Readiness:** DB connectivity and required dependency checks, but no secret/config detail in any public health response.

**Failure policy:** missing mandatory secrets, invalid issuer, broad privileged defaults or malformed database/provider configuration must result in a **safe startup/configuration error**, not fallback to insecure authentication or guest-write access. Local test fixtures may intentionally fake principals, but they are not operational grants and cannot authenticate against real source data.

No `.env` or password-bearing file is committed. A future `.env.example` can list **keys only**, without working secret values, following AGENTS.md and CON-013. Do not claim `.gitignore` alone prevents secret exposure—inspect diffs before every PR.

## 5. Data integrity, migrations, backups and access

- One trusted DB transaction context for accepted content revision, citations and mandatory D11 protected audit. No best-effort audit after commit.
- Migration versioning must be reviewed and reversible **where possible**; irreversible changes require a documented backup/rollback strategy. Never enable automatic destructive schema updates.
- Schema design must preserve competing same-year population observations, source-citation links per exact revision, historical claim revisions and sensitive fields. A migration must not silently add a unique village/year constraint, publicize an unknown field or erase retired information.
- Backups require protected location, approved restoration exercise, appropriate retention and tested access. Backup/restore/retention durations remain **pending human policy and deployment decisions**.
- Test databases and synthetic identity records must be isolated from any real production/source environment. Avoid exposing administrative DB ports, audit tables or source-private contacts through application views or debug endpoints.

## 6. Operational observability and resilience

- Structure logs by severity, request ID and safe module/event type. Authentication failure may be measured without emitting tokens, credentials or sensitive actor/source details into ordinary logs.
- Readiness versus liveness must be documented and tested; failure of a provider **does not** imply a crash or mandatory API-wide unavailability (NFR-001).
- Set bounded provider request timeout and application request timeouts per approved NFR-001–005 integration design; an external network request must not occur while holding DB mutation locks.
- Decide backup, restart, resource limits, startup/shutdown grace, log rotation, host network exposure and external TLS entry after actual target environment is known. No measured SLA, uptime target or public deployment is inferred.
- A simple one-service monolith can be scaled later only with evidence; avoid prematurely adding Kubernetes, Redis, queues, message bus, metrics stack or regional replicas.

## 7. Later reproducibility and smoke-test checklist

| Check ID | Human/executable verification required later |
|---|---|
| DEP-01 | Another team member starts approved API+DB from clean checkout using documented pinned versions and ignored secrets |
| DEP-02 | Health/readiness reports DB not-ready then ready without exposing credentials or internal metadata |
| DEP-03 | Safe startup fails on missing required secrets; no insecure default credentials or grants |
| DEP-04 | Approved migrations run once and validate revision/foreign-key constraints; no unreviewed schema sync |
| DEP-05 | /api/v1 valid/invalid request smoke tests match the final approved OpenAPI and safe Problem errors |
| DEP-06 | Container/API failure recovery preserves committed content, history and required protected audit context |
| DEP-07 | DB access is restricted; no public inbound DB port, source private contact or protected audit endpoint |
| DEP-08 | Provider failure/stub does not crash backend; no provider calls or real-data imports in unapproved tests |
| DEP-09 | Backups/restoration and destructive rollback risks reviewed with approved retention/data owners |
| DEP-10 | Reproducible evidence records commit, exact commands, tool versions, timings, outcome and tester identity |

Every item remains **NOT EXECUTED**. The university assignment may require a practical deployment demonstration later, but no specific host or public URL has been selected or demanded by the repo evidence.

## 8. M3 design review / approval

- [ ] Project Owner/team confirm permitted architecture, framework, persistence/ORM, security and required API contracts before infrastructure implementation.
- [ ] Choose supported/pinned application + DB image versions, approved source-license/secret handling and eventual Compose topology.
- [ ] Review DB/user separation, migrations, backups/restores, environment validation, health and safe logging.
- [ ] Clarify assignment submission/deployment channel and whether an online deployment is necessary.
- [ ] Approve clean-start/smoke evidence and a reproducible developer setup plan.
- [ ] Preserve U01 actual grant appointments, U02 field sign-off, U04 rights review and U05/formal Exit restrictions; **none are satisfied by a Docker design**.
- [ ] Obtain separate Phase 4/5 **implementation authorization** after the formal Phase 2 Exit and M3 acceptance; E12 covers only design documents.

## References

- [Docker Compose startup/health dependency documentation](https://docs.docker.com/compose/how-tos/startup-order/)
- [Project roadmap](../planning/PROJECT_ROADMAP.md)
- [Constraints](../requirements/CONSTRAINTS.md), [NFRs](../requirements/NON_FUNCTIONAL_REQUIREMENTS.md)
- [Formal Exit ledger](../analysis/PHASE_2_EXIT_REVIEW.md)
