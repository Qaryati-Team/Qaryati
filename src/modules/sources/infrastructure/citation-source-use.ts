import type { EntityManager } from 'typeorm';
import type {
  TransactionContext,
  TrustedPrincipal,
} from '../../../common/application/security-context';
import { AuthenticationService } from '../../identity/application/authentication';
import {
  PolicyDecision,
  TransactionParticipation,
} from '../../identity/application/policy';
import { citationPolicyRequest } from './citation-identity-policy';
import type { EvidenceTarget } from '../application/citation-evidence.ports';
import {
  CitationSourceUse,
  CitationSourceUseBinding,
  CitationSourceUseDecisionProvider,
  CitationSourceUseParticipation,
  citationData,
  citationTarget,
} from '../application/citation-source-use.ports';
import { SourceId } from '../domain';
import type { InitialPopulationBinding } from '../../population/application/initial-population-admission.ports';
import type { InitialPopulationSourceUseAuthority } from './initial-population-citation-participation';
import { PopulationObservationId } from '../../population/domain';
import { VillageId } from '../../village/domain';

export interface CitationSourceUseTransactions extends TransactionParticipation {
  manager(tx: TransactionContext): EntityManager;
}
/** No DataSource and no descriptor reader. Only permitted Source identity is
 * checked via the actual supplied UnitOfWork manager. Existence is never a grant.
 */
