import {
  AdministrativeAffiliation,
  GeographicProximity,
  IdentityContextKind,
  Village,
  VillageGeography,
  VillageId,
  VillageIdentityContext,
  VillageName,
  VillageNameRole,
} from '../modules/village/domain';
import {
  PopulationContextEvidenceAssessment,
  PopulationCount,
  PopulationObservation,
  PopulationObservationId,
  PopulationReferencePeriod,
  PopulationReferencePeriodPrecision,
  PopulationSourceContext,
} from '../modules/population/domain';
import {
  KnowledgeClaimId,
  KnowledgeRevision,
  KnowledgeStatement,
} from '../modules/knowledge/domain';
import {
  Citation,
  SourceDescriptor,
  SourceId,
  SourceOriginType,
} from '../modules/sources/domain';

/** Explicitly fictional, unregistered input data; constructing it does not admit or persist claims. */
export function createMember3FictionalDataset() {
  const villages = ['Willow Hollow', 'Amber Ridge', 'Silver Vale'].map(
    (name, index) =>
      Village.admit({
        id: VillageId.from(`fictional:village/${index + 1}`),
        names: [
          VillageName.create({
            text: name,
            roles: [VillageNameRole.CurrentCommon],
          }),
        ],
        identityContext: VillageIdentityContext.resolved([
          {
            kind: IdentityContextKind.GeographicContext,
            description: `Fictional district ${index + 1}`,
          },
        ]),
        geography: VillageGeography.create({
          administrativeAffiliation: AdministrativeAffiliation.unknown(),
          proximity: GeographicProximity.unknown(),
        }),
      }),
  );
  const sources = [
    'Fictional village chronicle',
    'Fictional oral account',
    'Fictional community register',
  ].map((title, index) =>
    Object.freeze({
      id: SourceId.from(`fictional:source/${index + 1}`),
      descriptor: SourceDescriptor.create({
        originType:
          index === 1
            ? SourceOriginType.OralTestimony
            : SourceOriginType.Archive,
        originContext: 'Fictional coursework fixture, not a real source',
        title,
      }),
    }),
  );
  const population = [
    { village: 0, id: 'a', year: '2000', count: '120', source: 0 },
    { village: 0, id: 'b', year: '2010', count: '145', source: 2 },
    { village: 0, id: 'c', year: '2010', count: '151', source: 1 },
    { village: 1, id: 'd', year: '2020', count: '80', source: undefined },
    { village: 2, id: 'e', year: '2021', count: '95', source: 2 },
  ].map((p) => {
    const result = PopulationObservation.admit({
      id: PopulationObservationId.from(`fictional:population/${p.id}`),
      villageId: villages[p.village].id,
      count: PopulationCount.from(p.count),
      referencePeriod: PopulationReferencePeriod.known({
        value: p.year,
        precision: PopulationReferencePeriodPrecision.Year,
      }),
      source:
        p.source === undefined
          ? PopulationSourceContext.unknown()
          : PopulationSourceContext.traceable({
              sourceReference: sources[p.source].id.value,
              citationContext: 'Fictional community account',
            }),
      contextualEvidence: PopulationContextEvidenceAssessment.Insufficient,
    });
    if (!('observation' in result))
      throw new Error('Invalid fictional population fixture');
    return Object.freeze({
      observation: result.observation,
      sourceId: p.source === undefined ? undefined : sources[p.source].id,
      citation:
        p.source === undefined
          ? undefined
          : Citation.create({
              sourceId: sources[p.source].id,
              target: {
                kind: 'population-observation',
                subjectId: result.observation.id.value,
                meaningRevision: 1,
              },
              locator: `Fictional population entry ${p.id}`,
            }),
    });
  });
  const statements = [
    [
      'overview',
      0,
      1,
      'Fictional Willow Hollow began as a small farming settlement.',
      0,
    ],
    [
      'overview',
      0,
      2,
      'Fictional Willow Hollow began as a farming settlement beside a spring.',
      0,
    ],
    [
      'event',
      0,
      1,
      'In the fictional year 1920 residents built a shared footbridge.',
      0,
    ],
    [
      'event-alternative',
      0,
      1,
      'A fictional oral account places the bridge in 1925.',
      1,
    ],
    [
      'heritage',
      1,
      1,
      'Fictional Amber Ridge preserves a stone watchtower as a landmark.',
      0,
    ],
    [
      'culture',
      1,
      1,
      'Fictional families hold a spring storytelling gathering.',
      1,
    ],
    [
      'economy',
      2,
      1,
      'Fictional growers cultivate olives and sell woven baskets.',
      2,
    ],
    ['facility', 2, 1, 'A fictional community hall hosts a small library.', 2],
  ] as const;
  const knowledge = statements.map(
    ([claim, village, revision, statement, source]) => {
      const claimId = KnowledgeClaimId.from(`fictional:knowledge/${claim}`);
      return Object.freeze({
        villageId: villages[village].id,
        revision: KnowledgeRevision.create({
          claimId,
          meaningRevision: revision,
          statement: KnowledgeStatement.from(statement),
        }),
        citation: Citation.create({
          sourceId: sources[source].id,
          target: {
            kind: 'knowledge-claim',
            subjectId: claimId.value,
            meaningRevision: revision,
          },
          locator: `Fictional entry ${claim}/${revision}`,
        }),
      });
    },
  );
  return Object.freeze({
    villages: Object.freeze(villages),
    sources: Object.freeze(sources),
    population: Object.freeze(population),
    knowledge: Object.freeze(knowledge),
  });
}
