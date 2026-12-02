import type {
  TransactionContext,
  TrustedPrincipal,
} from '../../../common/application/security-context';
import { KnowledgeClaimId } from '../../knowledge/domain';
import { PopulationObservationId } from '../../population/domain';
import { VillageId } from '../../village/domain';
import type { EvidenceTarget } from './citation-evidence.ports';
import type { SourceId } from '../domain';

/** PROPOSED internal use decision, NOT a new permission/grant/public field rule.
 * Implementations must derive lawful permitted use from trusted server state.
 * No production provider or default allow is supplied by this slice.
 */
export interface CitationSourceUseBinding {
  readonly purpose: 'citation-attachment';
  readonly principal: TrustedPrincipal;
  readonly actorId: string;
  readonly sourceId: SourceId;
  readonly target: EvidenceTarget;
}
export type CitationSourceUseDecision =
  | {
      readonly status: 'allowed';
      readonly binding: CitationSourceUseBinding;
      readonly decision: object;
      readonly expiresAt: number;
    }
  | { readonly status: 'denied' | 'unavailable' };
export interface CitationSourceUseDecisionProvider {
  /** BEFORE Source lookup. Exact original binding identity must be echoed;
   * expiresAt is trusted epoch-ms, never client approval. An opaque decision must
   * be recognized by this provider and bound to actor/source/target/purpose.
   */
  evaluate(
    binding: CitationSourceUseBinding,
    transaction: TransactionContext,
  ): Promise<CitationSourceUseDecision>;
  /** Read-only revalidation during execution and final authorization, after
   * deferred constraints. Check revocation, eligibility and binding in this
   * unit. An eventual provider must serialize revocation with protected writes.
   */
  recheck(
    decision: object,
    binding: CitationSourceUseBinding,
    transaction: TransactionContext,
  ): Promise<boolean>;
}
/** Internal transaction participation, not transferable permission. A composing
 * host MUST register recheck in the owning final authorization phase. The legacy
 * permits() entry point performs that registration itself.
 */
export interface CitationSourceUseParticipation {
  readonly binding: CitationSourceUseBinding;
  readonly recheck: () => Promise<void>;
}
export interface CitationSourceUse {
  permits(
    sourceId: SourceId,
    target: EvidenceTarget,
    principal: TrustedPrincipal,
    transaction: TransactionContext,
  ): Promise<boolean>;
}

/** Capture retained values exactly once; never invoke own accessor fields. */
export function citationData(
  input: unknown,
  keys: readonly string[],
): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw new Error('Invalid citation data.');
  const values: Record<string, unknown> = Object.create(null);
  for (const key of Reflect.ownKeys(input)) {
    const d = Object.getOwnPropertyDescriptor(input, key);
    if (typeof key !== 'string' || !keys.includes(key) || !d || !('value' in d))
      throw new Error('Invalid citation data.');
    values[key] = d.value;
  }
  return values;
}
export function citationTarget(input: unknown): EvidenceTarget {
  const v = citationData(input, [
    'kind',
    'villageId',
    'claimId',
    'observationId',
  ]);
  if (!VillageId.isFactoryCreated(v.villageId))
    throw new Error('Invalid target.');
  if (
    v.kind === 'knowledge-claim' &&
    KnowledgeClaimId.isFactoryCreated(v.claimId) &&
    !('observationId' in v)
  )
    return Object.freeze({
      kind: v.kind,
      villageId: v.villageId,
      claimId: v.claimId,
    });
  if (
    v.kind === 'population-observation' &&
    PopulationObservationId.isFactoryCreated(v.observationId) &&
    !('claimId' in v)
  )
    return Object.freeze({
      kind: v.kind,
      villageId: v.villageId,
      observationId: v.observationId,
    });
  throw new Error('Invalid target.');
}
