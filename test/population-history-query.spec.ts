import { DataSource } from 'typeorm';
import { GetPopulationObservationHandler } from '../src/modules/population/application/query/get-population-observation.handler';
import { ListPopulationHistoryHandler } from '../src/modules/population/application/query/list-population-history.handler';
import {
  PopulationReferencePeriodPrecision,
  PopulationReferencePeriodQualifier,
  PopulationReferencePeriodState,
  PopulationValueKind,
} from '../src/modules/population/domain';
import { PopulationHistoryRow } from '../src/modules/population/infrastructure/persistence/query/population-history.mapper';
import { TypeOrmPopulationQueryRepository } from '../src/modules/population/infrastructure/persistence/query/typeorm-population-query.repository';

const villageId = "village::test/o'brien";
const observationId = "observation::test/o'brien";
const known = {
  observation_id: observationId,
  village_id: villageId,
  population_count: '99999999999999999999999999999999999999',
  period_state: 'known',
  period_value: '1945',
  period_precision: PopulationReferencePeriodPrecision.Year,
  source_state: 'unknown',
  definition: '  Students and residents  ',
  coverage: ' Village boundaries at reference date ',
  recorded_at: '2026-01-02T03:04:05.000006Z',
  source_reference: 'private source',
  citation_context: 'private citation',
  contextual_evidence: 'private context',
  audit: 'private audit',
  created_by: 'private principal',
} satisfies PopulationHistoryRow & Record<string, unknown>;

const unknown = {
  ...known,
  observation_id: 'another observation',
  population_count: '0',
  period_state: 'unknown',
  period_value: null,
  period_precision: null,
  source_state: 'traceable',
  definition: null,
  coverage: null,
};

function setup() {
  const query = jest.fn<Promise<PopulationHistoryRow[]>, [string, string[]]>();
  const repository = new TypeOrmPopulationQueryRepository({
    query: query as DataSource['query'],
  });
  return {
    query,
    list: new ListPopulationHistoryHandler(repository),
    get: new GetPopulationObservationHandler(repository),
  };
}

