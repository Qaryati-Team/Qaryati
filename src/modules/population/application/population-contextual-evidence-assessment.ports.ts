import type { TransactionContext } from '../../../common/application/security-context';
import type { AdmitPopulationObservation } from '../domain';
import type {
  InitialPopulationBinding,
  InitialPopulationCitationReceipt,
} from './initial-population-admission.ports';

export type PopulationAssessmentCandidate = Readonly<
  Omit<AdmitPopulationObservation, 'contextualEvidence'>
>;

/** Protected, immutable handoff from the prepared Citation participant.
 * The opaque snapshot identifies the exact evidence intended for the append.
 * It is independent of the new observation's Citation head (initially zero).
 */
export interface PreparedPopulationEvidence {
  readonly binding: InitialPopulationBinding;
  readonly transaction: TransactionContext;
  readonly snapshot: object;
}

export interface PopulationAssessmentRequest {
  readonly binding: InitialPopulationBinding;
  readonly candidate: PopulationAssessmentCandidate;
  readonly evidence: PreparedPopulationEvidence;
  readonly transaction: TransactionContext;
}

export type PopulationAssessmentDecision =
  | Readonly<{
      status: 'sufficient';
      request: PopulationAssessmentRequest;
      proof: object;
    }>
  | Readonly<{
      status: 'insufficient' | 'denied' | 'unavailable' | 'stale-or-mismatched';
    }>;

export interface PopulationContextualEvidenceAssessmentPort {
  /** Evaluate traceability and support for this exact Village, count and any
   * supplied definition or coverage. Source-use authority is checked separately.
   */
  assess(
    request: PopulationAssessmentRequest,
  ): Promise<PopulationAssessmentDecision>;

  /** Recognize the original proof and snapshot and verify the actual staged
   * Citation event and head in the owning transaction. Pure, read-only check:
   * no new locks, transactions, or callback registrations.
   */
  recheck(
    request: PopulationAssessmentRequest,
    proof: object,
    receipt: InitialPopulationCitationReceipt,
  ): Promise<boolean>;
}
