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
import type {
  CorrectionParticipation,
  PopulationCorrectionBinding,
  PopulationCorrectionEffects,
} from '../../population/application/population-correction.ports';
import { recognizePopulationCorrection } from '../../population/infrastructure/population-correction-host';
import type {
  PopulationCorrectionCitationWriter,
  StagedPopulationCorrectionCitation,
} from '../../sources/application/population-correction-citation.ports';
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
    private readonly initialCourseworkClientId?: string,
  ) {}

  /** Called by an authenticated, explicitly authorized composition BEFORE Citation append. */
  bindCitationActor(tx: TransactionContext, principal: TrustedPrincipal): void {
    try {
      const actor = this.initialActor(principal);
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
      const actor = this.initialActor(input.actor);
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

  /** Compose the three mandatory effects in the host's existing unit of work. */
  correctionEffects(
    citation: PopulationCorrectionCitationWriter,
  ): PopulationCorrectionEffects {
    return {
      append: async (handle, binding, tx) => {
        const receipt = await citation.append(handle, binding, tx);
        await this.appendCorrection(handle, binding, tx, receipt);
      },
    };
  }

  async appendCorrection(
    handle: CorrectionParticipation,
    expected: PopulationCorrectionBinding,
    tx: TransactionContext,
    receipt: StagedPopulationCorrectionCitation,
  ): Promise<void> {
    const binding = await recognizePopulationCorrection(
      handle,
      tx,
      expected,
      this.work,
    );
    if (!binding)
      throw new Error('Population correction Audit participation denied.');

    try {
      const manager = this.activeManager(tx);
      const actor = this.human(binding.principal);
      const reason = this.reason(binding.reason);
      const observationId = binding.candidate.id.value;
      const villageId = binding.candidate.villageId.value;
      const revision = binding.plannedSuccessor;
      const sourceId = binding.sourceId.value;
      const evidenceVersion = binding.expectedEvidenceVersion + 1;
      if (
        actor !== binding.actorId ||
        reason !== binding.reason ||
        !Number.isSafeInteger(evidenceVersion) ||
        evidenceVersion < 1 ||
        revision <= 1 ||
        revision - 1 !== binding.expectedPredecessor ||
        receipt?.eventId !== binding.eventId ||
        receipt.observationId !== observationId ||
        receipt.villageId !== villageId ||
        receipt.revisionNumber !== revision ||
        receipt.sourceId !== sourceId ||
        receipt.actorId !== actor ||
        receipt.evidenceVersion !== evidenceVersion
      )
        throw new Error('Unmatched correction receipt');

      const rows: { recorded_at: string }[] = await manager.query(
        `SELECT to_char(e.recorded_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS recorded_at
           FROM population_citation_event e
           JOIN population_revision r
             ON (r.observation_id, r.revision_number) = (e.observation_id, e.revision_number)
           JOIN population_observation o ON o.id = r.observation_id AND o.village_id = r.village_id
           JOIN population_revision_head rh
             ON (rh.observation_id, rh.revision_number) = (r.observation_id, r.revision_number)
           JOIN population_citation_head ch
             ON ch.observation_id = e.observation_id AND ch.evidence_version = e.evidence_version
          WHERE e.event_id = $1 AND e.observation_id = $2 AND o.village_id = $3
            AND e.revision_number = $4 AND r.predecessor_number = $5
            AND e.source_id = $6 AND e.actor_id = $7 AND e.evidence_version = $8
            AND e.reason = $9
            AND e.xmin = pg_current_xact_id()::xid AND ch.xmin = pg_current_xact_id()::xid
            AND r.xmin = pg_current_xact_id()::xid AND rh.xmin = pg_current_xact_id()::xid`,
        [
          binding.eventId,
          observationId,
          villageId,
          revision,
          binding.expectedPredecessor,
          sourceId,
          actor,
          evidenceVersion,
          reason,
        ],
      );
      if (rows.length !== 1 || rows[0].recorded_at !== receipt.recordedAt)
        throw new Error('Unmatched persisted correction evidence');

      await manager.query(
        `INSERT INTO population_d11_audit_event
           (id, action, observation_id, revision_number, citation_event_id, source_id, actor_id, reason)
         VALUES
           ($1, 'PopulationCitationEvidenceAppended', $3, $4, $5, $6, $7, $8),
           ($2, 'PopulationRevisionCorrected', $3, $4, $5, $6, $7, $8)`,
        [
          randomUUID(),
          randomUUID(),
          observationId,
          revision,
          binding.eventId,
          sourceId,
          actor,
          reason,
        ],
      );
    } catch {
      this.poison(tx);
      throw new Error('Required Population correction Audit failed.');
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

  private initialActor(principal: TrustedPrincipal): string {
    const actor = this.auth.actor(principal);
    return actor?.kind === 'client' &&
      actor.id === this.initialCourseworkClientId
      ? actor.id
      : this.human(principal);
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
