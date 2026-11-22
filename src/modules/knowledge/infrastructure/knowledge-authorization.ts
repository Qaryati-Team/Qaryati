import type {
  TransactionContext,
  TrustedExecutionContext,
} from '../../../common/application/security-context';
import { AuthenticationService } from '../../identity/application/authentication';
import {
  PolicyDecision,
  TransactionParticipation,
} from '../../identity/application/policy';
import type { PolicyRequest } from '../../identity/domain/authorization';
import { KnowledgeClaimId } from '../domain';
import { VillageId } from '../../village/domain';
import type {
  KnowledgeActor,
  KnowledgeWriteAuthorization,
  KnowledgeWriteTarget,
} from '../application/knowledge-admission.ports';

/** PROPOSED mapping of existing operation/type/scopes. Does not mint grants,
 * broaden matchingAuthority, infer object W from Village W, or register runtime.
 */
export class KnowledgeAuthorization implements KnowledgeWriteAuthorization {
  constructor(
    private readonly authentication: AuthenticationService,
    private readonly policy: PolicyDecision,
    private readonly transactions: TransactionParticipation,
  ) {}
  async resolve(
    context: TrustedExecutionContext,
  ): Promise<KnowledgeActor | undefined> {
    try {
      const result = await this.authentication.resolve(context);
      if (result.status !== 'resolved') return undefined;
      const actor = this.authentication.actor(result.principal);
      return actor
        ? Object.freeze({ principal: result.principal, actorId: actor.id })
        : undefined;
    } catch {
      return undefined;
    }
  }
  async authorize(
    target: KnowledgeWriteTarget,
    actor: KnowledgeActor,
    transaction: TransactionContext,
  ): Promise<boolean> {
    try {
      const { principal, actorId } = actor;
      const trusted = this.authentication.actor(principal);
      const { action, villageId, claimId } = target;
      if (
        !trusted ||
        trusted.id !== actorId ||
        !VillageId.isFactoryCreated(villageId) ||
        !KnowledgeClaimId.isFactoryCreated(claimId) ||
        !['create', 'material-revision'].includes(action)
      )
        throw new Error('denied');
      const request: PolicyRequest = {
        operation: 'Maintain Historical Knowledge',
        permission: 'W',
        informationType: 'Historical Knowledge',
        scope:
          action === 'create'
            ? { kind: 'village', villageId: villageId.value }
            : {
                kind: 'object',
                villageId: villageId.value,
                objectType: 'knowledge-claim',
                objectId: claimId.value,
              },
      };
      return (
        (await this.policy.evaluate(request, { principal, transaction }))
          .effect === 'allow'
      );
    } catch {
      try {
        this.transactions.deny(transaction);
      } catch {
        /* inactive unit */
      }
      return false;
    }
  }
}
