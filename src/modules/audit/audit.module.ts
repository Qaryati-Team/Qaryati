import { Module } from '@nestjs/common';
import { AuthenticationService } from '../identity/application/authentication';
import { IMPORTANT_CHANGE_EVIDENCE } from '../identity/application/important-change-evidence';
import { IdentityModule } from '../identity/identity.module';
import { IdentityUnitOfWork } from '../identity/infrastructure/unit-of-work';
import { PostgresImportantChangeEvidence } from './infrastructure/postgres-important-change-evidence';

@Module({
  imports: [IdentityModule],
  providers: [
    {
      provide: IMPORTANT_CHANGE_EVIDENCE,
      inject: [AuthenticationService, IdentityUnitOfWork],
      useFactory: (
        authentication: AuthenticationService,
        work: IdentityUnitOfWork,
      ) => new PostgresImportantChangeEvidence(authentication, work),
    },
  ],
  exports: [IMPORTANT_CHANGE_EVIDENCE],
})
export class AuditModule {}
