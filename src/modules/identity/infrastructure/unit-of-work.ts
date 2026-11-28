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
  authorizationChecks: (() => Promise<void>)[];
  acceptingChecks: boolean;
  denied: boolean;
}
/** Owns the physical transaction. Consumers share only its opaque context. */
export class IdentityUnitOfWork
  implements UnitOfWork, TransactionParticipation
{
  readonly #active = new WeakMap<TransactionContext, Participation>();
  constructor(private readonly source: DataSource) {}
  async run<T>(work: (context: TransactionContext) => Promise<T>): Promise<T> {
    // Obtain fresh snapshots after waiting for a preceding revocation's lock.
    return this.source.transaction('READ COMMITTED', async (manager) => {
      const context = Object.freeze({}) as TransactionContext;
      const state: Participation = {
        manager,
        checks: [],
        authorizationChecks: [],
        acceptingChecks: true,
        denied: false,
      };
      this.#active.set(context, state);
      try {
        const result = await work(context);
        state.acceptingChecks = false;
        if (state.denied) throw new AuthorizationDeniedError();
        for (const check of state.checks) await check();
        if (state.denied) throw new AuthorizationDeniedError();

        // Run deferred integrity checks before sampling the authorization clock.
        // This also rejects an aborted PostgreSQL transaction: COMMIT alone can
        // return a ROLLBACK command tag without raising a SQL error.
        await manager.query('SET CONSTRAINTS ALL IMMEDIATE');
        for (const check of state.authorizationChecks) await check();
        if (state.denied) throw new AuthorizationDeniedError();
        // A final participant may catch a SQL error after constraints ran.
        if (state.authorizationChecks.length > 0)
          await manager.query('SELECT 1');
        return result;
      } finally {
        this.#active.delete(context);
      }
    });
  }
  manager(context: TransactionContext): EntityManager {
    return this.participation(context).manager;
  }
  register(context: TransactionContext, check: () => Promise<void>): void {
    this.registerCheck(context, 'checks', check);
  }
  registerAuthorization(
    context: TransactionContext,
    check: () => Promise<void>,
  ): void {
    this.registerCheck(context, 'authorizationChecks', check);
  }
  deny(context: TransactionContext): void {
    this.participation(context).denied = true;
  }
  private registerCheck(
    context: TransactionContext,
    phase: 'checks' | 'authorizationChecks',
    check: () => Promise<void>,
  ): void {
    const state = this.participation(context);
    if (!state.acceptingChecks) {
      state.denied = true;
      throw new AuthorizationDeniedError();
    }
    state[phase].push(check);
  }
  private participation(context: TransactionContext): Participation {
    const state = this.#active.get(context);
    if (!state) throw new AuthorizationDeniedError();
    return state;
  }
}
