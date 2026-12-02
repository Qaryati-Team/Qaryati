import type {
  TransactionContext,
  TrustedPrincipal,
} from '../../../common/application/security-context';
import type { KnowledgeClaimId } from '../../knowledge/domain';
import type { PopulationObservationId } from '../../population/domain';
import type { VillageId } from '../../village/domain';
import type { SourceId } from '../domain';

/** PROPOSED exact-target storage only, not operational citation authorization.
 * Knowledge current-meaning serialization is BLOCKED pending owner lock protocol.
 * Population is identity-native: no invented numeric meaning revision or binding
 * to the existing PopulationEvidenceHost application contract.
 */
export interface KnowledgeCitationTarget {
  readonly kind: 'knowledge';
  readonly claimId: KnowledgeClaimId;
  readonly meaningRevision: number;
  readonly villageId: VillageId;
}
export interface PopulationCitationTarget {
  readonly kind: 'population';
  readonly observationId: PopulationObservationId;
  readonly villageId: VillageId;
}
export type StoredCitationTarget =
  KnowledgeCitationTarget | PopulationCitationTarget;
export interface CitationAppendInput {
  readonly eventId: string;
  readonly sourceId: SourceId;
  readonly expectedEvidenceVersion: number;
  readonly reason: string;
  readonly locator?: string;
  readonly usageContext?: string;
}
export interface CitationStorageEvent {
  readonly eventId: string;
  readonly sourceId: SourceId;
  readonly evidenceVersion: number;
  readonly actorId: string;
  readonly reason: string;
  readonly locator?: string;
  readonly usageContext?: string;
}
export interface CitationPersistenceGuards {
  /** Authenticate principal provenance, exact target/Village scope and source-use
   * eligibility BEFORE protected queries. Register final policy/revocation checks
   * in this same owning unit; no Knowledge W => Source Attribution W inference.
   */
  authorize(
    target: StoredCitationTarget,
    sourceId: SourceId,
    principal: TrustedPrincipal,
    transaction: TransactionContext,
  ): Promise<{ readonly actorId: string } | undefined>;
  /** Pure precommit revalidation, must not append to a live commit-check list. */
  recheck(transaction: TransactionContext): Promise<boolean>;
  /** Trusted composition must inspect actual same-connection/manager binding.
   * A transaction-shaped object alone is not atomicity evidence.
   */
  participates(transaction: TransactionContext): Promise<boolean>;
}
export interface CitationPersistenceAudit {
  /** Mandatory typed actual event reference in SAME physical transaction, trusted
   * actor/time. No production adapter is supplied; VillageCreated is insufficient.
   */
  appendKnowledge(
    target: KnowledgeCitationTarget,
    event: CitationStorageEvent,
    transaction: TransactionContext,
  ): Promise<void>;
  appendPopulation(
    target: PopulationCitationTarget,
    event: CitationStorageEvent,
    transaction: TransactionContext,
  ): Promise<void>;
}
/** Consumer-owned extension for compositions whose Citation event carries only
 * an actorId. Bind the authenticated principal in the SAME owning transaction
 * before append; throw and poison the unit on invalid/substituted attribution.
 * No grant is issued. Trusted server-side DI only: structural conformance is
 * not an unforgeable capability or proof that an adapter actually writes Audit.
 */
export interface AuthenticatedCitationPersistenceAudit extends CitationPersistenceAudit {
  bindCitationActor(
    transaction: TransactionContext,
    principal: TrustedPrincipal,
  ): void;
}
export interface CitationEvidencePersistence {
  appendKnowledge(
    target: KnowledgeCitationTarget,
    input: CitationAppendInput,
    principal: TrustedPrincipal,
    transaction: TransactionContext,
  ): Promise<Readonly<{ eventId: string; evidenceVersion: number }>>;
  appendPopulation(
    target: PopulationCitationTarget,
    input: CitationAppendInput,
    principal: TrustedPrincipal,
    transaction: TransactionContext,
  ): Promise<Readonly<{ eventId: string; evidenceVersion: number }>>;
}
export class CitationPersistenceError extends Error {
  constructor(
    readonly code:
      'invalid' | 'denied' | 'missing' | 'conflict' | 'unavailable',
  ) {
    super(`Citation persistence: ${code}.`);
    this.name = 'CitationPersistenceError';
  }
}
