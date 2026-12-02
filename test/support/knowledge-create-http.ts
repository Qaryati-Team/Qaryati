/** HTTP test composition only. No runtime module or operational providers. */
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { configureApp } from '../../src/config/configure-app';
import { AuthenticationService } from '../../src/modules/identity/application/authentication';
import { AuthenticationGuard } from '../../src/modules/identity/interface/authentication.guard';
import type { KnowledgeAdmission } from '../../src/modules/knowledge/application/knowledge-admission';
import {
  KNOWLEDGE_CREATE_APPLICATION,
  KnowledgeCreateController,
} from '../../src/modules/knowledge/interface/http/knowledge-create.controller';

export async function knowledgeCreateApp(
  application: Pick<KnowledgeAdmission, 'create'>,
  authentication: AuthenticationService,
) {
  const module = await Test.createTestingModule({
    controllers: [KnowledgeCreateController],
    providers: [
      { provide: KNOWLEDGE_CREATE_APPLICATION, useValue: application },
      { provide: AuthenticationService, useValue: authentication },
      { provide: APP_GUARD, useClass: AuthenticationGuard },
    ],
  }).compile();
  const app = module.createNestApplication<NestExpressApplication>();
  configureApp(app);
  await app.init();
  return app;
}
export const knowledgeCreateBody = () => ({
  statement: 'Synthetic historical statement',
  reason: 'Synthetic initial creation',
  origins: [
    { sourceId: 'synthetic:source/a', locator: 'PRIVATE LOCATOR' },
    {
      sourceId: 'synthetic:source/b',
      usageContext: 'Synthetic competing account',
    },
  ],
});
