import { DataSource, EntityManager, QueryFailedError } from 'typeorm';
import type {
  TransactionContext,
  TrustedPrincipal,
} from '../../../../common/application/security-context';
import { SourceDescriptor, SourceId } from '../../domain';
import type { CreateSourceDescriptor } from '../../domain';
import type {
  SourceReadResult,
  SourceReadScope,
  SourceReferenceReader,
} from '../../application/source-resolution.ports';
import { SourcePersistenceError } from '../../application/source-persistence.ports';
import type {
  ProtectedSourceReadAccess,
  ProtectedSourceWriter,
  RegisterProtectedSource,
  SourceRegistrationAudit,
  SourceRegistrationPolicy,
} from '../../application/source-persistence.ports';
import { ProtectedSourceEntity } from './source.entity';

/** Infrastructure bridge; IdentityUnitOfWork already satisfies this contract.
 * deny MUST poison the whole transaction even if a caller catches our error.
 */
export interface SourceTransactionManager {
  manager(transaction: TransactionContext): EntityManager;
  deny(transaction: TransactionContext): void;
}

function isIdentityConflict(error: unknown): boolean {
  try {
    return (
      error instanceof QueryFailedError &&
      error.driverError?.code === '23505' &&
      error.driverError?.constraint === 'pk_information_source'
    );
  } catch {
    return false;
  }
}

function capture(
  input: unknown,
  keys: readonly string[],
  extraPrototype?: object,
): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw new Error('Invalid source data.');
  const prototype = Object.getPrototypeOf(input);
  if (
    prototype !== null &&
    prototype !== Object.prototype &&
    prototype !== extraPrototype
  )
    throw new Error('Invalid source data.');
  const value: Record<string, unknown> = Object.create(null);
  for (const key of Reflect.ownKeys(input)) {
    const field = Object.getOwnPropertyDescriptor(input, key);
    if (
      typeof key !== 'string' ||
      !keys.includes(key) ||
      !field ||
      !('value' in field)
    )
      throw new Error('Invalid source data.');
    value[key] = field.value;
  }
  return value;
}

function registration(input: unknown): RegisterProtectedSource {
  const { sourceId, descriptor, reason } = capture(input, [
    'sourceId',
    'descriptor',
    'reason',
  ]);
  if (
    !SourceId.isFactoryCreated(sourceId) ||
    typeof reason !== 'string' ||
    !reason.trim()
  )
    throw new Error('Invalid source data.');
  const fields = capture(
    descriptor,
    ['originType', 'originContext', 'title'],
    SourceDescriptor.prototype,
  );
  return Object.freeze({
    sourceId,
    descriptor: SourceDescriptor.create(
      fields as unknown as CreateSourceDescriptor,
    ),
    reason,
  });
}

export class TypeOrmProtectedSourceWriter implements ProtectedSourceWriter {
  constructor(
    private readonly transactions: SourceTransactionManager,
    private readonly policy: SourceRegistrationPolicy,
    private readonly audit?: SourceRegistrationAudit,
  ) {}

  async insert(
    input: RegisterProtectedSource,
    actor: TrustedPrincipal,
    transaction: TransactionContext,
  ): Promise<void> {
    let code: SourcePersistenceError['code'] = 'unavailable';
    try {
      const manager = this.transactions.manager(transaction);
      if (!manager.queryRunner?.isTransactionActive)
        throw new Error('Inactive transaction.');
      code = 'invalid-input';
      const snapshot = registration(input);
      code = 'unavailable';
      if (!this.audit) throw new Error('Required audit missing.');
      if (
        (await this.policy.authorizeForCommit(
          snapshot.sourceId,
          actor,
          transaction,
        )) !== true
      ) {
        code = 'denied';
        throw new Error('Denied.');
      }
      await manager.insert(ProtectedSourceEntity, {
        id: snapshot.sourceId.value,
        originType: snapshot.descriptor.originType,
        originContext: snapshot.descriptor.originContext,
        title: snapshot.descriptor.title ?? null,
      });
      await this.audit.appendSourceRegistered(
        Object.freeze({
          sourceId: snapshot.sourceId,
          actor,
          reason: snapshot.reason,
          transaction,
        }),
      );
    } catch (error) {
      // Inspect only the driver classification; never forward SQL/parameters/cause.
      if (isIdentityConflict(error)) code = 'conflict';
      try {
        this.transactions.deny(transaction);
      } catch {
        /* Foreign/closed contexts have no unit to poison. */
      }
      throw new SourcePersistenceError(code);
    }
  }
}

/** Protected descriptor reader, NOT a public repository or descriptor matcher. */
export class TypeOrmProtectedSourceReader implements SourceReferenceReader {
  constructor(
    private readonly source: DataSource,
    private readonly access: ProtectedSourceReadAccess,
  ) {}
  async findById(
    sourceId: SourceId,
    scope: SourceReadScope,
  ): Promise<SourceReadResult> {
    try {
      if (
        !SourceId.isFactoryCreated(sourceId) ||
        (await this.access.permitsDescriptor(sourceId, scope)) !== true
      )
        return Object.freeze({ status: 'denied' });
      const row = await this.source
        .getRepository(ProtectedSourceEntity)
        .findOne({
          where: { id: sourceId.value },
          select: {
            id: true,
            originType: true,
            originContext: true,
            title: true,
          },
        });
      // Recheck even on missing; do not turn revoked scope into an existence oracle.
      if ((await this.access.permitsDescriptor(sourceId, scope)) !== true)
        return Object.freeze({ status: 'denied' });
      if (!row) return Object.freeze({ status: 'missing' });
      const fields = capture(row, [
        'id',
        'originType',
        'originContext',
        'title',
      ]);
      if (fields.id !== sourceId.value) throw new Error('Wrong source.');
      const descriptor = SourceDescriptor.create({
        originType: fields.originType,
        originContext: fields.originContext,
        title: fields.title === null ? undefined : fields.title,
      } as CreateSourceDescriptor);
      return Object.freeze({
        status: 'found',
        source: Object.freeze({ sourceId, descriptor }),
      });
    } catch {
      return Object.freeze({ status: 'unavailable' });
    }
  }
}
