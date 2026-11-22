import type {
  TransactionContext,
  TrustedExecutionContext,
  TrustedPrincipal,
  UnitOfWork,
} from '../../../common/application/security-context';
import type {
  KnowledgeClaimId,
  KnowledgeRevision,
  KnowledgeStatement,
} from '../domain';
import type { VillageId } from '../../village/domain';
import type { Citation, SourceId } from '../../sources/domain';

/** All new contracts/mapping are PROPOSED, NOT accepted production integration.
 * Only important creation/material-change admission is supported. No client
 * importance/actor/grant flags; ordinary/cosmetic workflows are not implemented.
 */
export interface InitialKnowledgeOrigin {
  readonly sourceId: SourceId;
  readonly locator?: string;
  readonly usageContext?: string;
}
export interface CreateKnowledgeCommand {
  readonly villageId: VillageId;
  readonly statement: KnowledgeStatement;
  readonly origins: readonly InitialKnowledgeOrigin[];
  readonly reason: string;
}
export interface ReviseKnowledgeCommand extends CreateKnowledgeCommand {
  readonly claimId: KnowledgeClaimId;
  readonly expectedRevision: number;
}
export interface KnowledgeWriteTarget {
  readonly action: 'create' | 'material-revision';
  readonly villageId: VillageId;
  readonly claimId: KnowledgeClaimId;
}
export interface KnowledgeActor {
  readonly principal: TrustedPrincipal;
  readonly actorId: string;
}
export interface KnowledgeWriteAuthorization {
  resolve(
    context: TrustedExecutionContext,
  ): Promise<KnowledgeActor | undefined>;
  /** Must authenticate actor provenance and register exact policy/revocation
   * checks with this same unit. No permissive default or client actor authority.
   */
  authorize(
    target: KnowledgeWriteTarget,
    actor: KnowledgeActor,
    transaction: TransactionContext,
  ): Promise<boolean>;
}
export interface KnowledgeMeaningSnapshot {
  readonly revision: KnowledgeRevision;
  readonly villages: readonly VillageId[];
  readonly evidenceVersion: number;
  readonly authorId: string;
  readonly materialEditorIds: readonly string[];
}
export type KnowledgePreparation =
  | { readonly status: 'new'; readonly villageId: VillageId }
  | { readonly status: 'current'; readonly snapshot: KnowledgeMeaningSnapshot }
  | { readonly status: 'missing' | 'denied' | 'unavailable' };
/** Owner adapter must resolve actual Village associations/eligible target. No
 * unmerged #82 imports. Future composition may use its lower-level persistence,
 * but must additionally enforce current-revision/evidence CAS and associations.
 */
export interface KnowledgeAdmissionContent {
  prepare(
    target: KnowledgeWriteTarget,
    transaction: TransactionContext,
  ): Promise<KnowledgePreparation>;
  create(
    target: KnowledgeWriteTarget,
    revision: KnowledgeRevision,
    actor: KnowledgeActor,
    reason: string,
    transaction: TransactionContext,
  ): Promise<void>;
  /** Atomically guard the full expected snapshot, append new meaning and retain
   * author/all material editors. false is conflict; no mutation/retry on false.
   */
  revise(
    target: KnowledgeWriteTarget,
    expected: KnowledgeMeaningSnapshot,
    next: KnowledgeRevision,
    actor: KnowledgeActor,
    reason: string,
    transaction: TransactionContext,
  ): Promise<boolean>;
}
export interface KnowledgeAdmissionReview {
  /** Trusted D10/D16 evaluator, not source shape/count/scoring. Must evaluate
   * adequacy/rights and materiality for this exact new meaning and actual origin.
   * Resolve only permitted source context: enforce purpose-scoped source access
   * BEFORE protected lookup, and recheck commit-critical eligibility. Knowledge W
   * alone establishes neither source access nor permission for initial attribution.
   * A sufficient decision carries a server-side review handle. Source shape or
   * a client approval flag never substitutes for this trusted decision.
   */
  evaluate(
    target: KnowledgeWriteTarget,
    next: KnowledgeRevision,
    previous: KnowledgeMeaningSnapshot | undefined,
    citations: readonly Citation[],
    transaction: TransactionContext,
  ): Promise<
    | { readonly status: 'sufficient'; readonly review: object }
    | { readonly status: 'denied' | 'inadequate' | 'unevaluable' }
  >;
  recheck(review: object, transaction: TransactionContext): Promise<boolean>;
}
export interface KnowledgeInitialEvidence {
  /** Initial evidence on the exact new revision, in supplied physical unit.
   * Must recheck source-use authority/eligibility; Knowledge W does not imply
   * Source Attribution W. No nested AppendCitationEvidence.run or auto-registration.
   */
  attach(
    target: KnowledgeWriteTarget,
    next: KnowledgeRevision,
    citations: readonly Citation[],
    actor: KnowledgeActor,
    reason: string,
    transaction: TransactionContext,
  ): Promise<void>;
}
export interface KnowledgeAdmissionAudit {
  /** Mandatory actual typed Knowledge revision target, trusted actor/server time,
   * same manager/physical transaction. Not the VillageCreated-only Audit seam.
   */
  append(
    target: KnowledgeWriteTarget,
    revision: KnowledgeRevision,
    actor: KnowledgeActor,
    reason: string,
    transaction: TransactionContext,
  ): Promise<void>;
}
export interface KnowledgeAdmissionWork extends UnitOfWork {
  deny(transaction: TransactionContext): void;
  register(transaction: TransactionContext, check: () => Promise<void>): void;
}
export interface KnowledgeAdmissionDependencies {
  readonly authorization: KnowledgeWriteAuthorization;
  readonly work: KnowledgeAdmissionWork;
  readonly claimIds: { next(): KnowledgeClaimId };
  readonly content?: KnowledgeAdmissionContent;
  readonly admission?: KnowledgeAdmissionReview;
  readonly evidence?: KnowledgeInitialEvidence;
  readonly audit?: KnowledgeAdmissionAudit;
  /** Trusted composition verifier MUST inspect real adapter participation,
   * active manager/connection and supplied tx. Object-shaped handles alone do
   * not prove atomicity. Missing/false verification prevents all writes.
   * No production verifier/adapters are provided by this application slice.
   */
  readonly participation?: {
    verify(transaction: TransactionContext): Promise<boolean>;
  };
}
export type KnowledgeAdmissionFailure =
  | 'invalid-intent'
  | 'denied'
  | 'missing'
  | 'conflict'
  | 'unsupported'
  | 'unavailable';
export type KnowledgeAdmissionResult =
  | Readonly<{
      status: 'admitted';
      claimId: KnowledgeClaimId;
      meaningRevision: number;
    }>
  | Readonly<{ status: KnowledgeAdmissionFailure }>;
