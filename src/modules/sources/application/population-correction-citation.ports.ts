import type { TransactionContext } from '../../../common/application/security-context';
import type {
  CorrectionParticipation,
  PopulationCorrectionBinding,
  PopulationCorrectionPreparation,
} from '../../population/application/population-correction.ports';

/** The original immutable request carries the principal, actor, Source, target,
 * purpose and revision pair. The watermark is the pre-write evidence version. */
export interface PopulationCorrectionSourceUseBinding {
  readonly request: PopulationCorrectionPreparation;
  readonly expectedEvidenceVersion: number;
}

/** The rights authority uses the owning transaction and takes the appropriate
 * authorization lock before observation locks. Revocation must use a conflicting
 * lock on the same state. The final check reads the original decision in that
 * transaction, without network calls, policy reevaluation or new locks. It
 * verifies the original binding and watermark even after Citation advances the
 * persisted head. */
export interface PopulationCorrectionSourceUseAuthority {
  evaluate(
    binding: PopulationCorrectionSourceUseBinding,
    tx: TransactionContext,
  ): Promise<
    | {
        readonly binding: PopulationCorrectionSourceUseBinding;
        readonly decision: object;
        readonly expiresAt: number;
      }
    | undefined
  >;
  recheck(
    decision: object,
    binding: PopulationCorrectionSourceUseBinding,
    tx: TransactionContext,
  ): Promise<boolean>;
}

/** Persisted in the owning transaction. This receipt is provisional until that
 * transaction commits. Audit must verify it against the event in the same unit. */
export interface StagedPopulationCorrectionCitation {
  readonly eventId: string;
  readonly observationId: string;
  readonly villageId: string;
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
