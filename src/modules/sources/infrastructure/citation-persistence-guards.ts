import type { EntityManager, QueryRunner, DataSource } from 'typeorm';
import type { TransactionContext } from '../../../common/application/security-context';
import { AuthenticationService } from '../../identity/application/authentication';
import { IdentityUnitOfWork } from '../../identity/infrastructure/unit-of-work';
import type { CitationPersistenceGuards } from '../application/citation-persistence.ports';
import { CitationIdentityPolicy } from './citation-identity-policy';

/** PROPOSED integration participation contract, not authority or an Audit provider.
 * Each trusted participant must return the manager it ACTUALLY uses, not echo an
 * expected manager supplied by its caller. Arbitrary dishonest adapters cannot be
 * authenticated by structural typing; actual adapter wiring needs review/tests.
 */
export interface KnowledgeCreationParticipant {
  manager(transaction: TransactionContext): EntityManager;
}

/** No separate transaction. Pins manager, runner, DataSource, PostgreSQL backend
 * and physical transaction ID. Also probes caught SQL failures on current main;
 * does NOT implement or claim PR #86's final authorization/constraint phase.
 */
export class KnowledgeCreationParticipation {
  private readonly units = new WeakMap<
    TransactionContext,
    {
      manager: EntityManager;
      runner: QueryRunner;
      connection: DataSource;
      backend: number;
      transaction: string;
    }
  >();
  constructor(
    private readonly work: IdentityUnitOfWork,
    private readonly participants: readonly KnowledgeCreationParticipant[],
  ) {}
  async verify(tx: TransactionContext): Promise<boolean> {
    try {
      const manager = this.work.manager(tx);
      const runner = manager.queryRunner;
      if (
        !runner ||
        runner.isReleased ||
        !runner.isTransactionActive ||
        runner.manager !== manager ||
        runner.connection !== manager.connection ||
        !this.participants.length ||
        this.participants.some((p) => p.manager(tx) !== manager)
      )
        throw new Error('Participation');
      const rows: { backend: number; transaction: string }[] =
        await manager.query(
          'SELECT pg_backend_pid() AS backend, txid_current()::text AS transaction',
        );
      const row = rows[0];
      if (
        rows.length !== 1 ||
        !Number.isSafeInteger(row?.backend) ||
        row.backend <= 0 ||
        typeof row.transaction !== 'string' ||
        !/^\d+$/.test(row.transaction)
      )
        throw new Error('Participation');
      const previous = this.units.get(tx);
      if (
        previous &&
        (previous.manager !== manager ||
          previous.runner !== runner ||
          previous.connection !== manager.connection ||
          previous.backend !== row.backend ||
          previous.transaction !== row.transaction)
      )
        throw new Error('Participation');
      if (!previous) {
        this.units.set(tx, {
          manager,
          runner,
          connection: manager.connection,
          ...row,
        });
        this.work.register(tx, async () => {
          if (!(await this.verify(tx)))
            throw new Error('Knowledge creation unavailable.');
        });
      }
      return true;
    } catch {
      try {
        this.work.deny(tx);
      } catch {
        /* inactive/foreign unit */
      }
      return false;
    }
  }
}

/** Bridges merged #89 policy/source-use enforcement to merged #88 persistence.
 * PROPOSED scope mapping only. Supports Knowledge creation composition only.
 * Existing PolicyDecision and source-use adapters register their pure rechecks;
 * recheck here never registers another authorization evaluation.
 */
export class KnowledgeCitationPersistenceGuards implements CitationPersistenceGuards {
  constructor(
    private readonly authentication: AuthenticationService,
    private readonly policy: CitationIdentityPolicy,
    private readonly work: IdentityUnitOfWork,
    private readonly participation: KnowledgeCreationParticipation,
  ) {}
  authorize: CitationPersistenceGuards['authorize'] = async (
    target,
    source,
    principal,
    tx,
  ) => {
    try {
      if (target.kind !== 'knowledge') throw new Error('Unsupported');
      if (
        !(await this.policy.mayCite(
          source,
          {
            kind: 'knowledge-claim',
            claimId: target.claimId,
            villageId: target.villageId,
          },
          principal,
          tx,
        ))
      )
        throw new Error('Denied');
      if (!(await this.participation.verify(tx)))
        throw new Error('Participation');
      const actor = this.authentication.actor(principal);
      if (!actor) throw new Error('Denied');
      return Object.freeze({ actorId: actor.id });
    } catch {
      try {
        this.work.deny(tx);
      } catch {
        /* inactive/foreign unit */
      }
      return undefined;
    }
  };
  recheck(tx: TransactionContext): Promise<boolean> {
    return this.participation.verify(tx);
  }
  participates(tx: TransactionContext): Promise<boolean> {
    return this.participation.verify(tx);
  }
}
