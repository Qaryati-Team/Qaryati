import type {
  TransactionContext,
  TrustedPrincipal,
  UnitOfWork,
} from '../../../common/application/security-context';
import type { SourceId } from '../../sources/domain/source-id';
import type { VillageId } from '../../village/domain';
import type { PopulationObservation, PopulationObservationId } from '../domain';
import type { PreparedPopulationEvidence } from './population-contextual-evidence-assessment.ports';

/** Internal handoff after separate trusted issuance. Supplies identifiers only. */
export interface ReservedPopulationTarget {
  readonly reservationId: string;
  readonly observationId: PopulationObservationId;
  readonly sourceId: SourceId;
}

export interface InitialPopulationBinding extends ReservedPopulationTarget {
  readonly purpose: 'initial-population-admission';
  readonly principal: TrustedPrincipal;
  readonly villageId: VillageId;
}

export type InitialPopulationRecheck = () => Promise<boolean>;

export interface InitialPopulationTransactions extends UnitOfWork {
  /** Register during the business phase and run after deferred constraints. */
  registerFinalRecheck(
    transaction: TransactionContext,
    check: InitialPopulationRecheck,
  ): void;
}

type ParticipationFailure = Readonly<{ status: 'denied' | 'unavailable' }>;

export interface InitialPopulationReservation {
  /**
   * Lock an available reservation after Population W. Match its original,
   * independently assigned exact-object Source Attribution W grant and
   * register the grant's SEC-02 final check. Keep grant IDs provider-side.
   * Use fresh database time and reject expired, revoked or consumed rows.
   */
  lockAndAuthorize(
    target: InitialPopulationBinding,
    transaction: TransactionContext,
  ): Promise<
    | Readonly<{ status: 'locked'; binding: InitialPopulationBinding }>
    | ParticipationFailure
  >;

  /** Stage consumption of the locked reservation in this transaction. The
   * required pure recheck proves this transaction consumed the same binding,
   * and revalidates lifecycle and expiry without taking further locks.
   */
  stageConsumption(
    binding: InitialPopulationBinding,
    transaction: TransactionContext,
  ): Promise<InitialPopulationRecheck>;
}

export interface PreparedInitialPopulationCitation {
  readonly status: 'prepared';
  readonly binding: InitialPopulationBinding;
  /** Revalidate the original independent Source-use decision in this unit. */
  readonly recheck: InitialPopulationRecheck;
  /** Required for PA-08. Capture in this unit only after independent Source-use. */
  readonly evidence?: PreparedPopulationEvidence;
}

export interface InitialPopulationCitationReceipt {
  readonly kind: 'population-citation-event';
  readonly eventId: string;
  readonly evidenceVersion: 1;
}

export interface InitialPopulationCitation {
  /** Validate independent Source-use for citation-attachment before protected
   * Source lookup or insertion. Bind the decision to the locked reservation.
   */
  prepare(
    binding: InitialPopulationBinding,
    transaction: TransactionContext,
  ): Promise<PreparedInitialPopulationCitation | ParticipationFailure>;

  /** Reuse the same prepared participation and verify the persisted target.
   * Append the event, advance head 0 -> 1 and append its mandatory typed Audit
   * in this transaction. When supplied, use the exact prepared evidence snapshot.
   * Return the actual stored event identity.
   */
  appendInitial(
    prepared: PreparedInitialPopulationCitation,
    observation: PopulationObservation,
    expectedEvidenceVersion: 0,
    reason: string,
    transaction: TransactionContext,
  ): Promise<InitialPopulationCitationReceipt>;
}

/** Every participant must use the owning physical transaction, mark caught
 * required failures rollback-only and never start an independent unit.
 */
export interface InitialPopulationParticipation {
  readonly reservation: InitialPopulationReservation;
  readonly citation: InitialPopulationCitation;
}
