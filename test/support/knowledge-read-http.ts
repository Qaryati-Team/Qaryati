/** Synthetic authentication store and disclosure authority are test-only. */
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { configureApp } from '../../src/config/configure-app';
import {
  AuthenticationService,
  tokenDigest,
} from '../../src/modules/identity/application/authentication';
import { AuthenticationGuard } from '../../src/modules/identity/interface/authentication.guard';
import { KnowledgeReadApi } from '../../src/modules/knowledge/application/knowledge-read-api';
import { KnowledgeReadController } from '../../src/modules/knowledge/interface/http/knowledge-read.controller';

export const knowledgeReadToken = 'qar_' + 'a'.repeat(43);
export async function knowledgeReadApp(reads: KnowledgeReadApi) {
  const authentication = new AuthenticationService({
    findActive: async (digest) =>
      digest === tokenDigest(knowledgeReadToken)
        ? {
            sessionId: 'synthetic:session',
            principalId: 'synthetic:principal',
            kind: 'human',
          }
        : undefined,
    insertSession: async () => undefined,
    revokeSession: async () => undefined,
  });
  const module = await Test.createTestingModule({
    controllers: [KnowledgeReadController],
    providers: [
      { provide: KnowledgeReadApi, useValue: reads },
      { provide: AuthenticationService, useValue: authentication },
      { provide: APP_GUARD, useClass: AuthenticationGuard },
    ],
  }).compile();
  const app = module.createNestApplication<NestExpressApplication>();
  configureApp(app);
  await app.init();
  return app;
}
