import Joi from 'joi';
import {
  PopulationCount,
  PopulationReferencePeriod,
  PopulationReferencePeriodPrecision,
  PopulationReferencePeriodQualifier,
  PopulationValueKind,
} from '../../src/modules/population/domain';

const text = Joi.string().trim().min(1);
const key = Joi.string().pattern(/^[a-z0-9][a-z0-9-]*$/);
const url = Joi.string().uri({ scheme: 'https' });
const date = Joi.string().custom((value: string, helpers) => {
  try {
    PopulationReferencePeriod.known({
      value,
      precision: PopulationReferencePeriodPrecision.Day,
    });
    return value;
  } catch {
    return helpers.error('string.isoDate');
  }
});

const evidence = {
  source: key.required(),
  locator: text.required(),
};
const populationSourceKinds = {
  census: [PopulationValueKind.Observed, 'census-total'],
  estimate: [PopulationValueKind.Estimated],
  projection: [PopulationValueKind.Projected],
} as const;

const source = Joi.object({
  key: key.required(),
  title: text.required(),
  publisher: text.required(),
  url: url.required(),
  publicationDate: date,
  accessedOn: date.required(),
  kind: Joi.string()
    .valid(
      ...Object.keys(populationSourceKinds),
      'government',
      'gazetteer',
      'heritage',
      'research',
    )
    .required(),
  reuseStatus: Joi.string()
    .valid('documented-terms', 'review-required')
    .required(),
  reuseConditions: text.required(),
  termsUrl: url.when('reuseStatus', {
    is: 'documented-terms',
    then: Joi.required(),
  }),
});

const observation = Joi.object({
  ...evidence,
  count: Joi.string()
    .pattern(/^(0|[1-9][0-9]*)$/)
    .required(),
  period: text.required(),
  precision: Joi.string()
    .valid(...Object.values(PopulationReferencePeriodPrecision))
    .required(),
  kind: Joi.string()
    .valid(...Object.values(populationSourceKinds).flat())
    .required(),
  qualifier: Joi.string()
    .valid(PopulationReferencePeriodQualifier.MidYear)
    .when('precision', {
      is: PopulationReferencePeriodPrecision.Year,
      otherwise: Joi.forbidden(),
    }),
  methodNote: text.when('kind', {
    is: 'census-total',
    then: Joi.required(),
  }),
  coverage: Joi.string()
    .valid('total-locality', 'private-households', 'unspecified')
    .required(),
});

const locality = Joi.object({
  pcbsCode: Joi.string()
    .pattern(/^[0-9]{6}$/)
    .required(),
  identity: Joi.object({
    ...evidence,
    arabicName: text.required(),
    englishName: text.required(),
    governorate: text.required(),
  }).required(),
  points: Joi.array()
    .items(
      Joi.object({
        ...evidence,
        latitude: Joi.number().min(-90).max(90).required(),
        longitude: Joi.number().min(-180).max(180).required(),
        description: text.required(),
      }),
    )
    .required(),
  facts: Joi.array()
    .items(
      Joi.object({
        ...evidence,
        category: Joi.string()
          .valid(
            'alternate-name',
            'historical-name',
            'naming-origin',
            'local-authority',
            'geography',
            'nearby-locality',
            'elevation',
            'land-area',
            'history',
            'heritage',
            'culture',
            'agriculture',
            'economy',
            'community-service',
          )
          .required(),
        value: text.required(),
      }),
    )
    .required(),
  population: Joi.array().items(observation).required(),
});

const manifest = Joi.object({
  schemaVersion: Joi.number().valid(1).required(),
  sources: Joi.array()
    .items(source)
    .min(1)
    .unique('key')
    .unique('url')
    .required(),
  localities: Joi.array().items(locality).min(1).unique('pcbsCode').required(),
});

interface Evidence {
  source: string;
  locator: string;
}

interface Observation extends Evidence {
  count: string;
  kind: PopulationValueKind | 'census-total';
  precision: PopulationReferencePeriodPrecision;
  period: string;
  qualifier?: PopulationReferencePeriodQualifier;
  coverage: 'total-locality' | 'private-households' | 'unspecified';
}

interface Manifest {
  sources: {
    key: string;
    kind:
      | keyof typeof populationSourceKinds
      | 'government'
      | 'gazetteer'
      | 'heritage'
      | 'research';
    reuseStatus: 'documented-terms' | 'review-required';
  }[];
  localities: {
    pcbsCode: string;
    identity: Evidence;
    points: Evidence[];
    facts: (Evidence & { category: string; value: string })[];
    population: Observation[];
  }[];
}

export function validateStagedDataset(input: unknown) {
  const result = manifest.validate(input, { convert: false });
  if (result.error) {
    const path = result.error.details[0].path.join('.') || 'manifest';
    throw new Error(`Invalid staging structure at ${path}.`);
  }

  const dataset = result.value as Manifest;
  const sources = new Map(dataset.sources.map((entry) => [entry.key, entry]));
  const summary = {
    localities: dataset.localities.length,
    sources: sources.size,
    sourcesRequiringReuseReview: dataset.sources.filter(
      (entry) => entry.reuseStatus === 'review-required',
    ).length,
    points: 0,
    contextualFacts: 0,
    populationObservations: 0,
    conflictingPopulationGroups: 0,
  };

  for (const entry of dataset.localities) {
    const evidenceKeys = new Set<string>();
    const comparatorGroups = new Map<string, Set<string>>();

    function verifyEvidence(evidence: Evidence, ...subject: string[]) {
      const origin = sources.get(evidence.source);
      if (!origin) throw new Error('Unknown source reference.');
      const evidenceKey = JSON.stringify([
        evidence.source,
        evidence.locator,
        ...subject,
      ]);
      if (evidenceKeys.has(evidenceKey)) {
        throw new Error('Duplicate assertion at the same source locator.');
      }
      evidenceKeys.add(evidenceKey);
      return origin;
    }

    verifyEvidence(entry.identity, 'identity');
    for (const point of entry.points) {
      verifyEvidence(point, 'point');
    }
    for (const fact of entry.facts) {
      verifyEvidence(fact, 'fact', fact.category, fact.value);
    }
    for (const count of entry.population) {
      const meaning = [
        count.kind,
        count.period,
        count.precision,
        count.qualifier ?? '',
        count.coverage,
      ];
      const origin = verifyEvidence(count, 'population', ...meaning);
      const methods: readonly string[] | undefined =
        populationSourceKinds[
          origin.kind as keyof typeof populationSourceKinds
        ];
      if (!methods?.includes(count.kind)) {
        throw new Error('Population observation and source methods differ.');
      }
      const exactCount = PopulationCount.from(count.count).toString();
      PopulationReferencePeriod.known({
        value: count.period,
        precision: count.precision,
      });
      if (count.coverage !== 'unspecified') {
        const group = JSON.stringify(meaning);
        const values = comparatorGroups.get(group) ?? new Set<string>();
        values.add(exactCount);
        comparatorGroups.set(group, values);
      }
    }

    summary.points += entry.points.length;
    summary.contextualFacts += entry.facts.length;
    summary.populationObservations += entry.population.length;
    summary.conflictingPopulationGroups += [
      ...comparatorGroups.values(),
    ].filter((values) => values.size > 1).length;
  }

  return Object.freeze({ ...summary, status: 'staging-only' as const });
}
