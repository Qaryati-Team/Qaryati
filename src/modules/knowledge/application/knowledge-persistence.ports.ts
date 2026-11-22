import type { TransactionContext } from '../../../common/application/security-context';
import type { VillageId } from '../../village/domain';
import type { KnowledgeRevision } from '../domain';

/** PROPOSED storage contracts only. NOT an authorized admission/write service.
 * Future callers MUST coordinate trusted scope/actor, D16 admission, exact initial
 * evidence and mandatory Knowledge Audit in the SAME unit before committing.
 * No production caller/provider is registered. Principal IDs are storage keys,
 * never proof of authority. Supplied revision numbers are not allocated here.
 */
export interface StoreKnowledgeRevision {
  readonly revision: KnowledgeRevision;
  readonly editorPrincipalId: string;
  readonly reason: string;
}
export interface StoreKnowledgeClaim extends StoreKnowledgeRevision {
  readonly villages: readonly VillageId[];
}
export interface KnowledgePersistence {
  /** Insert identity, immutable association set and supplied initial revision.
   * Initial author is the editor of this supplied first stored revision.
   * This provenance representation and nonempty association set are PROPOSED.
   */
  insertClaim(
    input: StoreKnowledgeClaim,
    transaction: TransactionContext,
  ): Promise<void>;
  /** Insert a supplied revision. No current-head assertion, allocation, retry,
   * materiality/admission evaluation or automatic association change.
   */
  insertRevision(
    input: StoreKnowledgeRevision,
    transaction: TransactionContext,
  ): Promise<void>;
}
export class KnowledgePersistenceError extends Error {
  constructor(readonly code: 'invalid' | 'conflict' | 'unavailable') {
    super(`Knowledge persistence: ${code}.`);
    this.name = 'KnowledgePersistenceError';
  }
}
