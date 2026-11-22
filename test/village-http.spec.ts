import { Module } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../src/config/configure-app';
import { AuthenticationService } from '../src/modules/identity/application/authentication';
import { IMPORTANT_CHANGE_EVIDENCE } from '../src/modules/identity/application/important-change-evidence';
import { CreateVillagePolicy } from '../src/modules/identity/application/policy';
import { IdentityStore } from '../src/modules/identity/infrastructure/identity-store';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import {
  CreateVillageHandler,
  VillageIdConflictError,
} from '../src/modules/village/application';
import { TypeOrmVillageRepository } from '../src/modules/village/infrastructure/persistence';
import { VillageIntegrationModule } from '../src/modules/village/village-integration.module';
import { identityFixture } from './support/identity-fixture';

const ROUTE = '/api/v1/villages';
const append = jest.fn();
const insert = jest.fn();

@Module({
  providers: [{ provide: IMPORTANT_CHANGE_EVIDENCE, useValue: { append } }],
  exports: [IMPORTANT_CHANGE_EVIDENCE],
})
class FixtureAuditModule {}

/** Synthetic, valid request body. Every case clones and adjusts it. */
const validBody = () => ({
  names: [
    {
      text: 'Synthetic Village',
      roles: ['current-common'],
      context: { language: 'en' },
    },
    { text: 'Synthetic Historical', roles: ['historical'] },
  ],
  identityContext: {
    status: 'resolved',
    facts: [{ kind: 'place', description: 'Synthetic location context' }],
  },
  geography: {
    administrativeAffiliation: {
      state: 'known',
      place: { designation: 'Synthetic Governorate', kind: 'governorate' },
    },
    proximity: {
      state: 'not-verified',
      places: [{ designation: 'Synthetic Neighbour' }],
    },
  },
  changeReason: 'Synthetic HTTP admission',
});

type Body = ReturnType<typeof validBody>;
const withBody = (edit: (body: Body & Record<string, unknown>) => void) => {
  const body = validBody() as Body & Record<string, unknown>;
  edit(body);
  return body;
};

