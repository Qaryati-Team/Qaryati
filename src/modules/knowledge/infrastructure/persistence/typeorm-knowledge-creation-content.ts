import type { TransactionContext } from '../../../../common/application/security-context';
import type {
  KnowledgeAdmissionContent,
  KnowledgeWriteTarget,
  KnowledgeActor,
} from '../../application/knowledge-admission.ports';
import { KnowledgeRevision, KnowledgeClaimId } from '../../domain';
import { VillageId } from '../../../village/domain';
import { IdentityUnitOfWork } from '../../../identity/infrastructure/unit-of-work';
import { TypeOrmKnowledgeRepository } from './typeorm-knowledge.repository';
import { TypeOrmKnowledgeClaimLock } from './typeorm-knowledge-claim-lock';
import { TypeOrmKnowledgeCurrentMeaning } from './typeorm-current-meaning';
import type { CurrentMeaningRequest } from '../../application/current-meaning.ports';
import type { EntityManager, QueryRunner } from 'typeorm';

/** Unregistered creation-only bridge. No numbering allocation, shared
 * Village edits or revision path. The authorization capability is supplied by the
 * private composition and must have been established before protected lookup.
 */
export class TypeOrmKnowledgeCreationContent implements KnowledgeAdmissionContent {
  private readonly created = new WeakMap<
    TransactionContext,
    {
      target: KnowledgeWriteTarget;
      revision: KnowledgeRevision;
      actor: KnowledgeActor;
      manager: EntityManager;
      runner: QueryRunner;
      connection: EntityManager['connection'];
      backend: number;
      transaction: string;
      initialized: boolean;
      request?: CurrentMeaningRequest;
    }
  >();
  private readonly prepared = new WeakMap<
    TransactionContext,
    KnowledgeWriteTarget
  >();
  constructor(
    private readonly work: IdentityUnitOfWork,
    private readonly repository: TypeOrmKnowledgeRepository,
    private readonly lock: TypeOrmKnowledgeClaimLock,
    private readonly authorized: (
      target: KnowledgeWriteTarget,
      tx: TransactionContext,
      actor?: KnowledgeActor,
    ) => Promise<boolean>,
  ) {}
  prepare: KnowledgeAdmissionContent['prepare'] = async (target, tx) => {
    try {
      if (
        target.action !== 'create' ||
        !VillageId.isFactoryCreated(target.villageId) ||
        !KnowledgeClaimId.isFactoryCreated(target.claimId) ||
        !(await this.authorized(target, tx))
      )
        throw new Error('Denied');
      const manager = this.work.manager(tx);
      // The FK preserves this existing Village; eligibility beyond existence is
      // an explicit trusted composition dependency, never a public visibility rule.
      const rows: { id: string }[] = await manager.query(
        'SELECT id FROM village WHERE id=$1',
        [target.villageId.value],
      );
      if (rows.length !== 1 || rows[0].id !== target.villageId.value)
        throw new Error('Unavailable');
      this.prepared.set(tx, target);
      return Object.freeze({ status: 'new', villageId: target.villageId });
    } catch {
      this.poison(tx);
      throw new Error('Knowledge creation unavailable.');
    }
  };
  create: KnowledgeAdmissionContent['create'] = async (
    target,
    revision,
    actor,
    reason,
    tx,
  ) => {
    try {
      const originalRevision = revision;
      const fields = Object.getOwnPropertyDescriptors(revision);
      revision = KnowledgeRevision.create({
        claimId: fields.claimId!.value!,
        meaningRevision: fields.meaningRevision!.value!,
        statement: fields.statement!.value!,
      });
      const prepared = this.prepared.get(tx);
      if (
        !prepared ||
        prepared !== target ||
        target.action !== 'create' ||
        prepared.claimId !== target.claimId ||
        prepared.villageId !== target.villageId ||
        !revision.claimId.equals(target.claimId) ||
        revision.meaningRevision !== 1 ||
        !(await this.authorized(target, tx, actor))
      )
        throw new Error('Denied');
      this.prepared.delete(tx);
      await this.repository.insertClaim(
        {
          revision,
          editorPrincipalId: actor.actorId,
          reason,
          villages: [target.villageId],
        },
        tx,
      );
      // Original IAM participation already exists. Claim -> pointer -> evidence
      // head; neither this private mapping nor its final recheck evaluates IAM.
      await this.lock.acquire([target.claimId], tx);
      const manager = this.work.manager(tx),
        runner = manager.queryRunner;
      if (!runner || !runner.isTransactionActive || runner.isReleased)
        throw new Error('Inactive');
      const [identity] = await manager.query(
        'SELECT pg_backend_pid() AS backend,txid_current()::text AS transaction',
      );
      if (
        !identity ||
        !Number.isSafeInteger(identity.backend) ||
        identity.backend <= 0 ||
        typeof identity.transaction !== 'string' ||
        !/^\d+$/.test(identity.transaction)
      )
        throw new Error('Inactive');
      const state = {
        target,
        revision: originalRevision,
        actor,
        manager,
        runner,
        connection: manager.connection,
        backend: identity.backend,
        transaction: identity.transaction,
        initialized: false,
        request: undefined as CurrentMeaningRequest | undefined,
      };
      this.created.set(tx, state);
      // Provider and authority remain private to this one creation invocation.
      // Possessing a generated identity is never an authority decision.
      const recognize = async (
        request: CurrentMeaningRequest,
        unit: TransactionContext,
      ) => {
        if (
          unit !== tx ||
          this.created.get(unit) !== state ||
          request.operation !== 'initialize' ||
          request.meaningRevision !== 1 ||
          request.expectedCurrent !== undefined ||
          request.claimId !== target.claimId ||
          request.villageId !== target.villageId ||
          !this.ownsCreation(target, originalRevision, actor, unit) ||
          this.work.manager(unit) !== manager ||
          manager.queryRunner !== runner ||
          manager.connection !== state.connection ||
          runner.connection !== state.connection ||
          runner.manager !== manager ||
          !runner.isTransactionActive ||
          runner.isReleased
        )
          throw new Error('Unrecognized creation');
        const [current] = await manager.query(
          'SELECT pg_backend_pid() AS backend,txid_current()::text AS transaction',
        );
        if (
          current?.backend !== state.backend ||
          current?.transaction !== state.transaction ||
          this.work.manager(unit) !== manager ||
          manager.queryRunner !== runner ||
          runner.manager !== manager ||
          manager.connection !== state.connection ||
          runner.connection !== state.connection ||
          !runner.isTransactionActive ||
          runner.isReleased
        )
          throw new Error('Unrecognized physical owner');
        return true;
      };
      const current = new TypeOrmKnowledgeCurrentMeaning(this.work, {
        authorize: async (request, unit) => {
          if (state.request || state.initialized)
            throw new Error('Already initialized');
          await recognize(request, unit);
          state.request = request;
          return true;
        },
        recheck: async (request, unit) => {
          if (request !== state.request || !state.initialized)
            throw new Error('Unrecognized original participation');
          return recognize(request, unit);
        },
      });
      await current.initialize(target.villageId, target.claimId, 1, tx);
      state.initialized = true;
    } catch {
      this.poison(tx);
      throw new Error('Knowledge creation unavailable.');
    }
  };
  ownsCreation(
    target: KnowledgeWriteTarget,
    next: KnowledgeRevision,
    actor: KnowledgeActor,
    tx: TransactionContext,
  ): boolean {
    const stored = this.created.get(tx);
    return (
      !!stored &&
      this.work.manager(tx) === stored.manager &&
      stored.manager.queryRunner === stored.runner &&
      stored.runner.isTransactionActive &&
      !stored.runner.isReleased &&
      stored.target === target &&
      stored.actor === actor &&
      stored.target.action === 'create' &&
      target.action === 'create' &&
      stored.target.claimId === target.claimId &&
      stored.target.villageId === target.villageId &&
      stored.revision.claimId === next.claimId &&
      stored.revision.meaningRevision === next.meaningRevision &&
      stored.revision.statement === next.statement &&
      stored.actor.principal === actor.principal &&
      stored.actor.actorId === actor.actorId
    );
  }
  revise: KnowledgeAdmissionContent['revise'] = async (
    _target,
    _expected,
    _next,
    _actor,
    _reason,
    tx,
  ) => {
    this.poison(tx);
    throw new Error('Knowledge creation only.');
  };
  private poison(tx: TransactionContext) {
    try {
      this.work.deny(tx);
    } catch {
      /* inactive */
    }
  }
}
