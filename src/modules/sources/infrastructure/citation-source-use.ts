import type { EntityManager } from 'typeorm';
import type {
  TransactionContext,
  TrustedPrincipal,
} from '../../../common/application/security-context';
import { AuthenticationService } from '../../identity/application/authentication';
import { PolicyDecision } from '../../identity/application/policy';
import { citationPolicyRequest } from './citation-identity-policy';
import type { EvidenceTarget } from '../application/citation-evidence.ports';
import {
  CitationSourceUse,
  CitationSourceUseBinding,
  CitationSourceUseDecisionProvider,
  citationData,
  citationTarget,
} from '../application/citation-source-use.ports';
import { SourceId } from '../domain';

export interface CitationSourceUseTransactions {
  manager(tx: TransactionContext): EntityManager;
  deny(tx: TransactionContext): void;
  register(tx: TransactionContext, check: () => Promise<void>): void;
}
/** No DataSource and no descriptor reader. Only permitted Source identity is
 * checked via the actual supplied UnitOfWork manager. Existence is never a grant.
 */
export class TransactionalCitationSourceUse implements CitationSourceUse {
  constructor(
    private readonly authentication: AuthenticationService,
    private readonly policy: PolicyDecision,
    private readonly work: CitationSourceUseTransactions,
    private readonly provider?: CitationSourceUseDecisionProvider,
  ) {}
  async permits(
    sourceId: SourceId,
    raw: EvidenceTarget,
    principal: TrustedPrincipal,
    tx: TransactionContext,
  ): Promise<boolean> {
    try {
      const manager = this.work.manager(tx);
      const runner = manager.queryRunner;
      if (
        !runner?.isTransactionActive ||
        runner.isReleased ||
        !this.provider ||
        !SourceId.isFactoryCreated(sourceId)
      )
        throw new Error('Denied');
      const actor = this.authentication.actor(principal),
        target = citationTarget(raw);
      if (!actor) throw new Error('Denied');
      // This public internal adapter also enforces policy independently, so a
      // caller cannot bypass CitationIdentityPolicy and probe Source identity.
      const request = citationPolicyRequest(target);
      if (
        (await this.policy.evaluate(request, { principal, transaction: tx }))
          .effect !== 'allow'
      )
        throw new Error('Denied');
      const binding: CitationSourceUseBinding = Object.freeze({
        purpose: 'citation-attachment',
        principal,
        actorId: actor.id,
        sourceId,
        target,
      });
      const evaluated = citationData(
        await this.provider.evaluate(binding, tx),
        ['status', 'binding', 'decision', 'expiresAt'],
      );
      const { decision, expiresAt } = evaluated;
      if (
        evaluated.status !== 'allowed' ||
        evaluated.binding !== binding ||
        !decision ||
        typeof decision !== 'object' ||
        Array.isArray(decision) ||
        typeof expiresAt !== 'number' ||
        !Number.isSafeInteger(expiresAt) ||
        expiresAt <= 0
      )
        throw new Error('Denied');
      const provider = this.provider;
      const check = async () => {
        try {
          // Inspect actual manager/runner identity at every recheck, not tx shape.
          const current = this.work.manager(tx);
          if (
            current !== manager ||
            current.queryRunner !== runner ||
            runner.isReleased ||
            !runner.isTransactionActive
          )
            throw new Error('Denied');
          const clock: { checked_at: Date }[] = await current.query(
            'SELECT clock_timestamp() AS checked_at',
          );
          const now = clock[0]?.checked_at?.getTime();
          if (
            typeof now !== 'number' ||
            !Number.isFinite(now) ||
            expiresAt <= now ||
            (await provider.recheck(decision, binding, tx)) !== true
          )
            throw new Error('Denied');
          const rows: { id: string }[] = await current.query(
            'SELECT id FROM information_source WHERE id=$1',
            [sourceId.value],
          );
          if (rows.length !== 1 || rows[0].id !== sourceId.value)
            throw new Error('Denied');
          // Detect swallowed SQL failures before an aborted COMMIT can appear to
          // succeed on the current main UnitOfWork. Not PR #86 finalization code.
          await current.query('SELECT 1');
        } catch {
          this.poison(tx);
          throw new Error('Citation source use denied.');
        }
      };
      await check();
      this.work.register(tx, check);
      return true;
    } catch {
      this.poison(tx);
      return false;
    }
  }
  private poison(tx: TransactionContext) {
    try {
      this.work.deny(tx);
    } catch {
      /* inactive unit */
    }
  }
}
