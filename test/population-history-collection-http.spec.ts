import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import {
  ListEligiblePopulationHistoryHandler,
  type PopulationHistoryCandidateRepository,
  type PopulationHistoryEligibility,
} from '../src/modules/population/application/query/list-eligible-population-history.handler';
import {
  PopulationObservationId,
  PopulationReferencePeriod,
  PopulationReferencePeriodPrecision,
  PopulationReferencePeriodQualifier,
  PopulationValueKind,
} from '../src/modules/population/domain';
import { identityFixture } from './support/identity-fixture';
import {
  eligiblePopulationFixture,
  mountPopulationHistoryCollection,
  populationHistoryPath,
} from './support/population-history-collection-http';

const village = 'Village:synthetic';
const path = populationHistoryPath(village);
const id = PopulationObservationId.from('fixture-eligible');
const largeCount = '900719925474099312345678901';
const knownYear = PopulationReferencePeriod.known({
  value: '2024',
  precision: PopulationReferencePeriodPrecision.Year,
});
const protectedMetadata = {
  observationId: id.value,
  villageId: village,
  recordedAt: 'private time',
  definition: 'unclassified definition',
  coverage: 'unclassified coverage',
  incompletenessReasons: ['unknown-source'],
  source: 'private source',
  citation: 'private locator',
  audit: 'private audit',
  creator: 'private person',
  rights: 'private rights evidence',
  eligibility: 'private classification',
};
const projection = {
  ...protectedMetadata,
  populationCount: largeCount,
  populationValueKind: PopulationValueKind.Projected,
  referencePeriod: knownYear,
  referencePeriodQualifier: PopulationReferencePeriodQualifier.MidYear,
};
const unavailableProblem = {
  type: 'about:blank',
  title: 'Service Unavailable',
  status: 503,
  detail: 'The request could not be completed.',
};

