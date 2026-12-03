import type { TransactionContext } from '../../../../common/application/security-context';
import type { IdentityUnitOfWork } from '../../../identity/infrastructure/unit-of-work';
import type {
  CorrectionParticipation,
  PopulationCorrectionBinding,
  PopulationCorrectionStage,
} from '../../application/population-correction.ports';
import { comparePopulationObservationSemantics } from '../../domain/population-equivalence';
import { claimPopulationCorrectionStage } from '../population-correction-host';
import type { PopulationObservationRow } from './population-observation.entities';
import { PopulationObservationMapper } from './population-observation.mapper';

type Failure =
  'denied' | 'stale' | 'unchanged' | 'indeterminate' | 'unavailable';
export class PopulationSuccessorError extends Error {
  constructor(readonly outcome: Failure) {
    super(`Population successor: ${outcome}.`);
  }
}

/**
 * Population-only write stage for an existing owning correction transaction.
 * The host must require exact-revision Citation and both D11 participants before
 * committing. The returned revision number identifies a staged row.
 */
export class TypeOrmPopulationSuccessorRepository implements PopulationCorrectionStage {
  constructor(private readonly work: IdentityUnitOfWork) {}

  async stage(
    handle: CorrectionParticipation,
    expected: PopulationCorrectionBinding,
    transaction: TransactionContext,
  ): Promise<number> {
    if (
      !(await claimPopulationCorrectionStage(
        handle,
        transaction,
        expected,
        this.work,
      ))
    )
      throw new PopulationSuccessorError('denied');

    try {
      const manager = this.work.manager(transaction);
      const {
        candidate,
        expectedPredecessor: expectedRevision,
        plannedSuccessor: revision,
      } = expected;
      const { id, villageId } = candidate;

      const [observation] = await manager.query<{ id: string }[]>(
        'SELECT id FROM population_observation WHERE id = $1 AND village_id = $2 FOR UPDATE',
        [id.value, villageId.value],
      );
      if (!observation) throw new PopulationSuccessorError('denied');
      const [head] = await manager.query<{ revision_number: number }[]>(
        'SELECT revision_number FROM population_revision_head WHERE observation_id = $1 FOR UPDATE',
        [id.value],
      );
      if (!head) throw new PopulationSuccessorError('unavailable');
      if (head.revision_number !== expectedRevision)
        throw new PopulationSuccessorError('stale');

      const [current] = await manager.query<PopulationObservationRow[]>(
        `
        SELECT observation_id AS id, village_id AS "villageId", population_count::text AS "populationCount",
          reference_period_state AS "referencePeriodState", reference_period_value AS "referencePeriodValue",
          reference_period_precision AS "referencePeriodPrecision", source_state AS "sourceState",
          source_reference AS "sourceReference", citation_context AS "citationContext",
          contextual_evidence AS "contextualEvidence", definition, coverage
        FROM population_revision WHERE observation_id = $1 AND revision_number = $2
      `,
        [id.value, expectedRevision],
      );
      if (!current || current.villageId !== villageId.value)
        throw new PopulationSuccessorError('unavailable');
      const comparison = comparePopulationObservationSemantics(
        candidate,
        PopulationObservationMapper.toDomain(current),
      );
      if (comparison.kind === 'equivalent')
        throw new PopulationSuccessorError('unchanged');
      if (comparison.kind === 'indeterminate')
        throw new PopulationSuccessorError('indeterminate');

      const row = PopulationObservationMapper.toRow(candidate);
      await manager.query(
        `
        INSERT INTO population_revision (
          observation_id, revision_number, village_id, population_count, reference_period_state,
          reference_period_value, reference_period_precision, source_state, source_reference,
          citation_context, contextual_evidence, definition, coverage, recorded_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,clock_timestamp())
      `,
        [
          row.id,
          revision,
          row.villageId,
          row.populationCount,
          row.referencePeriodState,
          row.referencePeriodValue,
          row.referencePeriodPrecision,
          row.sourceState,
          row.sourceReference,
          row.citationContext,
          row.contextualEvidence,
          row.definition,
          row.coverage,
        ],
      );
      const [advanced] = await manager.query<[unknown[], number]>(
        `
        UPDATE population_revision_head SET revision_number = $3
        WHERE observation_id = $1 AND revision_number = $2
        RETURNING revision_number
      `,
        [id.value, expectedRevision, revision],
      );
      if (advanced.length !== 1) throw new PopulationSuccessorError('stale');
      this.work.registerAuthorization(transaction, async () => {
        const [final] = await manager.query<{ revision_number: number }[]>(
          'SELECT revision_number FROM population_revision_head WHERE observation_id = $1',
          [id.value],
        );
        if (final?.revision_number !== revision)
          throw new PopulationSuccessorError('stale');
      });
      return revision;
    } catch (error) {
      this.work.deny(transaction);
      throw error;
    }
  }
}
