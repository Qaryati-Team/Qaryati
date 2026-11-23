import { DataSource, EntityManager } from 'typeorm';
import type { TransactionContext } from '../../../common/application/security-context';
import {
  AuthenticatedIdentity,
  SessionIdentity,
  SessionStore,
} from '../application/authentication';
import { AuthorityState } from '../application/policy';
import { EffectiveAuthority } from '../domain/authorization';
import { Principal } from '../domain/principal';
import { AuthorityEntity, PrincipalEntity, SessionEntity } from './entities';
import { IdentityUnitOfWork } from './unit-of-work';

// All IAM mutation adapters must take the exclusive lock. Policy holds its shared
// counterpart until physical commit, serializing revocation versus authorized work.
export const IAM_SHARED_LOCK = 'SELECT pg_advisory_xact_lock_shared(72619, 26)';
export const IAM_EXCLUSIVE_LOCK = 'SELECT pg_advisory_xact_lock(72619, 26)';
export class IdentityStore implements SessionStore, AuthorityState {
  constructor(
    private readonly source: DataSource,
    private readonly work: IdentityUnitOfWork,
  ) {}
  private async active(
    digest: string,
    manager: EntityManager,
    at?: number,
  ): Promise<SessionIdentity | undefined> {
    const row = await manager
      .getRepository(SessionEntity)
      .createQueryBuilder('s')
      .innerJoin(PrincipalEntity, 'p', 'p.id = s.principalId')
      .select('s.id', 'sessionId')
      .addSelect('p.id', 'principalId')
      .addSelect('p.kind', 'kind')
      .where('s.digest = :digest', { digest })
      .andWhere('s.revokedAt IS NULL')
      .andWhere(
        at === undefined
          ? 's.expiresAt > clock_timestamp()'
          : 's.expiresAt > to_timestamp(:at / 1000.0)',
        { at },
      )
      .andWhere('p.disabled = false')
      .getRawOne<SessionIdentity>();
    if (row) Principal.from(row.principalId, row.kind, false);
    return row;
  }
  findActive(digest: string): Promise<SessionIdentity | undefined> {
    return this.active(digest, this.source.manager);
  }
  async insertSession(input: {
    id: string;
    principalId: string;
    digest: string;
    expiresAt: Date;
  }): Promise<void> {
    await this.source.transaction('READ COMMITTED', async (manager) => {
      await manager.query(IAM_EXCLUSIVE_LOCK);
      const principal = await manager
        .getRepository(PrincipalEntity)
        .findOneBy({ id: input.principalId, disabled: false });
      if (!principal || input.expiresAt.getTime() <= Date.now())
        throw new Error('Session cannot be created.');
      await manager
        .getRepository(SessionEntity)
        .insert({ ...input, revokedAt: null });
    });
  }
  private async mutate(
    work: (manager: EntityManager) => Promise<unknown>,
  ): Promise<void> {
    await this.source.transaction('READ COMMITTED', async (manager) => {
      await manager.query(IAM_EXCLUSIVE_LOCK);
      await work(manager);
    });
  }
  revokeSession(id: string): Promise<void> {
    return this.mutate((m) =>
      m
        .getRepository(SessionEntity)
        .update({ id }, { revokedAt: () => 'clock_timestamp()' }),
    );
  }
  disablePrincipal(id: string): Promise<void> {
    return this.mutate((m) =>
      m.getRepository(PrincipalEntity).update({ id }, { disabled: true }),
    );
  }
  revokeAuthority(id: string): Promise<void> {
    return this.mutate((m) =>
      m.getRepository(AuthorityEntity).update({ id }, { revoked: true }),
    );
  }
  async lock(transaction: TransactionContext): Promise<void> {
    await this.work.manager(transaction).query(IAM_SHARED_LOCK);
  }
  async now(transaction: TransactionContext): Promise<number> {
    const rows: { now: Date }[] = await this.work
      .manager(transaction)
      .query('SELECT clock_timestamp() AS now');
    return rows[0].now.getTime();
  }
  async activeIdentity(
    identity: AuthenticatedIdentity,
    transaction: TransactionContext,
    at: number,
  ): Promise<boolean> {
    const row = await this.active(
      identity.digest,
      this.work.manager(transaction),
      at,
    );
    return (
      row?.sessionId === identity.sessionId &&
      row.principalId === identity.principalId &&
      row.kind === identity.kind
    );
  }
  async authorities(
    principalId: string,
    transaction: TransactionContext,
  ): Promise<readonly EffectiveAuthority[]> {
    const rows = await this.work
      .manager(transaction)
      .getRepository(AuthorityEntity)
      .findBy({ principalId });
    return rows.map((row) => ({
      ...row,
      validFrom: row.validFrom.getTime(),
      expiresAt: row.expiresAt.getTime(),
      approval: row.approval ?? undefined,
    }));
  }
  async materialEditors(): Promise<undefined> {
    return undefined;
  }
}
