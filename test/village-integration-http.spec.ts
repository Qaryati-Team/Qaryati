import {
  Body,
  Controller,
  HttpException,
  Module,
  Post,
  Req,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { NestExpressApplication } from '@nestjs/platform-express';
import type { Request } from 'express';
import request from 'supertest';
import { QueryFailedError } from 'typeorm';
import { configureApp } from '../src/config/configure-app';
import { AuthenticationService } from '../src/modules/identity/application/authentication';
import { IMPORTANT_CHANGE_EVIDENCE } from '../src/modules/identity/application/important-change-evidence';
import { CreateVillagePolicy } from '../src/modules/identity/application/policy';
import { IdentityStore } from '../src/modules/identity/infrastructure/identity-store';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import { VillageAuditBridge } from '../src/modules/identity/infrastructure/village-audit.bridge';
import type {
  TransactionContext,
  TrustedPrincipal,
} from '../src/common/application/security-context';
import { authenticatedRequest } from '../src/modules/identity/interface/authentication.guard';
import {
  CreateVillageApplicationError,
  CreateVillageCommand,
  CreateVillageHandler,
} from '../src/modules/village/application';
import { TypeOrmVillageRepository } from '../src/modules/village/infrastructure/persistence';
import { VillageIntegrationModule } from '../src/modules/village/village-integration.module';
import { identityFixture } from './support/identity-fixture';

const append = jest.fn();
@Module({
  providers: [{ provide: IMPORTANT_CHANGE_EVIDENCE, useValue: { append } }],
  exports: [IMPORTANT_CHANGE_EVIDENCE],
})
class FixtureAuditModule {}
@Controller('business-fixture')
class FixtureController {
  constructor(private readonly handler: CreateVillageHandler) {}
  @Post()
  async create(@Body() command: CreateVillageCommand, @Req() req: Request) {
    try {
      const receipt = await this.handler.execute(
        command,
        authenticatedRequest(req).context,
      );
      return { villageId: receipt.villageId.value };
    } catch (error) {
      if (!(error instanceof CreateVillageApplicationError)) throw error;
      throw new HttpException(
        'Request rejected',
        {
          'not-authorized': 403,
          'invalid-village': 422,
          'village-id-conflict': 409,
          unavailable: 503,
        }[error.outcome],
      );
    }
  }
}
export const villageCommand = {
  names: [{ text: 'Synthetic', roles: ['current-common'] }],
  identityContext: {
    status: 'resolved',
    facts: [{ kind: 'place', description: 'Synthetic location' }],
  },
  geography: {
    administrativeAffiliation: { state: 'unknown' },
    proximity: { state: 'unknown' },
  },
  changeReason: 'Synthetic integration',
};

describe('Composed business-use-case HTTP security (test routes only)', () => {
  it('poisons a caught required-audit failure and rejects forged actor/closed context before delegation', async () => {
    await start();
    await request(app.getHttpServer())
      .post('/api/v1/business-fixture')
      .set('Authorization', `Bearer ${f.issued.token}`)
      .send(villageCommand)
      .expect(201);
    const target = insert.mock.calls[0][0];
    const bridge = new VillageAuditBridge(f.auth, f.work, { append });
    append.mockReset();
    f.commits.mockClear();
    await expect(
      f.work.run((transaction) =>
        bridge.appendVillageCreated({
          target,
          reason: 'test',
          actor: {} as TrustedPrincipal,
          transaction,
        }),
      ),
    ).rejects.toThrow();
    expect(append).not.toHaveBeenCalled();
    append.mockRejectedValue(new Error('audit failed'));
    await expect(
      f.work.run(async (transaction) => {
        try {
          await bridge.appendVillageCreated({
            target,
            reason: 'test',
            actor: f.resolved.principal,
            transaction,
          });
        } catch {
          /* Simulate a consumer catching the failure. */
        }
      }),
    ).rejects.toThrow();
    expect(f.commits).not.toHaveBeenCalled();
    let closed!: TransactionContext;
    await f.work.run(async (transaction) => {
      closed = transaction;
    });
    append.mockClear();
    await expect(
      bridge.appendVillageCreated({
        target,
        reason: 'test',
        actor: f.resolved.principal,
        transaction: closed,
      }),
    ).rejects.toThrow();
    expect(append).not.toHaveBeenCalled();
  });
  let app: NestExpressApplication;
  let f: Awaited<ReturnType<typeof identityFixture>>;
  const insert = jest.fn();
  async function start(withAudit = true) {
    f = await identityFixture();
    append.mockReset();
    insert.mockReset();
    const module = await Test.createTestingModule({
      imports: [
        VillageIntegrationModule.register(
          withAudit ? [FixtureAuditModule] : [],
        ),
      ],
      controllers: [FixtureController],
    })
      .overrideProvider(AuthenticationService)
      .useValue(f.auth)
      .overrideProvider(IdentityUnitOfWork)
      .useValue(f.work)
      .overrideProvider(IdentityStore)
      .useValue({})
      .overrideProvider(CreateVillagePolicy)
      .useValue(f.create)
      .overrideProvider(TypeOrmVillageRepository)
      .useValue({ insert })
      .compile();
    app = module.createNestApplication<NestExpressApplication>({
      logger: false,
    });
    configureApp(app);
    await app.init();
  }
  afterEach(async () => {
    await app?.close();
  });
  it('rejects anonymous and spoofed actor/role requests before mutation (AUTH-01/03)', async () => {
    await start();
    await request(app.getHttpServer())
      .post('/api/v1/business-fixture')
      .set('x-role', 'Contributor')
      .send(villageCommand)
      .expect(401);
    f.data.grants = [];
    await request(app.getHttpServer())
      .post('/api/v1/business-fixture')
      .set('Authorization', `Bearer ${f.issued.token}`)
      .send({ ...villageCommand, actorId: 'admin', roles: ['Contributor'] })
      .expect(403);
    expect(insert).not.toHaveBeenCalled();
    expect(append).not.toHaveBeenCalled();
  });
  it('uses trusted actor and the same owning transaction, returning only committed ID (PA-27)', async () => {
    await start();
    const response = await request(app.getHttpServer())
      .post('/api/v1/business-fixture')
      .set('Authorization', `Bearer ${f.issued.token}`)
      .send({ ...villageCommand, actorId: 'admin' })
      .expect(201);
    expect(Object.keys(response.body)).toEqual(['villageId']);
    const event = append.mock.calls[0][0];
    expect(f.auth.actor(event.actor)).toEqual({
      id: 'synthetic-principal',
      kind: 'human',
    });
    expect(event.transaction).toBe(insert.mock.calls[0][1]);
    expect(f.commits).toHaveBeenCalledTimes(1);
  });
  it.each(['missing', 'failure', 'expired-before-commit'])(
    'refuses success for %s mandatory dependency/authority',
    async (mode) => {
      await start(mode !== 'missing');
      if (mode === 'failure')
        append.mockRejectedValue(
          new QueryFailedError(
            'INSERT INTO change_audit_event',
            ['private audit reason'],
            new Error('private storage constraint'),
          ),
        );
      if (mode === 'expired-before-commit')
        append.mockImplementation(async () => {
          f.data.now = Date.now() + 120000;
        });
      const response = await request(app.getHttpServer())
        .post('/api/v1/business-fixture')
        .set('Authorization', `Bearer ${f.issued.token}`)
        .send(villageCommand)
        .expect(503);
      expect(response.body).toEqual({
        type: 'about:blank',
        title: 'Service Unavailable',
        status: 503,
        detail: 'The request could not be completed.',
      });
      expect(f.commits).not.toHaveBeenCalled();
    },
  );
});
