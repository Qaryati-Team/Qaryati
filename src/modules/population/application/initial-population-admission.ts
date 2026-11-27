import type { TransactionContext } from '../../../common/application/security-context';
import { SourceId } from '../../sources/domain/source-id';
import { VillageId } from '../../village/domain';
import {
  PopulationObservation,
  PopulationObservationId,
  PopulationRejectionReason,
} from '../domain';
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
import type {
  PopulationAssessmentCandidate,
  PopulationContextualEvidenceAssessmentPort,
  PreparedPopulationEvidence,
} from './population-contextual-evidence-assessment.ports';

interface InitialAssessment {
  readonly candidate: PopulationAssessmentCandidate;
  readonly assessor: PopulationContextualEvidenceAssessmentPort;
}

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
  assessment?: InitialAssessment,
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

  const assessmentRecheck = assessment
    ? await prepareAssessment(
        assessment,
        prepared.evidence,
        binding,
        transaction,
      )
    : undefined;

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
      const receipt = Object.freeze({ kind, eventId, evidenceVersion });
      if (assessmentRecheck) {
        register(transaction, () =>
          assessmentRecheck(prepared.evidence, receipt),
        );
      }
      return receipt;
    },
    async consume(): Promise<void> {
      const recheck = await reservation.stageConsumption(binding, transaction);
      if (typeof recheck !== 'function') throw failure('unavailable');
      register(transaction, recheck);
    },
  };
}

async function prepareAssessment(
  { candidate, assessor }: InitialAssessment,
  evidence: PreparedPopulationEvidence | undefined,
  binding: InitialPopulationBinding,
  transaction: TransactionContext,
) {
  if (
    !evidence ||
    !Object.isFrozen(evidence) ||
    evidence.binding !== binding ||
    evidence.transaction !== transaction ||
    !evidence.snapshot ||
    typeof evidence.snapshot !== 'object'
  ) {
    throw failure('unavailable');
  }

  const request = Object.freeze({ binding, candidate, evidence, transaction });
  const decision = await assessor.assess(request);
  if (decision?.status === 'insufficient') {
    throw new AdmitPopulationObservationError(
      'rejected-observation',
      PopulationRejectionReason.InsufficientContext,
    );
  }
  if (decision?.status === 'denied') throw failure('denied');
  if (decision?.status !== 'sufficient' || decision.request !== request) {
    throw failure('unavailable');
  }
  const proof = decision.proof;
  if (!proof || typeof proof !== 'object') throw failure('unavailable');

  return async (
    currentEvidence: typeof evidence | undefined,
    receipt: InitialPopulationCitationReceipt,
  ): Promise<boolean> =>
    currentEvidence === evidence &&
    (await assessor.recheck(request, proof, receipt)) === true;
}

function failure(
  status: 'denied' | 'unavailable',
): AdmitPopulationObservationError {
  return new AdmitPopulationObservationError(
    status === 'denied' ? 'not-authorized' : 'unavailable',
  );
}
