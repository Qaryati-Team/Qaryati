import type { TransactionContext } from '../../../common/application/security-context';
import type { KnowledgeClaimId } from '../domain';

/** Shared claim-row exclusion only; NOT authorization, admission, current-meaning
 * lookup or a Citation guard. Caller must authorize before protected locking.
 * Required host order: IAM policy locks -> claims in ordinal ID order -> evidence
 * heads -> events/Audit. Await acquisitions sequentially within one owning unit.
 * Do not unwind acquired locks via savepoint rollback and continue using this
 * unit's acquisition history; abort the owning unit instead.
 */
export interface KnowledgeClaimLock {
  acquire(
    claims: readonly KnowledgeClaimId[],
    transaction: TransactionContext,
  ): Promise<void>;
}
/** Identical bounded error for invalid, missing, unavailable and closed targets.
 * No claim identity, existence classification or private database cause escapes.
 */
export class KnowledgeClaimLockError extends Error {
  constructor() {
    super('Knowledge claim lock unavailable.');
    this.name = 'KnowledgeClaimLockError';
  }
}
