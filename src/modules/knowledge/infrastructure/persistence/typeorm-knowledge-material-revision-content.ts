import type { TransactionContext } from '../../../../common/application/security-context';
import type {
  KnowledgeAdmissionContent,
  KnowledgeMeaningSnapshot,
} from '../../application/knowledge-admission.ports';
import { KnowledgeRevision } from '../../domain';
import { IdentityUnitOfWork } from '../../../identity/infrastructure/unit-of-work';
import { TypeOrmKnowledgeRepository } from './typeorm-knowledge.repository';
import { TypeOrmKnowledgeCurrentMeaning } from './typeorm-current-meaning';

/** Native revision-only persistence. Owning composition supplies locked,
 * authorized preparation and policy checks; not a standalone admission service. */
export class TypeOrmKnowledgeMaterialRevisionContent implements KnowledgeAdmissionContent {
  private readonly staged = new WeakMap<
    TransactionContext,
    KnowledgeRevision
  >();
  constructor(
    private readonly work: IdentityUnitOfWork,
    private readonly repository: TypeOrmKnowledgeRepository,
    private readonly pointer: TypeOrmKnowledgeCurrentMeaning,
    readonly prepare: KnowledgeAdmissionContent['prepare'],
    private readonly validate: (
      expected: KnowledgeMeaningSnapshot,
      next: KnowledgeRevision,
      tx: TransactionContext,
    ) => Promise<void>,
  ) {}
  create: KnowledgeAdmissionContent['create'] = async (_t, _r, _a, _s, tx) => {
    this.work.deny(tx);
    throw new Error('Material revision only.');
  };
  revise: KnowledgeAdmissionContent['revise'] = async (
    target,
    expected,
    next,
    actor,
    reason,
    tx,
  ) => {
    try {
      if (
        target.action !== 'material-revision' ||
        this.staged.has(tx) ||
        !next.claimId.equals(target.claimId) ||
        next.meaningRevision !== expected.revision.meaningRevision + 1 ||
        next.meaningRevision <= expected.revision.meaningRevision
      )
        throw new Error('Conflict');
      await this.validate(expected, next, tx);
      await this.repository.insertRevision(
        { revision: next, editorPrincipalId: actor.actorId, reason },
        tx,
      );
      this.staged.set(tx, next);
      return true;
    } catch {
      this.work.deny(tx);
      throw new Error('Knowledge material revision unavailable.');
    }
  };
  async advance(
    expected: KnowledgeMeaningSnapshot,
    tx: TransactionContext,
  ): Promise<void> {
    try {
      const next = this.staged.get(tx);
      if (!next || expected.villages.length !== 1)
        throw new Error('Unavailable');
      await this.pointer.advance(
        expected.villages[0],
        next.claimId,
        expected.revision.meaningRevision,
        next.meaningRevision,
        tx,
      );
      this.staged.delete(tx);
    } catch {
      this.work.deny(tx);
      throw new Error('Knowledge material revision unavailable.');
    }
  }
}
