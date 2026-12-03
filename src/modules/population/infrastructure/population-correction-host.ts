import { randomUUID } from 'node:crypto';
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
  staged: boolean;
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
): Promise<void> {
  const manager = work.manager(tx);
  if (manager !== pinned.manager || manager.connection !== pinned.connection)
    throw new Error('Correction transaction changed.');
  assertManager(manager, pinned.runner);
  const current = await physicalIdentity(manager);
  if (
    current.runner !== pinned.runner ||
    current.backend !== pinned.backend ||
    current.xid !== pinned.xid ||
    work.manager(tx) !== manager
  )
    throw new Error('Correction transaction changed.');
}

/** Recognition is read-only. Only an established owner can be poisoned. */
export async function recognizePopulationCorrection(
  handle: CorrectionParticipation,
  tx: TransactionContext,
  expected: PopulationCorrectionBinding,
): Promise<PopulationCorrectionBinding | undefined> {
  const state = participations.get(handle);
  if (!state || state.tx !== tx) return undefined;
  if (state.binding !== expected) {
    state.work.deny(tx);
    return undefined;
  }
  try {
    await assertPhysical(state.work, tx, state.physical);
    return state.binding;
  } catch (error) {
    state.work.deny(tx);
    throw error;
  }
}

/** The repository may stage once. Other participants can still recognize it. */
export async function claimPopulationCorrectionStage(
  handle: CorrectionParticipation,
  tx: TransactionContext,
  expected: PopulationCorrectionBinding,
  work: IdentityUnitOfWork,
): Promise<boolean> {
  const state = participations.get(handle);
  if (!state || state.tx !== tx || state.work !== work) return false;
  if (state.staged || state.binding !== expected) {
    work.deny(tx);
    return false;
  }
  state.staged = true;
  return (
    (await recognizePopulationCorrection(handle, tx, expected)) !== undefined
  );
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
          participations.set(token, {
            work: this.work,
            tx,
            binding,
            physical,
            staged: false,
          });
          this.work.registerAuthorization(tx, async () => {
            await assertPhysical(this.work, tx, physical);
            if ((await recheck()) !== true)
              throw new Error('Correction Source-use expired or revoked.');
            await assertPhysical(this.work, tx, physical);
          });

          const revision = await this.stage.stage(token, binding, tx);
          if (
            !participations.get(token)?.staged ||
            revision !== binding.plannedSuccessor
          )
            throw new Error('Correction staging mismatch.');
          await assertPhysical(this.work, tx, physical);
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
