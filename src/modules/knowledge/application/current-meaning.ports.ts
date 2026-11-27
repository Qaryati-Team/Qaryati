import type { TransactionContext } from '../../../common/application/security-context';
import type { VillageId } from '../../village/domain';
import type { KnowledgeClaimId } from '../domain';

/** PROPOSED Knowledge-owned seam. No lifecycle or evidence-head meaning.
 * Structurally matches merged #102 without importing a Verification-owned type.
 */
export interface KnowledgeCurrentMeaningReader {
  /** First use requires the owning unit's open registration phase. Subsequent
   * exact-target reads in that same physical unit reuse the original read
   * participation and pure authority recheck, including during precommit.
   * Values are freshly read; read participation never authorizes a write.
   */
  resolveLocked(
    villageId: VillageId,
    claimId: KnowledgeClaimId,
    tx: TransactionContext,
  ): Promise<
    | Readonly<{ status: 'current'; meaningRevision: number }>
    | Readonly<{ status: 'unavailable' }>
  >;
}
export interface CurrentMeaningRequest {
  readonly operation: 'resolve' | 'initialize' | 'advance';
  readonly villageId: VillageId;
  readonly claimId: KnowledgeClaimId;
  readonly meaningRevision?: number;
  readonly expectedCurrent?: number;
}
/** PROPOSED TRUSTED INTERNAL authority, never client booleans/grants. No real
 * implementation is supplied. The OWNER must pre-establish scoped IAM authority
 * and its locks before ANY claim-locking consumer (including Verification).
 * authorize must validate that same transaction-bound participation reentrantly;
 * it must NOT acquire another IAM lock or re-enter PolicyDecision.evaluate after
 * a claim is held. recheck is pure and must not register more callbacks.
 * Future writes additionally require accepted D16/admission,
 * initial evidence and typed Audit in this same physical transaction; this
 * foundation is NOT that business service. Positive doubles belong in tests.
 */
export interface CurrentMeaningAuthority {
  authorize(
    request: CurrentMeaningRequest,
    tx: TransactionContext,
  ): Promise<boolean>;
  recheck(
    request: CurrentMeaningRequest,
    tx: TransactionContext,
  ): Promise<boolean>;
}
/** All initialization/transition semantics PROPOSED, synthetic-test-only usage.
 * Values are supplied retained revision identities, never allocated numbers.
 */
export interface KnowledgeCurrentMeaningWriter {
  initialize(
    villageId: VillageId,
    claimId: KnowledgeClaimId,
    meaningRevision: number,
    tx: TransactionContext,
  ): Promise<void>;
  advance(
    villageId: VillageId,
    claimId: KnowledgeClaimId,
    expectedCurrent: number,
    meaningRevision: number,
    tx: TransactionContext,
  ): Promise<void>;
}
export class CurrentMeaningPersistenceError extends Error {
  constructor(readonly code: 'conflict' | 'unavailable') {
    super(`Knowledge current meaning: ${code}.`);
    this.name = 'CurrentMeaningPersistenceError';
  }
}
