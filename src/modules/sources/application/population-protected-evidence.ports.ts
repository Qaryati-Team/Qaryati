import type {
  TransactionContext,
  TrustedPrincipal,
} from '../../../common/application/security-context';
import type { InitialPopulationBinding } from '../../population/application/initial-population-admission.ports';
import type {
  PopulationAssessmentRequest,
  PreparedPopulationEvidence,
} from '../../population/application/population-contextual-evidence-assessment.ports';
import type {
  PopulationCount,
  PopulationCoverage,
  PopulationDefinition,
  PopulationReferencePeriod,
} from '../../population/domain';
import type { SourceId, SourceOriginType } from '../domain';

/** Protected internal data, not a public DTO or an adequacy verdict. */
export type PopulationEvidenceAssertion<T> =
  | Readonly<{
      state: 'stated';
      value: T;
      contentVersionId: string;
      locator: string;
    }>
  | Readonly<{
      state: 'not-stated';
      contentVersionId: string;
      inspectedExtent: string;
    }>;
export interface PopulationEvidenceAssertions {
  readonly villageDesignation: PopulationEvidenceAssertion<string>;
  readonly count: PopulationEvidenceAssertion<PopulationCount>;
  readonly countingUnit: PopulationEvidenceAssertion<string>;
  readonly definition: PopulationEvidenceAssertion<PopulationDefinition>;
  readonly coverage: PopulationEvidenceAssertion<PopulationCoverage>;
  readonly referencePeriod: PopulationEvidenceAssertion<PopulationReferencePeriod>;
}
/** Trusted content reader output. No existing Source column supplies these.
 * This bounded implementation accepts synthetic evidence ONLY. Recognition must
 * use immutable versions and existing agreed coordination, never new locks.
 */
export interface PopulationEvidenceRecord {
  readonly environment: 'synthetic';
  readonly sourceId: SourceId;
  readonly evidenceId: string;
  readonly contentVersionId: string;
  readonly protectedContentRef: string;
  readonly originalRecordRef: string;
  readonly originType: SourceOriginType;
  readonly integrityProof: object;
  readonly custodyProof: object;
  readonly authors: readonly string[];
  readonly preparers: readonly string[];
  readonly assertions: PopulationEvidenceAssertions;
}
export interface PopulationEvidenceContent {
  /** Only after independent Citation-use AND assessor protected-read rights.
   * Recognize the original access decision BEFORE lookup and limit access to
   * the immutable artifacts/versions it authorizes. Missing version coverage
   * fails closed; Source-wide rights must not be silently assumed.
   */
  read(
    binding: InitialPopulationBinding,
    transaction: TransactionContext,
    access: PopulationEvidenceReadAuthorization,
  ): Promise<PopulationEvidenceRecord | undefined>;
  /** Recognize the SAME original record/version/proofs; pure same-unit read.
   * No external fetch, replacement authorization, new locks or registrations.
   */
  recognize(
    record: PopulationEvidenceRecord,
    transaction: TransactionContext,
    access: PopulationEvidenceReadAuthorization,
  ): Promise<boolean>;
}
/** Server-selected authenticated identity, NOT V authority or human disposition.
 * Member 1/2 must separately establish the exact PA-08 V assignment and proof.
 */
export interface PopulationEvidenceAssessor {
  resolve(
    binding: InitialPopulationBinding,
    transaction: TransactionContext,
  ): Promise<TrustedPrincipal | undefined>;
  recheck(
    principal: TrustedPrincipal,
    binding: InitialPopulationBinding,
    transaction: TransactionContext,
  ): Promise<boolean>;
}
export interface PopulationEvidenceReadRequest {
  readonly purpose: 'population-context-assessment';
  readonly binding: InitialPopulationBinding;
  readonly principal: TrustedPrincipal;
  readonly actorId: string;
  readonly transaction: TransactionContext;
}
export interface PopulationEvidenceReadAuthorization {
  readonly request: PopulationEvidenceReadRequest;
  readonly decision: object;
  readonly expiresAt: number;
}
export interface PopulationEvidenceReadRights {
  evaluate(request: PopulationEvidenceReadRequest): Promise<
    | Readonly<{
        status: 'allowed';
        request: PopulationEvidenceReadRequest;
        decision: object;
        expiresAt: number;
      }>
    | Readonly<{ status: 'denied' | 'unavailable' }>
  >;
  /** Exact original decision, identity and request. Existing IAM participation
   * must already be established; this is not G or a new scoped V authority.
   */
  recheck(
    request: PopulationEvidenceReadRequest,
    decision: object,
  ): Promise<boolean>;
}
export interface ProtectedPopulationEvidenceSnapshot {
  readonly schema: 'population-protected-evidence/v1';
  readonly environment: 'synthetic';
  readonly binding: InitialPopulationBinding;
  readonly transaction: TransactionContext;
  readonly actorId: string;
  readonly assessor: TrustedPrincipal;
  readonly evidenceId: string;
  readonly contentVersionId: string;
  readonly protectedContentRef: string;
  readonly originalRecordRef: string;
  readonly originType: SourceOriginType;
  /** Provider-minted handles, NOT externally owned mutable proof objects. */
  readonly integrityRecognition: object;
  readonly custodyRecognition: object;
  readonly authors: readonly string[];
  readonly preparers: readonly string[];
  readonly assertions: PopulationEvidenceAssertions;
  readonly plannedCitationEventId?: string;
}
export interface PreparedProtectedPopulationEvidence extends PreparedPopulationEvidence {
  readonly snapshot: ProtectedPopulationEvidenceSnapshot;
}
export type PopulationEvidenceInspection = Readonly<{
  status: 'available' | 'clarification-required';
  snapshot: ProtectedPopulationEvidenceSnapshot;
}>;
/** NOT PopulationContextualEvidenceAssessmentPort: never returns sufficient,
 * authenticates a human disposition, appends Citation or recognizes persisted
 * receipts. Those final composition steps remain separate blocked dependencies.
 * Every invocation transaction MUST be obtained independently from the trusted
 * owning UnitOfWork callback by server composition, never extracted from input
 * evidence/request. manager(tx) authenticates owner membership, not the ambient
 * calling stack. These methods are not an untrusted transaction-cancellation API.
 */
export interface PopulationProtectedEvidence {
  prepare(
    binding: InitialPopulationBinding,
    transaction: TransactionContext,
    plannedCitationEventId?: string,
  ): Promise<PreparedProtectedPopulationEvidence | undefined>;
  /** transaction is supplied by trusted server composition, independently of
   * the envelope. Possession of an envelope never grants cancellation authority. */
  inspect(
    transaction: TransactionContext,
    request: PopulationAssessmentRequest,
  ): Promise<PopulationEvidenceInspection | undefined>;
  recheckPrepared(
    transaction: TransactionContext,
    evidence: PreparedPopulationEvidence,
  ): Promise<boolean>;
  recheckAssessmentEvidence(
    transaction: TransactionContext,
    request: PopulationAssessmentRequest,
  ): Promise<boolean>;
}
