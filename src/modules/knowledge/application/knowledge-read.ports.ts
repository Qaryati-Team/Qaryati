import type { TrustedExecutionContext } from '../../../common/application/security-context';
import type { VillageId } from '../../village/domain';
import type {
  KnowledgeClaimId,
  KnowledgeRevision,
  KnowledgeStatement,
} from '../domain';

/** PROPOSED local read contracts, NOT acceptance of K01–K10 integration.
 * Supplied identities identify intent; neither grants authority or association.
 */
export interface KnowledgeReadIntent {
  readonly villageId: VillageId;
  readonly claimId: KnowledgeClaimId;
}

declare const knowledgeReadScopeBrand: unique symbol;
/** Trusted boundary-owned invocation handle binding read purpose, Village,
 * claim and eligible records/fields. A TypeScript brand is not runtime trust.
 */
export interface KnowledgeReadScope {
  readonly [knowledgeReadScopeBrand]: true;
}

export type KnowledgeReadAuthorization =
  | { readonly status: 'allowed'; readonly scope: KnowledgeReadScope }
  | { readonly status: 'denied' | 'unavailable' };

export type KnowledgeRecordResult =
  | {
      readonly status: 'found';
      readonly villageId: VillageId;
      readonly revision: KnowledgeRevision;
    }
  | { readonly status: 'missing' | 'denied' | 'unavailable' };

/** Candidate protected projection, NOT an approved public field allowlist.
 * Found identity/revision require disclosure permission; statement is optional
 * and must be explicitly permitted. Attribution requires separate eligibility.
 */
export interface KnowledgeReadSummary {
  readonly claimId: KnowledgeClaimId;
  readonly meaningRevision: number;
  readonly statement?: KnowledgeStatement;
  readonly attribution?: KnowledgeReadAttribution;
}

export interface KnowledgeReadAttribution {
  readonly evidenceVersion: number;
  readonly sources: readonly {
    readonly sourceId: string;
    readonly sourceTitle: string;
  }[];
}

export type KnowledgeReadResult =
  | { readonly status: 'found'; readonly claim: KnowledgeReadSummary }
  | {
      readonly status: 'missing' | 'denied' | 'unavailable' | 'invalid-intent';
    };

/** Trusted injected server boundary; there is no permissive default.
 * authorize authenticates runtime context provenance and exact read purpose /
 * Village / claim scope BEFORE reading. Caller role/actor/public flags confer
 * nothing. An eligible public audience need not imply an authenticated user.
 * disclose rechecks effective eligibility, may conceal found/missing as denied,
 * and returns only permitted original identity/revision/statement. It must not
 * expose protected existence/relationships. A read never authorizes a write.
 * K04/K08/K10 and actual classification/rights remain integration dependencies.
 */
export interface KnowledgeReadBoundary {
  authorize(
    intent: KnowledgeReadIntent,
    context: TrustedExecutionContext,
  ): Promise<KnowledgeReadAuthorization>;
  disclose(
    record: KnowledgeRecordResult,
    scope: KnowledgeReadScope,
  ): Promise<KnowledgeReadResult>;
}

/** Read-only eligible view: restrict records/fields and ACTUAL association to
 * the requested Village BEFORE lookup, not post-query public redaction.
 * Missing is within that view, not global absence. Never return other Village
 * relationships, sources, evidence, private metadata or verification status.
 * Selection of the existing revision must be consistent within this read;
 * no claim of latest-at-response or database consistency is made by this port.
 * K02 cardinality and shared-edit rules are not selected by this operation.
 */
export interface KnowledgeRecordReader {
  findInVillage(
    intent: KnowledgeReadIntent,
    scope: KnowledgeReadScope,
  ): Promise<KnowledgeRecordResult>;
}
