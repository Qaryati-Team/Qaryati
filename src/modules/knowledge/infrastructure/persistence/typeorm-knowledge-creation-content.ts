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

/** PROPOSED creation-only bridge. No current head, numbering allocation, shared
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
      this.prepared.set(tx, Object.freeze({ ...target }));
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
      const fields = Object.getOwnPropertyDescriptors(revision);
      revision = KnowledgeRevision.create({
        claimId: fields.claimId!.value!,
        meaningRevision: fields.meaningRevision!.value!,
        statement: fields.statement!.value!,
      });
      const prepared = this.prepared.get(tx);
      if (
        !prepared ||
        target.action !== 'create' ||
        prepared.claimId !== target.claimId ||
        prepared.villageId !== target.villageId ||
        !revision.claimId.equals(target.claimId) ||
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
      // IAM checks precede inserted claim lock, then evidence heads, events/Audit.
      // Own newly inserted row only; no assumption about authoritative current.
      await this.lock.acquire([target.claimId], tx);
      this.created.set(tx, { target: prepared, revision, actor });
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
