import type { TransactionContext } from '../../../common/application/security-context';
import type { IdentityUnitOfWork } from '../../identity/infrastructure/unit-of-work';
import type {
  InitialPopulationRecheck,
  InitialPopulationTransactions,
} from '../application/initial-population-admission.ports';

/** Uses the shared SEC-02 authorization phase without changing IAM policy. */
export class InitialPopulationUnitOfWork implements InitialPopulationTransactions {
  constructor(private readonly work: IdentityUnitOfWork) {}

  run<T>(
    operation: (transaction: TransactionContext) => Promise<T>,
  ): Promise<T> {
    return this.work.run(operation);
  }

  registerFinalRecheck(
    transaction: TransactionContext,
    check: InitialPopulationRecheck,
  ): void {
    this.work.registerAuthorization(transaction, async () => {
      if ((await check()) !== true)
        throw new Error('Initial admission unavailable.');
      // PostgreSQL can report a rolled-back COMMIT without a SQL error.
      // Detect an aborted transaction even when a participant caught its error.
      await this.work.manager(transaction).query('SELECT 1');
    });
  }
}
