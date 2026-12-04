import type { EntityManager } from 'typeorm';
import type { TransactionContext } from '../../../common/application/security-context';
import type { AuthenticationService } from '../../identity/application/authentication';
import type { PolicyDecision } from '../../identity/application/policy';
import type { IdentityUnitOfWork } from '../../identity/infrastructure/unit-of-work';
import type {
  CorrectionParticipation,
  PopulationCorrectionBinding,
  PopulationCorrectionPreparation,
  PopulationCorrectionSourceUse,
} from '../../population/application/population-correction.ports';
import { PopulationObservation } from '../../population/domain';
import { recognizePopulationCorrection } from '../../population/infrastructure/population-correction-host';
import type {
  PopulationCorrectionCitationWriter,
  PopulationCorrectionSourceUseAuthority,
  StagedPopulationCorrectionCitation,
} from '../application/population-correction-citation.ports';
import { SourceId } from '../domain';
import { citationPolicyRequest } from './citation-identity-policy';

async function readHead(manager: EntityManager, observationId: string) {
  const [row]: {
    version: string | null;
    events: string;
    beyondHead: boolean;
  }[] = await manager.query(
    `SELECT h.evidence_version::text AS version,
       (SELECT count(*)::text FROM population_citation_event e
        WHERE e.observation_id = target.id) AS events,
       EXISTS (SELECT 1 FROM population_citation_event e
        WHERE e.observation_id = target.id
        AND e.evidence_version > h.evidence_version) AS "beyondHead"
     FROM (VALUES ($1::text)) AS target(id)
     LEFT JOIN population_citation_head h ON h.observation_id = target.id`,
    [observationId],
  );
  const version = Number(row.version ?? '0');
  if (
    !Number.isSafeInteger(version) ||
    version < 0 ||
    row.events !== String(version) ||
    row.beyondHead
  )
    throw new Error('Population Citation stream is inconsistent.');
  return { version, exists: row.version !== null };
}

/** Unregistered. Source-use and Attribution are separate decisions. */
export class PreparePopulationCorrectionSourceUse implements PopulationCorrectionSourceUse {
  constructor(
    private readonly work: IdentityUnitOfWork,
    private readonly authentication: AuthenticationService,
    private readonly policy: PolicyDecision,
    private readonly authority: PopulationCorrectionSourceUseAuthority,
  ) {}

  async prepare(
    request: PopulationCorrectionPreparation,
    tx: TransactionContext,
  ) {
    let manager: EntityManager | undefined;
    try {
      manager = this.work.manager(tx);
      const originalManager = manager;
      const runner = manager.queryRunner;
      const authority = this.authority;
      const actor = this.authentication.actor(request.principal);
      if (
        !runner?.isTransactionActive ||
        runner.isReleased ||
        !Object.isFrozen(request) ||
        request.purpose !== 'population-correction-citation' ||
        actor?.kind !== 'human' ||
        actor.id !== request.actorId ||
        !SourceId.isFactoryCreated(request.sourceId) ||
        !PopulationObservation.isFactoryCreated(request.candidate) ||
        !authority
      )
        throw new Error('Correction Source-use denied.');

      const { id, villageId } = request.candidate;
      const policyRequest = citationPolicyRequest({
        kind: 'population-observation',
        observationId: id,
        villageId,
      });
      if (
        (
          await this.policy.evaluate(policyRequest, {
            principal: request.principal,
            transaction: tx,
          })
        ).effect !== 'allow'
      )
        throw new Error('Correction Source Attribution denied.');

      const { version } = await readHead(manager, id.value);
      if (version === Number.MAX_SAFE_INTEGER)
        throw new Error('Correction Citation evidence version unavailable.');
      const sourceUseBinding = Object.freeze({
        request,
        expectedEvidenceVersion: version,
      });
      const allowed = await authority.evaluate(sourceUseBinding, tx);
      if (
        !allowed ||
        allowed.binding !== sourceUseBinding ||
        !allowed.decision ||
        typeof allowed.decision !== 'object' ||
        Array.isArray(allowed.decision) ||
        !Number.isSafeInteger(allowed.expiresAt)
      )
        throw new Error('Correction Source-use denied.');

      const { decision, expiresAt } = allowed;
      const unexpired = async () => {
        const [clock]: { now: Date }[] = await originalManager.query(
          'SELECT clock_timestamp() AS now',
        );
        return clock?.now instanceof Date && clock.now.getTime() < expiresAt;
      };
      const sources: { id: string }[] = await manager.query(
        'SELECT id FROM information_source WHERE id = $1',
        [request.sourceId.value],
      );
      if (sources[0]?.id !== request.sourceId.value)
        throw new Error('Correction Source-use denied.');
      if (!(await unexpired()))
        throw new Error('Correction Source-use expired.');

      return Object.freeze({
        request,
        expectedEvidenceVersion: sourceUseBinding.expectedEvidenceVersion,
        recheck: async () => {
          try {
            const current = this.work.manager(tx);
            if (
              current === originalManager &&
              current.queryRunner === runner &&
              runner.isTransactionActive &&
              !runner.isReleased &&
              this.authentication.actor(request.principal)?.id ===
                request.actorId &&
              (await authority.recheck(decision, sourceUseBinding, tx)) ===
                true &&
              (await unexpired())
            )
              return true;
          } catch {
            // Failed original-decision checks are mandatory denials.
          }
          this.work.deny(tx);
          return false;
        },
      });
    } catch {
      if (manager) this.work.deny(tx);
      return undefined;
    }
  }
}

