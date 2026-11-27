import type { TransactionContext } from '../../../common/application/security-context';
import { SourceId } from '../../sources/domain/source-id';
import { VillageId } from '../../village/domain';
import { PopulationObservation, PopulationObservationId } from '../domain';
import {
  AdmitPopulationObservationError,
  AdmitPopulationObservationResult,
} from './admit-population-observation.contracts';
import type {
  InitialPopulationBinding,
  InitialPopulationCitationReceipt,
  InitialPopulationParticipation,
  InitialPopulationTransactions,
  ReservedPopulationTarget,
} from './initial-population-admission.ports';

export interface AdmitReservedPopulationObservationResult extends AdmitPopulationObservationResult {
  readonly citation: InitialPopulationCitationReceipt;
}

export function captureReservedTarget(
  target: ReservedPopulationTarget,
): ReservedPopulationTarget {
  const { reservationId, observationId, sourceId } = target ?? {};
  if (
    typeof reservationId !== 'string' ||
    !reservationId.trim() ||
    !PopulationObservationId.isFactoryCreated(observationId) ||
    !SourceId.isFactoryCreated(sourceId)
  ) {
    throw new AdmitPopulationObservationError('invalid-observation');
  }
  return Object.freeze({ reservationId, observationId, sourceId });
}

export async function prepareInitialPopulationAdmission(
  { reservation, citation }: InitialPopulationParticipation,
  binding: InitialPopulationBinding,
  transaction: TransactionContext,
  register: InitialPopulationTransactions['registerFinalRecheck'],
) {
  const locked = await reservation.lockAndAuthorize(binding, transaction);
  if (locked.status !== 'locked') throw failure(locked.status);
  const accepted = locked.binding;
  if (
    accepted.principal !== binding.principal ||
    accepted.purpose !== binding.purpose ||
    accepted.reservationId !== binding.reservationId ||
    !PopulationObservationId.isFactoryCreated(accepted.observationId) ||
    !binding.observationId.equals(accepted.observationId) ||
    !SourceId.isFactoryCreated(accepted.sourceId) ||
    !binding.sourceId.equals(accepted.sourceId) ||
    !VillageId.isFactoryCreated(accepted.villageId) ||
    !binding.villageId.equals(accepted.villageId)
  ) {
    throw failure('denied');
  }

  const prepared = await citation.prepare(binding, transaction);
  if (prepared.status !== 'prepared') throw failure(prepared.status);
  if (prepared.binding !== binding || typeof prepared.recheck !== 'function') {
    throw failure('unavailable');
  }
  register(transaction, prepared.recheck);

  return {
    async append(
      observation: PopulationObservation,
      reason: string,
    ): Promise<InitialPopulationCitationReceipt> {
      const { kind, eventId, evidenceVersion } = await citation.appendInitial(
        prepared,
        observation,
        0,
        reason,
        transaction,
      );
      if (
        kind !== 'population-citation-event' ||
        typeof eventId !== 'string' ||
        !eventId.trim() ||
        evidenceVersion !== 1
      ) {
        throw failure('unavailable');
      }
      return Object.freeze({ kind, eventId, evidenceVersion });
    },
    async consume(): Promise<void> {
      const recheck = await reservation.stageConsumption(binding, transaction);
      if (typeof recheck !== 'function') throw failure('unavailable');
      register(transaction, recheck);
    },
  };
}

function failure(
  status: 'denied' | 'unavailable',
): AdmitPopulationObservationError {
  return new AdmitPopulationObservationError(
    status === 'denied' ? 'not-authorized' : 'unavailable',
  );
}
