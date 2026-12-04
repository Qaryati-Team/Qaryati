import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { validateEnvironment } from './config/environment';
import { databaseOptions } from './database/database-options';
import { HealthController } from './health/health.controller';
import { IdentityModule } from './modules/identity/identity.module';
import { AuditModule } from './modules/audit/audit.module';
import { VillageIntegrationModule } from './modules/village/village-integration.module';

@Module({
  imports: [IdentityModule, VillageIntegrationModule.register([AuditModule])],
  controllers: [HealthController],
})
export class ApplicationRuntimeModule {
  static register(useFactory: typeof databaseOptions = databaseOptions) {
    return {
      module: ApplicationRuntimeModule,
      imports: [
        ConfigModule.forRoot({ isGlobal: true, validate: validateEnvironment }),
        TypeOrmModule.forRootAsync({ inject: [ConfigService], useFactory }),
      ],
    };
  }
}

@Module({ imports: [ApplicationRuntimeModule.register()] })
export class AppModule {}
