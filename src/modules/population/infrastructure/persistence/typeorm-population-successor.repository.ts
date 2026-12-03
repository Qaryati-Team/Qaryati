import type {
  TransactionContext,
  TrustedPrincipal,
} from '../../../../common/application/security-context';
import type { PolicyDecision } from '../../../identity/application/policy';
import type { IdentityUnitOfWork } from '../../../identity/infrastructure/unit-of-work';
import { citationPolicyRequest } from '../../../sources/infrastructure/citation-identity-policy';
import { PopulationObservation } from '../../domain';
import { comparePopulationObservationSemantics } from '../../domain/population-equivalence';
import { PolicyPopulationAuthorization } from '../population-policy.adapter';
import type { PopulationObservationRow } from './population-observation.entities';
import { PopulationObservationMapper } from './population-observation.mapper';

type Failure =
  | 'denied'
  | 'invalid'
  | 'stale'
  | 'unchanged'
  | 'indeterminate'
  | 'unavailable';
const MAX_REVISION = 2147483647;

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
export class TypeOrmPopulationSuccessorRepository {
  private readonly populationPolicy: PolicyPopulationAuthorization;

  constructor(
    private readonly work: IdentityUnitOfWork,
    private readonly policy: PolicyDecision,
  ) {
    this.populationPolicy = new PolicyPopulationAuthorization(policy);
  }

  async stage(
    candidate: PopulationObservation,
    expectedRevision: number,
    principal: TrustedPrincipal,
    transaction: TransactionContext,
  ): Promise<number> {
    const manager = this.work.manager(transaction);
    try {
      if (
        !PopulationObservation.isFactoryCreated(candidate) ||
        !Number.isInteger(expectedRevision) ||
        expectedRevision < 1 ||
        expectedRevision >= MAX_REVISION
      )
        throw new PopulationSuccessorError('invalid');

      // Both original IAM decisions acquire the shared IAM lock before target reads.
      const { id, villageId } = candidate;
      const population = await this.populationPolicy.authorizeForCommit(
        {
          operation: 'Add / Correct Population',
          permission: 'W',
          informationType: 'Population Information',
          scope: { kind: 'village', villageId: villageId.value },
        },
        principal,
        transaction,
      );
      if (
        population.effect !== 'allow' ||
        (
          await this.policy.evaluate(
            citationPolicyRequest({
              kind: 'population-observation',
              villageId,
              observationId: id,
            }),
            { principal, transaction },
          )
        ).effect !== 'allow'
      )
        throw new PopulationSuccessorError('denied');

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

      const revision = expectedRevision + 1;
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
