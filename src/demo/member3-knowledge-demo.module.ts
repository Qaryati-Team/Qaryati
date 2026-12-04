import { DynamicModule, Module } from '@nestjs/common';
import type { FactoryProvider, ModuleMetadata } from '@nestjs/common';
import type { DataSource } from 'typeorm';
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
  type KnowledgeReadAttributionProvider,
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
  readonly createApplication?: ReturnType<
    typeof createKnowledgeCreationIntegration
  >;
  readonly readAttribution?: KnowledgeReadAttributionProvider;
}

function compose(options: Member3KnowledgeDemoOptions) {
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
    create: options.createApplication ?? createKnowledgeCreationIntegration(c),
    revise: createKnowledgeMaterialRevisionIntegration(r),
    citation,
    read: new TypeOrmKnowledgeRead(
      options.source,
      options.readAuthority,
      options.readAttribution,
    ),
  };
}

const controllers = [
  KnowledgeCreateController,
  KnowledgeReadController,
  KnowledgeRevisionController,
  KnowledgeCitationController,
];
const applicationProviders = [
  [KNOWLEDGE_CREATE_APPLICATION, 'create'],
  [KNOWLEDGE_REVISION_APPLICATION, 'revise'],
  [KNOWLEDGE_CITATION_APPLICATION, 'citation'],
  [KnowledgeReadApi, 'read'],
] as const;
const applications = Symbol('Member 3 Knowledge applications');

/** Explicit trusted-server opt-in with shared application dependencies. */
@Module({})
export class Member3KnowledgeDemoModule {
  static register(options: Member3KnowledgeDemoOptions): DynamicModule {
    const composition = compose(options);
    return {
      module: Member3KnowledgeDemoModule,
      controllers,
      providers: applicationProviders.map(([provide, key]) => ({
        provide,
        useValue: composition[key],
      })),
    };
  }

  static registerAsync(
    options: Pick<ModuleMetadata, 'imports'> &
      Pick<
        FactoryProvider<Member3KnowledgeDemoOptions>,
        'inject' | 'useFactory'
      >,
  ): DynamicModule {
    return {
      module: Member3KnowledgeDemoModule,
      imports: options.imports,
      controllers,
      providers: [
        {
          provide: applications,
          inject: options.inject,
          useFactory: async (...args: unknown[]) =>
            compose(await options.useFactory(...args)),
        },
        ...applicationProviders.map(([provide, key]) => ({
          provide,
          inject: [applications],
          useFactory: (composition: ReturnType<typeof compose>) =>
            composition[key],
        })),
      ],
    };
  }
}
