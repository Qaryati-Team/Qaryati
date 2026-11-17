import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { validateEnvironment } from './config/environment';
import { databaseOptions } from './database/database-options';
import { HealthController } from './health/health.controller';
import { IdentityModule } from './modules/identity/identity.module';
import { VillageIntegrationModule } from './modules/village/village-integration.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnvironment }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: databaseOptions,
    }),
    IdentityModule,
    VillageIntegrationModule.register(),
  ],
  controllers: [HealthController],
})
export class AppModule {}