describe('internal Population history queries', () => {
  it('rejects invalid identifiers before querying', async () => {
    const { list, get, query } = setup();
    await expect(list.execute('  ')).resolves.toEqual({
      status: 'invalid-village-id',
    });
    await expect(get.execute('', observationId)).resolves.toEqual({
      status: 'invalid-village-id',
    });
    await expect(get.execute(villageId, '\t')).resolves.toEqual({
      status: 'invalid-observation-id',
    });
    await expect(list.execute(`${villageId}\0suffix`)).resolves.toEqual({
      status: 'invalid-village-id',
    });
    await expect(
      get.execute(`${villageId}\0suffix`, observationId),
    ).resolves.toEqual({
      status: 'invalid-village-id',
    });
    await expect(
      get.execute(villageId, `${observationId}\0suffix`),
    ).resolves.toEqual({
      status: 'invalid-observation-id',
    });
    expect(query).not.toHaveBeenCalled();
  });

  it('distinguishes a missing Village from one with empty history', async () => {
    const { list, query } = setup();
    query.mockResolvedValueOnce([]);
    query.mockResolvedValueOnce([
      {
        ...unknown,
        observation_id: null,
        population_count: null,
        period_state: null,
        source_state: null,
        recorded_at: null,
      },
    ]);
    await expect(list.execute(villageId)).resolves.toEqual({
      status: 'village-not-found',
    });
    const empty = await list.execute(villageId);
    expect(empty).toEqual({ status: 'found', observations: [] });
    expect(
      empty.status === 'found' && Object.isFrozen(empty.observations),
    ).toBe(true);
    expect(query).toHaveBeenCalledTimes(2);
    expect(query).toHaveBeenLastCalledWith(
      expect.stringContaining('WHERE v.id = $1'),
      [villageId],
    );
  });

  it('uses the exact current-head tuple for list and detail and fails closed on a missing revision', async () => {
    const { list, get, query } = setup();
    const missingRevision = { ...known, population_count: null };
    query.mockResolvedValueOnce([known, missingRevision]);
    query.mockResolvedValueOnce([missingRevision]);

    await expect(list.execute(villageId)).resolves.toEqual({
      status: 'repository-failure',
    });
    await expect(get.execute(villageId, observationId)).resolves.toEqual({
      status: 'repository-failure',
    });
    for (const [sql] of query.mock.calls) {
      expect(sql).toContain(
        'population_revision_head h ON h.observation_id = p.id',
      );
      expect(sql).toContain(
        '(r.observation_id, r.revision_number) = (h.observation_id, h.revision_number)',
      );
      expect(sql).toContain('r.population_count::text');
    }
  });

  it('returns independent conflicting and incomplete histories in repository order', async () => {
    const { list, query } = setup();
    query.mockResolvedValue([
      { ...known, observation_id: 'a', population_count: '6' },
      known,
      unknown,
    ]);

    const result = await list.execute(villageId);
    expect(result.status).toBe('found');
    if (result.status !== 'found')
      throw new Error('Expected Population history.');

    expect(result.observations).toEqual([
      {
        observationId: 'a',
        villageId,
        populationCount: '6',
        referencePeriod: {
          state: PopulationReferencePeriodState.Known,
          value: '1945',
          precision: PopulationReferencePeriodPrecision.Year,
        },
        definition: known.definition,
        coverage: known.coverage,
        incompletenessReasons: ['unknown-source'],
        recordedAt: known.recorded_at,
      },
      {
        observationId,
        villageId,
        populationCount: known.population_count,
        referencePeriod: {
          state: PopulationReferencePeriodState.Known,
          value: '1945',
          precision: PopulationReferencePeriodPrecision.Year,
        },
        definition: known.definition,
        coverage: known.coverage,
        incompletenessReasons: ['unknown-source'],
        recordedAt: known.recorded_at,
      },
      {
        observationId: unknown.observation_id,
        villageId,
        populationCount: '0',
        referencePeriod: { state: PopulationReferencePeriodState.Unknown },
        incompletenessReasons: ['unknown-reference-period'],
        recordedAt: known.recorded_at,
      },
    ]);
    const [first] = result.observations;
    for (const value of [
      result,
      result.observations,
      first,
      first.referencePeriod,
      first.incompletenessReasons,
    ]) {
      expect(Object.isFrozen(value)).toBe(true);
    }
    expect(query).toHaveBeenCalledTimes(1);
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('ORDER BY r.recorded_at ASC, p.id ASC'),
      [villageId],
    );
  });

  it('preserves projected value kind and mid-year qualifier when present', async () => {
    const { list, query } = setup();
    query.mockResolvedValueOnce([
      {
        ...known,
        population_value_kind: PopulationValueKind.Projected,
        period_qualifier: PopulationReferencePeriodQualifier.MidYear,
      },
    ]);

    const result = await list.execute(villageId);
    expect(result).toMatchObject({
      status: 'found',
      observations: [
        {
          populationValueKind: PopulationValueKind.Projected,
          referencePeriod: {
            state: PopulationReferencePeriodState.Known,
            value: '1945',
            precision: PopulationReferencePeriodPrecision.Year,
          },
          referencePeriodQualifier: PopulationReferencePeriodQualifier.MidYear,
        },
      ],
    });
  });

  it('binds both IDs for detail and omits source and citation columns', async () => {
    const { get, query } = setup();
    query.mockResolvedValueOnce([{ ...known, source_state: 'traceable' }]);
    query.mockResolvedValueOnce([]);
    const result = await get.execute(villageId, observationId);
    expect(result).toEqual({
      status: 'found',
      observation: {
        observationId,
        villageId,
        populationCount: known.population_count,
        referencePeriod: { state: 'known', value: '1945', precision: 'year' },
        definition: known.definition,
        coverage: known.coverage,
        incompletenessReasons: [],
        recordedAt: known.recorded_at,
      },
    });
    expect(Object.isFrozen(result)).toBe(true);
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('WHERE p.village_id = $1 AND p.id = $2'),
      [villageId, observationId],
    );
    const [sql] = query.mock.calls[0];
    for (const excluded of [
      'source_reference',
      'citation_context',
      'contextual_evidence',
      'created_by',
      villageId,
      observationId,
    ]) {
      expect(sql).not.toContain(excluded);
    }
    await expect(get.execute('other Village', observationId)).resolves.toEqual({
      status: 'observation-not-found',
    });
  });

  it('returns a typed failure without leaking repository errors', async () => {
    const { get, list, query } = setup();
    query.mockRejectedValue(new Error('confidential SQL/driver error'));
    await expect(get.execute(villageId, observationId)).resolves.toEqual({
      status: 'repository-failure',
    });
    await expect(list.execute(villageId)).resolves.toEqual({
      status: 'repository-failure',
    });
  });

  it.each([
    { observation_id: ' ' },
    { village_id: '' },
    { population_count: '-1' },
    { population_count: '1.2' },
    { period_value: '1945-01' },
    { population_value_kind: 'unverified' },
    { period_qualifier: 'quarter-start' },
    {
      period_value: '1945-01',
      period_precision: PopulationReferencePeriodPrecision.Month,
      period_qualifier: PopulationReferencePeriodQualifier.MidYear,
    },
    {
      period_state: 'unknown',
      period_value: null,
      period_precision: null,
      period_qualifier: PopulationReferencePeriodQualifier.MidYear,
    },
    { period_state: 'unknown', period_value: null, period_precision: null },
    { ...unknown, period_value: '1945' },
    { source_state: 'unrecognized' },
    { definition: '  ' },
    { coverage: '\t' },
    { recorded_at: '2026-02-30T03:04:05.000006Z' },
  ] satisfies Partial<PopulationHistoryRow>[])(
    'rejects invalid stored fields: %j',
    async (changes) => {
      const { list, query } = setup();
      query.mockResolvedValue([known, { ...known, ...changes }]);
      await expect(list.execute(villageId)).resolves.toEqual({
        status: 'repository-failure',
      });
    },
  );
});
