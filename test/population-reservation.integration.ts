import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { DataSource } from 'typeorm';
import type {
  TransactionContext,
  TrustedPrincipal,
} from '../src/common/application/security-context';
import { DATABASE_MIGRATIONS } from '../src/database/database-options';
import { PopulationD11Audit1795820000000 } from '../src/modules/audit/infrastructure/population-d11-audit.migration';
import { PostgresPopulationD11Audit } from '../src/modules/audit/infrastructure/postgres-population-d11-audit';
import { PopulationReservationD11Audit1795920000000 } from '../src/modules/audit/infrastructure/population-reservation-d11-audit.migration';
import { PostgresPopulationReservationD11Audit } from '../src/modules/audit/infrastructure/postgres-population-reservation-d11-audit';
import {
  AuthenticationService,
  SessionIssuer,
} from '../src/modules/identity/application/authentication';
import { PolicyDecision } from '../src/modules/identity/application/policy';
import type {
  PopulationReservationAssignmentOperation,
  PopulationReservationAssignmentAuthority,
  PopulationReservationAudit,
  PopulationReservationAuditEvidence,
  PopulationReservationTarget,
} from '../src/modules/identity/application/population-reservation.ports';
import {
  AuthorityEntity,
  IDENTITY_ENTITIES,
  PrincipalEntity,
} from '../src/modules/identity/infrastructure/entities';
import { IdentityStore } from '../src/modules/identity/infrastructure/identity-store';
import { PopulationReservation1795900000000 } from '../src/modules/identity/infrastructure/population-reservation.migration';
import {
  PostgresInitialPopulationReservation,
  PostgresPopulationReservationIssuer,
} from '../src/modules/identity/infrastructure/postgres-population-reservation';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import { KnowledgeStorage1795160000000 } from '../src/modules/knowledge/infrastructure/persistence/knowledge.migration';
import {
  AdmitPopulationObservationHandler,
  type AdmitPopulationObservationCommand,
} from '../src/modules/population/application';
import type {
  InitialPopulationBinding,
  PreparedInitialPopulationCitation,
  ReservedPopulationTarget,
} from '../src/modules/population/application/initial-population-admission.ports';
import {
  PopulationContextEvidenceAssessment,
  PopulationObservationId,
  PopulationReferencePeriodPrecision,
  PopulationSubmissionIntent,
} from '../src/modules/population/domain';
import { InitialPopulationUnitOfWork } from '../src/modules/population/infrastructure/initial-population-unit-of-work';
import { PolicyPopulationAuthorization } from '../src/modules/population/infrastructure/population-policy.adapter';
import {
  POPULATION_ENTITIES,
  PopulationInitialRevision1800000000000,
  TypeOrmPopulationObservationRepository,
} from '../src/modules/population/infrastructure/persistence';
import type { CitationSourceUseBinding } from '../src/modules/sources/application/citation-source-use.ports';
import { SourceId } from '../src/modules/sources/domain/source-id';
import { citationPolicyRequest } from '../src/modules/sources/infrastructure/citation-identity-policy';
import {
  createInitialPopulationCitationParticipation,
  type InitialPopulationSourceUseAuthority,
} from '../src/modules/sources/infrastructure/initial-population-citation-participation';
import { CITATION_ENTITIES } from '../src/modules/sources/infrastructure/persistence/citation-evidence.entities';
import { CitationEvidence1795340000000 } from '../src/modules/sources/infrastructure/persistence/citation-evidence.migration';
import { ProtectedSources1795110000000 } from '../src/modules/sources/infrastructure/persistence/protected-source.migration';
import { TypeOrmCitationEvidenceRepository } from '../src/modules/sources/infrastructure/persistence/typeorm-citation-evidence.repository';
import { VillageId } from '../src/modules/village/domain';
import { runCleanup, villageHttpCleanupSteps } from './support/cleanup';
import { OwnedTestSchema } from './support/owned-test-schema';
import {
  combinedPopulationHandoff,
  type CombinedHandoffCase,
} from './support/combined-population-handoff';

const describePg =
  process.env.POPULATION_RESERVATION_TEST_ALLOW_SCHEMA === 'true'
    ? describe
    : describe.skip;
const profile = {
  schemaPrefix: 'pop_reservation_test_',
  markerPrefix: 'qaryati-pop-reservation-owner:',
};
const villageId = VillageId.from('reservation-test-village');
const sourceId = SourceId.from('reservation-test-source');
const command: AdmitPopulationObservationCommand = {
  intent: PopulationSubmissionIntent.NewObservation,
  villageId: villageId.value,
  count: '15',
  referencePeriod: {
    state: 'known',
    value: '1900',
    precision: PopulationReferencePeriodPrecision.Year,
  },
  source: {
    state: 'traceable',
    sourceReference: 'synthetic archive',
    citationContext: 'synthetic census',
  },
  contextualEvidence: PopulationContextEvidenceAssessment.Sufficient,
  changeReason: 'Synthetic Census admission',
};

function signal<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

async function bounded<T>(promise: Promise<T>) {
  const timeout = new AbortController();
  try {
    return await Promise.race([
      promise,
      delay(3000, undefined, { signal: timeout.signal }).then(() => {
        throw new Error('Timed out waiting for the PostgreSQL test barrier.');
      }),
    ]);
  } finally {
    timeout.abort();
  }
}

