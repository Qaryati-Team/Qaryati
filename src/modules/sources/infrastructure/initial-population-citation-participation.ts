import type { EntityManager, QueryRunner } from 'typeorm';
import type { TransactionContext } from '../../../common/application/security-context';
import { AuthenticationService } from '../../identity/application/authentication';
import { PolicyDecision } from '../../identity/application/policy';
import { IdentityUnitOfWork } from '../../identity/infrastructure/unit-of-work';
import type { AuthenticatedCitationPersistenceAudit } from '../application/citation-persistence.ports';
import type {
  InitialPopulationBinding,
  InitialPopulationParticipation,
  InitialPopulationReservation,
  InitialPopulationCitation,
  InitialPopulationCitationReceipt,
  PreparedInitialPopulationCitation,
} from '../../population/application/initial-population-admission.ports';
import {
  PopulationObservation,
  PopulationObservationId,
} from '../../population/domain';
import { VillageId } from '../../village/domain';
import { SourceId } from '../domain';
import {
  citationData,
  type CitationSourceUseBinding,
  type CitationSourceUseDecision,
  type CitationSourceUseParticipation,
} from '../application/citation-source-use.ports';
import { TransactionalCitationSourceUse } from './citation-source-use';
import { TypeOrmCitationEvidenceRepository } from './persistence/typeorm-citation-evidence.repository';

/** Trusted intended-target rights seam, not a rights provider. Both purposes and
 * the ORIGINAL reservation context survive through the original decision's life.
 * PROPOSED interface shape; no original-grant assignment or U04 fallback here. */
export interface InitialPopulationSourceUseAuthority {
  evaluate(
    initial: InitialPopulationBinding,
    source: CitationSourceUseBinding,
    tx: TransactionContext,
  ): Promise<CitationSourceUseDecision>;
  recheck(
    decision: object,
    initial: InitialPopulationBinding,
    source: CitationSourceUseBinding,
    tx: TransactionContext,
  ): Promise<boolean>;
}
export interface InitialCitationEvidenceContext {
  readonly binding: InitialPopulationBinding;
  readonly sourceUse: CitationSourceUseBinding;
  readonly eventId: string;
  readonly handoff?: object;
}
/** Protected evidence preparation only, NOT Member 2's PA-08 adequacy assessor.
 * Snapshot must be immutable/provider-recognized and identify the planned event.
 * Rechecks are pure: no locks, transactions or new callback registrations. */
export interface InitialCitationEvidencePreparation {
  prepare(
    context: InitialCitationEvidenceContext,
    tx: TransactionContext,
  ): Promise<object | undefined>;
  recheck(
    snapshot: object,
    context: InitialCitationEvidenceContext,
    receipt: InitialPopulationCitationReceipt,
    tx: TransactionContext,
  ): Promise<boolean>;
}
export interface InitialPopulationCitationOptions {
  readonly work: IdentityUnitOfWork;
  readonly authentication: AuthenticationService;
  readonly policy: PolicyDecision;
  readonly reservation?: InitialPopulationReservation;
  readonly sourceUse?: InitialPopulationSourceUseAuthority;
  /** Trusted composition-owned Source-use instance, shared with evidence. */
  readonly sharedSourceUse?: TransactionalCitationSourceUse;
  /** Mandatory trusted server-injected provider; never supplied by a request. */
  readonly audit?: AuthenticatedCitationPersistenceAudit;
  readonly eventIds: { next(): string };
  readonly evidence?: InitialCitationEvidencePreparation;
  /** Isolated initial admission only. PA-08 and normal hosts retain the human requirement. */
  readonly initialCourseworkClientId?: string;
}
interface State {
  binding: InitialPopulationBinding;
  manager: EntityManager;
  runner: QueryRunner;
  connection: EntityManager['connection'];
  backend: number;
  transaction: string;
  phase: 'locked' | 'prepared' | 'appended';
  consumed: boolean;
  source?: CitationSourceUseParticipation;
  prepared?: PreparedInitialPopulationCitation;
  context?: InitialCitationEvidenceContext;
  receipt?: InitialPopulationCitationReceipt;
}
/** Existing Population consumer contract only. The reservation wrapper delegates
 * ALL IAM/original-grant/lifecycle work to Member 1, recording its successful
 * exact binding for this Citation participant. No nested run, runtime activation,
 * schema, authority issuance or synthetic production provider. Use this PAIR in
 * the merged Population orchestration, which registers the returned pure checks. */
