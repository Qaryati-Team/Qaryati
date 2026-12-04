import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { AuthenticationService } from './application/authentication';
import {
  CreateVillagePolicy,
  CreationScopeResolver,
  PolicyDecision,
} from './application/policy';
import {
  ClassificationRegistry,
  PUBLIC_FIELD_CLASSIFICATION,
  PublicEligibility,
  UnclassifiedFields,
} from './application/public-eligibility';
import { IdentityStore } from './infrastructure/identity-store';
import { IdentityUnitOfWork } from './infrastructure/unit-of-work';
import { AuthenticationGuard } from './interface/authentication.guard';
import { AuthorizationGuard } from './interface/authorization.guard';

@Module({
  providers: [
    {
      provide: IdentityUnitOfWork,
      inject: [DataSource],
      useFactory: (source: DataSource) => new IdentityUnitOfWork(source),
    },
    {
      provide: IdentityStore,
      inject: [DataSource, IdentityUnitOfWork],
      useFactory: (source: DataSource, work: IdentityUnitOfWork) =>
        new IdentityStore(source, work),
    },
    {
      provide: AuthenticationService,
      inject: [IdentityStore],
      useFactory: (store: IdentityStore) => new AuthenticationService(store),
    },
    {
      provide: PolicyDecision,
      inject: [AuthenticationService, IdentityStore, IdentityUnitOfWork],
      useFactory: (
        auth: AuthenticationService,
        store: IdentityStore,
        work: IdentityUnitOfWork,
      ) => new PolicyDecision(auth, store, work),
    },
    {
      provide: CreationScopeResolver,
      inject: [AuthenticationService, IdentityStore, IdentityUnitOfWork],
      useFactory: (
        auth: AuthenticationService,
        store: IdentityStore,
        work: IdentityUnitOfWork,
      ) => new CreationScopeResolver(auth, store, work),
    },
    {
      provide: CreateVillagePolicy,
      inject: [CreationScopeResolver, PolicyDecision, IdentityUnitOfWork],
      useFactory: (
        scopes: CreationScopeResolver,
        policy: PolicyDecision,
        work: IdentityUnitOfWork,
      ) => new CreateVillagePolicy(scopes, policy, work),
    },
    {
      provide: PublicEligibility,
      inject: [{ token: PUBLIC_FIELD_CLASSIFICATION, optional: true }],
      useFactory: (classification?: ClassificationRegistry) =>
        new PublicEligibility(classification ?? new UnclassifiedFields()),
    },
    AuthenticationGuard,
    AuthorizationGuard,
    { provide: APP_GUARD, useExisting: AuthenticationGuard },
  ],
  exports: [
    AuthenticationService,
    PolicyDecision,
    CreationScopeResolver,
    CreateVillagePolicy,
    IdentityUnitOfWork,
    PublicEligibility,
    AuthenticationGuard,
    AuthorizationGuard,
  ],
})
export class IdentityModule {}
