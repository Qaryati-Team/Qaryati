import type {
  TransactionContext,
  TrustedExecutionContext,
  TrustedPrincipal,
} from '../../../common/application/security-context';
import { AuthenticationService } from '../../identity/application/authentication';
import {
  PolicyDecision,
  TransactionParticipation,
} from '../../identity/application/policy';
import type { PolicyRequest } from '../../identity/domain/authorization';
import { SourceId } from '../domain';
import type {
  CitationEvidencePolicy,
  EvidenceIdentity,
  EvidenceTarget,
} from '../application/citation-evidence.ports';
import {
  citationTarget,
  CitationSourceUse,
} from '../application/citation-source-use.ports';

/** PROPOSED single mapping, shared by both protected entry points. */
export function citationPolicyRequest(raw: EvidenceTarget): PolicyRequest {
  const target = citationTarget(raw);
  return {
    operation: 'Maintain Source Attribution',
    permission: 'W',
    informationType: 'Source Attribution',
    scope: {
      kind: 'object',
      villageId: target.villageId.value,
      objectType: target.kind,
      objectId:
        target.kind === 'knowledge-claim'
          ? target.claimId.value
          : target.observationId.value,
    },
  };
}

/** Actual existing Identity integration, PROPOSED operation/type/object mapping.
 * No grant issuance, scope broadening, runtime registration or #88 import.
 */
export class CitationIdentityPolicy
  implements EvidenceIdentity, CitationEvidencePolicy
{
  constructor(
    private readonly authentication: AuthenticationService,
    private readonly policy: PolicyDecision,
    private readonly work: TransactionParticipation,
    private readonly sourceUse?: CitationSourceUse,
  ) {}
  async resolve(
    context: TrustedExecutionContext,
  ): ReturnType<EvidenceIdentity['resolve']> {
    try {
      const resolved = await this.authentication.resolve(context);
      if (resolved.status === 'unavailable')
        return Object.freeze({ status: 'unavailable' });
      if (resolved.status !== 'resolved')
        return Object.freeze({ status: 'denied' });
      const actor = this.authentication.actor(resolved.principal);
      return actor
        ? Object.freeze({
            status: 'resolved',
            principal: resolved.principal,
            actorRef: actor.id,
          })
        : Object.freeze({ status: 'denied' });
    } catch {
      return Object.freeze({ status: 'unavailable' });
    }
  }
  async authorizeForCommit(
    raw: EvidenceTarget,
    principal: TrustedPrincipal,
    transaction: TransactionContext,
  ): Promise<boolean> {
    try {
      if (!this.authentication.actor(principal)) throw new Error('Denied');
      const target = citationTarget(raw);
      const request = citationPolicyRequest(target);
      if (
        (await this.policy.evaluate(request, { principal, transaction }))
          .effect !== 'allow'
      )
        throw new Error('Denied');
      return true;
    } catch {
      this.poison(transaction);
      return false;
    }
  }
  async mayCite(
    sourceId: SourceId,
    raw: EvidenceTarget,
    principal: TrustedPrincipal,
    transaction: TransactionContext,
  ): Promise<boolean> {
    try {
      const target = citationTarget(raw);
      // Direct callers cannot bypass authorization by calling mayCite alone.
      if (
        !SourceId.isFactoryCreated(sourceId) ||
        !this.sourceUse ||
        !(await this.authorizeForCommit(target, principal, transaction)) ||
        (await this.sourceUse.permits(
          sourceId,
          target,
          principal,
          transaction,
        )) !== true
      )
        throw new Error('Denied');
      return true;
    } catch {
      this.poison(transaction);
      return false;
    }
  }
  private poison(tx: TransactionContext): void {
    try {
      this.work.deny(tx);
    } catch {
      /* foreign or closed handle */
    }
  }
}
