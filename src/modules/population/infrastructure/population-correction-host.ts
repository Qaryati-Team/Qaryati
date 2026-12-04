import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import type { EntityManager, QueryRunner } from 'typeorm';
import type {
  TransactionContext,
  TrustedExecutionContext,
} from '../../../common/application/security-context';
import type { AuthenticationService } from '../../identity/application/authentication';
import type { IdentityUnitOfWork } from '../../identity/infrastructure/unit-of-work';
import { SourceId } from '../../sources/domain';
import type {
  CorrectionParticipation,
  PopulationCorrectionBinding,
  PopulationCorrectionEffects,
  PopulationCorrectionPreparation,
  PopulationCorrectionSourceUse,
  PopulationCorrectionStage,
} from '../application/population-correction.ports';
import { PopulationObservation } from '../domain';
import type { PopulationObservationRow } from './persistence/population-observation.entities';
import { PopulationObservationMapper } from './persistence/population-observation.mapper';
import type { PolicyPopulationAuthorization } from './population-policy.adapter';

interface PhysicalTransaction {
  readonly manager: EntityManager;
  readonly runner: QueryRunner;
  readonly connection: EntityManager['connection'];
  readonly backend: number;
  readonly xid: string;
}

interface Participation {
  readonly work: IdentityUnitOfWork;
  readonly tx: TransactionContext;
  readonly binding: PopulationCorrectionBinding;
  readonly physical: PhysicalTransaction;
  phase: 'ready' | 'staging' | 'staged';
}

const participations = new WeakMap<CorrectionParticipation, Participation>();

function assertManager(manager: EntityManager, runner: QueryRunner): void {
  if (
    manager.queryRunner !== runner ||
    runner.manager !== manager ||
    runner.connection !== manager.connection ||
    runner.isReleased ||
    !runner.isTransactionActive
  )
    throw new Error('Correction transaction changed.');
}

async function physicalIdentity(
  manager: EntityManager,
): Promise<PhysicalTransaction> {
  const runner = manager.queryRunner;
  if (!runner) throw new Error('Correction transaction unavailable.');
  assertManager(manager, runner);
  const [identity] = await manager.query<{ backend: number; xid: string }[]>(
    'SELECT pg_backend_pid() AS backend, txid_current()::text AS xid',
  );
  if (
    !Number.isSafeInteger(identity?.backend) ||
    identity.backend <= 0 ||
    typeof identity.xid !== 'string' ||
    !/^\d+$/.test(identity.xid)
  )
    throw new Error('Correction transaction identity unavailable.');
  assertManager(manager, runner);
  return { manager, runner, connection: manager.connection, ...identity };
}

async function assertPhysical(
  work: IdentityUnitOfWork,
  tx: TransactionContext,
  pinned: PhysicalTransaction,
): Promise<EntityManager> {
  const manager = work.manager(tx);
  if (manager !== pinned.manager || manager.connection !== pinned.connection)
    throw new Error('Correction transaction changed.');
  assertManager(manager, pinned.runner);
  const current = await physicalIdentity(manager);
  if (
    current.runner !== pinned.runner ||
    current.connection !== pinned.connection ||
    current.backend !== pinned.backend ||
    current.xid !== pinned.xid ||
    work.manager(tx) !== manager
  )
    throw new Error('Correction transaction changed.');
  return manager;
}

/** Effects may recognize only verified staging in the active owning transaction. */
export async function recognizePopulationCorrection(
  handle: CorrectionParticipation,
  tx: TransactionContext,
  expected: PopulationCorrectionBinding,
  suppliedWork: IdentityUnitOfWork,
): Promise<PopulationCorrectionBinding | undefined> {
  const state = participations.get(handle);
  if (!state || state.tx !== tx) return undefined;
  if (
    state.work !== suppliedWork ||
    state.binding !== expected ||
    state.phase !== 'staged'
  ) {
    state.work.deny(tx);
    return undefined;
  }
  try {
    await assertPhysical(suppliedWork, tx, state.physical);
    return state.binding;
  } catch (error) {
    state.work.deny(tx);
    throw error;
  }
}

/** Reserve the sole staging attempt. Only the host can verify completion. */
export async function claimPopulationCorrectionStage(
  handle: CorrectionParticipation,
  tx: TransactionContext,
  expected: PopulationCorrectionBinding,
  work: IdentityUnitOfWork,
): Promise<boolean> {
  const state = participations.get(handle);
  if (!state || state.tx !== tx) return false;
  if (
    state.work !== work ||
    state.phase !== 'ready' ||
    state.binding !== expected
  ) {
    state.work.deny(tx);
    return false;
  }
  state.phase = 'staging';
  try {
    await assertPhysical(work, tx, state.physical);
    return true;
  } catch (error) {
    work.deny(tx);
    throw error;
  }
}

