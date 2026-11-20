import type {
  TransactionContext,
  TrustedExecutionContext,
  TrustedPrincipal,
  UnitOfWork,
} from '../../../common/application/security-context';
import type { VillageId } from '../../village/domain';
import type { KnowledgeClaimId } from '../../knowledge/domain';
import type { PopulationObservationId } from '../../population/domain';
import type { EvidenceEvent, SourceId } from '../domain';

/** All interfaces and result shapes in this file are PROPOSED foundation only.
 * No F02/F05, API, ERD or owner acceptance implied.
 * These discriminated references are application values, NOT a generic DB target.
 */
export interface KnowledgeEvidenceTarget {
  readonly kind: 'knowledge-claim';
  readonly villageId: VillageId;
  readonly claimId: KnowledgeClaimId;
}
export interface PopulationEvidenceTarget {
  readonly kind: 'population-observation';
  readonly villageId: VillageId;
  readonly observationId: PopulationObservationId;
}
export type EvidenceTarget = KnowledgeEvidenceTarget | PopulationEvidenceTarget;
export interface EvidenceHead {
  readonly meaningRevision: number;
  readonly evidenceVersion: number;
}
interface AppendInput {
  readonly villageId: VillageId;
  readonly sourceId: SourceId;
  readonly expectedRevision: number;
  readonly expectedEvidenceVersion: number;
  readonly locator?: string;
  readonly usageContext?: string;
  readonly reason: string;
}
export interface AppendKnowledgeEvidence extends AppendInput {
  readonly claimId: KnowledgeClaimId;
}
export interface AppendPopulationEvidence extends AppendInput {
  readonly observationId: PopulationObservationId;
}
export type EvidenceHeadRead =
  | { readonly status: 'found'; readonly head: EvidenceHead }
  | { readonly status: 'missing' | 'denied' | 'unavailable' };

/** The owning adapter MUST check actual Village association/eligible view before
 * lookup and bind the exact subject/revision using REAL typed FKs. append must
 * compare BOTH heads and insert the exact event atomically in the supplied unit;
 * false means conflict and no event. Never overwrite, upsert, reset or auto-retry.
 * There is deliberately no production implementation until owner tables exist.
 */
export interface KnowledgeEvidenceHost {
  current(
    target: KnowledgeEvidenceTarget,
    transaction: TransactionContext,
  ): Promise<EvidenceHeadRead>;
  append(
    target: KnowledgeEvidenceTarget,
    expected: EvidenceHead,
    event: EvidenceEvent,
    transaction: TransactionContext,
  ): Promise<boolean>;
}
export interface PopulationEvidenceHost {
  current(
    target: PopulationEvidenceTarget,
    transaction: TransactionContext,
  ): Promise<EvidenceHeadRead>;
  append(
    target: PopulationEvidenceTarget,
    expected: EvidenceHead,
    event: EvidenceEvent,
    transaction: TransactionContext,
  ): Promise<boolean>;
}

export interface EvidenceIdentity {
  /** Authenticate runtime provenance, never request actor/role/grant flags. */
  resolve(context: TrustedExecutionContext): Promise<
    | {
        readonly status: 'resolved';
        readonly principal: TrustedPrincipal;
        readonly actorRef: string;
      }
    | { readonly status: 'denied' | 'unavailable' }
  >;
}
export interface CitationEvidencePolicy {
  /** Exact operation/type/Village/object scope. Register commit-critical checks
   * (expiry/revocation/association as applicable) with this same unit. No default allow.
   */
  authorizeForCommit(
    target: EvidenceTarget,
    principal: TrustedPrincipal,
    transaction: TransactionContext,
  ): Promise<boolean>;
  /** Existing permitted source only; no insert/matching or source-existence oracle.
   * Recheck commit-critical source-use eligibility; neither rights nor adequacy
   * can be inferred from SourceId. false conceals missing/restricted sources.
   */
  mayCite(
    sourceId: SourceId,
    target: EvidenceTarget,
    principal: TrustedPrincipal,
    transaction: TransactionContext,
  ): Promise<boolean>;
}
export interface CitationEvidenceAudit {
  /** Mandatory protected audit with actual typed event target and trusted actor /
   * server time, same physical transaction. Missing/failure MUST abort the unit.
   * This is NOT the existing VillageCreated-only audit consumer contract.
   */
  appendKnowledge(
    target: KnowledgeEvidenceTarget,
    event: EvidenceEvent,
    actor: TrustedPrincipal,
    transaction: TransactionContext,
  ): Promise<void>;
  appendPopulation(
    target: PopulationEvidenceTarget,
    event: EvidenceEvent,
    actor: TrustedPrincipal,
    transaction: TransactionContext,
  ): Promise<void>;
}
export interface EvidenceUnitOfWork extends UnitOfWork {
  /** Poison the entire active unit, even when an intermediate caller catches. */
  deny(transaction: TransactionContext): void;
}
export interface CitationEvidenceDependencies {
  readonly identity: EvidenceIdentity;
  readonly policy: CitationEvidencePolicy;
  readonly work: EvidenceUnitOfWork;
  readonly knowledge?: KnowledgeEvidenceHost;
  readonly population?: PopulationEvidenceHost;
  readonly audit?: CitationEvidenceAudit;
  readonly eventIds: { next(): string };
  readonly clock: { now(): string };
}
export type EvidenceAppendFailureCode =
  | 'invalid-intent'
  | 'denied'
  | 'missing'
  | 'conflict'
  | 'version-exhausted'
  | 'unavailable';
export class EvidenceAppendFailure extends Error {
  constructor(readonly code: EvidenceAppendFailureCode) {
    super(`Citation evidence append: ${code}.`);
    this.name = 'EvidenceAppendFailure';
  }
}
/** Minimal protected writer receipt, NOT a public citation/evidence read model. */
export type EvidenceAppendResult =
  | Readonly<{
      status: 'appended';
      eventId: string;
      meaningRevision: number;
      evidenceVersion: number;
      recordedAt: string;
    }>
  | Readonly<{ status: EvidenceAppendFailureCode }>;
