import { randomUUID } from 'node:crypto';
import type {
  TransactionContext,
  TrustedPrincipal,
} from '../../../common/application/security-context';
import type { AuthenticationService } from '../../identity/application/authentication';
import type { IdentityUnitOfWork } from '../../identity/infrastructure/unit-of-work';
import { KnowledgeClaimId } from '../../knowledge/domain';
import type {
  LockedRetirementTarget,
  RetirementAudit,
} from '../../retirement/application/retire-knowledge.ports';
import { VillageId } from '../../village/domain';

/**
 * Required exact KnowledgeRetired Audit: same physical retirement transaction,
 * no privileges or runtime registration, no independent commits.
 */
export class PostgresKnowledgeRetirementD11Audit implements RetirementAudit {
  constructor(
    private readonly authentication: AuthenticationService,
    private readonly work: IdentityUnitOfWork,
  ) {}

  async append(
    target: LockedRetirementTarget,
    reason: string,
    principal: TrustedPrincipal,
    tx: TransactionContext,
  ): Promise<void> {
    try {
      const manager = this.work.manager(tx);
      if (
        !manager.queryRunner?.isTransactionActive ||
        manager.queryRunner.isReleased
      )
        throw new Error('Inactive owning retirement transaction.');
      const actor = this.authentication.actor(principal);
      if (
        !actor ||
        actor.kind !== 'human' ||
        !target ||
        !KnowledgeClaimId.isFactoryCreated(target.claimId) ||
        !VillageId.isFactoryCreated(target.villageId) ||
        !Number.isSafeInteger(target.meaningRevision) ||
        target.meaningRevision < 1 ||
        target.lifecycle !== 'active' ||
        typeof reason !== 'string' ||
        !reason.trim()
      )
        throw new Error('Invalid trusted retirement D11 evidence.');

      const rows: { claim_id: string }[] = await manager.query(
        `SELECT claim_id FROM knowledge_retirement
         WHERE claim_id = $1 AND village_id = $2 AND meaning_revision = $3
           AND retired_by = $4 AND reason = $5
           AND xmin = pg_current_xact_id()::xid`,
        [
          target.claimId.value,
          target.villageId.value,
          target.meaningRevision,
          actor.id,
          reason.trim(),
        ],
      );
      if (rows.length !== 1 || rows[0].claim_id !== target.claimId.value)
        throw new Error('Retirement event is not owned by this transaction.');

      await manager.query(
        `INSERT INTO knowledge_retirement_d11_audit_event
          (id, action, retired_claim_id, village_id, meaning_revision,
           actor_id, reason)
         VALUES ($1, 'KnowledgeRetired', $2, $3, $4, $5, $6)`,
        [
          randomUUID(),
          target.claimId.value,
          target.villageId.value,
          target.meaningRevision,
          actor.id,
          reason.trim(),
        ],
      );
    } catch {
      try {
        this.work.deny(tx);
      } catch {
        // Closed or foreign transactions cannot commit through this owner.
      }
      throw new Error('Required KnowledgeRetired D11 Audit failed.');
    }
  }
}
