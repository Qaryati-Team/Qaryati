import type {
  TransactionContext,
  TrustedPrincipal,
} from '../../../common/application/security-context';
import type { SourceId } from '../../sources/domain';
import type { PopulationObservation } from '../domain';

declare const correctionBrand: unique symbol;
export type CorrectionParticipation = { readonly [correctionBrand]: true };

export interface PopulationCorrectionPreparation {
  readonly principal: TrustedPrincipal;
  readonly actorId: string;
  readonly sourceId: SourceId;
  readonly purpose: 'population-correction-citation';
  readonly candidate: PopulationObservation;
  readonly expectedPredecessor: number;
  readonly plannedSuccessor: number;
  readonly eventId: string;
  readonly reason: string;
}

export interface PopulationCorrectionBinding extends PopulationCorrectionPreparation {
  readonly expectedEvidenceVersion: number;
}

export interface PopulationCorrectionSourceUse {
  /** Authorize exact-object Attribution W once and obtain the persisted watermark
   * and original purpose-bound decision in the owning unit, before owner locks. */
  prepare(
    input: PopulationCorrectionPreparation,
    tx: TransactionContext,
  ): Promise<
    | {
        readonly request: PopulationCorrectionPreparation;
        readonly expectedEvidenceVersion: number;
        readonly recheck: () => Promise<boolean>;
      }
    | undefined
  >;
}

export interface PopulationCorrectionStage {
  stage(
    handle: CorrectionParticipation,
    expected: PopulationCorrectionBinding,
    tx: TransactionContext,
  ): Promise<number>;
}

export interface PopulationCorrectionEffects {
  /** Required composition of exact-revision Citation, evidence CAS and both
   * typed D11 writes, using this handle and the same owning unit. */
  append(
    handle: CorrectionParticipation,
    expected: PopulationCorrectionBinding,
    tx: TransactionContext,
  ): Promise<void>;
}