export class TransactionalCitationSourceUse implements CitationSourceUse {
  readonly #participations = new WeakMap<
    CitationSourceUseParticipation,
    { transaction: TransactionContext; candidate?: InitialPopulationBinding }
  >();
  readonly #handoffs = new WeakMap<
    object,
    {
      participation: CitationSourceUseParticipation;
      candidate: InitialPopulationBinding;
      eventId: string;
      transaction: TransactionContext;
      manager: EntityManager;
      runner: NonNullable<EntityManager['queryRunner']>;
      connection: EntityManager['connection'];
      backend: number;
      xid: string;
    }
  >();
  constructor(
    private readonly authentication: AuthenticationService,
    private readonly policy: PolicyDecision,
    private readonly work: CitationSourceUseTransactions,
    private readonly provider?: CitationSourceUseDecisionProvider,
    private readonly populationProvider?: InitialPopulationSourceUseAuthority,
  ) {}
  /** Trusted server composition must share the same owner and IAM services. */
  belongsTo(
    work: CitationSourceUseTransactions,
    authentication: AuthenticationService,
    policy: PolicyDecision,
  ): boolean {
    return (
      this.work === work &&
      this.authentication === authentication &&
      this.policy === policy
    );
  }
  async permits(
    sourceId: SourceId,
    raw: EvidenceTarget,
    principal: TrustedPrincipal,
    tx: TransactionContext,
  ): Promise<boolean> {
    try {
      const prepared = await this.participate(sourceId, raw, principal, tx);
      if (!prepared) return false;
      this.work.registerAuthorization(tx, prepared.recheck);
      return true;
    } catch {
      this.poison(tx);
      return false;
    }
  }
  /** Business-phase only. Reuses #106 checks; registration belongs to the host,
   * avoiding a duplicate final callback when Population consumes the recheck. */
  async participate(
    sourceId: SourceId,
    raw: EvidenceTarget,
    principal: TrustedPrincipal,
    tx: TransactionContext,
  ): Promise<CitationSourceUseParticipation | undefined> {
    return this.participateWithProvider(
      sourceId,
      raw,
      principal,
      tx,
      this.provider,
    );
  }
  /** The authority is supplied once by trusted composition, not by a request. */
  async participateInitialPopulation(
    candidate: InitialPopulationBinding,
    tx: TransactionContext,
  ): Promise<CitationSourceUseParticipation | undefined> {
    try {
      const fields = citationData(candidate, [
        'reservationId',
        'observationId',
        'sourceId',
        'purpose',
        'principal',
        'villageId',
      ]);
      if (
        !Object.isFrozen(candidate) ||
        typeof fields.reservationId !== 'string' ||
        !fields.reservationId.trim() ||
        fields.purpose !== 'initial-population-admission' ||
        !PopulationObservationId.isFactoryCreated(fields.observationId) ||
        !VillageId.isFactoryCreated(fields.villageId) ||
        !SourceId.isFactoryCreated(fields.sourceId) ||
        !this.authentication.actor(fields.principal as TrustedPrincipal) ||
        !this.populationProvider
      )
        throw new Error('Denied');
      const authority = this.populationProvider;
      return await this.participateWithProvider(
        candidate.sourceId,
        {
          kind: 'population-observation',
          observationId: candidate.observationId,
          villageId: candidate.villageId,
        },
        candidate.principal,
        tx,
        {
          evaluate: (source, unit) =>
            authority.evaluate(candidate, source, unit),
          recheck: (decision, source, unit) =>
            authority.recheck(decision, candidate, source, unit),
        },
        candidate,
      );
    } catch {
      this.poison(tx);
      return undefined;
    }
  }
  usesPopulationAuthority(
    authority: InitialPopulationSourceUseAuthority,
  ): boolean {
    return this.populationProvider === authority;
  }
  private async participateWithProvider(
    sourceId: SourceId,
    raw: EvidenceTarget,
    principal: TrustedPrincipal,
    tx: TransactionContext,
    provider: CitationSourceUseDecisionProvider | undefined,
    candidate?: InitialPopulationBinding,
  ): Promise<CitationSourceUseParticipation | undefined> {
    try {
      const manager = this.work.manager(tx);
      const runner = manager.queryRunner;
      if (
        !runner?.isTransactionActive ||
        runner.isReleased ||
        !provider ||
        !SourceId.isFactoryCreated(sourceId)
      )
        throw new Error('Denied');
      const actor = this.authentication.actor(principal),
        target = citationTarget(raw);
      if (!actor) throw new Error('Denied');
      // This public internal adapter also enforces policy independently, so a
      // caller cannot bypass CitationIdentityPolicy and probe Source identity.
      const request = citationPolicyRequest(target);
      if (
        (await this.policy.evaluate(request, { principal, transaction: tx }))
          .effect !== 'allow'
      )
        throw new Error('Denied');
      const binding: CitationSourceUseBinding = Object.freeze({
        purpose: 'citation-attachment',
        principal,
        actorId: actor.id,
        sourceId,
        target,
      });
      const evaluated = citationData(await provider.evaluate(binding, tx), [
        'status',
        'binding',
        'decision',
        'expiresAt',
      ]);
      const { decision, expiresAt } = evaluated;
      if (
        evaluated.status !== 'allowed' ||
        evaluated.binding !== binding ||
        !decision ||
        typeof decision !== 'object' ||
        Array.isArray(decision) ||
        typeof expiresAt !== 'number' ||
        !Number.isSafeInteger(expiresAt) ||
        expiresAt <= 0
      )
        throw new Error('Denied');
      const requireUnexpired = async () => {
        const clock: { checked_at: Date }[] = await manager.query(
          'SELECT clock_timestamp() AS checked_at',
        );
        const now = clock[0]?.checked_at?.getTime();
        if (
          typeof now !== 'number' ||
          !Number.isFinite(now) ||
          expiresAt <= now
        )
          throw new Error('Denied');
      };
      const check = async () => {
        try {
          // Inspect actual manager/runner identity at every recheck, not tx shape.
          const current = this.work.manager(tx);
          if (
            current !== manager ||
            current.queryRunner !== runner ||
            runner.isReleased ||
            !runner.isTransactionActive
          )
            throw new Error('Denied');
          if ((await provider.recheck(decision, binding, tx)) !== true)
            throw new Error('Denied');
          await requireUnexpired();
          const rows: { id: string }[] = await current.query(
            'SELECT id FROM information_source WHERE id=$1',
            [sourceId.value],
          );
          if (rows.length !== 1 || rows[0].id !== sourceId.value)
            throw new Error('Denied');
          // Source lookup can take time. Sample again before accepting the check.
          await requireUnexpired();
        } catch {
          this.poison(tx);
          throw new Error('Citation source use denied.');
        }
      };
      await check();
      const participation = Object.freeze({ binding, recheck: check });
      this.#participations.set(participation, { transaction: tx, candidate });
      return participation;
    } catch {
      this.poison(tx);
      return undefined;
    }
  }
  /** Trusted internal composition only. The token carries no callbacks or data.
   * Only participation produced by this provider instance can be retained. */
  async createPopulationHandoff(
    participation: CitationSourceUseParticipation,
    candidate: InitialPopulationBinding,
    eventId: string,
    tx: TransactionContext,
  ): Promise<object> {
    try {
      const manager = this.work.manager(tx),
        runner = manager.queryRunner,
        connection = manager.connection;
      if (
        this.#participations.get(participation)?.transaction !== tx ||
        this.#participations.get(participation)?.candidate !== candidate
      )
        throw new Error('Invalid participation');
      const fields = citationData(candidate, [
        'reservationId',
        'observationId',
        'sourceId',
        'purpose',
        'principal',
        'villageId',
      ]);
      const binding = participation.binding,
        target = binding.target;
      const actor = this.authentication.actor(
        fields.principal as TrustedPrincipal,
      );
      if (
        !Object.isFrozen(candidate) ||
        fields.purpose !== 'initial-population-admission' ||
        typeof fields.reservationId !== 'string' ||
        !fields.reservationId.trim() ||
        !PopulationObservationId.isFactoryCreated(fields.observationId) ||
        !VillageId.isFactoryCreated(fields.villageId) ||
        !SourceId.isFactoryCreated(fields.sourceId) ||
        !actor ||
        actor.kind !== 'human' ||
        actor.id !== binding.actorId ||
        binding.principal !== fields.principal ||
        binding.sourceId !== fields.sourceId ||
        binding.purpose !== 'citation-attachment' ||
        target.kind !== 'population-observation' ||
        target.observationId !== fields.observationId ||
        target.villageId !== fields.villageId ||
        typeof eventId !== 'string' ||
        !eventId.trim() ||
        !runner ||
        runner.isReleased ||
        !runner.isTransactionActive ||
        runner.manager !== manager ||
        runner.connection !== manager.connection
      )
        throw new Error('Invalid handoff');
      await participation.recheck();
      const rows = await manager.query(
        'SELECT pg_backend_pid() AS backend,txid_current()::text AS transaction',
      );
      if (
        rows.length !== 1 ||
        !Number.isSafeInteger(rows[0].backend) ||
        rows[0].backend <= 0 ||
        typeof rows[0].transaction !== 'string' ||
        !/^\d+$/.test(rows[0].transaction) ||
        this.work.manager(tx) !== manager ||
        manager.queryRunner !== runner ||
        manager.connection !== connection ||
        runner.connection !== connection ||
        runner.manager !== manager ||
        runner.isReleased ||
        !runner.isTransactionActive
      )
        throw new Error('Invalid owner');
      const token = Object.freeze({});
      this.#handoffs.set(token, {
        participation,
        candidate,
        eventId,
        transaction: tx,
        manager,
        runner,
        connection,
        backend: rows[0].backend,
        xid: rows[0].transaction,
      });
      return token;
    } catch {
      this.poison(tx);
      throw new Error('Source-use handoff unavailable.');
    }
  }
  /** tx is independently supplied by trusted composition; never extracted from
   * the handle. A foreign invocation can poison only its own active unit. */
  async recheckPopulationHandoff(
    token: object,
    candidate: InitialPopulationBinding,
    eventId: string,
    tx: TransactionContext,
    sourceBinding?: CitationSourceUseBinding,
  ): Promise<void> {
    try {
      const manager = this.work.manager(tx);
      const state = this.#handoffs.get(token);
      if (
        !state ||
        state.transaction !== tx ||
        state.candidate !== candidate ||
        state.eventId !== eventId ||
        (sourceBinding !== undefined &&
          state.participation.binding !== sourceBinding) ||
        state.manager !== manager ||
        manager.queryRunner !== state.runner ||
        state.runner.manager !== manager ||
        state.runner.connection !== state.connection ||
        manager.connection !== state.connection ||
        state.runner.isReleased ||
        !state.runner.isTransactionActive ||
        this.#participations.get(state.participation)?.transaction !== tx ||
        this.#participations.get(state.participation)?.candidate !== candidate
      )
        throw new Error('Invalid handoff');
      const rows = await manager.query(
        'SELECT pg_backend_pid() AS backend,txid_current()::text AS transaction',
      );
      if (
        rows.length !== 1 ||
        rows[0].backend !== state.backend ||
        rows[0].transaction !== state.xid
      )
        throw new Error('Invalid owner');
      await state.participation.recheck();
      const after = await manager.query(
        'SELECT pg_backend_pid() AS backend,txid_current()::text AS transaction',
      );
      if (
        after.length !== 1 ||
        after[0].backend !== state.backend ||
        after[0].transaction !== state.xid ||
        this.work.manager(tx) !== manager ||
        manager.queryRunner !== state.runner ||
        state.runner.manager !== manager ||
        state.runner.connection !== state.connection ||
        manager.connection !== state.connection ||
        state.runner.isReleased ||
        !state.runner.isTransactionActive
      )
        throw new Error('Invalid owner');
    } catch {
      this.poison(tx);
      throw new Error('Source-use handoff unavailable.');
    }
  }
  private poison(tx: TransactionContext) {
    try {
      this.work.deny(tx);
    } catch {
      /* inactive unit */
    }
  }
}
