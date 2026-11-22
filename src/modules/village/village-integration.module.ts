import { DynamicModule, Module, ModuleMetadata } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { AuthenticationService } from '../identity/application/authentication';
import {
  IMPORTANT_CHANGE_EVIDENCE,
  ImportantChangeEvidence,
} from '../identity/application/important-change-evidence';
import { CreateVillagePolicy } from '../identity/application/policy';
import { IdentityModule } from '../identity/identity.module';
import { IdentityUnitOfWork } from '../identity/infrastructure/unit-of-work';
import { VillageAuditBridge } from '../identity/infrastructure/village-audit.bridge';
import { CreateVillageHandler } from './application';
import { VillageId } from './domain';
import { TypeOrmVillageRepository } from './infrastructure/persistence';
import { VillageController } from './interface/http/village.controller';

@Module({})
export class VillageIntegrationModule {
  /** A future AUD-01 module must export IMPORTANT_CHANGE_EVIDENCE; absence denies writes. */
  static register(
    auditImports: NonNullable<ModuleMetadata['imports']> = [],
  ): DynamicModule {
    return {
      module: VillageIntegrationModule,
      imports: [IdentityModule, ...auditImports],
      controllers: [VillageController],
      providers: [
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
