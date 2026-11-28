import { ConfigService } from '@nestjs/config';
import { Module } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../src/config/configure-app';
import { AuthenticationService } from '../src/modules/identity/application/authentication';
import { IMPORTANT_CHANGE_EVIDENCE } from '../src/modules/identity/application/important-change-evidence';
import { CreateVillagePolicy } from '../src/modules/identity/application/policy';
import { IdentityStore } from '../src/modules/identity/infrastructure/identity-store';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import { TypeOrmVillageRepository } from '../src/modules/village/infrastructure/persistence';
import { VillageIntegrationModule } from '../src/modules/village/village-integration.module';
import { authority, identityFixture } from './support/identity-fixture';

const evidence = { append: jest.fn() };
const repository = {
  insert: jest.fn(),
  update: jest.fn(),
  findForUpdate: jest.fn(),
};
const config = new ConfigService({
  VILLAGE_NOMINATIM_ENABLED: true,
  VILLAGE_NOMINATIM_BASE_URL: 'https://provider.invalid',
});

@Module({
  providers: [
    { provide: ConfigService, useValue: config },
    { provide: IMPORTANT_CHANGE_EVIDENCE, useValue: evidence },
  ],
  exports: [ConfigService, IMPORTANT_CHANGE_EVIDENCE],
})
class LookupFixtureModule {}

const route = '/api/v1/villages/candidate-lookup';
const query = { query: '  Synthetic  Village  ', publicPlaceOnly: true };

describe('Village candidate lookup HTTP host', () => {
  let app: NestExpressApplication | undefined;

  async function start(enabled = true) {
    const fixture = await identityFixture();
    const outbound = jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => {
        expect(fixture.commits).toHaveBeenCalledTimes(1);
        return Response.json([]);
      });
    const module = await Test.createTestingModule({
      imports: [VillageIntegrationModule.register([LookupFixtureModule])],
    })
      .overrideProvider(ConfigService)
      .useValue(
        new ConfigService({
          VILLAGE_NOMINATIM_ENABLED: enabled,
          VILLAGE_NOMINATIM_BASE_URL: 'https://provider.invalid',
        }),
      )
      .overrideProvider(AuthenticationService)
      .useValue(fixture.auth)
      .overrideProvider(IdentityStore)
      .useValue({})
      .overrideProvider(IdentityUnitOfWork)
      .useValue(fixture.work)
      .overrideProvider(CreateVillagePolicy)
      .useValue(fixture.create)
      .overrideProvider(TypeOrmVillageRepository)
      .useValue(repository)
      .compile();
    const server = module.createNestApplication<NestExpressApplication>({
      logger: false,
    });
    app = server;
    configureApp(server);
    await server.init();
    const post = () =>
      request(server.getHttpServer())
        .post(route)
        .set('Authorization', `Bearer ${fixture.issued.token}`);
    return { fixture, outbound, post, server };
  }

  afterEach(async () => {
    try {
      await app?.close();
      expect(repository.insert).not.toHaveBeenCalled();
      expect(repository.update).not.toHaveBeenCalled();
      expect(repository.findForUpdate).not.toHaveBeenCalled();
      expect(evidence.append).not.toHaveBeenCalled();
    } finally {
      jest.restoreAllMocks();
      jest.clearAllMocks();
    }
  });

  it('returns normalized suggestions only after the creation authorization transaction completes', async () => {
    const { post, outbound } = await start();
    const response = await post()
      .send(query)
      .expect('Cache-Control', 'no-store')
      .expect(200);
    expect(response.body).toMatchObject({
      provider: 'openstreetmap-nominatim',
      verification: 'unverified',
      candidates: [],
    });
    const [target, options] = outbound.mock.calls[0];
    expect(new URL(String(target)).searchParams.get('q')).toBe(
      'Synthetic Village',
    );
    expect(new Headers(options?.headers).has('authorization')).toBe(false);
    expect(new Headers(options?.headers).has('cookie')).toBe(false);
  });

  it('rejects unauthenticated requests without starting a transaction or lookup', async () => {
    const { server, fixture, outbound } = await start();
    await request(server.getHttpServer()).post(route).send(query).expect(401);
    expect(fixture.commits).not.toHaveBeenCalled();
    expect(outbound).not.toHaveBeenCalled();
  });

  it.each(['missing', 'denied'])(
    'rejects %s creation authority',
    async (state) => {
      const { post, fixture, outbound } = await start();
      fixture.data.grants =
        state === 'missing' ? [] : [{ ...authority(), revoked: true }];
      await post().send(query).expect(403);
      expect(outbound).not.toHaveBeenCalled();
    },
  );

  it('fails closed when final authorization no longer recognizes the original grant', async () => {
    const { post, fixture, outbound } = await start();
    const grant = authority();
    jest
      .spyOn(fixture.state, 'authorities')
      .mockResolvedValueOnce([grant])
      .mockResolvedValueOnce([grant])
      .mockResolvedValueOnce([]);
    await post().send(query).expect(503);
    expect(outbound).not.toHaveBeenCalled();
  });

  it('rejects malformed, confidential-looking and oversized search input before calling the provider', async () => {
    const { post, outbound } = await start();
    for (const body of [
      { query: 'a'.repeat(121), publicPlaceOnly: true },
      { query: ' ', publicPlaceOnly: true },
      { query: 'https://somewhere.invalid', publicPlaceOnly: true },
      { query: 'someone@example.invalid', publicPlaceOnly: true },
      { query: '123 Main Street', publicPlaceOnly: true },
      { query: 'Synthetic\nVillage', publicPlaceOnly: true },
      { query: 'Synthetic Village' },
      { ...query, providerUrl: 'https://somewhere.invalid' },
    ]) {
      await post().send(body).expect(400);
    }
    expect(outbound).not.toHaveBeenCalled();
  });

  it('makes no provider call while the live integration is disabled', async () => {
    const { post, outbound } = await start(false);
    await post().send(query).expect(503);
    expect(outbound).not.toHaveBeenCalled();
  });
});
