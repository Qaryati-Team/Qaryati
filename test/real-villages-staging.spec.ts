import { validateStagedDataset } from '../tools/real-villages/validate';

const citation = {
  source: 'fictional-census',
  locator: 'Table 1, row 000001',
};
const observation = {
  ...citation,
  count: '9007199254740993',
  period: '2020',
  precision: 'year',
  kind: 'census-total',
  methodNote: 'Fictional final total includes a coverage adjustment.',
  coverage: 'total-locality',
};
const source = {
  key: citation.source,
  title: 'Synthetic census',
  publisher: 'Fictional statistics office',
  url: 'https://example.test/census',
  kind: 'census',
  accessedOn: '2026-12-06',
  reuseStatus: 'review-required',
  reuseConditions: 'Fictional source for a staging test.',
};
const locality = {
  pcbsCode: '000001',
  identity: {
    ...citation,
    arabicName: 'قرية تجريبية',
    englishName: 'Fictional Village',
    governorate: 'Fictional Governorate',
  },
  points: [
    {
      ...citation,
      latitude: 10,
      longitude: 20,
      description: 'Fictional point',
    },
  ],
  facts: [
    { ...citation, category: 'heritage', value: 'Fictional heritage site' },
  ],
  population: [observation],
};

function fixture() {
  return structuredClone({
    schemaVersion: 1,
    sources: [source],
    localities: [locality],
  });
}

describe('REAL-DATA-01 offline validation', () => {
  it('returns stable counts on repeat without changing the evidence', () => {
    const input = fixture();
    const expected = {
      status: 'staging-only',
      localities: 1,
      sources: 1,
      sourcesRequiringReuseReview: 1,
      points: 1,
      contextualFacts: 1,
      populationObservations: 1,
      conflictingPopulationGroups: 0,
    };
    expect(validateStagedDataset(input)).toEqual(expected);
    expect(validateStagedDataset(input)).toEqual(expected);
    expect(input).toEqual(fixture());
  });

  it('rejects duplicate locality or source keys and duplicate evidence assertions', () => {
    const duplicateLocality = fixture();
    duplicateLocality.localities.push(locality);
    expect(() => validateStagedDataset(duplicateLocality)).toThrow(
      'localities',
    );
    const duplicateSource = fixture();
    duplicateSource.sources.push(source);
    expect(() => validateStagedDataset(duplicateSource)).toThrow('sources');
    duplicateSource.sources[1] = { ...source, key: 'same-url' };
    expect(() => validateStagedDataset(duplicateSource)).toThrow('sources');
    const duplicateAssertion = fixture();
    duplicateAssertion.localities[0].population.push({
      ...observation,
      count: '400',
    });
    expect(() => validateStagedDataset(duplicateAssertion)).toThrow(
      'Duplicate assertion',
    );
  });

  it('requires publisher, reference and recorded conditions for every source', () => {
    const input = fixture();
    input.sources[0].publisher = '';
    expect(() => validateStagedDataset(input)).toThrow('publisher');
    input.sources[0].publisher = source.publisher;
    input.localities[0].population[0].locator = '';
    expect(() => validateStagedDataset(input)).toThrow('locator');
    input.localities[0].population[0].locator = citation.locator;
    input.sources[0].reuseStatus = 'documented-terms';
    expect(() => validateStagedDataset(input)).toThrow('termsUrl');
    input.sources[0].reuseStatus = 'review-required';
    input.localities[0].population[0].source = 'missing-reference';
    expect(() => validateStagedDataset(input)).toThrow('Unknown source');
  });

  it.each([
    { count: 100 },
    { count: '1.5' },
    { count: '01' },
    { count: '-1' },
    { period: '2021-02-29', precision: 'day' },
    { qualifier: 'mid-year', period: '2020-07-01', precision: 'day' },
    { kind: 'census-total', methodNote: '' },
    { kind: 'projected' },
    { kind: 'estimated' },
  ])('rejects malformed or unsupported population evidence %o', (changes) => {
    const input = fixture();
    Object.assign(input.localities[0].population[0], changes);
    expect(() => validateStagedDataset(input)).toThrow();
  });

  it('keeps independently cited conflicts and separates periods, coverages and methods', () => {
    const input = fixture();
    input.sources.push(
      { ...source, key: 'second-census', url: 'https://example.test/second' },
      {
        ...source,
        key: 'separate-estimate',
        kind: 'estimate',
        url: 'https://example.test/estimate',
      },
      {
        ...source,
        key: 'separate-projection',
        kind: 'projection',
        url: 'https://example.test/projection',
      },
    );
    input.localities[0].population.push(
      { ...observation, source: 'second-census', count: '9007199254740992' },
      { ...observation, coverage: 'private-households', count: '30' },
      { ...observation, period: '2010', count: '40' },
      {
        ...observation,
        source: 'separate-projection',
        kind: 'projected',
        count: '50',
      },
      {
        ...observation,
        source: 'separate-estimate',
        kind: 'estimated',
        count: '60',
      },
    );
    expect(validateStagedDataset(input)).toMatchObject({
      populationObservations: 6,
      conflictingPopulationGroups: 1,
    });
  });

  it('requires sources for contextual facts and bounded representative points', () => {
    const input = fixture();
    input.localities[0].points[0].latitude = 100;
    expect(() => validateStagedDataset(input)).toThrow('latitude');
    input.localities[0].points[0].latitude = 10;
    input.localities[0].facts[0].source = 'unknown-source';
    expect(() => validateStagedDataset(input)).toThrow('Unknown source');
  });

  it('allows incomplete research and rejects runtime authority fields', () => {
    const input = fixture();
    input.localities[0].population = [];
    input.localities[0].points = [];
    input.localities[0].facts = [];
    expect(validateStagedDataset(input)).toMatchObject({
      populationObservations: 0,
      points: 0,
      contextualFacts: 0,
    });
    expect(() =>
      validateStagedDataset({ ...input, allowImport: true, accessGrant: 'R' }),
    ).toThrow('allowImport');
    input.sources[0].reuseStatus = 'approved';
    expect(() => validateStagedDataset(input)).toThrow('reuseStatus');
  });
});
