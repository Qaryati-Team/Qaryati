import { QueryRunner } from 'typeorm';
import {
  PopulationAdmissionOutcome,
  PopulationContextEvidenceAssessment,
  PopulationCount,
  PopulationCoverage,
  PopulationDefinition,
  PopulationObservation,
  PopulationObservationId,
  PopulationReferencePeriod,
  PopulationReferencePeriodPrecision,
  PopulationSourceContext,
} from '../src/modules/population/domain';
import {
  PopulationObservationMapper,
  PopulationInitialRevision1800000000000,
  PopulationObservationPersistence1794780000000,
  PopulationObservationRow,
  PopulationPersistenceMappingError,
  TypeOrmPopulationObservationRepository,
} from '../src/modules/population/infrastructure/persistence';
import { VillageId } from '../src/modules/village/domain';

const observation = (
  overrides: Partial<Parameters<typeof PopulationObservation.admit>[0]> = {},
): PopulationObservation => {
  const decision = PopulationObservation.admit({
    id: PopulationObservationId.from('population::persistence/1'),
    villageId: VillageId.from('village::persistence/alpha'),
    count: PopulationCount.from('900719925474099312345678901234567890'),
    referencePeriod: PopulationReferencePeriod.known({
      value: '2000-07-01',
      precision: PopulationReferencePeriodPrecision.Day,
    }),
    source: PopulationSourceContext.traceable({
      sourceReference: 'source::synthetic/census',
      citationContext: 'Table 3, row 12',
    }),
    contextualEvidence: PopulationContextEvidenceAssessment.Sufficient,
    definition: PopulationDefinition.from(' usual-resident '),
    coverage: PopulationCoverage.from('entire village boundary'),
    ...overrides,
  });
  if (decision.outcome === PopulationAdmissionOutcome.Rejected) {
    throw new Error('Unexpected rejection.');
  }
  return decision.observation;
};

async function recordSql(
  run: (queryRunner: QueryRunner) => Promise<void>,
  isTransactionActive = true,
): Promise<string[]> {
  const statements: string[] = [];
  const queryRunner = {
    isTransactionActive,
    query: async (sql: string) => {
      statements.push(sql.replace(/\s+/g, ' ').trim());
    },
  } as unknown as QueryRunner;
  await run(queryRunner);
  return statements;
}

