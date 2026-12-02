import type { TrustedExecutionContext } from '../../../common/application/security-context';
import type { VillageId } from '../../village/domain';
import type { KnowledgeClaimId } from '../domain';
import type { KnowledgeReadSummary } from './knowledge-read.ports';

export interface KnowledgePageQuery {
  readonly limit: number;
  readonly after?: KnowledgeClaimId;
  readonly claimId?: KnowledgeClaimId;
}
export class KnowledgeReadApiError extends Error {
  constructor(readonly outcome: 'invalid' | 'denied' | 'unavailable') {
    super('Knowledge read failed.');
  }
}
/** Protected, unregistered HTTP seam; not a public classification decision. */
export abstract class KnowledgeReadApi {
  abstract list(
    village: VillageId,
    query: KnowledgePageQuery,
    context: TrustedExecutionContext,
  ): Promise<{
    readonly items: readonly KnowledgeReadSummary[];
    readonly nextCursor: string | null;
  }>;
  abstract detail(
    village: VillageId,
    claim: KnowledgeClaimId,
    context: TrustedExecutionContext,
  ): Promise<KnowledgeReadSummary | undefined>;
}
