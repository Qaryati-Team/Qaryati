import type {
  TransactionContext,
  TrustedPrincipal,
} from '../../../common/application/security-context';
import { VillageId } from '../../village/domain';
import type { PolicyResult } from '../domain/authorization';
import { PolicyDecision, TransactionParticipation } from './policy';

/** Prepared for initial admission. The host must resolve the existing Village in its transaction. */
export class PopulationAdmissionPolicy {
  constructor(
    private readonly policy: PolicyDecision,
    private readonly transactions: Pick<TransactionParticipation, 'deny'>,
  ) {}

  async authorizeForCommit(
    villageId: VillageId,
    principal: TrustedPrincipal,
    transaction: TransactionContext,
  ): Promise<PolicyResult> {
    if (!VillageId.isFactoryCreated(villageId)) {
      this.transactions.deny(transaction);
      return { effect: 'deny' };
    }

    return this.policy.evaluate(
      {
        operation: 'Add / Correct Population',
        permission: 'W',
        informationType: 'Population Information',
        scope: { kind: 'village', villageId: villageId.value },
      },
      { principal, transaction },
    );
  }
}
