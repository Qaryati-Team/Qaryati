import { AuthenticationService } from '../application/authentication';
import {
  ImportantChangeEvidence,
  VillageChangeAction,
} from '../application/important-change-evidence';
import { IdentityUnitOfWork } from './unit-of-work';
import type {
  VillageAudit,
  VillageCreatedAuditInput,
} from '../../village/application/create-village.ports';
import type { VillageUpdateAudit } from '../../village/application/update-village';

/** No persistence, clock, independent commit or best-effort fallback lives here. */
export class VillageAuditBridge implements VillageAudit, VillageUpdateAudit {
  constructor(
    private readonly authentication: AuthenticationService,
    private readonly work: IdentityUnitOfWork,
    private readonly evidence?: ImportantChangeEvidence,
  ) {}

  appendVillageCreated(input: VillageCreatedAuditInput): Promise<void> {
    return this.append('VillageCreated', input);
  }

  appendVillageUpdated(input: VillageCreatedAuditInput): Promise<void> {
    return this.append('VillageUpdated', input);
  }

  private async append(
    action: VillageChangeAction,
    input: VillageCreatedAuditInput,
  ): Promise<void> {
    // Reject foreign/closed handles before calling any external collaborator.
    this.work.manager(input.transaction);
    try {
      if (
        !this.evidence ||
        !this.authentication.actor(input.actor) ||
        !input.reason?.trim()
      )
        throw new Error('Required audit dependency unavailable.');
      await this.evidence.append(
        Object.freeze({
          action,
          target: Object.freeze({ kind: 'Village', id: input.target.id.value }),
          actor: input.actor,
          reason: input.reason,
          transaction: input.transaction,
        }),
      );
    } catch {
      // Even an application consumer that catches the append error must not commit.
      this.work.deny(input.transaction);
      throw new Error('Required audit append failed.');
    }
  }
}
