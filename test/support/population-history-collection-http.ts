import { APP_GUARD } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import type { NextFunction, Request, Response } from 'express';
import { configureApp } from '../../src/config/configure-app';
import { AuthenticationService } from '../../src/modules/identity/application/authentication';
import { AuthenticationGuard } from '../../src/modules/identity/interface/authentication.guard';
import {
  ListEligiblePopulationHistoryHandler,
  type PopulationHistoryCandidateRepository,
  type PopulationHistoryEligibility,
} from '../../src/modules/population/application/query/list-eligible-population-history.handler';
import { PopulationHistoryCollectionController } from '../../src/modules/population/interface/http/population-history-collection.controller';

export const eligiblePopulationFixture = {
  record: 'eligible',
  populationCount: 'eligible',
  referencePeriod: 'eligible',
  populationValueKind: 'eligible',
  sourceUseRights: 'eligible',
  disclosureRights: 'eligible',
} as const;

export function populationHistoryPath(villageId: string): string {
  return `/api/v1/villages/${encodeURIComponent(villageId)}/population-observations`;
}

export async function mountPopulationHistoryCollection(
  repository: PopulationHistoryCandidateRepository,
  authentication: AuthenticationService,
  eligibility?: PopulationHistoryEligibility,
): Promise<NestExpressApplication> {
  const module = await Test.createTestingModule({
    controllers: [PopulationHistoryCollectionController],
    providers: [
      { provide: AuthenticationService, useValue: authentication },
      { provide: APP_GUARD, useClass: AuthenticationGuard },
      {
        provide: ListEligiblePopulationHistoryHandler,
        useValue: new ListEligiblePopulationHistoryHandler(
          repository,
          eligibility,
        ),
      },
    ],
  }).compile();
  const app = module.createNestApplication<NestExpressApplication>({
    logger: false,
  });
  configureApp(app);
  // Set no-store even when routing or authentication rejects the request.
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (
      (req.method === 'GET' || req.method === 'HEAD') &&
      /^\/api\/v1\/villages\/[^/]+\/population-observations\/?$/i.test(req.path)
    ) {
      res.setHeader('Cache-Control', 'no-store');
    }
    next();
  });
  await app.init();
  return app;
}
