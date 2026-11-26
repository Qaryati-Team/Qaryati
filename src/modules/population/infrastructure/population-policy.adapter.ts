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
  constructor(
    private readonly policy: Pick<PolicyDecision, 'evaluate' | 'deny'>,
  ) {}

  async authorizeForCommit(
    request: PopulationWriteAuthorizationRequest,
    principal: TrustedPrincipal,
    transaction: TransactionContext,
  ): Promise<PopulationAuthorizationResult> {
    let snapshot: PopulationWriteAuthorizationRequest;
    try {
      snapshot = structuredClone(request);
    } catch {
      return this.policy.deny(transaction);
    }
    if (
      snapshot?.operation !== 'Add / Correct Population' ||
      snapshot.permission !== 'W' ||
      snapshot.informationType !== 'Population Information' ||
      snapshot.scope?.kind !== 'village' ||
      Object.keys(snapshot).length !== 4
    )
      return this.policy.deny(transaction);
    // Preserve scope constraints for PolicyDecision's exact runtime validation.
    return this.policy.evaluate(snapshot, { principal, transaction });
  }
}