type PersistedEvent = Omit<
  StagedPopulationCorrectionCitation,
  'evidenceVersion'
> & {
  reason: string;
  evidenceVersion: string;
};

/** Must run after the host locks the observation and stages its successor. */
export class PostgresPopulationCorrectionCitation implements PopulationCorrectionCitationWriter {
  constructor(private readonly work: IdentityUnitOfWork) {}

  async append(
    handle: CorrectionParticipation,
    expected: PopulationCorrectionBinding,
    tx: TransactionContext,
  ): Promise<StagedPopulationCorrectionCitation> {
    const binding = await recognizePopulationCorrection(
      handle,
      tx,
      expected,
      this.work,
    );
    if (!binding) throw new Error('Correction Citation participation denied.');

    try {
      const manager = this.work.manager(tx);
      const observationId = binding.candidate.id.value;
      const watermark = binding.expectedEvidenceVersion;
      const initial = await readHead(manager, observationId);
      if (initial.version !== watermark)
        throw new Error('Correction Citation evidence version changed.');
      if (!initial.exists) {
        // The owning observation lock serializes both correction and the native
        // Citation append path. A conflicting insert is a mandatory failure.
        await manager.query(
          'INSERT INTO population_citation_head(observation_id, evidence_version) VALUES ($1, 0)',
          [observationId],
        );
      }

      const [locked]: { version: string }[] = await manager.query(
        `SELECT evidence_version::text AS version FROM population_citation_head
         WHERE observation_id = $1 FOR UPDATE`,
        [observationId],
      );
      if (locked?.version !== String(watermark))
        throw new Error('Correction Citation evidence version changed.');
      const evidenceVersion = watermark + 1;
      const [, advanced]: [unknown[], number] = await manager.query(
        `UPDATE population_citation_head SET evidence_version = $2
         WHERE observation_id = $1 AND evidence_version = $3`,
        [observationId, evidenceVersion, watermark],
      );
      if (advanced !== 1)
        throw new Error('Correction Citation head did not advance.');

      const [event]: PersistedEvent[] = await manager.query(
        `WITH inserted AS (
           INSERT INTO population_citation_event
           (event_id, observation_id, revision_number, source_id, actor_id, evidence_version, reason)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING event_id, observation_id, revision_number, source_id, actor_id,
             evidence_version, reason, recorded_at
         )
         SELECT e.event_id AS "eventId", e.observation_id AS "observationId",
           o.village_id AS "villageId", e.revision_number AS "revisionNumber",
           e.source_id AS "sourceId", e.actor_id AS "actorId",
           e.evidence_version::text AS "evidenceVersion", e.reason,
           to_char(e.recorded_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "recordedAt"
         FROM inserted e
         JOIN population_observation o ON o.id = e.observation_id`,
        [
          binding.eventId,
          observationId,
          binding.plannedSuccessor,
          binding.sourceId.value,
          binding.actorId,
          evidenceVersion,
          binding.reason,
        ],
      );
      if (
        event?.eventId !== binding.eventId ||
        event.observationId !== observationId ||
        event.villageId !== binding.candidate.villageId.value ||
        event.revisionNumber !== binding.plannedSuccessor ||
        event.sourceId !== binding.sourceId.value ||
        event.actorId !== binding.actorId ||
        event.evidenceVersion !== String(evidenceVersion) ||
        event.reason !== binding.reason ||
        typeof event.recordedAt !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/.test(event.recordedAt)
      )
        throw new Error('Correction Citation persisted event mismatch.');
      return Object.freeze({
        eventId: event.eventId,
        observationId: event.observationId,
        villageId: event.villageId,
        revisionNumber: event.revisionNumber,
        sourceId: event.sourceId,
        actorId: event.actorId,
        evidenceVersion,
        recordedAt: event.recordedAt,
      });
    } catch (error) {
      this.work.deny(tx);
      throw error;
    }
  }
}
