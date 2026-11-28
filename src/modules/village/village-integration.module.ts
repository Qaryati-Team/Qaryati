import { DynamicModule, Module, ModuleMetadata } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { AuthenticationService } from '../identity/application/authentication';
import {
  IMPORTANT_CHANGE_EVIDENCE,
  ImportantChangeEvidence,
} from '../identity/application/important-change-evidence';
import {
  CreateVillagePolicy,
  PolicyDecision,
} from '../identity/application/policy';
import { PublicEligibility } from '../identity/application/public-eligibility';
import { IdentityModule } from '../identity/identity.module';
import { IdentityUnitOfWork } from '../identity/infrastructure/unit-of-work';
import { VillageAuditBridge } from '../identity/infrastructure/village-audit.bridge';
import { CreateVillageHandler } from './application';
import { LookupVillageCandidatesHandler } from './application/lookup-village-candidates';
import { UpdateVillageHandler } from './application/update-village';
import {
  GetVillageDetailsHandler,
  ListVillagesHandler,
} from './application/village-read';
import { VillageId } from './domain';
import {
  DEFAULT_NOMINATIM_BASE_URL,
  NominatimVillageCandidateProvider,
} from './infrastructure/nominatim-village-candidate.provider';
import { TypeOrmVillageRepository } from './infrastructure/persistence';
import {
  TypeOrmVillageReadRepository,
  VILLAGE_READ_VISIBILITY,
  VillageReadVisibility,
} from './infrastructure/persistence/typeorm-village-read.repository';
import { VillageReadController } from './interface/http/village-read.controller';
import { VillageCandidateLookupController } from './interface/http/village-candidate-lookup.controller';
import { VillageController } from './interface/http/village.controller';
import { VillageUpdateController } from './interface/http/village-update.controller';

@Module({})
export class VillageIntegrationModule {
  /** AuditModule supplies write evidence. Reads require a separate visibility provider. */
  static register(
    integrationImports: NonNullable<ModuleMetadata['imports']> = [],
  ): DynamicModule {
    return {
      module: VillageIntegrationModule,
      imports: [IdentityModule, ...integrationImports],
      controllers: [
        VillageController,
        VillageReadController,
        VillageUpdateController,
        VillageCandidateLookupController,
      ],
      providers: [
        {
          provide: LookupVillageCandidatesHandler,
          inject: [
            CreateVillagePolicy,
            IdentityUnitOfWork,
            { token: ConfigService, optional: true },
          ],
          useFactory: (
            authorization: CreateVillagePolicy,
            work: IdentityUnitOfWork,
            config?: ConfigService,
          ) =>
            new LookupVillageCandidatesHandler(
              authorization,
              work,
              config?.get<boolean>('VILLAGE_NOMINATIM_ENABLED') === true
                ? new NominatimVillageCandidateProvider(
                    config.get<string>('VILLAGE_NOMINATIM_BASE_URL') ??
                      DEFAULT_NOMINATIM_BASE_URL,
                  )
                : undefined,
            ),
        },
        {
          provide: UpdateVillageHandler,
          inject: [
            AuthenticationService,
            PolicyDecision,
            IdentityUnitOfWork,
            TypeOrmVillageRepository,
            VillageAuditBridge,
          ],
          useFactory: (
            principalResolver: AuthenticationService,
            policy: PolicyDecision,
            unitOfWork: IdentityUnitOfWork,
            repository: TypeOrmVillageRepository,
            audit: VillageAuditBridge,
          ) =>
            new UpdateVillageHandler({
              principalResolver,
              authorization: {
                authorizeForCommit: (request, principal, transaction) =>
                  policy.evaluate(request, { principal, transaction }),
              },
              unitOfWork,
              repository,
              audit,
            }),
        },
        {
          provide: TypeOrmVillageReadRepository,
          inject: [
            { token: DataSource, optional: true },
            { token: VILLAGE_READ_VISIBILITY, optional: true },
          ],
          useFactory: (
            source?: DataSource,
            visibility?: VillageReadVisibility,
          ) => new TypeOrmVillageReadRepository(source, visibility),
        },
        {
          provide: ListVillagesHandler,
          inject: [PublicEligibility, TypeOrmVillageReadRepository],
          useFactory: (
            eligibility: PublicEligibility,
            repository: TypeOrmVillageReadRepository,
          ) => new ListVillagesHandler(eligibility, repository),
        },
        {
          provide: GetVillageDetailsHandler,
          inject: [PublicEligibility, TypeOrmVillageReadRepository],
          useFactory: (
            eligibility: PublicEligibility,
            repository: TypeOrmVillageReadRepository,
          ) => new GetVillageDetailsHandler(eligibility, repository),
        },
        {
          provide: TypeOrmVillageRepository,
          inject: [IdentityUnitOfWork],
          useFactory: (work: IdentityUnitOfWork) =>
            new TypeOrmVillageRepository(work),
        },
        {
          provide: VillageAuditBridge,
          inject: [
            AuthenticationService,
            IdentityUnitOfWork,
            { token: IMPORTANT_CHANGE_EVIDENCE, optional: true },
          ],
          useFactory: (
            auth: AuthenticationService,
            work: IdentityUnitOfWork,
            evidence?: ImportantChangeEvidence,
          ) => new VillageAuditBridge(auth, work, evidence),
        },
        {
          provide: CreateVillageHandler,
          inject: [
            AuthenticationService,
            CreateVillagePolicy,
            IdentityUnitOfWork,
            TypeOrmVillageRepository,
            VillageAuditBridge,
          ],
          useFactory: (
            principalResolver: AuthenticationService,
            authorization: CreateVillagePolicy,
            unitOfWork: IdentityUnitOfWork,
            repository: TypeOrmVillageRepository,
            audit: VillageAuditBridge,
          ) =>
            new CreateVillageHandler({
              principalResolver,
              authorization,
              unitOfWork,
              repository,
              audit,
              idSupplier: { next: () => VillageId.from(randomUUID()) },
            }),
        },
      ],
      exports: [CreateVillageHandler],
    };
  }
}
