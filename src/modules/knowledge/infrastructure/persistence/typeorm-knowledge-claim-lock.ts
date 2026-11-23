import type { EntityManager } from 'typeorm';
import type { TransactionContext } from '../../../../common/application/security-context';
import { KnowledgeClaimId } from '../../domain';
import {
  KnowledgeClaimLock,
  KnowledgeClaimLockError,
} from '../../application/knowledge-claim-lock.ports';

export interface KnowledgeClaimLockTransactions {
  manager(transaction: TransactionContext): EntityManager;
  deny(transaction: TransactionContext): void;
}
interface LockState {
  readonly acquired: Set<string>;
  highest?: string;
  busy: boolean;
  failed: boolean;
}
// Shared across primitive instances for the actual transaction-scoped manager.
// Weak ownership retains no transaction beyond manager lifetime; no custom commit
// hook, transaction or runtime provider is introduced.
const states = new WeakMap<EntityManager, LockState>();
function captureIds(input: readonly KnowledgeClaimId[]): string[] {
  if (!Array.isArray(input)) throw new Error('Invalid');
  const length = Object.getOwnPropertyDescriptor(input, 'length');
  if (
    !length ||
    !('value' in length) ||
    !Number.isSafeInteger(length.value) ||
    length.value < 1
  )
    throw new Error('Invalid');
  // Reject sparse/forged lengths before iteration; a Proxy must not turn a tiny
  // internal request into an enormous length-driven loop.
  const keys = Reflect.ownKeys(input);
  if (
    keys.length !== length.value + 1 ||
    keys.some(
      (key) =>
        key !== 'length' &&
        (typeof key !== 'string' ||
          !/^(0|[1-9][0-9]*)$/.test(key) ||
          Number(key) >= length.value),
    )
  )
    throw new Error('Invalid');
  const ids: string[] = [];
  for (let i = 0; i < length.value; i++) {
    const item = Object.getOwnPropertyDescriptor(input, String(i));
    if (
      !item ||
      !('value' in item) ||
      !KnowledgeClaimId.isFactoryCreated(item.value)
    )
      throw new Error('Invalid');
    ids.push(item.value.value);
  }
  // Explicit JS ordinal order, never locale-dependent sorting/DB collation.
  return [...new Set(ids)].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/** Reusable production lock primitive; deliberately unregistered/unwired.
 * Uses the caller's actual UnitOfWork manager and actual knowledge_claim PK.
 * Does not read MAX, allocate numbers or change insertRevision semantics.
 */
export class TypeOrmKnowledgeClaimLock implements KnowledgeClaimLock {
  constructor(private readonly work: KnowledgeClaimLockTransactions) {}
  async acquire(
    input: readonly KnowledgeClaimId[],
    transaction: TransactionContext,
  ): Promise<void> {
    let state: LockState | undefined;
    let ownsBusy = false;
    try {
      const manager = this.work.manager(transaction),
        runner = manager.queryRunner;
      if (!runner?.isTransactionActive || runner.isReleased)
        throw new Error('Inactive');
      state = states.get(manager);
      if (!state) {
        state = { acquired: new Set(), busy: false, failed: false };
        states.set(manager, state);
      }
      if (state.failed || state.busy) throw new Error('Invalid ordering');
      const ids = captureIds(input);
      // Reject reverse incremental order before taking any new row lock.
      if (
        ids.some(
          (id) =>
            !state!.acquired.has(id) &&
            state!.highest !== undefined &&
            id < state!.highest,
        )
      )
        throw new Error('Invalid ordering');
      state.busy = true;
      ownsBusy = true;
      const active = () => {
        if (
          state!.failed ||
          this.work.manager(transaction) !== manager ||
          manager.queryRunner !== runner ||
          !runner.isTransactionActive ||
          runner.isReleased
        )
          throw new Error('Inactive');
      };
      for (const id of ids) {
        active();
        if (state.acquired.has(id)) continue;
        const rows: unknown = await manager.query(
          'SELECT id FROM knowledge_claim WHERE id=$1 FOR UPDATE',
          [id],
        );
        active();
        if (
          !Array.isArray(rows) ||
          rows.length !== 1 ||
          !rows[0] ||
          typeof rows[0] !== 'object' ||
          Object.getOwnPropertyDescriptor(rows[0], 'id')?.value !== id
        )
          throw new Error('Unavailable');
        state.acquired.add(id);
        state.highest = id;
      }
    } catch {
      if (state) state.failed = true;
      try {
        this.work.deny(transaction);
      } catch {
        /* foreign/closed capability */
      }
      throw new KnowledgeClaimLockError();
    } finally {
      if (state && ownsBusy) state.busy = false;
    }
  }
}