describe('fixture-only Population history HTTP collection', () => {
  let app: NestExpressApplication | undefined;
  let fixture: Awaited<ReturnType<typeof identityFixture>>;

  const villageEligibility = jest.fn<
    ReturnType<PopulationHistoryEligibility['village']>,
    Parameters<PopulationHistoryEligibility['village']>
  >();
  const observation = jest.fn<
    ReturnType<PopulationHistoryEligibility['observation']>,
    Parameters<PopulationHistoryEligibility['observation']>
  >();
  const listCandidateIds = jest.fn<
    ReturnType<PopulationHistoryCandidateRepository['listCandidateIds']>,
    Parameters<PopulationHistoryCandidateRepository['listCandidateIds']>
  >();
  const readEligible = jest.fn<
    ReturnType<PopulationHistoryCandidateRepository['readEligible']>,
    Parameters<PopulationHistoryCandidateRepository['readEligible']>
  >();
  const eligibility = { village: villageEligibility, observation };
  const repository = { listCandidateIds, readEligible };

  beforeEach(async () => {
    fixture = await identityFixture();
    villageEligibility.mockReset().mockResolvedValue('eligible');
    observation.mockReset().mockResolvedValue(eligiblePopulationFixture);
    listCandidateIds.mockReset().mockResolvedValue([id]);
    readEligible.mockReset().mockResolvedValue([projection]);
  });

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  async function start(withEligibility = true) {
    app = await mountPopulationHistoryCollection(
      repository,
      fixture.auth,
      withEligibility ? eligibility : undefined,
    );
    const http = request(app.getHttpServer());
    return {
      get: (url: string) =>
        http.get(url).set('Authorization', `Bearer ${fixture.issued.token}`),
    };
  }

  it('projects eligible history for a valid synthetic session', async () => {
    const http = await start();
    await http
      .get(path)
      .expect('Cache-Control', 'no-store')
      .expect(200, {
        items: [
          {
            populationCount: largeCount,
            populationValueKind: 'projected',
            referencePeriod: {
              state: 'known',
              value: '2024',
              precision: 'year',
              qualifier: 'mid-year',
            },
          },
        ],
      });
    const expectedVillage = expect.objectContaining({ value: village });
    expect(villageEligibility.mock.calls).toEqual([
      [expectedVillage],
      [expectedVillage],
    ]);
    expect(observation.mock.calls).toEqual([
      [expectedVillage, id],
      [expectedVillage, id],
    ]);
    expect(readEligible).toHaveBeenCalledWith(
      expect.objectContaining({ value: village }),
      [id],
    );
    expect(villageEligibility.mock.invocationCallOrder[0]).toBeLessThan(
      listCandidateIds.mock.invocationCallOrder[0],
    );
    expect(observation.mock.invocationCallOrder[0]).toBeLessThan(
      readEligible.mock.invocationCallOrder[0],
    );
    expect(readEligible.mock.invocationCallOrder[0]).toBeLessThan(
      villageEligibility.mock.invocationCallOrder[1],
    );
    expect(villageEligibility.mock.invocationCallOrder[1]).toBeLessThan(
      observation.mock.invocationCallOrder[1],
    );
  });

  it('projects only the approved Source title after the final field recheck', async () => {
    const sourceAttribution = {
      title: 'Fictional register',
      locator: 'private locator',
    };
    readEligible.mockResolvedValue([{ ...projection, sourceAttribution }]);
    const http = await start();
    const denied = await http.get(path).expect(200);
    expect(denied.body.items[0]).not.toHaveProperty('sourceAttribution');

    observation.mockResolvedValue({
      ...eligiblePopulationFixture,
      sourceAttribution: 'eligible',
    });
    const allowed = await http.get(path).expect(200);
    expect(allowed.body.items[0].sourceAttribution).toEqual({
      title: sourceAttribution.title,
    });

    observation
      .mockResolvedValueOnce({
        ...eligiblePopulationFixture,
        sourceAttribution: 'eligible',
      })
      .mockResolvedValueOnce({
        ...eligiblePopulationFixture,
        sourceAttribution: 'unavailable',
      });
    const rechecked = await http.get(path).expect(200);
    expect(rechecked.body.items[0]).not.toHaveProperty('sourceAttribution');
  });

  it.each([
    ['ineligible', 404],
    ['unavailable', 503],
  ] as const)(
    'withholds history when Village eligibility becomes %s during the read and returns %i',
    async (decision, status) => {
      readEligible.mockImplementationOnce(async () => {
        await Promise.resolve();
        villageEligibility.mockResolvedValueOnce(decision);
        return [projection];
      });

      const http = await start();
      const response = await http
        .get(path)
        .expect('Cache-Control', 'no-store')
        .expect('Content-Type', /problem\+json/)
        .expect(status);

      const expectedVillage = expect.objectContaining({ value: village });
      expect(villageEligibility.mock.calls).toEqual([
        [expectedVillage],
        [expectedVillage],
      ]);
      expect(observation.mock.calls).toEqual([[expectedVillage, id]]);
      expect(observation.mock.invocationCallOrder[0]).toBeLessThan(
        readEligible.mock.invocationCallOrder[0],
      );
      expect(readEligible.mock.invocationCallOrder[0]).toBeLessThan(
        villageEligibility.mock.invocationCallOrder[1],
      );
      if (status === 404) {
        listCandidateIds.mockResolvedValueOnce(null);
        const missing = await http
          .get(populationHistoryPath('missing-village'))
          .expect(404);
        expect(response.body).toEqual(missing.body);
        expect(response.body).not.toHaveProperty('items');
      } else {
        expect(response.body).toEqual(unavailableProblem);
      }
    },
  );

  it.each([
    ['record', 'ineligible'],
    ['populationCount', 'ineligible'],
    ['referencePeriod', 'ineligible'],
    ['sourceUseRights', 'ineligible'],
    ['disclosureRights', 'ineligible'],
    ['disclosureRights', 'unavailable'],
  ] as const)(
    'returns 503 without partial history when %s becomes %s during the read',
    async (field, decision) => {
      const secondId = PopulationObservationId.from('second-fixture');
      listCandidateIds.mockResolvedValue([id, secondId]);
      readEligible.mockImplementationOnce(async () => {
        await Promise.resolve();
        observation.mockImplementation(async (_village, observationId) =>
          observationId.value === secondId.value
            ? { ...eligiblePopulationFixture, [field]: decision }
            : eligiblePopulationFixture,
        );
        return [
          { populationCount: '7', referencePeriod: knownYear },
          projection,
        ];
      });

      const http = await start();
      await http
        .get(path)
        .expect('Cache-Control', 'no-store')
        .expect('Content-Type', /problem\+json/)
        .expect(503, unavailableProblem);

      const expectedVillage = expect.objectContaining({ value: village });
      expect(readEligible.mock.calls).toEqual([
        [expectedVillage, [id, secondId]],
      ]);
      expect(observation.mock.calls).toEqual([
        [expectedVillage, id],
        [expectedVillage, secondId],
        [expectedVillage, id],
        [expectedVillage, secondId],
      ]);
      expect(observation.mock.invocationCallOrder[1]).toBeLessThan(
        readEligible.mock.invocationCallOrder[0],
      );
      expect(readEligible.mock.invocationCallOrder[0]).toBeLessThan(
        observation.mock.invocationCallOrder[2],
      );
    },
  );

  it('omits optional projection semantics when a legacy fixture does not supply them', async () => {
    readEligible.mockResolvedValueOnce([
      {
        ...projection,
        populationValueKind: undefined,
        referencePeriodQualifier: undefined,
        referencePeriod: PopulationReferencePeriod.known({
          value: '2024',
          precision: PopulationReferencePeriodPrecision.Year,
        }),
      },
    ]);
    const http = await start();
    await http.get(path).expect(200, {
      items: [
        {
          populationCount: largeCount,
          referencePeriod: {
            state: 'known',
            value: '2024',
            precision: 'year',
          },
        },
      ],
    });
  });

  it.each([
    [
      'mid-year with month precision',
      {
        referencePeriod: PopulationReferencePeriod.known({
          value: '2024-06',
          precision: PopulationReferencePeriodPrecision.Month,
        }),
      },
    ],
    [
      'mid-year with day precision',
      {
        referencePeriod: PopulationReferencePeriod.known({
          value: '2024-06-30',
          precision: PopulationReferencePeriodPrecision.Day,
        }),
      },
    ],
    [
      'mid-year with an unknown reference period',
      { referencePeriod: PopulationReferencePeriod.unknown() },
    ],
    [
      'mid-year with a reference period not created by the factory',
      {
        referencePeriod: {
          ...knownYear,
          isKnown: true,
        } as PopulationReferencePeriod,
      },
    ],
    [
      'an invalid value kind',
      { populationValueKind: 'forecast' as PopulationValueKind },
    ],
    [
      'an invalid qualifier',
      {
        referencePeriodQualifier:
          'end-year' as PopulationReferencePeriodQualifier,
      },
    ],
  ] as const)('returns 503 for %s', async (_scenario, metadata) => {
    readEligible.mockResolvedValueOnce([{ ...projection, ...metadata }]);

    const http = await start();
    await http
      .get(path)
      .expect('Cache-Control', 'no-store')
      .expect('Content-Type', /problem\+json/)
      .expect(503, unavailableProblem);
  });

  it('returns 503 without partial items when one of two projections has invalid metadata', async () => {
    const secondId = PopulationObservationId.from('second-fixture');
    listCandidateIds.mockResolvedValueOnce([id, secondId]);
    readEligible.mockResolvedValueOnce([
      projection,
      {
        ...projection,
        referencePeriod: PopulationReferencePeriod.unknown(),
      },
    ]);

    const http = await start();
    await http
      .get(path)
      .expect('Cache-Control', 'no-store')
      .expect('Content-Type', /problem\+json/)
      .expect(503, unavailableProblem);
  });

  it('returns an empty collection for an eligible Village with no observations', async () => {
    listCandidateIds.mockResolvedValue([]);
    const http = await start();
    await http.get(path).expect(200, { items: [] });
    expect(observation).not.toHaveBeenCalled();
    expect(readEligible).not.toHaveBeenCalled();
  });

  it('returns the same empty collection when an excluded observation has unavailable disclosure rights', async () => {
    listCandidateIds.mockResolvedValueOnce([]).mockResolvedValueOnce([id]);
    observation.mockResolvedValueOnce({
      ...eligiblePopulationFixture,
      record: 'ineligible',
      disclosureRights: 'unavailable',
    });
    const http = await start();
    const empty = await http.get(path).expect(200, { items: [] });
    await http.get(path).expect(200, empty.body);
    expect(observation).toHaveBeenCalledTimes(1);
    expect(readEligible).not.toHaveBeenCalled();
  });

  it.each([
    ['no candidates', 404, [], 'ineligible'],
    ['all observations excluded', 404, [id], 'ineligible'],
    ['no candidates', 503, [], 'unavailable'],
    ['all observations excluded', 503, [id], 'unavailable'],
  ] as const)(
    'with %s, returns %i when final Village eligibility fails',
    async (_scenario, status, candidates, finalDecision) => {
      villageEligibility
        .mockResolvedValueOnce('eligible')
        .mockResolvedValueOnce(finalDecision);
      listCandidateIds.mockResolvedValue(candidates);
      observation.mockResolvedValue({
        ...eligiblePopulationFixture,
        record: 'ineligible',
      });
      const http = await start();
      await http
        .get(path)
        .expect('Cache-Control', 'no-store')
        .expect('Content-Type', /problem\+json/)
        .expect(
          status,
          status === 404
            ? {
                type: 'about:blank',
                title: 'Not Found',
                status: 404,
                detail: 'Not Found',
              }
            : unavailableProblem,
        );

      expect(observation).toHaveBeenCalledTimes(candidates.length);
      expect(villageEligibility).toHaveBeenCalledTimes(2);
      expect(villageEligibility.mock.invocationCallOrder[1]).toBeGreaterThan(
        observation.mock.invocationCallOrder[0] ??
          listCandidateIds.mock.invocationCallOrder[0],
      );
      expect(readEligible).not.toHaveBeenCalled();
    },
  );

  it.each(['protected', 'unclassified', 'retired'])(
    'conceals a %s Village with the same 404 as a missing Village',
    async () => {
      villageEligibility.mockResolvedValueOnce('ineligible');
      listCandidateIds.mockResolvedValueOnce(null);
      const http = await start();
      const concealed = await http
        .get(path)
        .expect('Content-Type', /problem\+json/)
        .expect(404);
      expect(listCandidateIds).not.toHaveBeenCalled();
      const missing = await http
        .get(populationHistoryPath('missing-village'))
        .expect(404);
      expect(concealed.body).toEqual(missing.body);
      expect(readEligible).not.toHaveBeenCalled();
    },
  );

  it('excludes protected, unclassified and retired records, ineligible fields, and denied U04 rights', async () => {
    const ineligible = [
      ['protected', 'record'],
      ['unclassified', 'record'],
      ['retired', 'record'],
      ['count', 'populationCount'],
      ['period', 'referencePeriod'],
      ['value-kind', 'populationValueKind'],
      ['source-use', 'sourceUseRights'],
      ['rights', 'disclosureRights'],
    ] as const;
    const denied = ineligible.map(([label]) =>
      PopulationObservationId.from(label),
    );
    listCandidateIds.mockResolvedValue([id, ...denied]);
    observation.mockImplementation(async (_village, observationId) => {
      const excluded = ineligible.find(
        ([label]) => label === observationId.value,
      );
      return excluded
        ? { ...eligiblePopulationFixture, [excluded[1]]: 'ineligible' }
        : eligiblePopulationFixture;
    });
    const http = await start();
    await http.get(path).expect(200, {
      items: [
        {
          populationCount: largeCount,
          populationValueKind: 'projected',
          referencePeriod: {
            state: 'known',
            value: '2024',
            precision: 'year',
            qualifier: 'mid-year',
          },
        },
      ],
    });
    expect(observation).toHaveBeenCalledTimes(ineligible.length + 2);
    expect(observation).toHaveBeenLastCalledWith(
      expect.objectContaining({ value: village }),
      id,
    );
    expect(readEligible).toHaveBeenCalledWith(
      expect.objectContaining({ value: village }),
      [id],
    );
  });

  it('returns 400 for invalid IDs and query controls without touching dependencies', async () => {
    const http = await start();
    for (const invalid of [
      populationHistoryPath(' '),
      populationHistoryPath('opaque\0id'),
      path + '?limit=1',
      path + '?sort=recordedAt',
      path + '?referenceYear=2024',
    ]) {
      await http
        .get(invalid)
        .expect('Content-Type', /problem\+json/)
        .expect(400);
    }
    expect(villageEligibility).not.toHaveBeenCalled();
    expect(listCandidateIds).not.toHaveBeenCalled();
  });

  it('returns a non-cacheable 400 when routing cannot decode the Village ID', async () => {
    const http = await start();
    await http
      .get('/api/v1/villages/%ZZ/population-observations')
      .expect('Cache-Control', 'no-store')
      .expect('Content-Type', /problem\+json/)
      .expect(400, {
        type: 'about:blank',
        title: 'Bad Request',
        status: 400,
        detail: 'Bad Request',
      });
    expect(villageEligibility).not.toHaveBeenCalled();
    expect(listCandidateIds).not.toHaveBeenCalled();
  });

  describe('authentication boundary', () => {
    let execute: jest.SpyInstance;

    beforeEach(() => {
      execute = jest.spyOn(
        ListEligiblePopulationHistoryHandler.prototype,
        'execute',
      );
    });

    afterEach(() => {
      execute.mockRestore();
    });

    async function expectUnauthorized(pending: request.Test) {
      const response = await pending
        .expect('Cache-Control', 'no-store')
        .expect('Content-Type', /application\/problem\+json/)
        .expect(401, {
          type: 'about:blank',
          title: 'Unauthorized',
          status: 401,
          detail: 'Unauthorized',
        });
      expect(response.body).not.toHaveProperty('items');
      expect(execute).not.toHaveBeenCalled();
      expect(villageEligibility).not.toHaveBeenCalled();
      expect(observation).not.toHaveBeenCalled();
      expect(listCandidateIds).not.toHaveBeenCalled();
      expect(readEligible).not.toHaveBeenCalled();
    }

    it('rejects a request without Authorization', async () => {
      const http = await start();
      await expectUnauthorized(http.get(path).unset('Authorization'));
    });

    it('rejects a malformed bearer token', async () => {
      const http = await start();
      await expectUnauthorized(
        http.get(path).set('Authorization', 'Bearer invalid'),
      );
    });

    it('rejects a well-formed unknown bearer token', async () => {
      const suffix = fixture.issued.token.endsWith('A') ? 'B' : 'A';
      const unknown = fixture.issued.token.slice(0, -1) + suffix;
      const http = await start();
      await expectUnauthorized(
        http.get(path).set('Authorization', `Bearer ${unknown}`),
      );
    });

    it('rejects an expired session', async () => {
      const session = [...fixture.sessions.values()].find(
        ({ id }) => id === fixture.issued.sessionId,
      );
      if (!session) throw new Error('Issued fixture session is missing.');
      session.expiresAt = new Date(0);

      const http = await start();
      await expectUnauthorized(http.get(path));
    });

    it('rejects a revoked session', async () => {
      await fixture.store.revokeSession(fixture.issued.sessionId);
      const http = await start();
      await expectUnauthorized(http.get(path));
    });

    it('authenticates a valid session and returns sanitized 503 without an eligibility provider', async () => {
      const http = await start(false);
      const findActive = jest.mocked(fixture.store.findActive);
      findActive.mockClear();

      const response = await http
        .get(path)
        .expect('Cache-Control', 'no-store')
        .expect('Content-Type', /application\/problem\+json/)
        .expect(503, unavailableProblem);

      expect(findActive).toHaveBeenCalledTimes(1);
      expect(execute).toHaveBeenCalledTimes(1);
      expect(execute).toHaveBeenCalledWith(village);
      expect(findActive.mock.invocationCallOrder[0]).toBeLessThan(
        execute.mock.invocationCallOrder[0],
      );
      expect(response.body).not.toHaveProperty('items');
      expect(listCandidateIds).not.toHaveBeenCalled();
      expect(readEligible).not.toHaveBeenCalled();
    });
  });

  it('returns 503 when Village eligibility cannot be resolved', async () => {
    villageEligibility.mockRejectedValue(new Error('private policy exception'));
    const http = await start();
    const response = await http.get(path).expect(503);
    expect(response.body.detail).toBe('The request could not be completed.');
    expect(listCandidateIds).not.toHaveBeenCalled();
  });

  it.each([
    'record',
    'populationCount',
    'referencePeriod',
    'populationValueKind',
    'sourceUseRights',
    'disclosureRights',
  ] as const)(
    'returns 503 without a partial response when a second observation has unavailable %s',
    async (field) => {
      listCandidateIds.mockResolvedValue([
        id,
        PopulationObservationId.from('second-fixture'),
      ]);
      observation
        .mockResolvedValueOnce(eligiblePopulationFixture)
        .mockResolvedValueOnce({
          ...eligiblePopulationFixture,
          [field]: 'unavailable',
        });
      const http = await start();
      const response = await http.get(path).expect(503);
      expect(response.body.detail).toBe('The request could not be completed.');
      expect(response.body).not.toHaveProperty('items');
      expect(readEligible).not.toHaveBeenCalled();
    },
  );

  it.each(['candidate discovery', 'eligible projection'])(
    'returns sanitized 503 on %s failure',
    async (phase) => {
      const failure = new Error('private SQL details');
      if (phase === 'candidate discovery')
        listCandidateIds.mockRejectedValue(failure);
      else readEligible.mockRejectedValue(failure);
      const http = await start();
      const response = await http.get(path).expect(503);
      expect(response.body.detail).toBe('The request could not be completed.');
      expect(response.body).not.toHaveProperty('items');
    },
  );
});
