import { randomUUID } from 'node:crypto';
import type {
  TransactionContext,
  TrustedPrincipal,
} from '../../src/common/application/security-context';
import type { AuthenticationService } from '../../src/modules/identity/application/authentication';
import type { PolicyDecision } from '../../src/modules/identity/application/policy';
import type { IdentityUnitOfWork } from '../../src/modules/identity/infrastructure/unit-of-work';
import type { InitialPopulationCitationReceipt } from '../../src/modules/population/application/initial-population-admission.ports';
import type {
  PopulationAssessmentRequest,
  PopulationContextualEvidenceAssessmentPort,
} from '../../src/modules/population/application/population-contextual-evidence-assessment.ports';
import { PopulationCount } from '../../src/modules/population/domain';
import type {
  PopulationEvidenceRecord,
  PopulationEvidenceReadRights,
  PopulationEvidenceReadRequest,
} from '../../src/modules/sources/application/population-protected-evidence.ports';
import { SourceOriginType } from '../../src/modules/sources/domain';
import { TransactionalCitationSourceUse } from '../../src/modules/sources/infrastructure/citation-source-use';
import {
  createInitialPopulationCitationParticipation,
  type InitialCitationEvidenceContext,
  type InitialPopulationCitationOptions,
  type InitialPopulationSourceUseAuthority,
} from '../../src/modules/sources/infrastructure/initial-population-citation-participation';
import { InitialPopulationProtectedEvidence } from '../../src/modules/sources/infrastructure/initial-population-protected-evidence';

export type CombinedHandoffCase =
  | 'success'
  | 'protected-read denial'
  | 'assessor denial'
  | 'original Source-use expiry'
  | 'Source-use revocation during retrieval'
  | 'Source-use revocation before final authorization'
  | 'copied handoff'
  | 'forged handoff'
  | 'foreign handoff'
  | 'substituted binding'
  | 'substituted Citation event'
  | 'wrong physical transaction'
  | 'changed candidate'
  | 'changed evidence version'
  | 'invalid assessment binding'
  | 'invalid receipt binding'
  | 'required Audit failure'
  | 'caught required failure';

