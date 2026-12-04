import type { TransactionContext } from '../../../common/application/security-context';
import type {
  CorrectionParticipation,
  PopulationCorrectionBinding,
  PopulationCorrectionPreparation,
} from '../../population/application/population-correction.ports';

/** The rights authority uses the owning transaction and takes the appropriate
 * authorization lock before observation locks. Revocation must use a conflicting
 * lock on the same state. The final check reads the original decision in that
 * transaction, without network calls, policy reevaluation or new locks. */
export interface PopulationCorrectionSourceUseAuthority {
  evaluate(
    request: PopulationCorrectionPreparation,
    tx: TransactionContext,
  ): Promise<
    | {
        readonly request: PopulationCorrectionPreparation;
        readonly decision: object;
        readonly expiresAt: number;
      }
    | undefined
  >;
  recheck(
    decision: object,
    request: PopulationCorrectionPreparation,
    tx: TransactionContext,
  ): Promise<boolean>;
}

/** Persisted in the owning transaction. This receipt is provisional until that
 * transaction commits. Audit must verify it against the event in the same unit. */
export interface StagedPopulationCorrectionCitation {
  readonly eventId: string;
  readonly observationId: string;
  readonly revisionNumber: number;
  readonly sourceId: string;
  readonly actorId: string;
  readonly evidenceVersion: number;
  readonly recordedAt: string;
}

export interface PopulationCorrectionCitationWriter {
  append(
    handle: CorrectionParticipation,
    expected: PopulationCorrectionBinding,
    tx: TransactionContext,
  ): Promise<StagedPopulationCorrectionCitation>;
}
