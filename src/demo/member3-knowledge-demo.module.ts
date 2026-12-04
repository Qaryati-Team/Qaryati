import { DynamicModule, Module } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { AuthenticationService } from '../modules/identity/application/authentication';
import { KnowledgeReadApi } from '../modules/knowledge/application/knowledge-read-api';
import {
  createKnowledgeCreationIntegration,
  type KnowledgeCreationIntegrationOptions,
} from '../modules/knowledge/infrastructure/knowledge-creation-integration';
import {
  createKnowledgeMaterialRevisionIntegration,
  type KnowledgeMaterialRevisionIntegrationOptions,
} from '../modules/knowledge/infrastructure/knowledge-material-revision-integration';
import {
  TypeOrmKnowledgeRead,
  type KnowledgeReadAuthority,
} from '../modules/knowledge/infrastructure/persistence/typeorm-knowledge-read';
import {
  KnowledgeCreateController,
  KNOWLEDGE_CREATE_APPLICATION,
} from '../modules/knowledge/interface/http/knowledge-create.controller';
import { KnowledgeReadController } from '../modules/knowledge/interface/http/knowledge-read.controller';
import {
  KnowledgeRevisionController,
  KNOWLEDGE_REVISION_APPLICATION,
} from '../modules/knowledge/interface/http/knowledge-revision.controller';
import { AttachKnowledgeCitationHandler } from '../modules/sources/application/attach-knowledge-citation';
import { CitationIdentityPolicy } from '../modules/sources/infrastructure/citation-identity-policy';
import { KnowledgeCitationIntegration } from '../modules/sources/infrastructure/knowledge-citation-integration';
import {
  KnowledgeCitationController,
  KNOWLEDGE_CITATION_APPLICATION,
} from '../modules/sources/interface/http/knowledge-citation.controller';

export interface Member3KnowledgeDemoOptions {
  readonly source: DataSource;
  readonly readAuthority: KnowledgeReadAuthority;
  readonly creation: KnowledgeCreationIntegrationOptions;
  readonly revision: KnowledgeMaterialRevisionIntegrationOptions;
}

/** Explicit trusted-server opt-in. No migrations, grants or demo providers are created. */
@Module({})
export class Member3KnowledgeDemoModule {
  static register(options: Member3KnowledgeDemoOptions): DynamicModule {
    const c = options?.creation,
      r = options?.revision;
    if (
      !options?.source ||
      !options.readAuthority ||
      !c ||
      !r ||
      !c.work ||
      !c.authentication ||
      !c.policy ||
      !c.claimIds ||
      !c.eventIds ||
      !c.admission ||
      !c.sourceUse ||
      !c.knowledgeAudit ||
      !c.citationAudit ||
      !c.villageEligibility ||
      !r.admission ||
      !r.sourceUse ||
      !r.currentAuthority ||
      !r.transition ||
      !r.lifecycle ||
      !r.eventIds ||
      c.work !== r.work ||
      c.authentication !== r.authentication ||
      c.policy !== r.policy ||
      typeof options.readAuthority.resolve !== 'function' ||
      typeof options.readAuthority.recheck !== 'function'
    )
      throw new Error('Member 3 demo dependencies unavailable.');
    const citation = new AttachKnowledgeCitationHandler({
      work: c.work,
      identity: new CitationIdentityPolicy(c.authentication, c.policy, c.work),
      participant: new KnowledgeCitationIntegration(
        c.work,
        c.authentication,
        c.policy,
        c.sourceUse,
      ),
      eventIds: c.eventIds,
    });
    return {
      module: Member3KnowledgeDemoModule,
      controllers: [
        KnowledgeCreateController,
        KnowledgeReadController,
        KnowledgeRevisionController,
        KnowledgeCitationController,
      ],
      providers: [
        { provide: AuthenticationService, useValue: c.authentication },
        {
          provide: KNOWLEDGE_CREATE_APPLICATION,
          useValue: createKnowledgeCreationIntegration(c),
        },
        {
          provide: KNOWLEDGE_REVISION_APPLICATION,
          useValue: createKnowledgeMaterialRevisionIntegration(r),
        },
        { provide: KNOWLEDGE_CITATION_APPLICATION, useValue: citation },
        {
          provide: KnowledgeReadApi,
          useValue: new TypeOrmKnowledgeRead(
            options.source,
            options.readAuthority,
          ),
        },
      ],
    };
  }
}