describe('Population observation persistence mapping', () => {
  it('round-trips exact count, precision, source, evidence, definition and coverage', () => {
    const row = PopulationObservationMapper.toRow(observation());

    expect(row).toEqual({
      id: 'population::persistence/1',
      villageId: 'village::persistence/alpha',
      populationCount: '900719925474099312345678901234567890',
      referencePeriodState: 'known',
      referencePeriodValue: '2000-07-01',
      referencePeriodPrecision: 'day',
      sourceState: 'traceable',
      sourceReference: 'source::synthetic/census',
      citationContext: 'Table 3, row 12',
      contextualEvidence: 'sufficient',
      definition: ' usual-resident ',
      coverage: 'entire village boundary',
    });
    const restored = PopulationObservationMapper.toDomain(row);
    expect(PopulationObservation.isFactoryCreated(restored)).toBe(true);
    expect(PopulationObservationMapper.toRow(restored)).toEqual(row);
  });

  it('round-trips unknown source, unknown period, zero and absent definition/coverage', () => {
    const sourceRow = PopulationObservationMapper.toRow(
      observation({
        source: PopulationSourceContext.unknown(),
        definition: undefined,
        coverage: undefined,
        count: PopulationCount.from(0),
      }),
    );
    const periodRow = PopulationObservationMapper.toRow(
      observation({ referencePeriod: PopulationReferencePeriod.unknown() }),
    );

    expect(sourceRow).toMatchObject({
      populationCount: '0',
      sourceState: 'unknown',
      sourceReference: null,
      citationContext: null,
      definition: null,
      coverage: null,
    });
    expect(periodRow).toMatchObject({
      referencePeriodState: 'unknown',
      referencePeriodValue: null,
      referencePeriodPrecision: null,
    });
    const restored = PopulationObservationMapper.toDomain(sourceRow);
    expect(restored.definition).toBeUndefined();
    expect(restored.coverage).toBeUndefined();
    expect(PopulationObservationMapper.toRow(restored)).toEqual(sourceRow);
    expect(
      PopulationObservationMapper.toRow(
        PopulationObservationMapper.toDomain(periodRow),
      ),
    ).toEqual(periodRow);
  });

  const valid = (): PopulationObservationRow =>
    PopulationObservationMapper.toRow(observation());

  it.each<[string, Partial<PopulationObservationRow>]>([
    ['negative count', { populationCount: '-1' }],
    ['fractional count', { populationCount: '1.5' }],
    [
      'unknown period with a value',
      { referencePeriodState: 'unknown', referencePeriodPrecision: null },
    ],
    ['unsupported precision', { referencePeriodPrecision: 'decade' }],
    ['traceable source without citation', { citationContext: null }],
    [
      'unknown source with a reference',
      { sourceState: 'unknown', citationContext: null },
    ],
    ['unsupported evidence', { contextualEvidence: 'self-asserted' }],
    ['blank definition', { definition: ' ' }],
    [
      'D08-violating row',
      {
        referencePeriodState: 'unknown',
        referencePeriodValue: null,
        referencePeriodPrecision: null,
        sourceState: 'unknown',
        sourceReference: null,
        citationContext: null,
      },
    ],
  ])('rejects a persisted row with %s', (_label, overrides) => {
    expect(() =>
      PopulationObservationMapper.toDomain({ ...valid(), ...overrides }),
    ).toThrow(PopulationPersistenceMappingError);
  });

  it('rejects forged observations on write', () => {
    expect(() =>
      PopulationObservationMapper.toRow(
        Object.freeze(
          Object.create(PopulationObservation.prototype),
        ) as PopulationObservation,
      ),
    ).toThrow(PopulationPersistenceMappingError);
  });

  it('exposes only insert and scoped lookup on the repository', () => {
    expect(
      Object.getOwnPropertyNames(
        TypeOrmPopulationObservationRepository.prototype,
      ).sort(),
    ).toEqual(['constructor', 'findInVillage', 'insert']);
  });
});

describe('initial Population revision migration', () => {
  it.each(['up', 'down'] as const)(
    'refuses to %s outside a transaction',
    async (direction) => {
      await expect(
        recordSql(
          (runner) =>
            new PopulationInitialRevision1800000000000()[direction](runner),
          false,
        ),
      ).rejects.toThrow('requires a migration transaction');
    },
  );
});

