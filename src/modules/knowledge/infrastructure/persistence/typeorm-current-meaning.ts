import { EntityManager, QueryFailedError } from 'typeorm';
import type { TransactionContext } from '../../../../common/application/security-context';
import { IdentityUnitOfWork } from '../../../identity/infrastructure/unit-of-work';
import { VillageId } from '../../../village/domain';
import { KnowledgeClaimId } from '../../domain';
import {
  CurrentMeaningAuthority,
  CurrentMeaningRequest,
  CurrentMeaningPersistenceError,
  KnowledgeCurrentMeaningReader,
  KnowledgeCurrentMeaningWriter,
} from '../../application/current-meaning.ports';
import { TypeOrmKnowledgeClaimLock } from './typeorm-knowledge-claim-lock';

function positive(n: unknown): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n) && n > 0;
}

/** PROPOSED unregistered foundation. No MAX, allocation, lifecycle inference,
 * admission/Audit replacement, fallback authority, DataSource or own transaction.
 * Lock order: trusted IAM scope -> ordinal claim locks -> pointer -> evidence
 * heads -> mandatory Audit in a FUTURE accepted orchestration. No savepoint reuse.
 */
export class TypeOrmKnowledgeCurrentMeaning
  implements KnowledgeCurrentMeaningReader, KnowledgeCurrentMeaningWriter
{
  private readonly lock: TypeOrmKnowledgeClaimLock;
  private readonly runners = new WeakMap<
    TransactionContext,
    NonNullable<EntityManager['queryRunner']>
  >();
  constructor(
    private readonly work: IdentityUnitOfWork,
    private readonly authority?: CurrentMeaningAuthority,
  ) {
    this.lock = new TypeOrmKnowledgeClaimLock(work);
  }

  async resolveLocked(
    villageId: VillageId,
    claimId: KnowledgeClaimId,
    tx: TransactionContext,
  ): ReturnType<KnowledgeCurrentMeaningReader['resolveLocked']> {
    try {
      const request = Object.freeze({
        operation: 'resolve' as const,
        villageId,
        claimId,
      });
      const manager = await this.guard(request, tx);
      const rows: { meaning_revision: string }[] = await manager.query(
        'SELECT meaning_revision FROM knowledge_current_meaning WHERE claim_id=$1',
        [claimId.value],
      );
      this.active(tx, manager);
      if (
        rows.length !== 1 ||
        typeof rows[0].meaning_revision !== 'string' ||
        !/^[1-9][0-9]*$/.test(rows[0].meaning_revision)
      )
        throw new Error('Unavailable');
      const meaningRevision = Number(rows[0].meaning_revision);
      if (!positive(meaningRevision)) throw new Error('Unavailable');
      return Object.freeze({ status: 'current', meaningRevision });
    } catch {
      this.poison(tx);
      return Object.freeze({ status: 'unavailable' });
    }
  }
  initialize(
    villageId: VillageId,
    claimId: KnowledgeClaimId,
    meaningRevision: number,
    tx: TransactionContext,
  ): Promise<void> {
    return this.write(
      Object.freeze({
        operation: 'initialize',
        villageId,
        claimId,
        meaningRevision,
      }),
      tx,
    );
  }
  advance(
    villageId: VillageId,
    claimId: KnowledgeClaimId,
    expectedCurrent: number,
    meaningRevision: number,
    tx: TransactionContext,
  ): Promise<void> {
    return this.write(
      Object.freeze({
        operation: 'advance',
        villageId,
        claimId,
        expectedCurrent,
        meaningRevision,
      }),
      tx,
    );
  }
  private async write(
    request: CurrentMeaningRequest,
    tx: TransactionContext,
  ): Promise<void> {
    try {
      const manager = await this.guard(request, tx);
      if (request.operation === 'initialize')
        await manager.query(
          'INSERT INTO knowledge_current_meaning(claim_id,meaning_revision) VALUES($1,$2)',
          [request.claimId.value, request.meaningRevision],
        );
      else {
        const changed: [unknown[], number] = await manager.query(
          'UPDATE knowledge_current_meaning SET meaning_revision=$1 WHERE claim_id=$2 AND meaning_revision=$3 RETURNING claim_id',
          [
            request.meaningRevision,
            request.claimId.value,
            request.expectedCurrent,
          ],
        );
        if (changed[1] !== 1)
          throw new CurrentMeaningPersistenceError('conflict');
      }
      this.active(tx, manager);
    } catch (error) {
      this.poison(tx);
      let code: 'conflict' | 'unavailable' = 'unavailable';
      try {
        if (error instanceof CurrentMeaningPersistenceError) code = error.code;
        else if (
          error instanceof QueryFailedError &&
          error.driverError?.code === '23505'
        )
          code = 'conflict';
      } catch {
        /* hostile dependency error */
      }
      throw new CurrentMeaningPersistenceError(code);
    }
  }
  private async guard(
    request: CurrentMeaningRequest,
    tx: TransactionContext,
  ): Promise<EntityManager> {
    const { villageId, claimId, operation, meaningRevision, expectedCurrent } =
      request;
    if (
      !VillageId.isFactoryCreated(villageId) ||
      !KnowledgeClaimId.isFactoryCreated(claimId) ||
      !this.authority ||
      (operation !== 'resolve' && !positive(meaningRevision)) ||
      (operation === 'advance' &&
        (!positive(expectedCurrent) || expectedCurrent === meaningRevision))
    )
      throw new Error('Unavailable');
    const manager = this.work.manager(tx),
      runner = manager.queryRunner,
      authority = this.authority;
    this.active(tx, manager);
    // Validate pre-established authority reentrantly. Verification may already
    // hold this claim: the authority must NOT begin new IAM locking here.
    // This foundation cannot prove an arbitrary authority obeys global order.
    if ((await authority.authorize(request, tx)) !== true)
      throw new Error('Unavailable');
    this.active(tx, manager);
    await this.lock.acquire([claimId], tx);
    this.active(tx, manager);
    const villages: { village_id: string }[] = await manager.query(
      'SELECT village_id FROM knowledge_claim_village WHERE claim_id=$1',
      [claimId.value],
    );
    this.active(tx, manager);
    if (
      !villages.some((v) => v.village_id === villageId.value) ||
      (operation !== 'resolve' && villages.length !== 1)
    )
      throw new Error('Unavailable');
    this.work.register(tx, async () => {
      if (manager.queryRunner !== runner) throw new Error('Unavailable');
      this.active(tx, manager);
      await manager.query('SELECT 1');
    });
    this.work.registerAuthorization(tx, async () => {
      try {
        this.active(tx, manager);
        if ((await authority.recheck(request, tx)) !== true)
          throw new Error('Unavailable');
        this.active(tx, manager);
        // A recheck may swallow a SQL error and leave PostgreSQL aborted even
        // though the QueryRunner still reports an active transaction. Probe the
        // owning manager after authority evaluation, without registering checks.
        await manager.query('SELECT 1');
        this.active(tx, manager);
      } catch {
        this.poison(tx);
        throw new CurrentMeaningPersistenceError('unavailable');
      }
    });
    return manager;
  }
  private active(tx: TransactionContext, manager: EntityManager): void {
    const runner = manager.queryRunner;
    if (
      this.work.manager(tx) !== manager ||
      !runner ||
      !runner.isTransactionActive ||
      runner.isReleased ||
      runner.manager !== manager ||
      runner.connection !== manager.connection
    )
      throw new Error('Unavailable');
    const original = this.runners.get(tx);
    if (original && original !== runner) throw new Error('Unavailable');
    if (!original) this.runners.set(tx, runner);
  }
  private poison(tx: TransactionContext): void {
    try {
      this.work.deny(tx);
    } catch {
      /* foreign/closed unit */
    }
  }
}
