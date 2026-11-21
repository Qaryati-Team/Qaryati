import type { PolicyDecision } from '../../identity/application/policy';
import {
  PopulationAuthorization,
  PopulationAuthorizationResult,
  PopulationWriteAuthorizationRequest,
  TransactionContext,
  TrustedPrincipal,
} from '../application';

/**
 * Implements the Population consumer port with the existing scoped policy.
 * PolicyDecision enforces exact grants, default deny, commit-time
 * revalidation and transaction poisoning; nothing is read from the command.
 */
export class PolicyPopulationAuthorization implements PopulationAuthorization {
  constructor(private readonly policy: Pick<PolicyDecision, 'evaluate'>) {}

  async authorizeForCommit(
    request: PopulationWriteAuthorizationRequest,
    principal: TrustedPrincipal,
    transaction: TransactionContext,
  ): Promise<PopulationAuthorizationResult> {
    if (
      request?.operation !== 'Add / Correct Population' ||
      request.permission !== 'W' ||
      request.informationType !== 'Population Information' ||
      request.scope?.kind !== 'village'
    ) {
      return { effect: 'deny' };
    }
    return this.policy.evaluate(
      {
        operation: 'Add / Correct Population',
        permission: 'W',
        informationType: 'Population Information',
        scope: { kind: 'village', villageId: request.scope.villageId },
      },
      { principal, transaction },
    );
  }
}