async function verifyStagedSuccessor(
  work: IdentityUnitOfWork,
  tx: TransactionContext,
  state: Participation,
  revision: number,
): Promise<void> {
  const { binding, physical } = state;
  if (
    state.work !== work ||
    state.tx !== tx ||
    state.phase !== 'staging' ||
    revision !== binding.plannedSuccessor
  )
    throw new Error('Correction staging mismatch.');

  const manager = await assertPhysical(work, tx, physical);
  const expected = PopulationObservationMapper.toRow(binding.candidate);
  const rows = await manager.query<
    (PopulationObservationRow & {
      revision: number;
      head: number | null;
      writtenHere: boolean | null;
    })[]
  >(
    `SELECT r.observation_id AS id, r.village_id AS "villageId",
       r.population_count::text AS "populationCount",
       r.reference_period_state AS "referencePeriodState",
       r.reference_period_value AS "referencePeriodValue",
       r.reference_period_precision AS "referencePeriodPrecision",
       r.source_state AS "sourceState", r.source_reference AS "sourceReference",
       r.citation_context AS "citationContext", r.contextual_evidence AS "contextualEvidence",
       r.definition, r.coverage, r.revision_number AS revision, h.revision_number AS head,
       (r.xmin = pg_current_xact_id()::xid AND h.xmin = pg_current_xact_id()::xid) AS "writtenHere"
     FROM population_revision r
     LEFT JOIN population_revision_head h ON h.observation_id = r.observation_id
     WHERE r.observation_id = $1 AND r.revision_number = $2`,
    [expected.id, binding.plannedSuccessor],
  );
  if (rows.length !== 1) throw new Error('Correction successor is missing.');
  const {
    revision: persistedRevision,
    head,
    writtenHere,
    ...meaning
  } = rows[0];
  if (persistedRevision !== revision || !isDeepStrictEqual(meaning, expected))
    throw new Error('Correction successor mismatch.');
  if (head !== revision) throw new Error('Correction head mismatch.');
  if (writtenHere !== true)
    throw new Error(
      'Correction successor was not written in this transaction.',
    );

  await assertPhysical(work, tx, physical);
  state.phase = 'staged';
}

/** Internal foundation. The effects adapter is mandatory and remains unregistered. */
export class PopulationCorrectionHost {
  constructor(
    private readonly work: IdentityUnitOfWork,
    private readonly authentication: AuthenticationService,
    private readonly authorization: PolicyPopulationAuthorization,
    private readonly sourceUse: PopulationCorrectionSourceUse,
    private readonly stage: PopulationCorrectionStage,
    private readonly effects: PopulationCorrectionEffects,
  ) {}

  async execute(
    candidate: PopulationObservation,
    sourceId: SourceId,
    expectedPredecessor: number,
    reason: string,
    context: TrustedExecutionContext,
  ): Promise<number> {
    if (
      !PopulationObservation.isFactoryCreated(candidate) ||
      !SourceId.isFactoryCreated(sourceId) ||
      !Number.isInteger(expectedPredecessor) ||
      expectedPredecessor < 1 ||
      expectedPredecessor >= 2147483647 ||
      typeof reason !== 'string' ||
      !reason.trim() ||
      typeof this.effects?.append !== 'function' ||
      typeof this.sourceUse?.prepare !== 'function'
    )
      throw new Error('Correction unavailable.');

    const resolution = await this.authentication.resolve(context);
    if (resolution.status !== 'resolved') throw new Error('Correction denied.');
    const { principal } = resolution;
    const actor = this.authentication.actor(principal);
    if (actor?.kind !== 'human') throw new Error('Correction denied.');

    const input: PopulationCorrectionPreparation = Object.freeze({
      principal,
      actorId: actor.id,
      sourceId,
      candidate,
      purpose: 'population-correction-citation',
      expectedPredecessor,
      plannedSuccessor: expectedPredecessor + 1,
      eventId: randomUUID(),
      reason: reason.trim(),
    });

    let handle: CorrectionParticipation | undefined;
    try {
      return await this.work.run(async (tx) => {
        try {
          const authorization = await this.authorization.authorizeForCommit(
            {
              operation: 'Add / Correct Population',
              permission: 'W',
              informationType: 'Population Information',
              scope: { kind: 'village', villageId: candidate.villageId.value },
            },
            principal,
            tx,
          );
          if (authorization.effect !== 'allow')
            throw new Error('Correction denied.');

          const physical = await physicalIdentity(this.work.manager(tx));
          const preparation = await this.sourceUse.prepare(input, tx);
          if (!preparation)
            throw new Error('Correction preparation unavailable.');
          const { request, expectedEvidenceVersion, recheck } = preparation;
          if (
            request !== input ||
            !Number.isSafeInteger(expectedEvidenceVersion) ||
            expectedEvidenceVersion < 0 ||
            expectedEvidenceVersion === Number.MAX_SAFE_INTEGER ||
            typeof recheck !== 'function'
          )
            throw new Error('Correction preparation mismatch.');
          await assertPhysical(this.work, tx, physical);

          const binding = Object.freeze({ ...input, expectedEvidenceVersion });
          const token = Object.freeze({}) as CorrectionParticipation;
          handle = token;
          const state: Participation = {
            work: this.work,
            tx,
            binding,
            physical,
            phase: 'ready',
          };
          participations.set(token, state);
          this.work.registerAuthorization(tx, async () => {
            await assertPhysical(this.work, tx, physical);
            if ((await recheck()) !== true)
              throw new Error('Correction Source-use expired or revoked.');
            await assertPhysical(this.work, tx, physical);
          });

          const revision = await this.stage.stage(token, binding, tx);
          await verifyStagedSuccessor(this.work, tx, state, revision);
          await this.effects.append(token, binding, tx);
          await assertPhysical(this.work, tx, physical);
          return revision;
        } catch (error) {
          this.work.deny(tx);
          throw error;
        }
      });
    } finally {
      if (handle) participations.delete(handle);
    }
  }
}
