import { DataSource, EntityManager } from 'typeorm';
import type {
  TransactionContext,
  UnitOfWork,
} from '../../../common/application/security-context';
import type { TransactionParticipation } from '../application/policy';
import { AuthorizationDeniedError } from '../domain/authorization';

interface Participation {
  manager: EntityManager;
  checks: (() => Promise<void>)[];
  denied: boolean;
}
/** Proposed shared adapter. Consumers receive only the pre-existing opaque context. */
export class IdentityUnitOfWork
  implements UnitOfWork, TransactionParticipation
{
  private readonly active = new WeakMap<TransactionContext, Participation>();
  constructor(private readonly source: DataSource) {}
  async run<T>(work: (context: TransactionContext) => Promise<T>): Promise<T> {
    // Obtain fresh snapshots after waiting for a preceding revocation's lock.
    return this.source.transaction('READ COMMITTED', async (manager) => {
      const context = Object.freeze({}) as TransactionContext;
      const state: Participation = { manager, checks: [], denied: false };
      this.active.set(context, state);
      try {
        const result = await work(context);
        if (state.denied) throw new AuthorizationDeniedError();
        for (const check of state.checks) await check();
        if (state.denied) throw new AuthorizationDeniedError();
        return result;
      } finally {
        this.active.delete(context);
      }
    });
  }
  manager(context: TransactionContext): EntityManager {
    const state = this.active.get(context);
    if (!state) throw new AuthorizationDeniedError();
    return state.manager;
  }
  register(context: TransactionContext, check: () => Promise<void>): void {
    const state = this.active.get(context);
    if (!state) throw new AuthorizationDeniedError();
    state.checks.push(check);
  }
  deny(context: TransactionContext): void {
    const state = this.active.get(context);
    if (!state) throw new AuthorizationDeniedError();
    state.denied = true;
  }
}