describePg('Member 1 Population reservations on PostgreSQL', () => {
  const schema = profile.schemaPrefix + randomUUID().replaceAll('-', '');
  let bootstrap: DataSource | undefined;
  let owned: OwnedTestSchema | undefined;
  let source: DataSource;
  let work: IdentityUnitOfWork;
  let iam: IdentityStore;
  let authentication: AuthenticationService;

  beforeAll(async () => {
    const { DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD } = process.env;
    const port = Number(DB_PORT);
    if (
      DB_HOST !== '127.0.0.1' ||
      !Number.isInteger(port) ||
      port < 1 ||
      port > 65535 ||
      DB_NAME !== 'qaryati_pop_reservation_test' ||
      DB_USER !== 'qaryati_test_user' ||
      !DB_PASSWORD
    ) {
      throw new Error(
        'Reservation tests require the dedicated loopback database and restricted role.',
      );
    }
    const options = {
      type: 'postgres' as const,
      host: DB_HOST,
      port,
      database: DB_NAME,
      username: DB_USER,
      password: DB_PASSWORD,
      synchronize: false,
      migrationsRun: false,
      connectTimeoutMS: 3000,
      logging: false as const,
    };
    bootstrap = await new DataSource(options).initialize();
    expect(
      await bootstrap.query(`SELECT current_database() AS db, current_user AS role,
      (rolsuper OR rolcreatedb OR rolcreaterole OR rolinherit OR rolreplication OR rolbypassrls
        OR has_schema_privilege('public', 'CREATE')) AS elevated FROM pg_roles WHERE rolname = current_user`),
    ).toEqual([{ db: DB_NAME, role: DB_USER, elevated: false }]);
    owned = new OwnedTestSchema(bootstrap, schema, profile);
    await owned.create();
    source = await new DataSource({
      ...options,
      schema,
      entities: [
        ...IDENTITY_ENTITIES,
        ...POPULATION_ENTITIES,
        ...CITATION_ENTITIES,
      ],
      migrations: [
        ...DATABASE_MIGRATIONS,
        ProtectedSources1795110000000,
        KnowledgeStorage1795160000000,
        CitationEvidence1795340000000,
        PopulationD11Audit1795820000000,
        PopulationReservation1795900000000,
        PopulationReservationD11Audit1795920000000,
        PopulationInitialRevision1800000000000,
      ],
      extra: {
        options: `-c search_path=${schema}`,
        max: 7,
        statement_timeout: 7500,
      },
    }).initialize();
    await source.runMigrations();
    work = new IdentityUnitOfWork(source);
    iam = new IdentityStore(source, work);
    authentication = new AuthenticationService(iam);
    await source.transaction(async (manager) => {
      await manager.query(
        "INSERT INTO village (id, identity_status) VALUES ($1, 'resolved')",
        [villageId.value],
      );
      await manager.query(
        "INSERT INTO village_name (village_id, name_ordinal, name_text) VALUES ($1, 0, 'Fixture Village')",
        [villageId.value],
      );
      await manager.query(
        "INSERT INTO village_name_role VALUES ($1, 0, 'current-common')",
        [villageId.value],
      );
      await manager.query(
        "INSERT INTO village_identity_fact VALUES ($1, 0, 'place', 'Fixture context')",
        [villageId.value],
      );
      await manager.query(
        "INSERT INTO village_administrative_affiliation (village_id, knowledge_state) VALUES ($1, 'unknown')",
        [villageId.value],
      );
      await manager.query(
        "INSERT INTO village_geographic_proximity VALUES ($1, 'unknown')",
        [villageId.value],
      );
    });
    await source.query(
      "INSERT INTO information_source (id,origin_type,origin_context) VALUES ($1,'archive','Fixture collection')",
      [sourceId.value],
    );
    await source.query(`CREATE TABLE fixture_reservation_audit (
      reservation_id uuid NOT NULL REFERENCES iam_population_reservation(id),
      grant_id uuid NOT NULL REFERENCES iam_authority(id),
      operation text NOT NULL,
      actor_id uuid NOT NULL REFERENCES iam_principal(id),
      occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
      PRIMARY KEY (reservation_id, operation)
    )`);
  }, 30000);

  afterAll(() =>
    runCleanup(villageHttpCleanupSteps({ source, owned, bootstrap })),
  );

  async function principal() {
    const id = randomUUID();
    await source
      .getRepository(PrincipalEntity)
      .insert({ id, kind: 'human', disabled: false });
    const credential = await new SessionIssuer(iam, () => true).issue(
      id,
      300000,
    );
    const result = await authentication.authenticate(
      `Bearer ${credential.token}`,
    );
    if (result.status !== 'authenticated')
      throw new Error('Synthetic authentication failed.');
    return { ...result, id };
  }

  async function fixture(
    options: {
      readonly noPopulation?: boolean;
      readonly denyAssignment?: boolean;
      readonly denyRevocation?: boolean;
      readonly noPrivilegedPolicy?: boolean;
      readonly wrongApproval?: boolean;
      readonly wrongRevokeApproval?:
        'issue' | 'different grant' | 'same reference';
      readonly approvalExpiry?: (
        operation: PopulationReservationAssignmentOperation,
      ) => number;
      readonly missingAudit?: boolean;
      readonly realD11Audit?: boolean;
      readonly skipRevocationProof?: boolean;
      readonly recheckAssignment?: () => boolean;
      readonly finalSourceUse?: () => boolean;
      readonly nativeCitation?: boolean;
      readonly combined?: CombinedHandoffCase;
      readonly foreignHandoff?: object;
      readonly auditHook?: (
        event: PopulationReservationAuditEvidence,
        tx: TransactionContext,
      ) => Promise<void>;
      readonly beforeRealAudit?: (
        event: PopulationReservationAuditEvidence,
        tx: TransactionContext,
      ) => Promise<void>;
    } = {},
  ) {
    const executor = await principal();
    const recipient = await principal();
    const approver = await principal();
    const target: PopulationReservationTarget = Object.freeze({
      villageId,
      sourceId,
      observationId: PopulationObservationId.from(randomUUID()),
      purpose: 'initial-population-admission',
    });
    const scope = {
      kind: 'object' as const,
      villageId: villageId.value,
      objectType: 'population-observation',
      objectId: target.observationId.value,
    };
    const from = new Date(Date.now() - 1000);
    const until = new Date(Date.now() + 300000);
    const approvalRequests: PopulationReservationAssignmentOperation[] = [];
    const grants = source.getRepository(AuthorityEntity);
    await grants.insert({
      id: randomUUID(),
      principalId: executor.id,
      responsibility: 'Access Maintainer',
      operation: 'Manage Access Assignments',
      informationType: 'Access Assignment',
      permission: 'S',
      scope,
      validFrom: from,
      expiresAt: until,
      approval: {
        approver: approver.id,
        executor: executor.id,
        recipient: executor.id,
        evidence: 'synthetic-s-approval',
        delegation: 'synthetic-s-delegation',
      },
    });
    if (!options.noPopulation) {
      await grants.insert({
        id: randomUUID(),
        principalId: recipient.id,
        responsibility: 'Contributor',
        operation: 'Add / Correct Population',
        informationType: 'Population Information',
        permission: 'W',
        scope: { kind: 'village', villageId: villageId.value },
        validFrom: from,
        expiresAt: until,
      });
    }
    const assignments: PopulationReservationAssignmentAuthority = {
      async authorize(request, tx) {
        approvalRequests.push(request.operation);
        if (
          options.denyAssignment ||
          (request.operation === 'revoke' && options.denyRevocation) ||
          request.executorId !== executor.id ||
          request.recipientId !== recipient.id ||
          request.target.villageId.value !== target.villageId.value ||
          request.target.sourceId.value !== target.sourceId.value ||
          request.target.purpose !== target.purpose ||
          request.target.observationId.value !== target.observationId.value ||
          request.authority.operation !== 'Maintain Source Attribution' ||
          request.authority.permission !== 'W' ||
          request.authority.informationType !== 'Source Attribution'
        )
          return undefined;
        let approvedRequest = request;
        if (options.wrongApproval)
          approvedRequest = { ...request, recipientId: executor.id };
        if (
          request.operation === 'revoke' &&
          options.wrongRevokeApproval === 'issue'
        )
          approvedRequest = {
            ...request,
            operation: 'issue' as typeof request.operation,
          };
        if (
          request.operation === 'revoke' &&
          options.wrongRevokeApproval === 'different grant'
        )
          approvedRequest = { ...request, originalGrantId: randomUUID() };
        const approved = Object.freeze({
          request: approvedRequest,
          approverId: approver.id,
          approvalReference:
            request.operation === 'revoke' &&
            options.wrongRevokeApproval !== 'same reference'
              ? 'fixture-revocation-approval'
              : 'fixture-approval',
          delegationReference: 'fixture-delegation',
          expiresAt:
            options.approvalExpiry?.(request.operation) ?? until.getTime(),
        });
        if (
          request.operation === 'revoke' &&
          options.realD11Audit &&
          !options.skipRevocationProof
        ) {
          // The independent assignment decision participant, not the Audit
          // adapter, persists the fresh operation-specific authorization.
          await work.manager(tx).query(
            `INSERT INTO population_reservation_d11_revocation_approval
              (reservation_id,original_grant_id,recipient_id,executor_id,
               approver_id,approval_ref,delegation_ref,approval_expires_at)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
            [
              request.reservationId,
              request.originalGrantId,
              request.recipientId,
              request.executorId,
              approved.approverId,
              approved.approvalReference,
              approved.delegationReference,
              new Date(approved.expiresAt),
            ],
          );
        }
        return approved;
      },
      async recheck(approval) {
        return (
          approval.approverId === approver.id &&
          (options.recheckAssignment?.() ?? true)
        );
      },
    };
    const realD11 = new PostgresPopulationReservationD11Audit(
      authentication,
      work,
    );
    const lifecycleAudit: PopulationReservationAudit = {
      async append(event, tx) {
        const actor = authentication.actor(event.actor);
        if (!actor) throw new Error('Missing fixture actor.');
        await work
          .manager(tx)
          .query(
            'INSERT INTO fixture_reservation_audit (reservation_id, grant_id, operation, actor_id) VALUES ($1,$2,$3,$4)',
            [
              event.reservationId,
              event.originalGrantId,
              event.operation,
              actor.id,
            ],
          );
        await options.beforeRealAudit?.(event, tx);
        if (options.realD11Audit) await realD11.append(event, tx);
        await options.auditHook?.(event, tx);
        return true;
      },
    };
    const policy = new PolicyDecision(
      authentication,
      iam,
      work,
      !options.noPrivilegedPolicy,
    );
    const adapter = new PostgresInitialPopulationReservation(
      work,
      iam,
      authentication,
      policy,
      options.missingAudit
        ? (undefined as unknown as PopulationReservationAudit)
        : lifecycleAudit,
    );
    const issuer = new PostgresPopulationReservationIssuer(
      work,
      iam,
      authentication,
      policy,
      assignments,
      options.missingAudit
        ? (undefined as unknown as PopulationReservationAudit)
        : lifecycleAudit,
    );
    const issue = (lifetime = 60000) =>
      issuer.issue(
        executor.principal,
        recipient.principal,
        target,
        lifetime,
        'Synthetic assignment',
      );
    const d11 = new PostgresPopulationD11Audit(authentication, work);
    const sourceUse = new WeakMap<
      TransactionContext,
      {
        initial: InitialPopulationBinding;
        citation: CitationSourceUseBinding;
        decision: object;
      }
    >();
    const sourceAuthority: InitialPopulationSourceUseAuthority = {
      // Synthetic intended-target rights, bound to the original decisions
      // and transaction. This fixture conveys no operational U04 rights.
      async evaluate(initial, citation, tx) {
        if (
          sourceUse.has(tx) ||
          authentication.actor(initial.principal)?.id !== recipient.id ||
          initial.purpose !== target.purpose ||
          !initial.observationId.equals(target.observationId) ||
          !initial.villageId.equals(target.villageId) ||
          !initial.sourceId.equals(target.sourceId) ||
          citation.principal !== initial.principal ||
          citation.actorId !== recipient.id ||
          citation.purpose !== 'citation-attachment' ||
          !citation.sourceId.equals(initial.sourceId) ||
          citation.target.kind !== 'population-observation' ||
          !citation.target.observationId.equals(initial.observationId) ||
          !citation.target.villageId.equals(initial.villageId)
        ) {
          return { status: 'denied' };
        }
        const decision = Object.freeze({});
        sourceUse.set(tx, { initial, citation, decision });
        return {
          status: 'allowed',
          binding: citation,
          decision,
          expiresAt: until.getTime(),
        };
      },
      async recheck(decision, initial, citation, tx) {
        const original = sourceUse.get(tx);
        return (
          original?.initial === initial &&
          original.citation === citation &&
          original.decision === decision &&
          (options.finalSourceUse?.() ?? true)
        );
      },
    };
    const assessor = options.combined ? await principal() : undefined;
    const combined =
      options.combined && assessor
        ? combinedPopulationHandoff({
            work,
            authentication,
            policy,
            reservation: adapter,
            audit: d11,
            sourceUse: sourceAuthority,
            assessor: assessor.principal,
            assessorId: assessor.id,
            mode: options.combined,
            foreignHandoff: options.foreignHandoff,
          })
        : undefined;
    const native = options.nativeCitation
      ? createInitialPopulationCitationParticipation({
          work,
          authentication,
          policy,
          reservation: adapter,
          audit: d11,
          eventIds: { next: randomUUID },
          sourceUse: sourceAuthority,
        })
      : undefined;
    const prepared = new WeakMap<
      TransactionContext,
      PreparedInitialPopulationCitation
    >();
    const citation = new TypeOrmCitationEvidenceRepository(
      work,
      {
        async authorize(t, s, p, tx) {
          const decision = prepared.get(tx);
          return decision &&
            t.kind === 'population' &&
            t.observationId.equals(decision.binding.observationId) &&
            t.villageId.equals(decision.binding.villageId) &&
            s.equals(decision.binding.sourceId) &&
            p === decision.binding.principal
            ? { actorId: recipient.id }
            : undefined;
        },
        async participates(tx) {
          return work.manager(tx).queryRunner?.isTransactionActive === true;
        },
        async recheck(tx) {
          return prepared.has(tx);
        },
      },
      d11,
    );
    const repository = new TypeOrmPopulationObservationRepository(work);
    const handler = new AdmitPopulationObservationHandler({
      principalResolver: authentication,
      authorization: new PolicyPopulationAuthorization(policy),
      repository,
      unitOfWork: new InitialPopulationUnitOfWork(work),
      idSupplier: { next: () => target.observationId },
      audit: d11,
      contextualEvidenceAssessor: combined?.assessment,
      initialAdmission: combined?.participants ??
        native ?? {
          reservation: adapter,
          citation: {
            async prepare(binding, tx) {
              if (
                binding.sourceId !== sourceId ||
                (options.finalSourceUse?.() ?? true) !== true
              )
                return { status: 'denied' } as const;
              const decision = Object.freeze({
                status: 'prepared' as const,
                binding,
                recheck: async () =>
                  prepared.get(tx) === decision &&
                  (options.finalSourceUse?.() ?? true),
              });
              prepared.set(tx, decision);
              return decision;
            },
            async appendInitial(
              decision,
              observation,
              expectedEvidenceVersion,
              reason,
              tx,
            ) {
              if (decision !== prepared.get(tx))
                throw new Error('Invalid fixture Citation participation.');
              d11.bindCitationActor(tx, decision.binding.principal);
              const result = await citation.appendPopulation(
                {
                  kind: 'population',
                  observationId: observation.id,
                  villageId: observation.villageId,
                },
                {
                  eventId: randomUUID(),
                  sourceId: decision.binding.sourceId,
                  expectedEvidenceVersion,
                  reason,
                },
                decision.binding.principal,
                tx,
              );
              if (result.evidenceVersion !== 1)
                throw new Error('Unexpected fixture head.');
              return {
                kind: 'population-citation-event',
                eventId: result.eventId,
                evidenceVersion: 1,
              };
            },
          },
        },
    });
    const admissionCommand: AdmitPopulationObservationCommand = combined
      ? {
          ...command,
          referencePeriod: { state: 'unknown' },
          contextualEvidence: PopulationContextEvidenceAssessment.Insufficient,
        }
      : command;
    const admit = (
      reserved: ReservedPopulationTarget,
      input = admissionCommand,
    ) => handler.executeReserved(input, recipient.context, reserved);
    const binding = (reserved: ReservedPopulationTarget) =>
      Object.freeze({
        ...reserved,
        villageId,
        principal: recipient.principal,
        purpose: target.purpose,
      });
    return {
      executor,
      recipient,
      approver,
      target,
      issuer,
      issue,
      admit,
      adapter,
      binding,
      policy,
      approvalRequests,
      combined,
      assessor,
    };
  }

  async function state(
    reserved: Pick<ReservedPopulationTarget, 'reservationId'>,
    manager = source.manager,
  ) {
    const [row] = await manager.query<
      {
        state: string;
        grant: string;
        grantRevoked: boolean;
        observation: boolean;
        revision: {
          observationId: string;
          number: number;
          count: string;
          periodState: string;
          periodValue: string | null;
          periodPrecision: string | null;
          recordedAt: string;
          recordedAtPreserved: boolean;
        } | null;
        revisionHead: { observationId: string; number: number } | null;
        head: string | null;
        citation: string | null;
        audit: number;
        lifecycle: string[];
      }[]
    >(
      `SELECT r.state, r.grant_id AS grant, g.revoked AS "grantRevoked",
      EXISTS (SELECT 1 FROM population_observation WHERE id = r.observation_id) AS observation,
      (SELECT jsonb_build_object(
         'observationId', rev.observation_id,
         'number', rev.revision_number, 'count', rev.population_count::text,
         'periodState', rev.reference_period_state, 'periodValue', rev.reference_period_value,
         'periodPrecision', rev.reference_period_precision,
         'recordedAt', to_char(rev.recorded_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
         'recordedAtPreserved', rev.recorded_at = o.recorded_at)
       FROM population_revision rev LEFT JOIN population_observation o ON o.id = rev.observation_id
       WHERE rev.observation_id = r.observation_id) AS revision,
      (SELECT jsonb_build_object('observationId', h.observation_id, 'number', h.revision_number)
       FROM population_revision_head h WHERE h.observation_id = r.observation_id) AS "revisionHead",
      (SELECT h.evidence_version FROM population_citation_head h WHERE h.observation_id = r.observation_id) AS head,
      (SELECT e.event_id FROM population_citation_event e WHERE e.observation_id = r.observation_id) AS citation,
      (SELECT count(*)::int FROM population_d11_audit_event a
       WHERE a.observation_id = r.observation_id OR a.citation_event_id IN
         (SELECT e.event_id FROM population_citation_event e WHERE e.observation_id = r.observation_id)) AS audit,
      ARRAY(SELECT a.operation FROM fixture_reservation_audit a WHERE a.reservation_id = r.id ORDER BY a.operation) AS lifecycle
      FROM iam_population_reservation r JOIN iam_authority g ON g.id = r.grant_id
      WHERE r.id = $1`,
      [reserved.reservationId],
    );
    return row;
  }

  const available = {
    state: 'available',
    grantRevoked: false,
    observation: false,
    revision: null,
    revisionHead: null,
    head: null,
    citation: null,
    audit: 0,
    lifecycle: ['assignment', 'issuance'],
  };

  async function lifecycleActions(
    reservationId: string,
    manager = source.manager,
  ) {
    const rows = await manager.query<{ action: string }[]>(
      'SELECT action FROM population_reservation_d11_audit_event WHERE reservation_id=$1 ORDER BY action',
      [reservationId],
    );
    return rows.map(({ action }) => action);
  }

  async function pid(tx: TransactionContext) {
    const [row] = await work
      .manager(tx)
      .query<{ pid: number }[]>('SELECT pg_backend_pid() AS pid');
    return row.pid;
  }

  async function waitForBlocking(
    holder: number,
    waitingFor: 'iam' | 'reservation',
  ) {
    for (let i = 0; i < 125; i++) {
      const rows = await source.query<{ pid: number }[]>(
        'SELECT pid FROM pg_stat_activity WHERE $1 = ANY(pg_blocking_pids(pid)) AND query LIKE $2',
        [
          holder,
          waitingFor === 'iam'
            ? '%pg_advisory_xact_lock%'
            : '%iam_population_reservation%FOR UPDATE%',
        ],
      );
      if (rows.length > 0) return;
      await delay(20);
    }
    throw new Error('Expected PostgreSQL lock blocker was not observed.');
  }

  function hold(operation: PopulationReservationAuditEvidence['operation']) {
    const entered = signal<number>();
    const release = signal<void>();
    return {
      entered,
      release,
      auditHook: async (
        event: PopulationReservationAuditEvidence,
        tx: TransactionContext,
      ) => {
        if (event.operation === operation) {
          entered.resolve(await pid(tx));
          await bounded(release.promise);
        }
      },
    };
  }

  async function awaitExpiry(
    reserved: ReservedPopulationTarget,
    tx?: TransactionContext,
  ) {
    const manager = tx ? work.manager(tx) : source.manager;
    await manager.query(
      `SELECT pg_sleep(GREATEST(0, EXTRACT(epoch FROM expires_at - clock_timestamp())) + 0.01)
      FROM iam_population_reservation WHERE id = $1`,
      [reserved.reservationId],
    );
  }

  it('commits the original grant, observation, heads, distinct real D11 events and exact consumption once', async () => {
    const consumption = hold('consumption');
    const count = '900719925474099312345678901';
    let staged: Awaited<ReturnType<typeof state>> | undefined;
    const f = await fixture({
      realD11Audit: true,
      nativeCitation: true,
      async auditHook(event, tx) {
        if (event.operation !== 'consumption') return;
        const manager = work.manager(tx);
        expect(manager.queryRunner?.isTransactionActive).toBe(true);
        staged = await state(event, manager);
        await consumption.auditHook(event, tx);
      },
    });
    const reserved = await f.issue();
    const original = await state(reserved);
    expect(original).toMatchObject(available);
    const admission = f.admit(reserved, {
      ...command,
      count,
      referencePeriod: {
        state: 'known',
        value: '2024-02-29',
        precision: PopulationReferencePeriodPrecision.Day,
      },
    });
    let settled = false;
    void admission.then(
      () => {
        settled = true;
      },
      () => {
        settled = true;
      },
    );
    let receipt: Awaited<typeof admission>;
    try {
      await bounded(consumption.entered.promise);
      expect(staged).toMatchObject({
        state: 'consumed',
        observation: true,
        revision: {
          observationId: reserved.observationId.value,
          number: 1,
          count,
          periodState: 'known',
          periodValue: '2024-02-29',
          periodPrecision: 'day',
          recordedAt: expect.stringMatching(/\.\d{6}Z$/),
          recordedAtPreserved: true,
        },
        revisionHead: {
          observationId: reserved.observationId.value,
          number: 1,
        },
        head: '1',
        citation: expect.any(String),
        audit: 2,
      });
      expect(await state(reserved)).toEqual(original);
      expect(await lifecycleActions(reserved.reservationId)).toEqual([
        'PopulationReservationGrantAssigned',
        'PopulationReservationIssued',
      ]);
      expect(settled).toBe(false);
    } finally {
      consumption.release.resolve();
      receipt = await admission;
    }
    expect(await state(reserved)).toEqual({
      state: 'consumed',
      grant: original.grant,
      grantRevoked: false,
      observation: true,
      revision: staged?.revision,
      revisionHead: staged?.revisionHead,
      head: '1',
      citation: receipt.citation.eventId,
      audit: 2,
      lifecycle: ['assignment', 'consumption', 'issuance'],
    });
    expect(receipt.citation.evidenceVersion).toBe(1);
    const lifecycle = await source.query(
      `SELECT action, original_grant_id, recipient_id, actor_id,
        consumed_observation_id, occurred_at
       FROM population_reservation_d11_audit_event
       WHERE reservation_id=$1 ORDER BY action`,
      [reserved.reservationId],
    );
    expect(lifecycle).toHaveLength(3);
    expect(lifecycle.map((row: { action: string }) => row.action)).toEqual([
      'PopulationReservationConsumed',
      'PopulationReservationGrantAssigned',
      'PopulationReservationIssued',
    ]);
    expect(
      lifecycle.every(
        (row: { original_grant_id: string }) =>
          row.original_grant_id === original.grant,
      ),
    ).toBe(true);
    expect(
      lifecycle.every(
        (row: { recipient_id: string }) => row.recipient_id === f.recipient.id,
      ),
    ).toBe(true);
    expect(lifecycle[0]).toMatchObject({
      actor_id: f.recipient.id,
      consumed_observation_id: reserved.observationId.value,
    });
    expect(lifecycle[1].actor_id).toBe(f.executor.id);
    expect(lifecycle[2].actor_id).toBe(f.executor.id);
    await expect(f.admit(reserved)).rejects.toMatchObject({
      outcome: 'not-authorized',
    });
    expect(
      await source.query(
        'SELECT count(*) AS count FROM population_reservation_d11_audit_event WHERE reservation_id=$1',
        [reserved.reservationId],
      ),
    ).toEqual([{ count: '3' }]);
  });

  describe('Combined Population Source-use handoff on PostgreSQL', () => {
    afterEach(() => jest.restoreAllMocks());

    async function persisted(
      reserved: ReservedPopulationTarget,
      eventId: string,
      manager = source.manager,
    ) {
      const [consumption] = await manager.query(
        `SELECT consumed_observation_id AS observation, consumed_by_xact::text AS xid
         FROM iam_population_reservation WHERE id=$1`,
        [reserved.reservationId],
      );
      return {
        // The shared reservation snapshot reads both trigger-written revision rows.
        state: await state(reserved, manager),
        consumption,
        observation: await manager.query<
          {
            id: string;
            village_id: string;
            count: string;
            period: string;
            period_value: string | null;
            period_precision: string | null;
            recorded_at: string;
          }[]
        >(
          `SELECT id, village_id, population_count::text AS count, reference_period_state AS period,
            reference_period_value AS period_value, reference_period_precision AS period_precision,
            to_char(recorded_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS recorded_at
           FROM population_observation WHERE id=$1`,
          [reserved.observationId.value],
        ),
        receipt: await manager.query(
          `SELECT event_id, observation_id, source_id, actor_id, evidence_version::text AS version
           FROM population_citation_event WHERE event_id=$1 OR observation_id=$2`,
          [eventId, reserved.observationId.value],
        ),
        audits: await manager.query(
          `SELECT action, observation_id, citation_event_id, actor_id, reason
           FROM population_d11_audit_event WHERE observation_id=$1 OR citation_event_id=$2
           ORDER BY action`,
          [reserved.observationId.value, eventId],
        ),
        lifecycle: await manager.query(
          'SELECT * FROM population_reservation_d11_audit_event WHERE reservation_id=$1 ORDER BY action',
          [reserved.reservationId],
        ),
      };
    }

    function expectInitialRevision(
      snapshot: Awaited<ReturnType<typeof persisted>>,
      observationId: string,
    ) {
      expect(snapshot.observation).toEqual([
        {
          id: observationId,
          village_id: villageId.value,
          count: command.count,
          period: 'unknown',
          period_value: null,
          period_precision: null,
          recorded_at: expect.stringMatching(/\.\d{6}Z$/),
        },
      ]);
      expect(snapshot.state.revision).toEqual({
        observationId,
        number: 1,
        count: command.count,
        periodState: 'unknown',
        periodValue: null,
        periodPrecision: null,
        recordedAt: snapshot.observation[0].recorded_at,
        recordedAtPreserved: true,
      });
      expect(snapshot.state.revisionHead).toEqual({ observationId, number: 1 });
    }

    async function combinedFixture(
      mode: CombinedHandoffCase,
      foreignHandoff?: object,
    ) {
      const entered = signal<number>();
      const release = signal<void>();
      const staged: Awaited<ReturnType<typeof persisted>>[] = [];
      let auditRejected = false;
      if (mode === 'required Audit failure') {
        const append = PostgresPopulationReservationD11Audit.prototype.append;
        jest
          .spyOn(PostgresPopulationReservationD11Audit.prototype, 'append')
          .mockImplementation(async function (
            this: PostgresPopulationReservationD11Audit,
            event,
            tx,
          ) {
            if (event.operation !== 'consumption')
              return append.call(this, event, tx);
            try {
              return await append.call(this, { ...event, reason: '' }, tx);
            } catch (error) {
              auditRejected =
                error instanceof Error &&
                error.message ===
                  'Required Population reservation lifecycle D11 failed.';
              throw error;
            }
          });
      }
      const f = await fixture({
        realD11Audit: true,
        combined: mode,
        foreignHandoff,
        beforeRealAudit: async (event, tx) => {
          if (
            mode === 'required Audit failure' &&
            event.operation === 'consumption'
          ) {
            staged.push(
              await persisted(
                { ...event.target, reservationId: event.reservationId },
                combined.eventId,
                work.manager(tx),
              ),
            );
          }
        },
        auditHook: async (event, tx) => {
          if (event.operation !== 'consumption') return;
          staged.push(
            await persisted(reserved, combined.eventId, work.manager(tx)),
          );
          await combined.afterConsumption(tx);
          if (mode === 'success') {
            entered.resolve(await pid(tx));
            await bounded(release.promise);
          }
        },
      });
      const combined = f.combined!;
      const reserved = await f.issue();
      const before = await persisted(reserved, combined.eventId);
      expect(before.state).toMatchObject(available);
      expect(before.consumption).toEqual({ observation: null, xid: null });
      expect(before.observation).toEqual([]);
      expect(before.receipt).toEqual([]);
      expect(before.audits).toEqual([]);
      expect(
        before.lifecycle.map(({ action }: { action: string }) => action),
      ).toEqual([
        'PopulationReservationGrantAssigned',
        'PopulationReservationIssued',
      ]);
      return {
        ...f,
        combined,
        reserved,
        before,
        entered,
        release,
        staged,
        get auditRejected() {
          return auditRejected;
        },
      };
    }

    it('commits combined PA-08 admission with one original Source-use decision and no staged visibility', async () => {
      const sql = jest.spyOn(source.logger, 'logQuery');
      const f = await combinedFixture('success');
      const { combined: c, reserved } = f;
      const reader = source.createQueryRunner();
      await reader.connect();
      const admission = f.admit(reserved);
      let settled = false;
      void admission.then(
        () => {
          settled = true;
        },
        () => {
          settled = true;
        },
      );
      try {
        const ownerPid = await bounded(f.entered.promise);
        expect(
          await reader.query('SELECT pg_backend_pid() AS pid'),
        ).not.toEqual([{ pid: ownerPid }]);
        expect(await persisted(reserved, c.eventId, reader.manager)).toEqual(
          f.before,
        );
        expect(settled).toBe(false);
      } finally {
        f.release.resolve();
        await Promise.allSettled([admission]);
        await reader.release();
      }

      const result = await admission;
      const original = c.context!;
      const [initial, citation, tx] = jest.mocked(c.use.evaluate).mock.calls[0];
      const [assessment] = jest.mocked(c.assessment.assess).mock.calls[0];
      const [read] = c.readRights.evaluate.mock.calls[0];
      expect(c.use.evaluate).toHaveBeenCalledTimes(1);
      expect(c.directPermits).not.toHaveBeenCalled();
      expect(c.standaloneSourceUse.evaluate).not.toHaveBeenCalled();
      expect(c.standaloneSourceUse.recheck).not.toHaveBeenCalled();
      // The bridge adds one protected-evidence check. Source-use recognition
      // must neither evaluate again nor register a second final authorization.
      expect(c.evidenceRegistrations).toBe(1);
      expect(c.use.recheck).toHaveBeenCalled();
      const originalDecision = await jest.mocked(c.use.evaluate).mock.results[0]
        .value;
      expect(originalDecision.status).toBe('allowed');
      if (originalDecision.status !== 'allowed')
        throw new Error('Missing original decision');
      const sourceChecks = jest.mocked(c.use.recheck).mock.calls;
      expect(
        sourceChecks.every(
          ([decision, binding, source, unit]) =>
            decision === originalDecision.decision &&
            binding === initial &&
            source === citation &&
            unit === tx,
        ),
      ).toBe(true);
      expect(initial).toBe(original.binding);
      expect(citation).toBe(original.sourceUse);
      expect(authentication.identity(initial.principal)).toEqual(
        authentication.identity(f.recipient.principal),
      );
      expect(initial).toMatchObject({
        reservationId: reserved.reservationId,
        sourceId,
        villageId,
        observationId: reserved.observationId,
        purpose: 'initial-population-admission',
      });
      expect(citation.principal).toBe(initial.principal);
      expect(citation.sourceId).toBe(initial.sourceId);
      expect(citation.actorId).toBe(f.recipient.id);
      expect(citation.target.kind).toBe('population-observation');
      if (citation.target.kind !== 'population-observation')
        throw new Error('Missing original target');
      expect(citation.target.observationId).toBe(initial.observationId);
      expect(citation.target.villageId).toBe(initial.villageId);
      expect(original.handoff).toBeDefined();
      expect(c.handoffRecheck).toHaveBeenCalled();
      expect(
        c.handoffRecheck.mock.calls.every(
          ([token, binding, eventId, unit, sourceBinding]) =>
            token === original.handoff &&
            binding === initial &&
            eventId === c.eventId &&
            unit === tx &&
            sourceBinding === citation,
        ),
      ).toBe(true);
      expect(read.binding).toBe(initial);
      expect(read.principal).toBe(f.assessor?.principal);
      expect(read.actorId).toBe(f.assessor?.id);
      expect(read.transaction).toBe(tx);
      expect(assessment.binding).toBe(initial);
      expect(assessment.evidence.snapshot).toMatchObject({
        contentVersionId: c.originalVersion,
        plannedCitationEventId: c.eventId,
        actorId: f.recipient.id,
      });
      expect(Object.isFrozen(assessment.evidence.snapshot)).toBe(true);
      expect(c.assessment.recheck).toHaveBeenCalledTimes(1);
      expect(jest.mocked(c.assessment.recheck).mock.calls[0][0]).toBe(
        assessment,
      );
      expect(jest.mocked(c.assessment.recheck).mock.calls[0][2]).toEqual(
        c.returnedReceipt,
      );
      expect(result.citation).toEqual(c.returnedReceipt);

      const [physical] = c.checkpoints;
      expect(c.checkpoints.length).toBeGreaterThan(1);
      expect(
        c.checkpoints.every(
          ({ manager, runner, pid, xid }) =>
            manager === physical.manager &&
            runner === physical.runner &&
            pid === physical.pid &&
            xid === physical.xid,
        ),
      ).toBe(true);
      const queries = sql.mock.calls
        .filter(([, , runner]) => runner === physical.runner)
        .map(([query]) => query);
      const ordering = [
        /pg_advisory_xact_lock_shared\(72619, 26\)/,
        /FROM iam_population_reservation WHERE id = \$1 FOR UPDATE/,
        /FROM population_observation WHERE id=\$1 AND village_id=\$2 FOR UPDATE/,
        /UPDATE population_citation_head SET evidence_version/,
        /SET CONSTRAINTS ALL IMMEDIATE/,
      ].map((expected) => queries.findIndex((query) => expected.test(query)));
      expect(
        ordering.every((at, i) => at >= 0 && (i === 0 || ordering[i - 1] < at)),
      ).toBe(true);
      const finalSql = queries.slice(ordering.at(-1)! + 1);
      expect(finalSql).toContain('SELECT clock_timestamp() AS checked_at');
      expect(
        finalSql.some((query) =>
          /advisory_xact_lock|FOR UPDATE|FOR SHARE/.test(query),
        ),
      ).toBe(false);
      // Issuance also mentions the ObservationId. Check only the actual
      // admission writes, with exact counts and the owning query runner.
      const expectedWrites = [
        'population_observation',
        'population_citation_event',
        'population_d11_audit_event',
        'population_d11_audit_event',
        'population_reservation_d11_audit_event',
      ];
      const admissionWrites = sql.mock.calls.flatMap(
        ([query, parameters, runner]) => {
          const table = /^INSERT INTO\s+(?:"[^"]+"\.)?"?(\w+)"?\s*\(/i.exec(
            query.trim(),
          )?.[1];
          return table &&
            expectedWrites.includes(table) &&
            (parameters?.includes(reserved.observationId.value) ||
              parameters?.includes(c.eventId))
            ? [{ table, runner }]
            : [];
        },
      );
      expect(admissionWrites.map(({ table }) => table).sort()).toEqual(
        expectedWrites.sort(),
      );
      expect(
        admissionWrites.every(({ runner }) => runner === physical.runner),
      ).toBe(true);

      const durable = await persisted(reserved, c.eventId);
      expect(f.staged).toEqual([durable]);
      expect(durable.state).toMatchObject({
        state: 'consumed',
        grant: f.before.state.grant,
        grantRevoked: false,
        observation: true,
        head: '1',
        citation: c.eventId,
        audit: 2,
      });
      expect(durable.consumption).toEqual({
        observation: reserved.observationId.value,
        xid: physical.xid,
      });
      expectInitialRevision(durable, reserved.observationId.value);
      expect(durable.receipt).toEqual([
        {
          event_id: c.eventId,
          observation_id: reserved.observationId.value,
          source_id: sourceId.value,
          actor_id: f.recipient.id,
          version: '1',
        },
      ]);
      expect(durable.audits).toEqual([
        {
          action: 'PopulationCitationEvidenceAppended',
          observation_id: null,
          citation_event_id: c.eventId,
          actor_id: f.recipient.id,
          reason: command.changeReason,
        },
        {
          action: 'PopulationObservationAdmitted',
          observation_id: reserved.observationId.value,
          citation_event_id: null,
          actor_id: f.recipient.id,
          reason: command.changeReason,
        },
      ]);
      expect(durable.lifecycle).toEqual([
        expect.objectContaining({
          action: 'PopulationReservationConsumed',
          original_grant_id: f.before.state.grant,
          actor_id: f.recipient.id,
          consumed_observation_id: reserved.observationId.value,
        }),
        ...f.before.lifecycle,
      ]);
    });

    it.each([
      ['protected-read denial', false, 'unavailable'],
      ['assessor denial', false, 'not-authorized'],
      ['original Source-use expiry', true, 'unavailable'],
      ['Source-use revocation during retrieval', false, 'unavailable'],
      ['Source-use revocation before final authorization', true, 'unavailable'],
      ['copied handoff', false, 'unavailable'],
      ['forged handoff', false, 'unavailable'],
      ['foreign handoff', false, 'unavailable'],
      ['substituted binding', false, 'unavailable'],
      ['substituted Citation event', false, 'unavailable'],
      ['wrong physical transaction', false, 'unavailable'],
      ['changed candidate', true, 'unavailable'],
      ['changed evidence version', true, 'unavailable'],
      ['invalid assessment binding', false, 'unavailable'],
      ['invalid receipt binding', true, 'unavailable'],
      ['required Audit failure', true, 'unavailable'],
      ['caught required failure', true, 'unavailable'],
    ] as const)(
      'rolls back combined admission on %s',
      async (mode, stagesAdmission, outcome) => {
        let foreignHandoff: object | undefined;
        if (mode === 'foreign handoff') {
          const foreign = await combinedFixture('success');
          foreign.release.resolve();
          await foreign.admit(foreign.reserved);
          foreignHandoff = foreign.combined.context?.handoff;
          expect(foreignHandoff).toBeDefined();
        }
        const f = await combinedFixture(mode, foreignHandoff);
        const { combined: c, reserved } = f;
        await expect(f.admit(reserved)).rejects.toMatchObject({ outcome });
        expect(c.use.evaluate).toHaveBeenCalledTimes(1);
        expect(c.context?.handoff).toBeDefined();
        expect(c.directPermits).not.toHaveBeenCalled();
        expect(c.standaloneSourceUse.evaluate).not.toHaveBeenCalled();
        expect(c.standaloneSourceUse.recheck).not.toHaveBeenCalled();
        expect(await persisted(reserved, c.eventId)).toEqual(f.before);
        expect(f.staged).toHaveLength(stagesAdmission ? 1 : 0);
        if (stagesAdmission) {
          expectInitialRevision(f.staged[0], reserved.observationId.value);
          expect(f.staged[0]).toMatchObject({
            state: {
              state: 'consumed',
              observation: true,
              head: '1',
              citation: c.eventId,
              audit: 2,
            },
            consumption: { observation: reserved.observationId.value },
            receipt: [
              { event_id: c.eventId, source_id: sourceId.value, version: '1' },
            ],
          });
        }
        if (mode === 'protected-read denial') {
          expect(c.readRights.evaluate).toHaveBeenCalledTimes(1);
          expect(c.originalRecord).toBeUndefined();
          expect(c.assessment.assess).not.toHaveBeenCalled();
        }
        if (mode === 'assessor denial') {
          expect(c.readRights.recheck).toHaveBeenCalled();
          expect(c.assessment.assess).toHaveBeenCalledTimes(1);
        }
        if (
          mode === 'original Source-use expiry' ||
          mode === 'Source-use revocation before final authorization'
        ) {
          expect(c.finalBoundaryReached).toBe(true);
        }
        if (mode === 'Source-use revocation during retrieval')
          expect(c.originalRecord).toBeDefined();
        if (mode === 'wrong physical transaction') {
          expect(c.rejectedOtherTransaction).toBe(true);
          expect(c.otherTransaction?.pid).not.toBe(c.checkpoints[0].pid);
          expect(c.otherTransaction?.xid).not.toBe(c.checkpoints[0].xid);
        }
        if (
          mode === 'changed candidate' ||
          mode === 'invalid receipt binding'
        ) {
          expect(c.assessment.recheck).toHaveBeenCalledTimes(1);
        }
        if (mode === 'required Audit failure')
          expect(f.auditRejected).toBe(true);
        if (mode === 'caught required failure')
          expect(c.caughtRequiredFailure).toBe(true);
      },
    );
  });

  it('persists the exact approval expiry separately from a shorter reservation lifetime', async () => {
    const approvedUntil = Date.now() + 180000;
    const events: PopulationReservationAuditEvidence[] = [];
    const f = await fixture({
      approvalExpiry: () => approvedUntil,
      auditHook: async (event) => {
        events.push(event);
      },
    });
    const reserved = await f.issue(60000);
    const id = [reserved.reservationId];
    const [stored] = await source.query(
      `SELECT r.approval_expires_at, r.expires_at, r.valid_from, g.approval
       FROM iam_population_reservation r JOIN iam_authority g ON g.id = r.grant_id
       WHERE r.id = $1`,
      id,
    );
    expect(stored.approval_expires_at).toEqual(new Date(approvedUntil));
    expect(stored.expires_at.getTime() - stored.valid_from.getTime()).toBe(
      60000,
    );
    expect(stored.expires_at.getTime()).toBeLessThan(approvedUntil);
    expect(stored.approval).toEqual({
      approver: f.approver.id,
      executor: f.executor.id,
      recipient: f.recipient.id,
      evidence: 'fixture-approval',
      delegation: 'fixture-delegation',
      expiresAt: approvedUntil,
    });
    expect(events.map(({ operation }) => operation)).toEqual([
      'assignment',
      'issuance',
    ]);
    expect(events[0].approval).toBe(events[1].approval);
    expect(events[0].approval?.request).toMatchObject({
      operation: 'issue',
      reservationId: reserved.reservationId,
      originalGrantId: (await state(reserved)).grant,
    });
  });

  it('consumes with persisted assignment provenance and no new approval request', async () => {
    const events: PopulationReservationAuditEvidence[] = [];
    const f = await fixture({
      auditHook: async (event) => {
        events.push(event);
      },
    });
    const reserved = await f.issue();
    await f.admit(reserved);
    const [assignment, issuance, consumption] = events;
    expect(f.approvalRequests).toEqual(['issue']);
    expect(consumption.operation).toBe('consumption');
    expect(consumption).not.toHaveProperty('approval');
    expect(consumption.assignmentProvenance).toEqual(
      assignment.assignmentProvenance,
    );
    expect(consumption).toMatchObject({
      reservationId: issuance.reservationId,
      originalGrantId: issuance.originalGrantId,
      recipientId: f.recipient.id,
      actor: f.recipient.principal,
    });
  });

  it.each([
    ['elapsed', 0],
    ['infinite', Number.POSITIVE_INFINITY],
    ['non-numeric', NaN],
    ['outside the timestamp range', Number.MAX_SAFE_INTEGER],
  ])(
    'denies %s approval expiry before writing authority or Audit',
    async (_label, expiresAt) => {
      const f = await fixture({ approvalExpiry: () => expiresAt });
      await expect(f.issue()).rejects.toThrow('Authorization denied.');
      expect(
        await source.getRepository(AuthorityEntity).countBy({
          principalId: f.recipient.id,
          operation: 'Maintain Source Attribution',
        }),
      ).toBe(0);
      expect(
        await source.query(
          'SELECT id FROM iam_population_reservation WHERE observation_id = $1',
          [f.target.observationId.value],
        ),
      ).toEqual([]);
    },
  );

  it('clips at the approval boundary and permits fresh revocation after historical approval expiry', async () => {
    let approvedUntil = 0;
    const freshUntil = Date.now() + 90000;
    const events: PopulationReservationAuditEvidence[] = [];
    const f = await fixture({
      approvalExpiry: (operation) =>
        operation === 'issue' ? approvedUntil : freshUntil,
      auditHook: async (event) => {
        events.push(event);
      },
    });
    approvedUntil = Date.now() + 1250;
    const reserved = await f.issue(60000);
    const [stored] = await source.query(
      'SELECT approval_expires_at, expires_at FROM iam_population_reservation WHERE id = $1',
      [reserved.reservationId],
    );
    expect(stored).toEqual({
      approval_expires_at: new Date(approvedUntil),
      expires_at: new Date(approvedUntil),
    });
    await awaitExpiry(reserved);
    await expect(f.admit(reserved)).rejects.toMatchObject({
      outcome: 'not-authorized',
    });
    await f.issuer.revoke(
      f.executor.principal,
      reserved.reservationId,
      'Independent fresh decision',
    );
    expect(await state(reserved)).toMatchObject({
      state: 'revoked',
      grantRevoked: true,
    });
    const [assignment, , revocation] = events;
    expect(f.approvalRequests).toEqual(['issue', 'revoke']);
    expect(revocation).toMatchObject({
      operation: 'revocation',
      assignmentProvenance: assignment.assignmentProvenance,
      approval: {
        approvalReference: 'fixture-revocation-approval',
        expiresAt: freshUntil,
        request: {
          operation: 'revoke',
          reservationId: reserved.reservationId,
          originalGrantId: assignment.originalGrantId,
        },
      },
    });
    expect(
      await source.query(
        'SELECT approval_expires_at, expires_at FROM iam_population_reservation WHERE id = $1',
        [reserved.reservationId],
      ),
    ).toEqual([stored]);
  });

  it.each(['missing', 'issue', 'different grant', 'same reference'] as const)(
    'rejects %s revocation approval without changing the original grant or Audit',
    async (kind) => {
      const f = await fixture(
        kind === 'missing'
          ? { denyRevocation: true }
          : { wrongRevokeApproval: kind },
      );
      const reserved = await f.issue();
      const before = await state(reserved);
      await expect(
        f.issuer.revoke(
          f.executor.principal,
          reserved.reservationId,
          'Fixture rejected decision',
        ),
      ).rejects.toThrow('Authorization denied.');
      expect(await state(reserved)).toEqual(before);
    },
  );

  it('rolls back staged revocation when its fresh approval reaches expiry before final authorization', async () => {
    let revokeUntil = 0;
    let staged = false;
    const issueUntil = Date.now() + 120000;
    const f = await fixture({
      approvalExpiry: (operation) =>
        operation === 'issue' ? issueUntil : revokeUntil,
      auditHook: async (event, tx) => {
        if (event.operation !== 'revocation') return;
        expect(await state(event, work.manager(tx))).toMatchObject({
          state: 'revoked',
          grantRevoked: true,
          lifecycle: ['assignment', 'issuance', 'revocation'],
        });
        staged = true;
        await work
          .manager(tx)
          .query(
            'SELECT pg_sleep(GREATEST(0, ($1::double precision / 1000) - EXTRACT(epoch FROM clock_timestamp())) + 0.01)',
            [event.approval.expiresAt],
          );
      },
    });
    const reserved = await f.issue();
    const before = await state(reserved);
    revokeUntil = Date.now() + 1000;
    await expect(
      f.issuer.revoke(
        f.executor.principal,
        reserved.reservationId,
        'Fixture expires during Audit',
      ),
    ).rejects.toThrow('Authorization denied.');
    expect(staged).toBe(true);
    expect(await state(reserved)).toEqual(before);
  });

  it.each([
    'no independent approval',
    'approval substitution',
    'default policy',
    'missing Audit',
    'self assignment',
  ] as const)('denies %s without a reservation or grant', async (mode) => {
    const f = await fixture({
      denyAssignment: mode === 'no independent approval',
      wrongApproval: mode === 'approval substitution',
      noPrivilegedPolicy: mode === 'default policy',
      missingAudit: mode === 'missing Audit',
    });
    const attempt =
      mode === 'self assignment'
        ? f.issuer.issue(
            f.executor.principal,
            f.executor.principal,
            f.target,
            60000,
            'Self assignment',
          )
        : f.issue();
    await expect(attempt).rejects.toThrow('Authorization denied.');
    expect(
      await source.query(
        'SELECT id FROM iam_population_reservation WHERE observation_id=$1',
        [f.target.observationId.value],
      ),
    ).toEqual([]);
    expect(
      await source.getRepository(AuthorityEntity).countBy({
        principalId: f.recipient.id,
        operation: 'Maintain Source Attribution',
      }),
    ).toBe(0);
  });

  it.each(['assignment', 'issuance'] as const)(
    'rolls back grant and reservation on required %s Audit failure',
    async (operation) => {
      const f = await fixture({
        auditHook: async (event) => {
          if (event.operation === operation)
            throw new Error('Synthetic lifecycle Audit failure');
        },
      });
      await expect(f.issue()).rejects.toThrow(
        'Synthetic lifecycle Audit failure',
      );
      expect(
        await source.query(
          'SELECT id FROM iam_population_reservation WHERE observation_id=$1',
          [f.target.observationId.value],
        ),
      ).toEqual([]);
      expect(
        await source.getRepository(AuthorityEntity).countBy({
          principalId: f.recipient.id,
          operation: 'Maintain Source Attribution',
        }),
      ).toBe(0);
      expect(
        await source.query(
          'SELECT operation FROM fixture_reservation_audit WHERE actor_id=$1',
          [f.executor.id],
        ),
      ).toEqual([]);
    },
  );

  it('revokes the exact original grant and preserves unrelated authority and Audit provenance', async () => {
    const f = await fixture({ realD11Audit: true });
    const reserved = await f.issue();
    const before = await state(reserved);
    const repository = source.getRepository(AuthorityEntity);
    const original = await repository.findOneByOrFail({ id: before.grant });
    const unrelatedRequest = citationPolicyRequest({
      kind: 'population-observation',
      observationId: PopulationObservationId.from(randomUUID()),
      villageId,
    });
    const unrelatedGrantId = randomUUID();
    await repository.insert({
      ...original,
      id: unrelatedGrantId,
      scope: unrelatedRequest.scope,
    });
    const request = citationPolicyRequest({
      kind: 'population-observation',
      observationId: reserved.observationId,
      villageId,
    });
    const evaluate = () =>
      work.run((transaction) =>
        f.policy.evaluate(request, {
          principal: f.recipient.principal,
          transaction,
        }),
      );
    const evaluateOriginalGrant = () =>
      work.run((transaction) =>
        f.policy.evaluateOriginalGrant(
          request,
          { principal: f.recipient.principal, transaction },
          original.id,
        ),
      );
    await expect(evaluate()).resolves.toEqual({ effect: 'allow' });
    await expect(evaluateOriginalGrant()).resolves.toEqual({ effect: 'allow' });

    await f.issuer.revoke(
      f.executor.principal,
      reserved.reservationId,
      'Synthetic revocation',
    );

    expect(await state(reserved)).toEqual({
      ...before,
      state: 'revoked',
      grantRevoked: true,
      lifecycle: ['assignment', 'issuance', 'revocation'],
    });
    expect(await repository.findOneByOrFail({ id: original.id })).toEqual({
      ...original,
      revoked: true,
    });
    expect(
      await source.query(
        "SELECT grant_id, actor_id FROM fixture_reservation_audit WHERE reservation_id=$1 AND operation='revocation'",
        [reserved.reservationId],
      ),
    ).toEqual([{ grant_id: original.id, actor_id: f.executor.id }]);
    const retained = await source.query(
      `SELECT action, original_grant_id, actor_id, original_approver_id,
         operation_approver_id, consumed_observation_id
         FROM population_reservation_d11_audit_event
         WHERE reservation_id=$1 ORDER BY action`,
      [reserved.reservationId],
    );
    expect(retained).toHaveLength(3);
    expect(retained.map((row: { action: string }) => row.action)).toEqual([
      'PopulationReservationGrantAssigned',
      'PopulationReservationIssued',
      'PopulationReservationRevoked',
    ]);
    expect(retained[2]).toMatchObject({
      action: 'PopulationReservationRevoked',
      original_grant_id: original.id,
      actor_id: f.executor.id,
      original_approver_id: f.approver.id,
      operation_approver_id: f.approver.id,
      consumed_observation_id: null,
    });
    for (const sql of [
      "UPDATE population_reservation_d11_audit_event SET reason='tamper'",
      'DELETE FROM population_reservation_d11_audit_event',
      'TRUNCATE population_reservation_d11_audit_event',
    ]) {
      await expect(source.query(sql)).rejects.toMatchObject({
        driverError: { code: '55000' },
      });
    }
    await expect(evaluate()).rejects.toThrow('Authorization denied.');
    await expect(evaluateOriginalGrant()).rejects.toThrow(
      'Authorization denied.',
    );
    await work.run(async (transaction) => {
      const context = { principal: f.recipient.principal, transaction };
      expect(
        await f.policy.evaluateOriginalGrant(
          unrelatedRequest,
          context,
          unrelatedGrantId,
        ),
      ).toEqual({ effect: 'allow' });
      expect(
        await f.policy.evaluate(
          {
            operation: 'Add / Correct Population',
            informationType: 'Population Information',
            permission: 'W',
            scope: { kind: 'village', villageId: villageId.value },
          },
          context,
        ),
      ).toEqual({ effect: 'allow' });
    });
  });

  it.each(['mismatched grant', 'duplicate append'] as const)(
    'rolls back a caught real D11 %s failure in the issuing transaction',
    async (caseName) => {
      let caught = false;
      const f = await fixture({
        realD11Audit: true,
        auditHook: async (event, tx) => {
          if (event.operation !== 'issuance') return;
          const real = new PostgresPopulationReservationD11Audit(
            authentication,
            work,
          );
          try {
            await real.append(
              caseName === 'mismatched grant'
                ? { ...event, originalGrantId: randomUUID() }
                : event,
              tx,
            );
          } catch {
            caught = true;
          }
        },
      });
      const [auditBefore] = await source.query(
        'SELECT count(*)::int AS count FROM population_reservation_d11_audit_event',
      );
      await expect(f.issue()).rejects.toThrow('Authorization denied.');
      expect(caught).toBe(true);
      expect(
        await source.query(
          'SELECT id FROM iam_population_reservation WHERE observation_id=$1',
          [f.target.observationId.value],
        ),
      ).toEqual([]);
      expect(
        await source.query(
          `SELECT id FROM iam_authority
           WHERE "principalId"=$1 AND scope->>'objectId'=$2
             AND operation='Maintain Source Attribution'`,
          [f.recipient.id, f.target.observationId.value],
        ),
      ).toEqual([]);
      expect(
        await source.query(
          'SELECT count(*)::int AS count FROM population_reservation_d11_audit_event',
        ),
      ).toEqual([auditBefore]);
    },
  );

  it('rejects absent independent revocation proof and rolls back both state transitions', async () => {
    const f = await fixture({
      realD11Audit: true,
      skipRevocationProof: true,
    });
    const reserved = await f.issue();
    const before = await state(reserved);
    await expect(
      f.issuer.revoke(
        f.executor.principal,
        reserved.reservationId,
        'Missing independent authorization proof',
      ),
    ).rejects.toThrow('Required Population reservation lifecycle D11 failed.');
    expect(await state(reserved)).toEqual(before);
    expect(
      await source.query(
        'SELECT reservation_id FROM population_reservation_d11_revocation_approval WHERE reservation_id=$1',
        [reserved.reservationId],
      ),
    ).toEqual([]);
    expect(
      await source.query(
        'SELECT action FROM population_reservation_d11_audit_event WHERE reservation_id=$1 ORDER BY action',
        [reserved.reservationId],
      ),
    ).toEqual([
      { action: 'PopulationReservationGrantAssigned' },
      { action: 'PopulationReservationIssued' },
    ]);
  });

  it('rejects forged revocation approver, reference, delegation and expiry via direct SQL guard', async () => {
    const outsider = await principal();
    let rejected = 0;
    const f = await fixture({
      realD11Audit: true,
      beforeRealAudit: async (event, tx) => {
        if (event.operation !== 'revocation') return;
        const approval = event.approval;
        const original = event.assignmentProvenance;
        const actor = authentication.actor(event.actor);
        if (!actor) throw new Error('Missing actor.');
        const variants = [
          {
            approver: outsider.id,
            reference: approval.approvalReference,
            delegation: approval.delegationReference,
            expiresAt: approval.expiresAt,
          },
          {
            approver: approval.approverId,
            reference: 'forged-fresh-reference',
            delegation: approval.delegationReference,
            expiresAt: approval.expiresAt,
          },
          {
            approver: approval.approverId,
            reference: approval.approvalReference,
            delegation: 'forged-fresh-delegation',
            expiresAt: approval.expiresAt,
          },
          {
            approver: approval.approverId,
            reference: approval.approvalReference,
            delegation: approval.delegationReference,
            expiresAt: approval.expiresAt - 1000,
          },
        ];
        const sql = `INSERT INTO population_reservation_d11_audit_event (
            id,action,reservation_id,original_grant_id,recipient_id,actor_id,
            original_executor_id,original_approver_id,original_approval_ref,
            original_delegation_ref,original_approval_expires_at,
            operation_approver_id,operation_approval_ref,
            operation_delegation_ref,operation_approval_expires_at,reason
          ) VALUES (
            $1,'PopulationReservationRevoked',$2,$3,$4,$5,$6,$7,$8,
            $9,$10,$11,$12,$13,$14,$15
          )`;
        const manager = work.manager(tx);
        for (const variant of variants) {
          await manager.query('SAVEPOINT check_forged_revocation');
          try {
            await expect(
              manager.query(sql, [
                randomUUID(),
                event.reservationId,
                event.originalGrantId,
                event.recipientId,
                actor.id,
                original.executorId,
                original.approverId,
                original.approvalReference,
                original.delegationReference,
                new Date(original.expiresAt),
                variant.approver,
                variant.reference,
                variant.delegation,
                new Date(variant.expiresAt),
                'Forged SQL revocation evidence',
              ]),
            ).rejects.toMatchObject({ driverError: { code: '23503' } });
            rejected++;
          } finally {
            await manager.query(
              'ROLLBACK TO SAVEPOINT check_forged_revocation',
            );
            await manager.query('RELEASE SAVEPOINT check_forged_revocation');
          }
        }
      },
    });
    const reserved = await f.issue();
    await f.issuer.revoke(
      f.executor.principal,
      reserved.reservationId,
      'Authorized revocation after forged SQL probes',
    );
    expect(rejected).toBe(4);
    const proof = await source.query(
      `SELECT executor_id,approver_id,approval_ref,delegation_ref,
         approval_expires_at FROM population_reservation_d11_revocation_approval
       WHERE reservation_id=$1`,
      [reserved.reservationId],
    );
    const auditRows = await source.query(
      `SELECT actor_id,operation_approver_id,operation_approval_ref,
         operation_delegation_ref,operation_approval_expires_at
       FROM population_reservation_d11_audit_event
       WHERE reservation_id=$1 AND action='PopulationReservationRevoked'`,
      [reserved.reservationId],
    );
    expect(proof).toHaveLength(1);
    expect(auditRows).toHaveLength(1);
    expect(auditRows[0]).toMatchObject({
      actor_id: proof[0].executor_id,
      operation_approver_id: proof[0].approver_id,
      operation_approval_ref: proof[0].approval_ref,
      operation_delegation_ref: proof[0].delegation_ref,
      operation_approval_expires_at: proof[0].approval_expires_at,
    });
    for (const sql of [
      "UPDATE population_reservation_d11_revocation_approval SET approval_ref='tamper'",
      'DELETE FROM population_reservation_d11_revocation_approval',
      'TRUNCATE population_reservation_d11_revocation_approval',
    ]) {
      await expect(source.query(sql)).rejects.toMatchObject({
        driverError: { code: '55000' },
      });
    }
  });

  it('rolls back reservation revocation when its required Audit fails', async () => {
    const f = await fixture({
      realD11Audit: true,
      auditHook: async (event, tx) => {
        if (event.operation === 'revocation') {
          expect(await state(event, work.manager(tx))).toMatchObject({
            state: 'revoked',
            grantRevoked: true,
          });
          throw new Error('Revocation Audit failure.');
        }
      },
    });
    const reserved = await f.issue();
    const before = await state(reserved);
    expect(before).toMatchObject(available);
    await expect(
      f.issuer.revoke(
        f.executor.principal,
        reserved.reservationId,
        'Synthetic test',
      ),
    ).rejects.toThrow('Revocation Audit failure.');
    expect(await state(reserved)).toEqual(before);
    expect(
      await source.query(
        'SELECT action FROM population_reservation_d11_audit_event WHERE reservation_id=$1 ORDER BY action',
        [reserved.reservationId],
      ),
    ).toEqual([
      { action: 'PopulationReservationGrantAssigned' },
      { action: 'PopulationReservationIssued' },
    ]);
  });

  it('rolls back reservation, original grant and Audit when final revocation authorization fails', async () => {
    let revocationAuditStaged = false;
    const f = await fixture({
      recheckAssignment: () => !revocationAuditStaged,
      auditHook: async (event, tx) => {
        if (event.operation === 'revocation') {
          expect(await state(event, work.manager(tx))).toMatchObject({
            state: 'revoked',
            grantRevoked: true,
            lifecycle: ['assignment', 'issuance', 'revocation'],
          });
          revocationAuditStaged = true;
        }
      },
    });
    const reserved = await f.issue();
    const before = await state(reserved);
    expect(before).toMatchObject(available);
    await expect(
      f.issuer.revoke(
        f.executor.principal,
        reserved.reservationId,
        'Synthetic revocation',
      ),
    ).rejects.toThrow('Authorization denied.');
    expect(revocationAuditStaged).toBe(true);
    expect(await state(reserved)).toEqual(before);
  });

  it('rejects direct SQL reservation revocation while the exact original grant is active', async () => {
    const f = await fixture();
    const reserved = await f.issue();
    const before = await state(reserved);
    expect(before).toMatchObject(available);
    await expect(
      source.query(
        "UPDATE iam_population_reservation SET state='revoked' WHERE id=$1",
        [reserved.reservationId],
      ),
    ).rejects.toMatchObject({ code: '55000' });
    expect(await state(reserved)).toEqual(before);
  });

  it('rejects direct SQL changes to assignment provenance and resurrection of the bound grant', async () => {
    const f = await fixture();
    const reserved = await f.issue();
    const before = await state(reserved);
    for (const assignment of [
      'approval_expires_at=expires_at',
      "approval_ref='substituted'",
      "delegation_ref='substituted'",
      'approved_by=assigned_by',
      'assigned_by=approved_by',
    ]) {
      await expect(
        source.query(
          `UPDATE iam_population_reservation SET ${assignment} WHERE id = $1`,
          [reserved.reservationId],
        ),
      ).rejects.toMatchObject({ code: '55000' });
    }
    await expect(
      source.query(
        "UPDATE iam_authority SET approval = approval - 'delegation' WHERE id = $1",
        [before.grant],
      ),
    ).rejects.toMatchObject({ code: '55000' });
    await expect(
      source.query(
        `UPDATE iam_authority SET "expiresAt" = "expiresAt" + interval '1 second' WHERE id = $1`,
        [before.grant],
      ),
    ).rejects.toMatchObject({ code: '55000' });
    expect(await state(reserved)).toEqual(before);
    await f.issuer.revoke(
      f.executor.principal,
      reserved.reservationId,
      'Fixture revocation',
    );
    await expect(
      source.query('UPDATE iam_authority SET revoked = false WHERE id = $1', [
        before.grant,
      ]),
    ).rejects.toMatchObject({ code: '55000' });
    expect(await state(reserved)).toMatchObject({
      state: 'revoked',
      grantRevoked: true,
    });
  });

  it('rejects direct SQL insertion with mismatched or invalid approval expiry', async () => {
    const f = await fixture();
    const reserved = await f.issue();
    const { grant } = await state(reserved);
    const repository = source.getRepository(AuthorityEntity);
    const original = await repository.findOneByOrFail({ id: grant });
    for (const kind of [
      'mismatch',
      'before reservation expiry',
      'infinite',
    ] as const) {
      const grantId = randomUUID();
      const observationId = randomUUID();
      await expect(
        source.transaction(async (manager) => {
          const shortened = new Date(original.expiresAt.getTime() - 1);
          const storedApprovalExpiry =
            kind === 'mismatch'
              ? original.expiresAt
              : kind === 'infinite'
                ? 'infinity'
                : shortened;
          const grantApproval =
            kind === 'mismatch'
              ? original.approval
              : {
                  ...original.approval!,
                  expiresAt:
                    kind === 'infinite' ? 'Infinity' : shortened.getTime(),
                };
          await manager.getRepository(AuthorityEntity).insert({
            ...original,
            id: grantId,
            scope: { ...original.scope, objectId: observationId },
            approval: grantApproval,
          });
          await manager.query(
            `INSERT INTO iam_population_reservation
              (id, principal_id, actor_id, village_id, source_id, observation_id, grant_id, purpose,
               assigned_by, approved_by, approval_ref, delegation_ref, valid_from, expires_at, approval_expires_at)
            SELECT $1, principal_id, actor_id, village_id, source_id, $2, $3, purpose,
               assigned_by, approved_by, approval_ref, delegation_ref, valid_from, expires_at, $4
            FROM iam_population_reservation WHERE id = $5`,
            [
              randomUUID(),
              observationId,
              grantId,
              storedApprovalExpiry,
              reserved.reservationId,
            ],
          );
        }),
      ).rejects.toMatchObject({
        code: kind === 'mismatch' ? '55000' : '23514',
      });
      expect(await repository.findOneBy({ id: grantId })).toBeNull();
    }
  });

  it('rejects direct SQL consumption with an independently revoked original grant', async () => {
    const f = await fixture();
    const reserved = await f.issue();
    const { grant } = await state(reserved);
    await iam.revokeAuthority(grant);
    await expect(
      source.transaction(async (manager) => {
        await manager.query(
          `INSERT INTO population_observation
        (id,village_id,population_count,reference_period_state,reference_period_value,reference_period_precision,source_state,contextual_evidence)
        VALUES($1,$2,15,'known','1900','year','unknown','insufficient')`,
          [f.target.observationId.value, villageId.value],
        );
        await manager.query(
          `UPDATE iam_population_reservation SET state = 'consumed',
           consumed_observation_id = observation_id, consumed_by_xact = pg_current_xact_id()
         WHERE id = $1`,
          [reserved.reservationId],
        );
      }),
    ).rejects.toMatchObject({ code: '55000' });
    expect(await state(reserved)).toMatchObject({
      ...available,
      grantRevoked: true,
    });
  });

  it('poisons the transaction if a participant tries to upgrade shared IAM', async () => {
    await expect(
      work.run(async (tx) => {
        await iam.lock(tx);
        await expect(iam.lockExclusive(tx)).rejects.toThrow(
          'IAM lock upgrade denied.',
        );
      }),
    ).rejects.toThrow('Authorization denied.');
  });

  it('refuses duplicate issuance and an ObservationId already persisted before issuance', async () => {
    const f = await fixture();
    await f.issue();
    await expect(f.issue()).rejects.toThrow('Authorization denied.');
    const other = await fixture();
    await source.query(
      `INSERT INTO population_observation
      (id,village_id,population_count,reference_period_state,reference_period_value,reference_period_precision,source_state,contextual_evidence)
      VALUES($1,$2,15,'known','1900','year','unknown','insufficient')`,
      [other.target.observationId.value, villageId.value],
    );
    await expect(other.issue()).rejects.toThrow('Authorization denied.');
  });

  it('enforces immutable binding, restrictive grant references, protected deletion and migration replay', async () => {
    expect(DATABASE_MIGRATIONS).not.toContain(
      PopulationReservation1795900000000,
    );
    expect(DATABASE_MIGRATIONS).not.toContain(
      PopulationInitialRevision1800000000000,
    );
    const f = await fixture();
    const reserved = await f.issue();
    const { grant } = await state(reserved);
    const id = [reserved.reservationId];
    await expect(
      source.query(
        "UPDATE iam_population_reservation SET source_id='different' WHERE id=$1",
        id,
      ),
    ).rejects.toMatchObject({ code: '55000' });
    await expect(
      source.query('DELETE FROM iam_authority WHERE id=$1', [grant]),
    ).rejects.toMatchObject({ code: '23001' });
    await expect(
      source.query('DELETE FROM iam_population_reservation WHERE id=$1', id),
    ).rejects.toMatchObject({ code: '55000' });
    await expect(
      source.query(
        'TRUNCATE iam_population_reservation, fixture_reservation_audit',
      ),
    ).rejects.toMatchObject({ code: '0A000' });
    await f.issuer.revoke(
      f.executor.principal,
      reserved.reservationId,
      'Synthetic revocation',
    );
    await expect(
      source.query(
        "UPDATE iam_population_reservation SET state='available' WHERE id=$1",
        id,
      ),
    ).rejects.toMatchObject({ code: '55000' });
    await expect(
      new PopulationReservation1795900000000().down(),
    ).rejects.toThrow('reviewed retention migration');
    await expect(source.runMigrations()).resolves.toEqual([]);
    expect((await state(reserved)).lifecycle).toEqual([
      'assignment',
      'issuance',
      'revocation',
    ]);
  });

  it.each([
    'wrong Village',
    'wrong Source',
    'wrong observation',
    'wrong reservation',
    'wrong principal',
    'wrong purpose',
    'forged principal',
  ] as const)('poisons an admission with %s', async (kind) => {
    const f = await fixture();
    const reserved = await f.issue();
    const original = f.binding(reserved);
    const cases: Record<typeof kind, Partial<InitialPopulationBinding>> = {
      'wrong Village': { villageId: VillageId.from('other') },
      'wrong Source': { sourceId: SourceId.from('other') },
      'wrong observation': {
        observationId: PopulationObservationId.from('other'),
      },
      'wrong reservation': { reservationId: randomUUID() },
      'wrong principal': { principal: f.executor.principal },
      'wrong purpose': {
        purpose: 'different' as InitialPopulationBinding['purpose'],
      },
      'forged principal': { principal: Object.freeze({}) as TrustedPrincipal },
    };
    const binding = Object.freeze({ ...original, ...cases[kind] });
    await expect(
      work.run(async (tx) => {
        expect(await f.adapter.lockAndAuthorize(binding, tx)).toEqual({
          status: 'denied',
        });
      }),
    ).rejects.toThrow('Authorization denied.');
    expect(await state(reserved)).toMatchObject(available);
  });

  it.each(['ambiguous', 'replacement', 'revoked'] as const)(
    'rejects a %s exact grant in PostgreSQL',
    async (kind) => {
      const f = await fixture();
      const reserved = await f.issue();
      const { grant } = await state(reserved);
      const repository = source.getRepository(AuthorityEntity);
      const original = await repository.findOneByOrFail({ id: grant });
      if (kind !== 'ambiguous') await iam.revokeAuthority(grant);
      if (kind !== 'revoked')
        await repository.insert({ ...original, id: randomUUID() });
      await expect(f.admit(reserved)).rejects.toMatchObject({
        outcome: 'not-authorized',
      });
      expect(await state(reserved)).toMatchObject({
        ...available,
        grantRevoked: kind !== 'ambiguous',
      });
    },
  );

  it('requires independent Population W and a live reservation before lookup or insert', async () => {
    const f = await fixture({ noPopulation: true });
    const reservation = await f.issue();
    await expect(f.admit(reservation)).rejects.toMatchObject({
      outcome: 'not-authorized',
    });
    const expiring = await fixture();
    const expired = await expiring.issue(1000);
    await awaitExpiry(expired);
    await expect(expiring.admit(expired)).rejects.toMatchObject({
      outcome: 'not-authorized',
    });
    expect(await state(expired)).toMatchObject(available);
  });

  it('rejects a substituted transaction and rolls back a caught required participant exception', async () => {
    const f = await fixture();
    const reserved = await f.issue();
    const binding = f.binding(reserved);
    await expect(
      work.run(async (tx) => {
        expect((await f.adapter.lockAndAuthorize(binding, tx)).status).toBe(
          'locked',
        );
        await expect(
          work.run(async (other) => {
            await expect(
              f.adapter.stageConsumption(binding, other),
            ).rejects.toThrow('Authorization denied.');
          }),
        ).rejects.toThrow('Authorization denied.');
      }),
    ).rejects.toThrow('Authorization denied.');
    await expect(
      f.adapter.lockAndAuthorize(binding, {} as TransactionContext),
    ).resolves.toEqual({ status: 'denied' });
    expect(await state(reserved)).toMatchObject(available);
  });

  it('protects the reserved ObservationId from insertion without owning consumption', async () => {
    const f = await fixture();
    const reserved = await f.issue();
    await expect(
      source.query(
        `INSERT INTO population_observation
      (id,village_id,population_count,reference_period_state,reference_period_value,reference_period_precision,source_state,contextual_evidence)
      VALUES($1,$2,15,'known','1900','year','unknown','insufficient')`,
        [f.target.observationId.value, villageId.value],
      ),
    ).rejects.toMatchObject({
      code: '55000',
      message: 'Reserved Population observation requires owning consumption',
    });
    const binding = f.binding(reserved);
    await expect(
      work.run(async (tx) => {
        expect((await f.adapter.lockAndAuthorize(binding, tx)).status).toBe(
          'locked',
        );
        await expect(
          f.adapter.stageConsumption(binding, tx),
        ).rejects.toMatchObject({ code: '55000' });
      }),
    ).rejects.toThrow('Authorization denied.');
    expect(await state(reserved)).toMatchObject(available);
  });

  it.each([
    'reservation expiry',
    'grant expiry',
    'Source-use denial',
    'caught final SQL',
    'consumption Audit',
  ] as const)(
    'rolls back every composed effect on %s after business writes',
    async (kind) => {
      let live = true;
      let stagedEvidence: Awaited<ReturnType<typeof state>> | undefined;
      let stagedLifecycle: string[] | undefined;
      let injected = false;
      let finalSqlCode: unknown;
      let sourceUseRechecked = false;
      const f = await fixture({
        realD11Audit: true,
        nativeCitation: true,
        finalSourceUse: () => {
          if (!live) sourceUseRechecked = true;
          return live;
        },
        auditHook: async (event, tx) => {
          if (event.operation !== 'consumption') return;
          const manager = work.manager(tx);
          stagedEvidence = await state(event, manager);
          stagedLifecycle = await lifecycleActions(
            event.reservationId,
            manager,
          );
          if (kind === 'consumption Audit') {
            injected = true;
            throw new Error('Fixture consumption evidence failure.');
          }
          if (kind === 'Source-use denial') live = false;
          if (kind === 'reservation expiry') {
            await awaitExpiry(
              {
                reservationId: event.reservationId,
                observationId: event.target.observationId,
                sourceId,
              },
              tx,
            );
          }
          if (kind === 'grant expiry') {
            // Shorten only the grant inside the synthetic test transaction to exercise
            // final grant expiry while the reservation remains within its own interval.
            await manager.query(
              'UPDATE iam_authority SET "expiresAt" = clock_timestamp() + interval \'30 milliseconds\' WHERE id=$1',
              [event.originalGrantId],
            );
            await manager.query('SELECT pg_sleep(0.05)');
          }
          if (kind === 'caught final SQL') {
            work.registerAuthorization(tx, async () => {
              try {
                await manager.query('SELECT 1 / 0');
              } catch (error) {
                finalSqlCode = (error as { code?: unknown }).code;
              }
            });
          }
          injected = true;
        },
      });
      const reserved = await f.issue(
        kind === 'reservation expiry' ? 1250 : 60000,
      );
      await expect(f.admit(reserved)).rejects.toMatchObject({
        outcome: 'unavailable',
      });
      expect(stagedEvidence).toMatchObject({
        state: 'consumed',
        observation: true,
        revision: {
          observationId: reserved.observationId.value,
          number: 1,
          count: command.count,
          periodState: 'known',
          periodValue: '1900',
          periodPrecision: 'year',
          recordedAt: expect.stringMatching(/\.\d{6}Z$/),
          recordedAtPreserved: true,
        },
        revisionHead: {
          observationId: reserved.observationId.value,
          number: 1,
        },
        head: '1',
        citation: expect.any(String),
        audit: 2,
      });
      expect(stagedLifecycle).toEqual([
        'PopulationReservationConsumed',
        'PopulationReservationGrantAssigned',
        'PopulationReservationIssued',
      ]);
      expect(injected).toBe(true);
      if (kind === 'caught final SQL') expect(finalSqlCode).toBe('22012');
      if (kind === 'Source-use denial') expect(sourceUseRechecked).toBe(true);
      expect(await state(reserved)).toMatchObject(available);
      expect(await lifecycleActions(reserved.reservationId)).toEqual([
        'PopulationReservationGrantAssigned',
        'PopulationReservationIssued',
      ]);
    },
  );

  it('rejects an aborted final-only transaction even when its last callback catches the SQL error', async () => {
    await expect(
      work.run(async (tx) => {
        work.registerAuthorization(tx, async () => {
          await work
            .manager(tx)
            .query('SELECT 1 / 0')
            .catch(() => undefined);
        });
        return 'would-be receipt';
      }),
    ).rejects.toMatchObject({ code: '25P02' });
  });

  it('serializes simultaneous issuance and rejects the fresh-snapshot loser', async () => {
    const h = hold('issuance');
    const f = await fixture({ realD11Audit: true, auditHook: h.auditHook });
    const first = f.issue();
    void first.catch(() => undefined);
    let second: ReturnType<typeof f.issue> | undefined;
    try {
      const holder = await bounded(h.entered.promise);
      second = f.issue();
      void second.catch(() => undefined);
      await waitForBlocking(holder, 'iam');
      h.release.resolve();
      expect(await state(await first)).toMatchObject(available);
      await expect(second).rejects.toThrow('Authorization denied.');
    } finally {
      h.release.resolve();
      await Promise.allSettled([first, second]);
    }
  });

  it('observes reservation row blocking for concurrent double consumption', async () => {
    const h = hold('consumption');
    const f = await fixture({
      realD11Audit: true,
      nativeCitation: true,
      auditHook: h.auditHook,
    });
    const reserved = await f.issue();
    const first = f.admit(reserved);
    void first.catch(() => undefined);
    let second: ReturnType<typeof f.admit> | undefined;
    try {
      const holder = await bounded(h.entered.promise);
      second = f.admit(reserved);
      void second.catch(() => undefined);
      await waitForBlocking(holder, 'reservation');
      h.release.resolve();
      expect((await first).citation.evidenceVersion).toBe(1);
      await expect(second).rejects.toMatchObject({ outcome: 'not-authorized' });
      expect(await state(reserved)).toMatchObject({
        state: 'consumed',
        audit: 2,
      });
    } finally {
      h.release.resolve();
      await Promise.allSettled([first, second]);
    }
  });

  it('denies a waiting admission after reservation revocation commits first', async () => {
    const h = hold('revocation');
    const f = await fixture({
      realD11Audit: true,
      nativeCitation: true,
      auditHook: h.auditHook,
    });
    const reserved = await f.issue();
    const first = f.issuer.revoke(
      f.executor.principal,
      reserved.reservationId,
      'Synthetic race revocation',
    );
    void first.catch(() => undefined);
    let second: ReturnType<typeof f.admit> | undefined;
    try {
      const holder = await bounded(h.entered.promise);
      second = f.admit(reserved);
      void second.catch(() => undefined);
      await waitForBlocking(holder, 'iam');
      expect(await state(reserved)).toMatchObject(available);
      h.release.resolve();
      await first;
      await expect(second).rejects.toMatchObject({ outcome: 'not-authorized' });
      expect(await state(reserved)).toMatchObject({
        state: 'revoked',
        grantRevoked: true,
        observation: false,
        audit: 0,
      });
    } finally {
      h.release.resolve();
      await Promise.allSettled([first, second]);
    }
  });

  it.each(['commit', 'rollback'] as const)(
    'blocks revocation until admission %s releases shared IAM',
    async (outcome) => {
      const h = hold('consumption');
      const f = await fixture({
        realD11Audit: true,
        nativeCitation: true,
        auditHook: async (event, tx) => {
          await h.auditHook(event, tx);
          if (event.operation === 'consumption' && outcome === 'rollback')
            throw new Error('Synthetic admission rollback.');
        },
      });
      const reserved = await f.issue();
      const first = f.admit(reserved);
      void first.catch(() => undefined);
      let second: ReturnType<typeof f.issuer.revoke> | undefined;
      try {
        const holder = await bounded(h.entered.promise);
        second = f.issuer.revoke(
          f.executor.principal,
          reserved.reservationId,
          'Synthetic waiting revocation',
        );
        void second.catch(() => undefined);
        await waitForBlocking(holder, 'iam');
        h.release.resolve();
        if (outcome === 'commit') {
          expect((await first).citation.evidenceVersion).toBe(1);
          await expect(second).rejects.toThrow('Authorization denied.');
          expect(await state(reserved)).toMatchObject({
            state: 'consumed',
            grantRevoked: false,
            audit: 2,
          });
        } else {
          await expect(first).rejects.toMatchObject({ outcome: 'unavailable' });
          await expect(second).resolves.toBeUndefined();
          expect(await state(reserved)).toMatchObject({
            state: 'revoked',
            grantRevoked: true,
            observation: false,
            audit: 0,
          });
        }
      } finally {
        h.release.resolve();
        await Promise.allSettled([first, second]);
      }
    },
  );
});
