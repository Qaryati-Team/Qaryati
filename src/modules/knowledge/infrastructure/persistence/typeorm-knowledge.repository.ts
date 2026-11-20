import { EntityManager, QueryFailedError } from 'typeorm';
import type { TransactionContext } from '../../../../common/application/security-context';
import {
  KnowledgePersistence,
  KnowledgePersistenceError,
  StoreKnowledgeClaim,
  StoreKnowledgeRevision,
} from '../../application/knowledge-persistence.ports';
import { KnowledgeRevision } from '../../domain';
import { VillageId } from '../../../village/domain';
import {
  KnowledgeClaimEntity,
  KnowledgeRevisionEntity,
  KnowledgeVillageEntity,
} from './knowledge.entities';

/** Infrastructure-only bridge, satisfied by existing IdentityUnitOfWork.
 * deny must poison the whole active unit even if caller catches an error.
 */
export interface KnowledgeTransactionManager {
  manager(transaction: TransactionContext): EntityManager;
  deny(transaction: TransactionContext): void;
}
function data(
  input: unknown,
  keys: readonly string[],
): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw new Error('invalid');
  const snapshot: Record<string, unknown> = Object.create(null);
  for (const key of Reflect.ownKeys(input)) {
    const descriptor = Object.getOwnPropertyDescriptor(input, key);
    if (
      typeof key !== 'string' ||
      !keys.includes(key) ||
      !descriptor ||
      !('value' in descriptor)
    )
      throw new Error('invalid');
    snapshot[key] = descriptor.value;
  }
  return snapshot;
}
function capture(input: unknown, creation: boolean) {
  const fields = data(
    input,
    creation
      ? ['revision', 'editorPrincipalId', 'reason', 'villages']
      : ['revision', 'editorPrincipalId', 'reason'],
  );
  const revision = KnowledgeRevision.create(
    data(fields.revision, [
      'claimId',
      'meaningRevision',
      'statement',
    ]) as unknown as Parameters<typeof KnowledgeRevision.create>[0],
  );
  const { editorPrincipalId, reason } = fields;
  if (
    typeof editorPrincipalId !== 'string' ||
    !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(editorPrincipalId) ||
    typeof reason !== 'string' ||
    !reason.trim()
  )
    throw new Error('invalid');
  const villages: string[] = [];
  if (creation) {
    if (!Array.isArray(fields.villages) || !fields.villages.length)
      throw new Error('invalid');
    for (const village of Array.from(fields.villages)) {
      if (!VillageId.isFactoryCreated(village)) throw new Error('invalid');
      villages.push(village.value);
    }
    if (new Set(villages).size !== villages.length) throw new Error('invalid');
  }
  return { revision, editorPrincipalId, reason, villages };
}
/** Production infrastructure primitive, deliberately NOT registered in runtime.
 * Never use as admission/authorization/Audit service. No read/public projection.
 */
export class TypeOrmKnowledgeRepository implements KnowledgePersistence {
  constructor(private readonly transactions: KnowledgeTransactionManager) {}
  insertClaim(
    input: StoreKnowledgeClaim,
    transaction: TransactionContext,
  ): Promise<void> {
    return this.store(input, transaction, true);
  }
  insertRevision(
    input: StoreKnowledgeRevision,
    transaction: TransactionContext,
  ): Promise<void> {
    return this.store(input, transaction, false);
  }
  private async store(
    input: unknown,
    transaction: TransactionContext,
    creation: boolean,
  ): Promise<void> {
    let code: 'invalid' | 'conflict' | 'unavailable' = 'unavailable';
    try {
      const manager = this.transactions.manager(transaction);
      if (!manager.queryRunner?.isTransactionActive)
        throw new Error('inactive');
      code = 'invalid';
      const { revision, editorPrincipalId, reason, villages } = capture(
        input,
        creation,
      );
      code = 'unavailable';
      if (creation) {
        await manager.insert(KnowledgeClaimEntity, {
          id: revision.claimId.value,
          authorPrincipalId: editorPrincipalId,
        });
        await manager.insert(
          KnowledgeVillageEntity,
          villages.map((villageId) => ({
            claimId: revision.claimId.value,
            villageId,
          })),
        );
      }
      await manager.insert(KnowledgeRevisionEntity, {
        claimId: revision.claimId.value,
        meaningRevision: String(revision.meaningRevision),
        statement: revision.statement.text,
        editorPrincipalId,
        reason,
      });
    } catch (error) {
      try {
        this.transactions.deny(transaction);
      } catch {
        /* foreign/closed unit cannot commit through this handle */
      }
      try {
        if (
          error instanceof QueryFailedError &&
          error.driverError?.code === '23505'
        )
          code = 'conflict';
      } catch {
        code = 'unavailable';
      }
      throw new KnowledgePersistenceError(code);
    }
  }
}
