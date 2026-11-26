import type { EntityManager } from 'typeorm';
import type {
  TransactionContext,
  TrustedPrincipal,
} from '../../../../common/application/security-context';
import { AuthenticationService } from '../../../identity/application/authentication';
import { IdentityUnitOfWork } from '../../../identity/infrastructure/unit-of-work';
import { KnowledgeClaimId } from '../../../knowledge/domain';
import { VillageId } from '../../../village/domain';

/**
 * Structurally matches the unmerged Controlled Retirement application ports.
 * No import from PR #96 or activation before those contracts are accepted.
 */
export interface LockedKnowledgeRetirementTarget {
  readonly claimId: KnowledgeClaimId;
  readonly villageId: VillageId;
  readonly meaningRevision: number;
  readonly lifecycle: 'active' | 'retired';
}

export type KnowledgeRetirementLoad =
  | Readonly<{
      status: 'current';
      target: LockedKnowledgeRetirementTarget;
    }>
  | Readonly<{ status: 'missing' | 'unavailable' }>;

/**
 * Selection must come from an accepted authoritative current-meaning contract.
 * Stored revision numbers may be supplied out of order; MAX is not authority.
 * No production provider is registered by this isolated infrastructure slice.
 */
export interface RetirementCurrentMeaningDecisionProvider {
  resolveLocked(
    villageId: VillageId,
    claimId: KnowledgeClaimId,
    transaction: TransactionContext,
  ): Promise<
    | Readonly<{ status: 'current'; meaningRevision: number }>
    | Readonly<{ status: 'unavailable' }>
  >;
}

export class RetirementPersistenceError extends Error {
  constructor() {
    super('Protected Knowledge retirement persistence unavailable.');
    this.name = 'RetirementPersistenceError';
  }
}

/**
 * Infrastructure only. The caller MUST first enforce exact trusted T_C
 * authorization and mandatory same-transaction typed D11 retirement Audit.
 * Never directly expose as a controller, command, or public read service.
 */
export class PostgresRetirementStore {
  constructor(
    private readonly auth: AuthenticationService,
    private readonly work: IdentityUnitOfWork,
    private readonly currentMeaning?: RetirementCurrentMeaningDecisionProvider,
  ) {}

  private manager(tx: TransactionContext): EntityManager {
    const manager = this.work.manager(tx);
    if (
      !manager.queryRunner?.isTransactionActive ||
      manager.queryRunner.isReleased
    ) {
      throw new RetirementPersistenceError();
    }
    return manager;
  }

  async loadLocked(
    villageId: VillageId,
    claimId: KnowledgeClaimId,
    tx: TransactionContext,
  ): Promise<KnowledgeRetirementLoad> {
    try {
      if (
        !VillageId.isFactoryCreated(villageId) ||
        !KnowledgeClaimId.isFactoryCreated(claimId)
      ) {
        throw new RetirementPersistenceError();
      }
      const manager = this.manager(tx);
      // Acquire the claim lock in a standalone statement. A competing writer
      // may commit while this SELECT waits; PostgreSQL READ COMMITTED does not
      // guarantee that a subquery in the same locking statement sees that
      // later commit. Read lifecycle only in a fresh statement AFTER locking.
      const rows: { id: string }[] = await manager.query(
        `SELECT c.id
           FROM knowledge_claim c
           JOIN knowledge_claim_village v ON v.claim_id = c.id
          WHERE c.id = $1 AND v.village_id = $2
          FOR UPDATE OF c`,
        [claimId.value, villageId.value],
      );
      if (!rows.length) return Object.freeze({ status: 'missing' });
      if (rows.length !== 1 || rows[0].id !== claimId.value) {
        throw new RetirementPersistenceError();
      }
      const state: { retired: boolean }[] = await manager.query(
        `SELECT EXISTS (
           SELECT 1 FROM knowledge_retirement WHERE claim_id = $1
         ) AS retired`,
        [claimId.value],
      );
      if (state.length !== 1 || typeof state[0].retired !== 'boolean') {
        throw new RetirementPersistenceError();
      }
      if (!this.currentMeaning) {
        throw new RetirementPersistenceError();
      }
      const selected = await this.currentMeaning.resolveLocked(
        villageId,
        claimId,
        tx,
      );
      if (
        !selected ||
        selected.status !== 'current' ||
        !Number.isSafeInteger(selected.meaningRevision) ||
        selected.meaningRevision < 1
      ) {
        throw new RetirementPersistenceError();
      }
      const revisions: { meaning_revision: string }[] = await manager.query(
        `SELECT r.meaning_revision FROM knowledge_revision r
           JOIN knowledge_claim_village v ON v.claim_id = r.claim_id
          WHERE r.claim_id = $1 AND v.village_id = $2
            AND r.meaning_revision = $3`,
        [claimId.value, villageId.value, selected.meaningRevision],
      );
      if (
        revisions.length !== 1 ||
        revisions[0].meaning_revision !== String(selected.meaningRevision)
      ) {
        throw new RetirementPersistenceError();
      }
      return Object.freeze({
        status: 'current' as const,
        target: Object.freeze({
          claimId,
          villageId,
          meaningRevision: selected.meaningRevision,
          lifecycle: state[0].retired
            ? ('retired' as const)
            : ('active' as const),
        }),
      });
    } catch {
      try {
        this.work.deny(tx);
      } catch {
        // A foreign or closed context cannot commit through this writer.
      }
      throw new RetirementPersistenceError();
    }
  }

  async markRetired(
    target: LockedKnowledgeRetirementTarget,
    reason: string,
    principal: TrustedPrincipal,
    tx: TransactionContext,
  ): Promise<void> {
    try {
      if (
        !target ||
        !KnowledgeClaimId.isFactoryCreated(target.claimId) ||
        !VillageId.isFactoryCreated(target.villageId) ||
        !Number.isSafeInteger(target.meaningRevision) ||
        target.meaningRevision < 1 ||
        target.lifecycle !== 'active' ||
        typeof reason !== 'string' ||
        !reason.trim()
      ) {
        throw new RetirementPersistenceError();
      }
      const actor = this.auth.actor(principal);
      if (!actor || actor.kind !== 'human') {
        throw new RetirementPersistenceError();
      }
      const manager = this.manager(tx);
      // Reuse the claim row lock; current-state and revision check are
      // performed inside the SAME transaction immediately before the insert.
      const read = await this.loadLocked(target.villageId, target.claimId, tx);
      if (
        read.status !== 'current' ||
        read.target.lifecycle !== 'active' ||
        read.target.meaningRevision !== target.meaningRevision
      ) {
        throw new RetirementPersistenceError();
      }
      await manager.query(
        `INSERT INTO knowledge_retirement
           (claim_id, village_id, meaning_revision, retired_by, reason)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          target.claimId.value,
          target.villageId.value,
          target.meaningRevision,
          actor.id,
          reason.trim(),
        ],
      );
    } catch {
      try {
        this.work.deny(tx);
      } catch {
        // A closed/foreign unit cannot commit any staged retirement.
      }
      throw new RetirementPersistenceError();
    }
  }
}
