import { randomUUID } from 'node:crypto';
import type { ImportantChangeEvidence } from '../../identity/application/important-change-evidence';
import { AuthenticationService } from '../../identity/application/authentication';
import { IdentityUnitOfWork } from '../../identity/infrastructure/unit-of-work';

/**
 * AUD-01 append-only provider for Village creation and updates.
 * It deliberately has no independent DataSource, commit, or public read API.
 */
export class PostgresImportantChangeEvidence implements ImportantChangeEvidence {
  constructor(
    private readonly authentication: AuthenticationService,
    private readonly work: IdentityUnitOfWork,
  ) {}

  async append(
    input: Parameters<ImportantChangeEvidence['append']>[0],
  ): Promise<void> {
    try {
      const manager = this.work.manager(input.transaction);
      const actor = this.authentication.actor(input.actor);
      if (
        !actor ||
        (input.action !== 'VillageCreated' &&
          input.action !== 'VillageUpdated') ||
        input.target?.kind !== 'Village' ||
        typeof input.target.id !== 'string' ||
        input.target.id.trim().length === 0 ||
        typeof input.reason !== 'string' ||
        input.reason.trim().length === 0
      ) {
        throw new Error('Invalid required audit evidence.');
      }

      // FK checks run in this exact transaction; PostgreSQL supplies the time.
      await manager.query(
        'INSERT INTO change_audit_event (id, actor_id, action, village_id, reason) VALUES ($1, $2, $3, $4, $5)',
        [
          randomUUID(),
          actor.id,
          input.action,
          input.target.id,
          input.reason.trim(),
        ],
      );
    } catch {
      // A caller catching an append failure still cannot commit its content.
      try {
        this.work.deny(input.transaction);
      } catch {
        // The supplied context may already be closed or foreign.
      }
      throw new Error('Required audit evidence append failed.');
    }
  }
}
