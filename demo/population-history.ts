import {
  MiddlewareConsumer,
  Module,
  NestModule,
  RequestMethod,
} from '@nestjs/common';
import type { Request, Response, NextFunction } from 'express';
import { DataSource, EntityManager } from 'typeorm';
import { PublicEligibility } from '../src/modules/identity/application/public-eligibility';
import type { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import type { TransactionContext } from '../src/common/application/security-context';
import {
  ListEligiblePopulationHistoryHandler,
  type PopulationHistoryEligibility,
} from '../src/modules/population/application/query/list-eligible-population-history.handler';
import {
  PopulationAdmissionOutcome,
  PopulationContextEvidenceAssessment,
  PopulationCount,
  PopulationObservation,
  PopulationObservationId,
  PopulationReferencePeriod,
  PopulationReferencePeriodPrecision,
  PopulationSourceContext,
} from '../src/modules/population/domain';
import { TypeOrmPopulationObservationRepository } from '../src/modules/population/infrastructure/persistence';
import { PopulationObservationEntity } from '../src/modules/population/infrastructure/persistence/population-observation.entities';
import { TypeOrmPopulationHistoryCandidateRepository } from '../src/modules/population/infrastructure/persistence/query/typeorm-population-history-candidate.repository';
import { PopulationHistoryCollectionController } from '../src/modules/population/interface/http/population-history-collection.controller';
import { SourceId } from '../src/modules/sources/domain';
import { ProtectedSourceEntity } from '../src/modules/sources/infrastructure/persistence/source.entity';
import { VillageId } from '../src/modules/village/domain';
import { courseworkVillageVisible } from './visibility';

const source = {
  id: SourceId.from('final01-demo-population-source'),
  title: 'Fictional Coursework Population Register',
};

const orchard = VillageId.from('final01-demo-orchard');
const fixtures = [
  {
    id: 'final01-demo-population-2020',
    count: '1200',
    value: '2020',
    precision: PopulationReferencePeriodPrecision.Year,
  },
  {
    id: 'final01-demo-population-2024',
    count: '1350',
    value: '2024-05-16',
    precision: PopulationReferencePeriodPrecision.Day,
  },
] as const;

export const COURSEWORK_POPULATION_FIELDS = Object.freeze([
  'populationCount',
  'referencePeriod',
  'populationValueKind',
  'sourceAttribution.title',
]);

export function createCourseworkPopulationHistory(
  dataSource: Pick<DataSource, 'query'>,
  fields: PublicEligibility,
) {
  const eligibility: PopulationHistoryEligibility = {
    village: async (id) =>
      courseworkVillageVisible(id) ? 'eligible' : 'ineligible',
    async observation(village, id) {
      const record =
        village.equals(orchard) &&
        fixtures.some((fixture) => fixture.id === id.value)
          ? 'eligible'
          : 'ineligible';
      const fieldDecision = (await fields.prepare({
        informationType: 'Population Information',
        select: COURSEWORK_POPULATION_FIELDS,
        filterFields: [],
        sortFields: [],
        aggregateFields: [],
      }))
        ? 'eligible'
        : 'unavailable';
      return {
        record,
        populationCount: fieldDecision,
        referencePeriod: fieldDecision,
        populationValueKind: fieldDecision,
        // These fixture decisions cover only the exact Source and Revision 1
        // checked in the PostgreSQL projection below.
        sourceUseRights: record,
        disclosureRights: record,
        sourceAttribution: fieldDecision,
      };
    },
  };
  return new ListEligiblePopulationHistoryHandler(
    new TypeOrmPopulationHistoryCandidateRepository(dataSource, {
      revisionNumber: 1,
      sourceId: source.id,
      title: source.title,
    }),
    eligibility,
  );
}

@Module({
  controllers: [PopulationHistoryCollectionController],
  providers: [
    {
      provide: ListEligiblePopulationHistoryHandler,
      inject: [DataSource],
      useFactory: (dataSource: DataSource) =>
        createCourseworkPopulationHistory(
          dataSource,
          new PublicEligibility({
            classify: async (type, field) =>
              type === 'Population Information' &&
              COURSEWORK_POPULATION_FIELDS.includes(field)
                ? 'Public'
                : 'Unknown',
          }),
        ),
    },
  ],
})
export class CourseworkPopulationHistoryModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply((_request: Request, response: Response, next: NextFunction) => {
        response.setHeader('Cache-Control', 'no-store');
        next();
      })
      .forRoutes(
        {
          path: 'villages/:villageId/population-observations',
          method: RequestMethod.GET,
        },
        {
          path: 'villages/:villageId/population-observations',
          method: RequestMethod.HEAD,
        },
      );
  }
}

export async function seedCourseworkPopulation(
  work: IdentityUnitOfWork,
  manager: EntityManager,
  transaction: TransactionContext,
): Promise<void> {
  if (
    !(await manager.existsBy(ProtectedSourceEntity, { id: source.id.value }))
  ) {
    await manager.insert(ProtectedSourceEntity, {
      id: source.id.value,
      originType: 'publication',
      originContext: 'Fictional coursework material',
      title: source.title,
    });
  }
  const repository = new TypeOrmPopulationObservationRepository(work);
  for (const fixture of fixtures) {
    if (await manager.existsBy(PopulationObservationEntity, { id: fixture.id }))
      continue;
    const admission = PopulationObservation.admit({
      id: PopulationObservationId.from(fixture.id),
      villageId: orchard,
      count: PopulationCount.from(fixture.count),
      referencePeriod: PopulationReferencePeriod.known({
        value: fixture.value,
        precision: fixture.precision,
      }),
      source: PopulationSourceContext.traceable({
        sourceReference: source.id.value,
        citationContext: 'Fictional register entry for the stated period',
      }),
      contextualEvidence: PopulationContextEvidenceAssessment.Sufficient,
    });
    if (admission.outcome === PopulationAdmissionOutcome.Rejected)
      throw new Error('Invalid coursework Population fixture.');
    await repository.insert(admission.observation, transaction);
  }
}
