import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../src/config/configure-app';
import { PublicEligibility } from '../src/modules/identity/application/public-eligibility';
import { IdentityStore } from '../src/modules/identity/infrastructure/identity-store';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import { VillageReadRepository } from '../src/modules/village/application/village-read';
import { VillageId } from '../src/modules/village/domain';
import { TypeOrmVillageReadRepository } from '../src/modules/village/infrastructure/persistence/typeorm-village-read.repository';
import { VillageIntegrationModule } from '../src/modules/village/village-integration.module';

describe('GET Village HTTP routes', () => {
  const id = VillageId.from('Opaque:Village-1');
  const view = {
    id,
    displayName: 'Synthetic Common Name',
    identityContext: 'private identity facts',
    source: 'private source',
    geography: 'unclassified place',
    actor: 'private actor',
    audit: 'private audit',
  };
  const list: jest.MockedFunction<VillageReadRepository['list']> = jest.fn();
  const find: jest.MockedFunction<VillageReadRepository['find']> = jest.fn();
  let app: NestExpressApplication | undefined;

  async function start({
    fixtureFields = true,
    fixtureRepository = true,
  } = {}) {
    const builder = Test.createTestingModule({
      imports: [VillageIntegrationModule.register()],
    })
      .overrideProvider(IdentityUnitOfWork)
      .useValue({})
      .overrideProvider(IdentityStore)
      .useValue({});
    if (fixtureFields) {
      builder
        .overrideProvider(PublicEligibility)
        .useValue(new PublicEligibility({ classify: async () => 'Public' }));
    }
    if (fixtureRepository) {
      builder
        .overrideProvider(TypeOrmVillageReadRepository)
        .useValue({ list, find });
    }
    const module = await builder.compile();
    app = module.createNestApplication<NestExpressApplication>({
      logger: false,
    });
    configureApp(app);
    await app.init();
    return request(app.getHttpServer());
  }

  const path = '/api/v1/villages';
  const publicView = { id: id.value, displayName: view.displayName };

  beforeEach(() => {
    list.mockReset().mockResolvedValue([view]);
    find.mockReset().mockResolvedValue(view);
  });

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('serves an anonymous list and returns only the allowed response fields', async () => {
    const http = await start();
    await http
      .get(path)
      .expect('Cache-Control', 'no-store')
      .expect(200, {
        items: [publicView],
        page: { nextCursor: null, hasMore: false },
      });
  });

  it('serves anonymous details without disclosing internal or unclassified fields', async () => {
    const http = await start();
    await http
      .get(`${path}/${encodeURIComponent(id.value)}`)
      .expect('Cache-Control', 'no-store')
      .expect(200, publicView);
    expect(find.mock.calls[0][1].value).toBe(id.value);
  });

  it('serves an empty collection as 200', async () => {
    list.mockResolvedValue([]);
    const http = await start();
    await http.get(path).expect(200, {
      items: [],
      page: { nextCursor: null, hasMore: false },
    });
  });

  it('forwards bounded list controls and rejects a cursor reused with a different query', async () => {
    list.mockResolvedValue([
      view,
      { id: VillageId.from('Other'), displayName: view.displayName },
    ]);
    const http = await start();
    const query = {
      q: 'Synthetic',
      name: view.displayName,
      sort: '-name',
      limit: 1,
    };
    const first = await http
      .get(path)
      .query(query)
      .expect('Cache-Control', 'no-store')
      .expect(200);
    expect(first.body.items).toEqual([publicView]);
    expect(first.body.page).toEqual({
      hasMore: true,
      nextCursor: expect.any(String),
    });
    expect(list).toHaveBeenCalledWith(
      expect.objectContaining({ sortFields: ['displayName', 'id'] }),
      { ...query, offset: 0 },
    );
    const cursor = first.body.page.nextCursor;
    list.mockClear().mockResolvedValue([view]);
    await http
      .get(path)
      .query({ ...query, q: 'Other', cursor })
      .expect(400);
    await http
      .get(path)
      .query({ ...query, sort: 'id', cursor })
      .expect(400);
    expect(list).not.toHaveBeenCalled();
    await http
      .get(path)
      .query({ ...query, cursor })
      .expect(200, {
        items: [publicView],
        page: { nextCursor: null, hasMore: false },
      });
    expect(list).toHaveBeenCalledWith(expect.anything(), {
      ...query,
      offset: 1,
    });
  });

  it('rejects unapproved projection, filter, sort, aggregate and pagination controls', async () => {
    const http = await start();
    for (const query of [
      'fields=actor',
      'q=%20',
      'q=%00',
      'q=repeat&q=duplicate',
      'name[extra]=data',
      'name=',
      'governorate=private',
      'sort=identityStatus',
      'totalCount=true',
      'limit=0',
      'limit=101',
      'limit=1.5',
      'limit=1&limit=2',
      'cursor=opaque',
      'arbitrary=true',
    ]) {
      await http
        .get(`${path}?${query}`)
        .expect('Content-Type', /problem\+json/)
        .expect(400);
    }
    await http.get(`${path}/opaque?fields=source`).expect(400);
    await http.get(`${path}/opaque?q=synthetic`).expect(400);
    expect(list).not.toHaveBeenCalled();
    expect(find).not.toHaveBeenCalled();
  });

  it('rejects an invalid ID without resolving a record', async () => {
    const http = await start();
    await http
      .get(`${path}/%20`)
      .expect('Content-Type', /problem\+json/)
      .expect(400);
    await http.get(`${path}/opaque%00suffix`).expect(400);
    expect(find).not.toHaveBeenCalled();
  });

  it('gives the same privacy-safe 404 for a missing or undisclosable target', async () => {
    find.mockResolvedValue(undefined);
    const http = await start();
    const missing = await http
      .get(`${path}/missing`)
      .expect('Content-Type', /problem\+json/)
      .expect(404);
    await http.get(`${path}/not-visible`).expect(404, missing.body);
    expect(JSON.stringify(missing.body)).not.toContain('missing');
  });

  it('fails closed with the real default field registry regardless of a caller-supplied token', async () => {
    const http = await start({ fixtureFields: false });
    const response = await http
      .get(path)
      .expect('Cache-Control', 'no-store')
      .expect(503);
    await http
      .get(path)
      .query({ q: 'Synthetic', sort: 'name', limit: 1 })
      .expect(503, response.body);
    await http
      .get(`${path}/opaque`)
      .set('Authorization', 'Bearer synthetic')
      .expect(503, response.body);
    await http.get(`${path}/missing`).expect(503, response.body);
    expect(list).not.toHaveBeenCalled();
    expect(find).not.toHaveBeenCalled();
  });

  it('fails closed when classification is supplied without record authority', async () => {
    const http = await start({ fixtureRepository: false });
    await http.get(path).expect(503);
    await http.get(`${path}/opaque`).expect(503);
  });

  it('sanitizes repository failures and leaves Village creation protected', async () => {
    list.mockRejectedValue(new Error('internal database hint'));
    find.mockRejectedValue(new Error('internal database hint'));
    const http = await start();
    const response = await http
      .get(path)
      .expect('Content-Type', /problem\+json/)
      .expect(503);
    expect(JSON.stringify(response.body)).not.toContain(
      'internal database hint',
    );
    await http.get(`${path}/opaque`).expect(503, response.body);
    await http.post(path).send({}).expect(401);
  });
});
