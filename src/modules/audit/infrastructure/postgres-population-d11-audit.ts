import { randomUUID } from 'node:crypto';
import type {
  TransactionContext,
  TrustedPrincipal,
} from '../../../common/application/security-context';
import { AuthenticationService } from '../../identity/application/authentication';
import { IdentityUnitOfWork } from '../../identity/infrastructure/unit-of-work';
import {
  PopulationObservation,
  PopulationObservationId,
} from '../../population/domain';
import type {
  PopulationObservationAdmittedAuditInput,
  PopulationObservationAudit,
} from '../../population/application/admit-population-observation.ports';
import type {
  AuthenticatedCitationPersistenceAudit,
  CitationStorageEvent,
  KnowledgeCitationTarget,
  PopulationCitationTarget,
} from '../../sources/application/citation-persistence.ports';
import { SourceId } from '../../sources/domain';
import { VillageId } from '../../village/domain';

/**
 * Member 4-owned, opt-in D11 provider. The Citation consumer port carries
 * only an actorId, so a trusted authenticated actor must first be bound in
 * the same owning transaction; caller-supplied event actor IDs are NEVER proof.
 * No runtime registration, independent connection or implicit privileges.
 */
export class PostgresPopulationD11Audit
  implements PopulationObservationAudit, AuthenticatedCitationPersistenceAudit
{
  private readonly actors = new WeakMap<TransactionContext, string>();

  constructor(
    private readonly auth: AuthenticationService,
    private readonly work: IdentityUnitOfWork,
  ) {}

  /** Called by an authenticated, explicitly authorized composition BEFORE Citation append. */
  bindCitationActor(tx: TransactionContext, principal: TrustedPrincipal): void {
    try {
      const actor = this.human(principal);
      this.activeManager(tx);
      const prior = this.actors.get(tx);
      if (prior && prior !== actor) throw new Error('Actor binding mismatch');
      this.actors.set(tx, actor);
    } catch {
      this.poison(tx);
      throw new Error('Required Population D11 actor binding failed.');
    }
  }

  async appendObservationAdmitted(
    input: PopulationObservationAdmittedAuditInput,
  ): Promise<void> {
    const tx = input.transaction;
    try {
      const manager = this.activeManager(tx);
      if (
        !PopulationObservation.isFactoryCreated(input.target) ||
        !PopulationObservationId.isFactoryCreated(input.target.id) ||
        !VillageId.isFactoryCreated(input.target.villageId)
      )
        throw new Error('Invalid observation target');
      const actor = this.human(input.actor);
      const reason = this.reason(input.reason);
      // Admission and Citation must retain one authenticated principal even
      // when the host calls their binding/append ports in either order.
      const prior = this.actors.get(tx);
      if (prior && prior !== actor) throw new Error('Actor binding mismatch');
      this.actors.set(tx, actor);
      const rows: { id: string }[] = await manager.query(
        'SELECT id FROM population_observation WHERE id=$1 AND village_id=$2',
        [input.target.id.value, input.target.villageId.value],
      );
      if (rows.length !== 1) throw new Error('Unmatched observation/Village');
      await manager.query(
        `INSERT INTO population_d11_audit_event
          (id,action,observation_id,actor_id,reason)
         VALUES ($1,'PopulationObservationAdmitted',$2,$3,$4)`,
        [randomUUID(), input.target.id.value, actor, reason],
      );
    } catch {
      this.poison(tx);
      throw new Error('Required Population admission Audit failed.');
    }
  }

  async appendPopulation(
    target: PopulationCitationTarget,
    event: CitationStorageEvent,
    tx: TransactionContext,
  ): Promise<void> {
    try {
      const manager = this.activeManager(tx);
      const actor = this.actors.get(tx);
      if (
        !actor ||
        target?.kind !== 'population' ||
        !PopulationObservationId.isFactoryCreated(target.observationId) ||
        !VillageId.isFactoryCreated(target.villageId) ||
        typeof event?.eventId !== 'string' ||
        !event.eventId.trim() ||
        !SourceId.isFactoryCreated(event.sourceId) ||
        event.actorId !== actor
      )
        throw new Error('Untrusted citation provenance');
      const reason = this.reason(event.reason);
      const rows: { event_id: string }[] = await manager.query(
        `SELECT e.event_id
           FROM population_citation_event e
           JOIN population_observation o ON o.id=e.observation_id
          WHERE e.event_id=$1 AND e.observation_id=$2 AND o.village_id=$3
            AND e.actor_id=$4 AND e.source_id=$5`,
        [
          event.eventId,
          target.observationId.value,
          target.villageId.value,
          actor,
          event.sourceId.value,
        ],
      );
      if (rows.length !== 1)
        throw new Error('Unmatched Citation/Village/actor/Source');
      await manager.query(
        `INSERT INTO population_d11_audit_event
          (id,action,citation_event_id,actor_id,reason)
         VALUES ($1,'PopulationCitationEvidenceAppended',$2,$3,$4)`,
        [randomUUID(), event.eventId, actor, reason],
      );
    } catch {
      this.poison(tx);
      throw new Error('Required Population Citation Audit failed.');
    }
  }

  /** Unsupported Knowledge actions must not silently reuse Population Audit. */
  async appendKnowledge(
    _target: KnowledgeCitationTarget,
    _event: CitationStorageEvent,
    tx: TransactionContext,
  ): Promise<void> {
    this.poison(tx);
    throw new Error(
      'Knowledge Citation D11 requires its own reviewed provider.',
    );
  }

  private activeManager(tx: TransactionContext) {
    const manager = this.work.manager(tx);
    if (
      !manager.queryRunner?.isTransactionActive ||
      manager.queryRunner.isReleased
    )
      throw new Error('Audit transaction inactive');
    return manager;
  }

  private human(principal: TrustedPrincipal): string {
    const actor = this.auth.actor(principal);
    if (!actor || actor.kind !== 'human')
      throw new Error('Trusted human required');
    return actor.id;
  }

  private reason(value: unknown): string {
    if (typeof value !== 'string' || !value.trim())
      throw new Error('Nonblank reason required');
    return value.trim();
  }

  private poison(tx: TransactionContext): void {
    try {
      this.work.deny(tx);
    } catch {
      // Closed/foreign handles cannot commit through this unit.
    }
  }
}