describe('PopulationObservationPersistence1794780000000 SQL contract', () => {
  it.each(['up', 'down'] as const)(
    'refuses to %s outside a migration transaction before issuing SQL',
    async (direction) => {
      await expect(
        recordSql(
          (runner) =>
            new PopulationObservationPersistence1794780000000()[direction](
              runner,
            ),
          false,
        ),
      ).rejects.toThrow('must run inside a migration transaction');
    },
  );

  it('creates an append-only table with a restrictive Village FK and no Village/period uniqueness', async () => {
    const [table, index, ...rest] = await recordSql((runner) =>
      new PopulationObservationPersistence1794780000000().up(runner),
    );

    expect(table).toContain(
      'CONSTRAINT fk_population_observation_village FOREIGN KEY (village_id) REFERENCES village(id) ON DELETE RESTRICT ON UPDATE RESTRICT',
    );
    expect(table).toContain('population_count numeric NOT NULL');
    expect(table).toContain('scale(population_count) = 0');
    expect(table).toContain('CONSTRAINT ck_population_observation_d08');
    expect(table).not.toMatch(/UNIQUE|CASCADE/);
    expect(index).toBe(
      'CREATE INDEX population_observation_village_idx ON population_observation (village_id)',
    );
    expect(rest.join(' ')).toContain(
      'BEFORE UPDATE OR DELETE ON population_observation',
    );
    expect(rest.join(' ')).toContain(
      'BEFORE TRUNCATE ON population_observation',
    );
  });

  it('validates day precision with calendar arithmetic, not permissive date parsing', async () => {
    const [table] = await recordSql((runner) =>
      new PopulationObservationPersistence1794780000000().up(runner),
    );
    const period = table.slice(
      table.indexOf('CONSTRAINT ck_population_observation_period'),
      table.indexOf('CONSTRAINT ck_population_observation_source'),
    );

    expect(period).toContain(
      "WHEN reference_period_value ~ '^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$' THEN substr(reference_period_value, 9, 2)::int <=",
    );
    expect(period).toContain(
      'WHEN substr(reference_period_value, 1, 4)::int % 400 = 0 OR (substr(reference_period_value, 1, 4)::int % 4 = 0 AND substr(reference_period_value, 1, 4)::int % 100 <> 0) THEN 29 ELSE 28',
    );
    expect(period).toContain(
      'WHEN 4 THEN 30 WHEN 6 THEN 30 WHEN 9 THEN 30 WHEN 11 THEN 30 ELSE 31',
    );
    expect(period).toContain('ELSE false END');
    expect(period).not.toMatch(/::date|to_date|make_date|to_timestamp/);
    // Year and month precision keep their exact shapes.
    expect(period).toContain(
      "reference_period_precision = 'year' AND reference_period_value ~ '^[0-9]{4}$'",
    );
    expect(period).toContain(
      "reference_period_precision = 'month' AND reference_period_value ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'",
    );
  });

  it('guards known periods and traceable sources with explicit IS NOT NULL checks', async () => {
    const [table] = await recordSql((runner) =>
      new PopulationObservationPersistence1794780000000().up(runner),
    );
    const between = (start: string, end: string) =>
      table.slice(table.indexOf(start), table.indexOf(end));
    const period = between(
      'CONSTRAINT ck_population_observation_period',
      'CONSTRAINT ck_population_observation_source',
    );
    const source = between(
      'CONSTRAINT ck_population_observation_source',
      'CONSTRAINT ck_population_observation_evidence',
    );

    // POP02-R01B: a NULL precision or value can no longer make the CHECK NULL.
    expect(period).toMatch(
      /reference_period_state = 'known' \/\*.*?\*\/ AND reference_period_precision IS NOT NULL AND reference_period_value IS NOT NULL AND \(/,
    );
    expect(period).toContain(
      "reference_period_state = 'unknown' AND reference_period_value IS NULL AND reference_period_precision IS NULL",
    );
    // POP02-R04: a NULL reference or citation can no longer make the CHECK NULL.
    expect(source).toMatch(
      /source_state = 'traceable' \/\*.*?\*\/ AND source_reference IS NOT NULL AND citation_context IS NOT NULL AND source_reference ~ '\[\^\[:space:\]\]' AND citation_context ~ '\[\^\[:space:\]\]'/,
    );
    expect(source).toContain(
      "source_state = 'unknown' AND source_reference IS NULL AND citation_context IS NULL",
    );
  });

  it('refuses to reverse while observations exist, before dropping anything', async () => {
    const statements = await recordSql((runner) =>
      new PopulationObservationPersistence1794780000000().down(runner),
    );

    expect(statements[0]).toBe(
      'LOCK TABLE population_observation IN ACCESS EXCLUSIVE MODE',
    );
    expect(statements[1]).toContain(
      'IF EXISTS (SELECT 1 FROM population_observation)',
    );
    expect(statements.slice(2)).toEqual([
      'DROP TABLE population_observation',
      'DROP FUNCTION reject_population_observation_mutation()',
    ]);
  });
});