// The external rights, retained evidence and PA-08 human disposition are
// synthetic. This fixture still uses the real providers and owning PostgreSQL unit.
export function combinedPopulationHandoff(
  options: Pick<InitialPopulationCitationOptions, 'reservation' | 'audit'> & {
    work: IdentityUnitOfWork;
    authentication: AuthenticationService;
    policy: PolicyDecision;
    sourceUse: InitialPopulationSourceUseAuthority;
    assessor: TrustedPrincipal;
    assessorId: string;
    mode: CombinedHandoffCase;
    foreignHandoff?: object;
  },
) {
  const { work, authentication, policy, mode } = options;
  const eventId = randomUUID();
  const proof = Object.freeze({});
  const readDecision = Object.freeze({});
  const expiryMs = 3000;
  let sourceExpiresAt: number | undefined;
  let sourceLive = true;
  let currentEvidenceVersion = 'synthetic:version/1';
  const originalVersion = currentEvidenceVersion;
  let context: InitialCitationEvidenceContext | undefined;
  let owner: TransactionContext | undefined;
  let assessedRequest: PopulationAssessmentRequest | undefined;
  let originalRecord: PopulationEvidenceRecord | undefined;
  let originalReadRequest: PopulationEvidenceReadRequest | undefined;
  let returnedReceipt: InitialPopulationCitationReceipt | undefined;
  let caughtRequiredFailure = false;
  let finalBoundaryReached = false;
  let rejectedOtherTransaction = false;
  let staleVersionRecognized = false;
  let registrationsBeforeEvidence = 0;
  let registrationsAfterEvidence = 0;
  let otherTransaction: Awaited<ReturnType<typeof physical>> | undefined;
  const checkpoints: Awaited<ReturnType<typeof physical>>[] = [];
  const registrations = jest.spyOn(work, 'registerAuthorization');

  async function physical(tx: TransactionContext) {
    const manager = work.manager(tx);
    const [{ pid, xid }] = await manager.query<{ pid: number; xid: string }[]>(
      'SELECT pg_backend_pid() AS pid, pg_current_xact_id()::text AS xid',
    );
    return { manager, runner: manager.queryRunner, pid, xid };
  }

  async function observe(tx: TransactionContext) {
    checkpoints.push(await physical(tx));
  }

  const use: InitialPopulationSourceUseAuthority = {
    evaluate: jest.fn(async (binding, citation, tx) => {
      owner = tx;
      await observe(tx);
      const decision = await options.sourceUse.evaluate(binding, citation, tx);
      if (mode === 'Source-use revocation before final authorization') {
        work.registerAuthorization(tx, async () => {
          finalBoundaryReached = true;
          sourceLive = false;
        });
      }
      if (
        mode !== 'original Source-use expiry' ||
        decision.status !== 'allowed'
      )
        return decision;
      const [{ now }] = await work
        .manager(tx)
        .query<{ now: Date }[]>('SELECT clock_timestamp() AS now');
      sourceExpiresAt = now.getTime() + expiryMs;
      const expiresAt = sourceExpiresAt;
      work.registerAuthorization(tx, async () => {
        finalBoundaryReached = true;
        await work
          .manager(tx)
          .query(
            'SELECT pg_sleep(GREATEST(0, EXTRACT(epoch FROM $1::timestamptz - clock_timestamp())) + 0.001)',
            [new Date(expiresAt)],
          );
      });
      return { ...decision, expiresAt };
    }),
    recheck: jest.fn(async (decision, binding, citation, tx) => {
      await observe(tx);
      return (
        sourceLive &&
        (await options.sourceUse.recheck(decision, binding, citation, tx))
      );
    }),
  };
  const sharedSourceUse = new TransactionalCitationSourceUse(
    authentication,
    policy,
    work,
    undefined,
    use,
  );
  const handoffRecheck = jest.spyOn(
    sharedSourceUse,
    'recheckPopulationHandoff',
  );
  const directPermits = jest.spyOn(sharedSourceUse, 'permits');

  const readRights = {
    evaluate: jest.fn<
      ReturnType<PopulationEvidenceReadRights['evaluate']>,
      Parameters<PopulationEvidenceReadRights['evaluate']>
    >(async (request) => {
      await observe(request.transaction);
      originalReadRequest = request;
      return mode === 'protected-read denial'
        ? { status: 'denied' }
        : {
            status: 'allowed',
            request,
            decision: readDecision,
            expiresAt: Date.now() + 60000,
          };
    }),
    recheck: jest.fn<
      ReturnType<PopulationEvidenceReadRights['recheck']>,
      Parameters<PopulationEvidenceReadRights['recheck']>
    >(async (request, decision) => {
      await observe(request.transaction);
      return decision === readDecision && request === originalReadRequest;
    }),
  };
  const standaloneSourceUse = {
    evaluate: jest.fn(async () => ({ status: 'denied' as const })),
    recheck: jest.fn(async () => false),
  };
  const provider = new InitialPopulationProtectedEvidence({
    work,
    authentication,
    policy,
    sharedSourceUse,
    sourceUse: standaloneSourceUse,
    assessor: {
      resolve: async () => options.assessor,
      recheck: async (principal, binding, tx) => {
        await observe(tx);
        return principal === options.assessor && binding === context?.binding;
      },
    },
    readRights,
    content: {
      async read(binding, tx, access) {
        await observe(tx);
        if (
          access.request !== originalReadRequest ||
          access.decision !== readDecision
        )
          return undefined;
        const absent = Object.freeze({
          state: 'not-stated' as const,
          contentVersionId: currentEvidenceVersion,
          inspectedExtent: 'Synthetic complete record',
        });
        const stated = <T>(value: T) =>
          Object.freeze({
            state: 'stated' as const,
            value,
            contentVersionId: currentEvidenceVersion,
            locator: 'Synthetic census row',
          });
        originalRecord = Object.freeze({
          environment: 'synthetic',
          sourceId: binding.sourceId,
          evidenceId: 'synthetic:census-row',
          contentVersionId: currentEvidenceVersion,
          protectedContentRef: 'synthetic:immutable-content',
          originalRecordRef: 'synthetic:original-record',
          originType: SourceOriginType.OfficialRecord,
          integrityProof: Object.freeze({}),
          custodyProof: Object.freeze({}),
          authors: Object.freeze([]),
          preparers: Object.freeze([]),
          assertions: Object.freeze({
            villageDesignation: stated('Synthetic fixture village'),
            count: stated(PopulationCount.from('15')),
            countingUnit: stated('individuals'),
            definition: absent,
            coverage: absent,
            referencePeriod: absent,
          }),
        });
        if (mode === 'Source-use revocation during retrieval')
          sourceLive = false;
        return originalRecord;
      },
      async recognize(record, tx, access) {
        await observe(tx);
        if (
          record === originalRecord &&
          record.contentVersionId !== currentEvidenceVersion
        )
          staleVersionRecognized = true;
        return (
          record === originalRecord &&
          record.contentVersionId === currentEvidenceVersion &&
          access.request === originalReadRequest &&
          access.decision === readDecision
        );
      },
    },
  });
  const bridge = provider.citationEvidence();
  const native = createInitialPopulationCitationParticipation({
    ...options,
    sourceUse: use,
    sharedSourceUse,
    eventIds: { next: () => eventId },
    evidence: {
      async prepare(original, tx) {
        context = original;
        const count = () =>
          registrations.mock.calls.filter(([unit]) => unit === tx).length;
        registrationsBeforeEvidence = count();
        let supplied = original;
        if (mode === 'copied handoff')
          supplied = { ...original, handoff: { ...original.handoff } };
        if (mode === 'forged handoff')
          supplied = { ...original, handoff: Object.freeze({}) };
        if (mode === 'foreign handoff')
          supplied = { ...original, handoff: options.foreignHandoff };
        if (mode === 'substituted binding')
          supplied = {
            ...original,
            binding: Object.freeze({
              ...original.binding,
              principal: options.assessor,
            }),
          };
        if (mode === 'substituted Citation event')
          supplied = { ...original, eventId: randomUUID() };
        if (mode === 'wrong physical transaction') {
          await expect(
            work.run(async (other) => {
              otherTransaction = await physical(other);
              const result = await bridge.prepare(original, other);
              expect(result).toBeUndefined();
            }),
          ).rejects.toThrow('Authorization denied.');
          rejectedOtherTransaction = true;
          return undefined;
        }
        const snapshot = await bridge.prepare(Object.freeze(supplied), tx);
        registrationsAfterEvidence = count();
        return snapshot;
      },
      recheck: bridge.recheck,
    },
  });
  const participants = {
    reservation: native.reservation,
    citation: {
      prepare: native.citation.prepare,
      async appendInitial(
        ...args: Parameters<typeof native.citation.appendInitial>
      ) {
        returnedReceipt = await native.citation.appendInitial(...args);
        return mode === 'invalid receipt binding'
          ? Object.freeze({ ...returnedReceipt, eventId: randomUUID() })
          : returnedReceipt;
      },
    },
  };
  const assessment: PopulationContextualEvidenceAssessmentPort = {
    assess: jest.fn<
      ReturnType<PopulationContextualEvidenceAssessmentPort['assess']>,
      Parameters<PopulationContextualEvidenceAssessmentPort['assess']>
    >(async (request) => {
      if (!owner) return { status: 'unavailable' };
      const inspected = await provider.inspect(owner, request);
      if (!inspected || inspected.status !== 'available')
        return { status: 'unavailable' };
      assessedRequest = request;
      const { snapshot } = inspected;
      if (
        mode === 'assessor denial' ||
        authentication.actor(snapshot.assessor)?.id !== options.assessorId ||
        snapshot.assessor === request.binding.principal ||
        !request.candidate.id.equals(request.binding.observationId) ||
        !request.candidate.villageId.equals(request.binding.villageId) ||
        snapshot.assertions.count.state !== 'stated' ||
        !snapshot.assertions.count.value.equals(request.candidate.count)
      )
        return { status: 'denied' };
      return {
        status: 'sufficient',
        request:
          mode === 'invalid assessment binding'
            ? Object.freeze({ ...request })
            : request,
        proof,
      };
    }),
    recheck: jest.fn(async (request, decision, receipt) => {
      if (
        !owner ||
        !context ||
        request !== assessedRequest ||
        decision !== proof
      )
        return false;
      const original = context;
      const supplied =
        mode === 'changed candidate'
          ? Object.freeze({
              ...request,
              candidate: Object.freeze({
                ...request.candidate,
                count: PopulationCount.from('16'),
              }),
            })
          : request;
      if (!(await provider.recheckAssessmentEvidence(owner, supplied)))
        return false;
      // PA-08 receives a validated receipt value. Recognize its actual event
      // and head together, including exact actor, source, village and observation.
      const rows = await work.manager(owner).query(
        `SELECT e.event_id FROM population_citation_event e
         JOIN population_citation_head h ON h.observation_id=e.observation_id
         JOIN population_observation o ON o.id=e.observation_id
         WHERE e.event_id=$1 AND h.evidence_version=$2 AND e.evidence_version=$2
           AND e.source_id=$3 AND e.actor_id=$4 AND o.id=$5 AND o.village_id=$6`,
        [
          receipt.eventId,
          receipt.evidenceVersion,
          original.binding.sourceId.value,
          original.sourceUse.actorId,
          original.binding.observationId.value,
          original.binding.villageId.value,
        ],
      );
      return (
        receipt.kind === 'population-citation-event' &&
        receipt.eventId === original.eventId &&
        receipt.evidenceVersion === 1 &&
        rows.length === 1
      );
    }),
  };

  async function afterConsumption(tx: TransactionContext) {
    if (mode === 'original Source-use expiry') {
      // Wait for the original decision's actual PostgreSQL time boundary.
      const [{ live }] = await work
        .manager(tx)
        .query<{ live: boolean }[]>('SELECT clock_timestamp() < $1 AS live', [
          new Date(sourceExpiresAt!),
        ]);
      expect(live).toBe(true);
    }
    if (mode === 'changed evidence version')
      currentEvidenceVersion = 'synthetic:version/2';
    if (mode === 'caught required failure') {
      const { binding, handoff, eventId, sourceUse } = context!;
      try {
        await provider.recheckCitationSourceUse(
          Object.freeze({ ...handoff }),
          binding,
          eventId,
          tx,
          sourceUse,
        );
      } catch (error) {
        caughtRequiredFailure =
          error instanceof Error &&
          error.message === 'Protected Population evidence unavailable.';
      }
    }
  }

  return {
    participants,
    assessment,
    eventId,
    use,
    readRights,
    directPermits,
    standaloneSourceUse,
    handoffRecheck,
    checkpoints,
    afterConsumption,
    originalVersion,
    get context() {
      return context;
    },
    get originalRecord() {
      return originalRecord;
    },
    get returnedReceipt() {
      return returnedReceipt;
    },
    get otherTransaction() {
      return otherTransaction;
    },
    get caughtRequiredFailure() {
      return caughtRequiredFailure;
    },
    get evidenceRegistrations() {
      return registrationsAfterEvidence - registrationsBeforeEvidence;
    },
    get finalBoundaryReached() {
      return finalBoundaryReached;
    },
    get staleVersionRecognized() {
      return staleVersionRecognized;
    },
    get rejectedOtherTransaction() {
      return rejectedOtherTransaction;
    },
  };
}