describe('POST /api/v1/villages (HTTP adapter over CreateVillageHandler)', () => {
  let app: NestExpressApplication;
  let f: Awaited<ReturnType<typeof identityFixture>>;
  let execute: jest.SpyInstance;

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
    execute = jest.spyOn(app.get(CreateVillageHandler), 'execute');
  }

  /** `token: null` sends an anonymous request. */
  const post = (body: unknown, token: string | null = f.issued.token) => {
    const call = request(app.getHttpServer()).post(ROUTE);
    if (token !== null) call.set('Authorization', `Bearer ${token}`);
    return call.send(body as object);
  };

  /** Nothing reached the handler's write path and nothing committed. */
  const expectNoWrite = () => {
    expect(insert).not.toHaveBeenCalled();
    expect(append).not.toHaveBeenCalled();
    expect(f.commits).not.toHaveBeenCalled();
  };

  const expectProblem = (
    response: request.Response,
    status: number,
  ): Record<string, unknown> => {
    expect(response.status).toBe(status);
    expect(response.headers['content-type']).toMatch(
      /^application\/problem\+json/,
    );
    expect(response.body).toMatchObject({ type: 'about:blank', status });
    expect(Object.keys(response.body).sort()).toEqual([
      'detail',
      'status',
      'title',
      'type',
    ]);
    return response.body;
  };

  beforeEach(() => start());
  afterEach(async () => {
    await app?.close();
  });

  describe('authentication (global AuthenticationGuard)', () => {
    it('rejects an anonymous request with 401 before validation or delegation', async () => {
      expectProblem(await post(validBody(), null), 401);
      expectProblem(await post({ junk: true }, null), 401);
      expect(execute).not.toHaveBeenCalled();
      expectNoWrite();
    });

    it('rejects an unknown or revoked session token with 401', async () => {
      expectProblem(await post(validBody(), 'not-a-real-session'), 401);
      for (const session of f.sessions.values()) session.revoked = true;
      expectProblem(await post(validBody()), 401);
      expect(execute).not.toHaveBeenCalled();
      expectNoWrite();
    });

    it('ignores spoofed actor and role headers: they cannot grant authority', async () => {
      f.data.grants = [];
      const response = await post(validBody())
        .set('x-role', 'Contributor')
        .set('x-actor-id', 'synthetic-principal')
        .set('x-principal-id', 'synthetic-principal')
        .set('x-permission', 'W');
      expectProblem(response, 403);
      expectNoWrite();
    });

    it('a spoofed role header without a bearer session stays 401', async () => {
      const response = await request(app.getHttpServer())
        .post(ROUTE)
        .set('x-role', 'Contributor')
        .set('x-actor-id', 'synthetic-principal')
        .send(validBody());
      expectProblem(response, 401);
      expectNoWrite();
    });
  });

  describe('request validation (400, standardized Problem Details)', () => {
    it.each([
      ['actorId', 'synthetic-principal'],
      ['principalId', 'synthetic-principal'],
      ['roles', ['Contributor']],
      ['permissions', ['W']],
      ['scope', { kind: 'creation', authorityScope: 'x' }],
      ['villageId', 'caller-chosen-id'],
      ['id', 'caller-chosen-id'],
      ['createdAt', '2026-01-01T00:00:00Z'],
      ['occurredAt', '2026-01-01T00:00:00Z'],
    ])(
      'rejects caller-supplied authority/identity field %s',
      async (field, value) => {
        const response = await post(
          withBody((body) => {
            body[field] = value;
          }),
        );
        const problem = expectProblem(response, 400);
        expect(problem.detail).toContain(`property ${field} should not exist`);
        expect(execute).not.toHaveBeenCalled();
        expectNoWrite();
      },
    );

    it.each<[string, (body: Body & Record<string, unknown>) => void]>([
      ['names[0].extra', (b) => Object.assign(b.names[0], { extra: 'x' })],
      [
        'names[0].context.dialect',
        (b) => Object.assign(b.names[0].context!, { dialect: 'x' }),
      ],
      [
        'identityContext.actor',
        (b) => Object.assign(b.identityContext, { actor: 'x' }),
      ],
      [
        'identityContext.facts[0].verified',
        (b) => Object.assign(b.identityContext.facts[0], { verified: true }),
      ],
      [
        'geography.proximity.foo',
        (b) => Object.assign(b.geography.proximity, { foo: 1 }),
      ],
      [
        'geography.administrativeAffiliation.place.id',
        (b) =>
          Object.assign(b.geography.administrativeAffiliation.place, {
            id: 'x',
          }),
      ],
    ])('rejects an unknown nested property (%s)', async (_label, edit) => {
      expectProblem(await post(withBody(edit)), 400);
      expect(execute).not.toHaveBeenCalled();
      expectNoWrite();
    });

    it.each<[string, unknown]>([
      ['a non-object body', [validBody()]],
      ['missing names', withBody((b) => delete (b as Partial<Body>).names)],
      ['names not an array', withBody((b) => Object.assign(b, { names: {} }))],
      [
        'a null name element',
        withBody((b) => Object.assign(b, { names: [null] })),
      ],
      [
        'a string name element',
        withBody((b) => Object.assign(b, { names: ['x'] })),
      ],
      [
        'a numeric name text',
        withBody((b) => Object.assign(b.names[0], { text: 5 })),
      ],
      [
        'an unsupported name role',
        withBody((b) => Object.assign(b.names[0], { roles: ['official'] })),
      ],
      [
        'roles not an array',
        withBody((b) => Object.assign(b.names[0], { roles: 'current-common' })),
      ],
      [
        'a null name context',
        withBody((b) => Object.assign(b.names[0], { context: null })),
      ],
      [
        'an array name context',
        withBody((b) => Object.assign(b.names[0], { context: [] })),
      ],
      [
        'a numeric context language',
        withBody((b) => Object.assign(b.names[0].context!, { language: 1 })),
      ],
      [
        'missing identityContext',
        withBody((b) => delete (b as Partial<Body>).identityContext),
      ],
      [
        'an unsupported identity status',
        withBody((b) =>
          Object.assign(b.identityContext, { status: 'probable' }),
        ),
      ],
      [
        'resolved identity without facts',
        withBody(
          (b) =>
            delete (b.identityContext as Partial<Body['identityContext']>)
              .facts,
        ),
      ],
      [
        'resolved identity with a reason',
        withBody((b) => Object.assign(b.identityContext, { reason: 'x' })),
      ],
      [
        'facts not an array',
        withBody((b) => Object.assign(b.identityContext, { facts: {} })),
      ],
      [
        'an unsupported fact kind',
        withBody((b) =>
          Object.assign(b.identityContext.facts[0], { kind: 'rumour' }),
        ),
      ],
      [
        'a numeric fact description',
        withBody((b) =>
          Object.assign(b.identityContext.facts[0], { description: 1 }),
        ),
      ],
      [
        'a null unresolved reason',
        withBody((b) =>
          Object.assign(b, {
            identityContext: { status: 'unresolved', reason: null },
          }),
        ),
      ],
      [
        'missing geography',
        withBody((b) => delete (b as Partial<Body>).geography),
      ],
      [
        'geography as an array',
        withBody((b) => Object.assign(b, { geography: [] })),
      ],
      [
        'missing proximity',
        withBody(
          (b) => delete (b.geography as Partial<Body['geography']>).proximity,
        ),
      ],
      [
        'an unsupported geography state',
        withBody((b) =>
          Object.assign(b.geography.proximity, { state: 'approximate' }),
        ),
      ],
      [
        'known affiliation without a place',
        withBody((b) =>
          Object.assign(b.geography, {
            administrativeAffiliation: { state: 'known' },
          }),
        ),
      ],
      [
        'unknown affiliation with a place',
        withBody((b) =>
          Object.assign(b.geography.administrativeAffiliation, {
            state: 'unknown',
          }),
        ),
      ],
      [
        'not-applicable proximity with places',
        withBody((b) =>
          Object.assign(b.geography.proximity, { state: 'not-applicable' }),
        ),
      ],
      [
        'not-verified proximity without places',
        withBody((b) =>
          Object.assign(b.geography, { proximity: { state: 'not-verified' } }),
        ),
      ],
      [
        'an affiliation place as an array',
        withBody((b) =>
          Object.assign(b.geography.administrativeAffiliation, { place: [] }),
        ),
      ],
      [
        'a numeric place designation',
        withBody((b) =>
          Object.assign(b.geography.proximity.places[0], { designation: 7 }),
        ),
      ],
      [
        'a null proximity place',
        withBody((b) =>
          Object.assign(b.geography.proximity, { places: [null] }),
        ),
      ],
      [
        'missing changeReason',
        withBody((b) => delete (b as Partial<Body>).changeReason),
      ],
      [
        'a numeric changeReason',
        withBody((b) => Object.assign(b, { changeReason: 1 })),
      ],
      [
        'a null changeReason',
        withBody((b) => Object.assign(b, { changeReason: null })),
      ],
    ])('rejects a malformed request: %s', async (_label, body) => {
      expectProblem(await post(body), 400);
      expect(execute).not.toHaveBeenCalled();
      expectNoWrite();
    });

    it('does not echo submitted values in validation details', async () => {
      const secret = 'private-synthetic-value-0042';
      const response = await post(
        withBody((b) => Object.assign(b.names[0], { roles: [secret] })),
      );
      expectProblem(response, 400);
      expect(JSON.stringify(response.body)).not.toContain(secret);
    });
  });

  describe('application outcomes', () => {
    it.each<[string, (body: Body & Record<string, unknown>) => void]>([
      ['a blank name text', (b) => Object.assign(b.names[0], { text: '   ' })],
      ['a blank change reason', (b) => Object.assign(b, { changeReason: ' ' })],
      ['an empty role list', (b) => Object.assign(b.names[0], { roles: [] })],
      ['an empty name list', (b) => Object.assign(b, { names: [] })],
      ['no current-common name', (b) => b.names.shift()],
      [
        'resolved identity without facts',
        (b) => Object.assign(b.identityContext, { facts: [] }),
      ],
      [
        'an unresolved identity (D01: not admissible)',
        (b) =>
          Object.assign(b, {
            identityContext: {
              status: 'unresolved',
              reason: 'Same-name place',
            },
          }),
      ],
      [
        'known proximity with no places',
        (b) =>
          Object.assign(b.geography.proximity, { state: 'known', places: [] }),
      ],
      [
        'a blank place designation',
        (b) =>
          Object.assign(b.geography.administrativeAffiliation.place, {
            designation: '',
          }),
      ],
    ])(
      'returns 422 for domain-invalid input (%s), with no write',
      async (_label, edit) => {
        expectProblem(await post(withBody(edit)), 422);
        expect(execute).toHaveBeenCalledTimes(1);
        expectNoWrite();
      },
    );

    it('returns 403 for an authenticated principal without the grant, before admission, persistence or audit', async () => {
      f.data.grants = [];
      expectProblem(await post(validBody()), 403);
      // Unauthorized domain-invalid content is still 403: authority is checked first.
      expectProblem(
        await post(withBody((b) => Object.assign(b, { changeReason: ' ' }))),
        403,
      );
      expectNoWrite();
    });

    it('creates with 201 and returns only the creation receipt', async () => {
      const response = await post(validBody()).expect(201);
      expect(response.headers['content-type']).toMatch(/^application\/json/);
      expect(response.headers['cache-control']).toBe('no-store');
      expect(Object.keys(response.body)).toEqual(['villageId']);
      expect(typeof response.body.villageId).toBe('string');
      expect(response.body.villageId.trim()).not.toBe('');

      expect(insert).toHaveBeenCalledTimes(1);
      const [village, transaction] = insert.mock.calls[0];
      expect(village.id.value).toBe(response.body.villageId);
      expect(village.names.map((n: { text: string }) => n.text)).toEqual([
        'Synthetic Village',
        'Synthetic Historical',
      ]);
      expect(village.names[0].context).toEqual({
        language: 'en',
        script: undefined,
        temporalContext: undefined,
      });

      expect(append).toHaveBeenCalledTimes(1);
      const event = append.mock.calls[0][0];
      expect(event.action).toBe('VillageCreated');
      expect(event.reason).toBe('Synthetic HTTP admission');
      expect(event.transaction).toBe(transaction);
      expect(f.auth.actor(event.actor)).toEqual({
        id: 'synthetic-principal',
        kind: 'human',
      });
      expect(f.commits).toHaveBeenCalledTimes(1);
    });

    it('passes only a plain content command and the trusted context to the handler', async () => {
      await post(
        withBody((b) =>
          Object.assign(b, {
            geography: {
              administrativeAffiliation: { state: 'not-applicable' },
              proximity: { state: 'unknown' },
            },
          }),
        ),
      ).expect(201);
      const [command, context] = execute.mock.calls[0];
      expect(Object.getPrototypeOf(command)).toBe(Object.prototype);
      expect(Object.getPrototypeOf(command.names[0])).toBe(Object.prototype);
      expect(Object.getPrototypeOf(command.names[0].context)).toBe(
        Object.prototype,
      );
      expect(command).toStrictEqual({
        names: [
          {
            text: 'Synthetic Village',
            roles: ['current-common'],
            context: { language: 'en' },
          },
          { text: 'Synthetic Historical', roles: ['historical'] },
        ],
        identityContext: {
          status: 'resolved',
          facts: [{ kind: 'place', description: 'Synthetic location context' }],
        },
        geography: {
          administrativeAffiliation: { state: 'not-applicable' },
          proximity: { state: 'unknown' },
        },
        changeReason: 'Synthetic HTTP admission',
      });
      // The context is the guard-minted one for this session, never body data.
      const resolution = await f.auth.resolve(context);
      expect(resolution.status).toBe('resolved');
      if (resolution.status !== 'resolved') throw new Error('unresolved');
      expect(f.auth.actor(resolution.principal)).toEqual({
        id: 'synthetic-principal',
        kind: 'human',
      });

      // Unresolved identity maps with only supplied fields (then fails D01 as 422).
      execute.mockClear();
      await post(
        withBody((b) =>
          Object.assign(b, {
            identityContext: {
              status: 'unresolved',
              reason: 'Same-name place',
            },
          }),
        ),
      ).expect(422);
      expect(execute.mock.calls[0][0].identityContext).toStrictEqual({
        status: 'unresolved',
        reason: 'Same-name place',
      });
      expect(execute.mock.calls[0][0].geography).toStrictEqual({
        administrativeAffiliation: {
          state: 'known',
          place: { designation: 'Synthetic Governorate', kind: 'governorate' },
        },
        proximity: {
          state: 'not-verified',
          places: [{ designation: 'Synthetic Neighbour' }],
        },
      });
    });

    it('returns 409 for a Village ID conflict, without audit or commit', async () => {
      insert.mockRejectedValue(new VillageIdConflictError());
      expectProblem(await post(validBody()), 409);
      expect(insert).toHaveBeenCalledTimes(1);
      expect(append).not.toHaveBeenCalled();
      expect(f.commits).not.toHaveBeenCalled();
    });

    it('returns a safe 503 for a non-conflict persistence failure', async () => {
      insert.mockRejectedValue(new Error('duplicate key in private_table'));
      const response = await post(validBody());
      expectProblem(response, 503);
      expect(JSON.stringify(response.body)).not.toContain('private');
      expect(f.commits).not.toHaveBeenCalled();
    });

    it('rolls back and returns a safe 503 when audit evidence fails', async () => {
      append.mockRejectedValue(new Error('private audit storage details'));
      const response = await post(validBody());
      const problem = expectProblem(response, 503);
      expect(problem.detail).toBe('The request could not be completed.');
      expect(JSON.stringify(response.body)).not.toContain('private');
      expect(insert).toHaveBeenCalledTimes(1);
      expect(f.commits).not.toHaveBeenCalled();
    });

    it('denies with 503 and no commit when no audit provider is composed', async () => {
      await app.close();
      await start(false);
      expectProblem(await post(validBody()), 503);
      expect(f.commits).not.toHaveBeenCalled();
    });
  });
});
