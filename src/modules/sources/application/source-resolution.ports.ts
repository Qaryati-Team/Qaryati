import type { TrustedExecutionContext } from '../../../common/application/security-context';
import type { SourceDescriptor, SourceId } from '../domain';

/** PROPOSED local consumer contracts; H04/H05 integration is NOT accepted.
 * No public field classification, equivalence or evidence-adequacy policy here.
 */
export type SourceResolutionIntent =
  | { readonly kind: 'reference'; readonly sourceId: SourceId }
  | { readonly kind: 'descriptor'; readonly descriptor: SourceDescriptor };

declare const readScopeBrand: unique symbol;
/** Minted/validated by a trusted server boundary, never by request-body flags.
 * Binds purpose, target and permitted record/field scope for this invocation.
 */
export interface SourceReadScope {
  readonly [readScopeBrand]: true;
}

export interface SourceCandidate {
  readonly sourceId: SourceId;
  readonly descriptor: SourceDescriptor;
}

export type SourceReadResult =
  | { readonly status: 'found'; readonly source: SourceCandidate }
  | { readonly status: 'missing' | 'ambiguous' | 'denied' | 'unavailable' };

/** Candidate protected summary, NOT an approved public allowlist.
 * Title is omitted unless the disclosure boundary explicitly permits it.
 * Origin context, contacts, candidate counts and evidence are never returned.
 */
export interface SourceResolutionSummary {
  readonly sourceId: SourceId;
  readonly title?: string;
}

export type SourceResolutionResult =
  | { readonly status: 'found'; readonly source: SourceResolutionSummary }
  | {
      readonly status:
        | 'missing'
        | 'ambiguous'
        | 'denied'
        | 'unavailable'
        | 'invalid-intent'
        | 'unsupported';
    };

export type SourceReadAuthorization =
  | { readonly status: 'allowed'; readonly scope: SourceReadScope }
  | { readonly status: 'denied' | 'unavailable' };

/** Trusted DI dependency, no permissive default implementation.
 * authorize MUST authenticate runtime context provenance and establish exact
 * purpose/target/scope before reads. TypeScript brands alone establish no trust.
 * disclose MUST recheck effective eligibility and conceal protected existence,
 * including missing/ambiguity when those outcomes cannot safely be revealed.
 * May return denied, or the same outcome with a permitted title subset only.
 * Neither method grants permission for subsequent citation/content writes.
 */
export interface SourceResolutionBoundary {
  authorize(
    intent: SourceResolutionIntent,
    context: TrustedExecutionContext,
  ): Promise<SourceReadAuthorization>;
  disclose(
    result: SourceReadResult,
    scope: SourceReadScope,
  ): Promise<SourceResolutionResult>;
}

/** Read-only, purpose-scoped view. Apply eligibility BEFORE lookup/matching;
 * missing means missing in that view, never global absence. No write methods.
 */
export interface SourceReferenceReader {
  findById(
    sourceId: SourceId,
    scope: SourceReadScope,
  ): Promise<SourceReadResult>;
}

/** Optional explicitly selected read-only H04 strategy. No built-in matching,
 * canonicalization, first-match selection, source registration or provider call.
 * Restrict candidates before matching; ambiguity carries no count or IDs.
 */
export interface SourceDescriptorReader {
  resolve(
    descriptor: SourceDescriptor,
    scope: SourceReadScope,
  ): Promise<SourceReadResult>;
}