export function createInitialPopulationCitationParticipation(
  options: InitialPopulationCitationOptions,
): InitialPopulationParticipation {
  const {
    work,
    authentication,
    policy,
    reservation,
    sourceUse,
    sharedSourceUse,
    audit,
    eventIds,
    evidence,
  } = options;
  const states = new WeakMap<TransactionContext, State>();
  const poison = (tx: TransactionContext) => {
    try {
      work.deny(tx);
    } catch {
      /* Closed/foreign owner. */
    }
  };
  const fail = (tx: TransactionContext): never => {
    poison(tx);
    throw new Error('Initial Population Citation unavailable.');
  };
  const validate = (binding: InitialPopulationBinding) => {
    const f = citationData(binding, [
      'reservationId',
      'observationId',
      'sourceId',
      'purpose',
      'principal',
      'villageId',
    ]);
    const actor = authentication.actor(
      f.principal as InitialPopulationBinding['principal'],
    );
    if (
      !Object.isFrozen(binding) ||
      typeof f.reservationId !== 'string' ||
      !f.reservationId.trim() ||
      f.purpose !== 'initial-population-admission' ||
      !PopulationObservationId.isFactoryCreated(f.observationId) ||
      !VillageId.isFactoryCreated(f.villageId) ||
      !SourceId.isFactoryCreated(f.sourceId) ||
      (actor?.kind !== 'human' &&
        !(
          actor?.kind === 'client' &&
          !evidence &&
          actor.id === options.initialCourseworkClientId
        ))
    )
      throw new Error('Unavailable');
  };
  const physical = async (state: State, tx: TransactionContext) => {
    const { manager, runner, connection } = state;
    if (
      work.manager(tx) !== manager ||
      manager.queryRunner !== runner ||
      runner.manager !== manager ||
      runner.connection !== connection ||
      manager.connection !== connection ||
      runner.isReleased ||
      !runner.isTransactionActive
    )
      return fail(tx);
    const rows: { backend: number; transaction: string }[] =
      await manager.query(
        'SELECT pg_backend_pid() AS backend,txid_current()::text AS transaction',
      );
    if (
      rows.length !== 1 ||
      rows[0].backend !== state.backend ||
      rows[0].transaction !== state.transaction ||
      work.manager(tx) !== manager ||
      manager.queryRunner !== runner ||
      runner.manager !== manager ||
      runner.connection !== connection ||
      manager.connection !== connection ||
      runner.isReleased ||
      !runner.isTransactionActive
    )
      return fail(tx);
  };
  const owns = (binding: InitialPopulationBinding, tx: TransactionContext) => {
    const state = states.get(tx);
    if (!state || state.binding !== binding) return fail(tx);
    return state;
  };
  const checkSource = async (state: State, tx: TransactionContext) => {
    await physical(state, tx);
    if (!state.source) return fail(tx);
    await state.source.recheck();
    await physical(state, tx);
  };
  const citation: InitialPopulationCitation = {
    async prepare(binding, tx) {
      try {
        validate(binding);
        const state = owns(binding, tx);
        if (state.phase !== 'locked' || !sourceUse || !audit) return fail(tx);
        await physical(state, tx);
        if (
          sharedSourceUse &&
          (!sharedSourceUse.belongsTo(work, authentication, policy) ||
            !sharedSourceUse.usesPopulationAuthority(sourceUse))
        )
          return fail(tx);
        const source =
          sharedSourceUse ??
          new TransactionalCitationSourceUse(
            authentication,
            policy,
            work,
            undefined,
            sourceUse,
          );
        state.source = await source.participateInitialPopulation(binding, tx);
        if (!state.source) return fail(tx);
        const eventId = eventIds.next();
        if (typeof eventId !== 'string' || !eventId.trim()) return fail(tx);
        const handoff = evidence
          ? await source.createPopulationHandoff(
              state.source,
              binding,
              eventId,
              tx,
            )
          : undefined;
        state.context = Object.freeze({
          binding,
          sourceUse: state.source.binding,
          eventId,
          handoff,
        });
        const snapshot = evidence
          ? await evidence.prepare(state.context, tx)
          : undefined;
        if (
          evidence &&
          (!snapshot || Array.isArray(snapshot) || !Object.isFrozen(snapshot))
        )
          return fail(tx);
        const prepared: PreparedInitialPopulationCitation = Object.freeze({
          status: 'prepared',
          binding,
          ...(snapshot
            ? {
                evidence: Object.freeze({ binding, transaction: tx, snapshot }),
              }
            : {}),
          recheck: async () => {
            try {
              if (
                owns(binding, tx) !== state ||
                state.prepared !== prepared ||
                state.phase !== 'appended' ||
                !state.consumed ||
                !state.receipt
              )
                return fail(tx);
              await checkSource(state, tx);
              if (
                prepared.evidence &&
                (!evidence ||
                  (await evidence.recheck(
                    prepared.evidence.snapshot,
                    state.context!,
                    state.receipt,
                    tx,
                  )) !== true)
              )
                return fail(tx);
              await physical(state, tx);
              return true;
            } catch {
              poison(tx);
              return false;
            }
          },
        });
        state.prepared = prepared;
        state.phase = 'prepared';
        await physical(state, tx);
        return prepared;
      } catch {
        poison(tx);
        return Object.freeze({ status: 'unavailable' });
      }
    },
    async appendInitial(
      prepared,
      observation,
      expectedEvidenceVersion,
      reason,
      tx,
    ) {
      try {
        const state = states.get(tx);
        if (
          !state ||
          state.prepared !== prepared ||
          state.binding !== prepared.binding ||
          state.phase !== 'prepared' ||
          expectedEvidenceVersion !== 0 ||
          !audit ||
          !state.context ||
          !PopulationObservation.isFactoryCreated(observation) ||
          !observation.id.equals(state.binding.observationId) ||
          !observation.villageId.equals(state.binding.villageId)
        )
          return fail(tx);
        await checkSource(state, tx);
        const rows: { id: string }[] = await state.manager.query(
          'SELECT id FROM population_observation WHERE id=$1 AND village_id=$2',
          [observation.id.value, observation.villageId.value],
        );
        if (rows.length !== 1 || rows[0].id !== observation.id.value)
          return fail(tx);
        audit.bindCitationActor(tx, state.binding.principal);
        const repository = new TypeOrmCitationEvidenceRepository(
          work,
          {
            authorize: async (target, source, principal, unit) => {
              if (
                unit !== tx ||
                target.kind !== 'population' ||
                !target.observationId.equals(state.binding.observationId) ||
                !target.villageId.equals(state.binding.villageId) ||
                !source.equals(state.binding.sourceId) ||
                principal !== state.binding.principal
              )
                return fail(tx);
              await checkSource(state, tx);
              return { actorId: authentication.actor(principal)!.id };
            },
            participates: async (unit) => {
              if (unit !== tx) return fail(tx);
              await physical(state, tx);
              return true;
            },
            recheck: async (unit) => {
              if (unit !== tx) return fail(tx);
              await checkSource(state, tx);
              return true;
            },
          },
          audit,
        );
        const receipt = await repository.appendPopulation(
          {
            kind: 'population',
            observationId: observation.id,
            villageId: observation.villageId,
          },
          {
            eventId: state.context.eventId,
            sourceId: state.binding.sourceId,
            expectedEvidenceVersion: 0,
            reason,
          },
          state.binding.principal,
          tx,
        );
        if (
          receipt.evidenceVersion !== 1 ||
          receipt.eventId !== state.context.eventId
        )
          return fail(tx);
        state.receipt = Object.freeze({
          kind: 'population-citation-event',
          eventId: receipt.eventId,
          evidenceVersion: 1,
        });
        state.phase = 'appended';
        return state.receipt;
      } catch {
        return fail(tx);
      }
    },
  };
  return Object.freeze({
    citation: Object.freeze(citation),
    reservation: Object.freeze({
      async lockAndAuthorize(
        binding: InitialPopulationBinding,
        tx: TransactionContext,
      ) {
        try {
          validate(binding);
          if (
            !reservation ||
            !sourceUse ||
            !audit ||
            typeof audit.bindCitationActor !== 'function' ||
            typeof audit.appendPopulation !== 'function' ||
            typeof audit.appendKnowledge !== 'function' ||
            states.has(tx)
          )
            return fail(tx);
          work.manager(tx);
          const result = await reservation.lockAndAuthorize(binding, tx);
          if (result.status !== 'locked') {
            poison(tx);
            return result;
          }
          // Reservation contracts permit an equivalent returned binding. Only
          // prepared.binding must retain the canonical caller's reference.
          const accepted = citationData(result.binding, [
            'reservationId',
            'observationId',
            'sourceId',
            'purpose',
            'principal',
            'villageId',
          ]);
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
          )
            return fail(tx);
          const manager = work.manager(tx),
            runner = manager.queryRunner;
          if (
            !runner ||
            runner.isReleased ||
            !runner.isTransactionActive ||
            runner.manager !== manager ||
            runner.connection !== manager.connection
          )
            return fail(tx);
          const rows: { backend: number; transaction: string }[] =
            await manager.query(
              'SELECT pg_backend_pid() AS backend,txid_current()::text AS transaction',
            );
          if (
            rows.length !== 1 ||
            !Number.isSafeInteger(rows[0].backend) ||
            rows[0].backend <= 0 ||
            !/^\d+$/.test(rows[0].transaction)
          )
            return fail(tx);
          const state: State = {
            binding,
            manager,
            runner,
            connection: manager.connection,
            ...rows[0],
            phase: 'locked',
            consumed: false,
          };
          states.set(tx, state);
          work.register(tx, async () => {
            await physical(state, tx);
            if (state.phase !== 'appended' || !state.consumed) return fail(tx);
          });
          return result;
        } catch {
          poison(tx);
          return Object.freeze({ status: 'unavailable' as const });
        }
      },
      async stageConsumption(
        binding: InitialPopulationBinding,
        tx: TransactionContext,
      ) {
        try {
          const state = owns(binding, tx);
          if (!reservation || state.phase !== 'appended' || state.consumed)
            return fail(tx);
          await physical(state, tx);
          const check = await reservation.stageConsumption(binding, tx);
          if (typeof check !== 'function') return fail(tx);
          state.consumed = true;
          return async () => {
            try {
              await physical(state, tx);
              if ((await check()) !== true) return fail(tx);
              await physical(state, tx);
              return true;
            } catch {
              poison(tx);
              return false;
            }
          };
        } catch {
          return fail(tx);
        }
      },
    }),
  });
}
