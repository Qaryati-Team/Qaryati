import { NominatimVillageCandidateProvider } from '../src/modules/village/infrastructure/nominatim-village-candidate.provider';

const base = 'https://provider.invalid/nominatim';
const place = {
  display_name: ' Synthetic Village, Region ',
  osm_type: 'node',
  osm_id: 42,
  lat: '31.5',
  lon: '35.25',
};

function setup() {
  const request = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>();
  const provider = new NominatimVillageCandidateProvider(base, request);
  return { provider, request };
}

describe('Nominatim Village candidate provider', () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('returns ambiguous matches with distinct references and optional coordinates', async () => {
    const { provider, request } = setup();
    request.mockResolvedValue(
      Response.json([
        place,
        { display_name: place.display_name, osm_type: 'way', osm_id: '43' },
      ]),
    );
    await expect(provider.lookup('Synthetic Village')).resolves.toEqual({
      status: 'found',
      lookup: {
        provider: 'openstreetmap-nominatim',
        attribution: {
          text: '© OpenStreetMap contributors',
          url: 'https://www.openstreetmap.org/copyright',
        },
        verification: 'unverified',
        candidates: [
          {
            name: 'Synthetic Village, Region',
            externalReference: 'https://www.openstreetmap.org/node/42',
            coordinates: { latitude: 31.5, longitude: 35.25 },
          },
          {
            name: 'Synthetic Village, Region',
            externalReference: 'https://www.openstreetmap.org/way/43',
          },
        ],
      },
    });
    const [url, init] = request.mock.calls[0];
    expect(String(url)).toBe(
      base +
        '/search?q=Synthetic+Village&format=jsonv2&featureType=settlement&limit=5',
    );
    expect(init).toMatchObject({
      headers: {
        Accept: 'application/json',
        'User-Agent': expect.stringContaining('Qaryati'),
      },
      redirect: 'manual',
      credentials: 'omit',
      signal: expect.any(AbortSignal),
    });
  });

  it.each([
    'http://provider.invalid',
    'https://u:p@provider.invalid',
    'https://provider.invalid/?token=x',
  ])('rejects unsafe provider configuration (%s)', (url) => {
    expect(() => new NominatimVillageCandidateProvider(url)).toThrow(
      'Invalid Nominatim base URL.',
    );
  });

  it('limits concurrent and successive misses, and serves successful empty results from cache until expiry', async () => {
    jest.useFakeTimers();
    const { provider, request } = setup();
    let respond!: (response: Response) => void;
    request.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          respond = resolve;
        }),
    );
    const first = provider.lookup('Village A');
    await expect(provider.lookup('Village B')).resolves.toEqual({
      status: 'rate-limited',
    });
    respond(Response.json([]));
    await expect(first).resolves.toMatchObject({
      status: 'found',
      lookup: { candidates: [] },
    });
    jest.advanceTimersByTime(999);
    await expect(provider.lookup('Village B')).resolves.toEqual({
      status: 'rate-limited',
    });
    await expect(provider.lookup('Village A')).resolves.toMatchObject({
      status: 'found',
    });
    expect(request).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(1);
    request.mockResolvedValueOnce(Response.json([place]));
    await expect(provider.lookup('Village B')).resolves.toMatchObject({
      status: 'found',
    });
    jest.advanceTimersByTime(599_000);
    request.mockResolvedValueOnce(Response.json([place]));
    await expect(provider.lookup('Village A')).resolves.toMatchObject({
      status: 'found',
      lookup: {
        candidates: [
          expect.objectContaining({ name: 'Synthetic Village, Region' }),
        ],
      },
    });
    expect(request).toHaveBeenCalledTimes(3);
  });

  it('bounds the size of the cache', async () => {
    jest.useFakeTimers();
    const { provider, request } = setup();
    request.mockImplementation(async () => Response.json([]));
    for (let i = 0; i < 129; i++) {
      await provider.lookup(`Village ${i}`);
      jest.advanceTimersByTime(1000);
    }
    await expect(provider.lookup('Village 128')).resolves.toMatchObject({
      status: 'found',
    });
    expect(request).toHaveBeenCalledTimes(129);
    await expect(provider.lookup('Village 0')).resolves.toMatchObject({
      status: 'found',
    });
    expect(request).toHaveBeenCalledTimes(130);
  });

  it('honors Retry-After without scheduling or caching another request', async () => {
    jest.useFakeTimers();
    const { provider, request } = setup();
    request.mockResolvedValueOnce(
      new Response(null, {
        status: 429,
        headers: { 'Retry-After': '3' },
      }),
    );
    await expect(provider.lookup('Village A')).resolves.toEqual({
      status: 'rate-limited',
    });
    jest.advanceTimersByTime(2999);
    await expect(provider.lookup('Village B')).resolves.toEqual({
      status: 'rate-limited',
    });
    expect(request).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(1);
    request.mockResolvedValueOnce(Response.json([]));
    await expect(provider.lookup('Village A')).resolves.toMatchObject({
      status: 'found',
    });
    expect(request).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['a 5xx response', () => new Response(null, { status: 503 })],
    ['a redirect', () => Response.redirect('https://elsewhere.invalid/search')],
    ['invalid JSON', () => new Response('{')],
    ['a non-array payload', () => Response.json({ error: 'bad' })],
    [
      'too many candidates',
      () => Response.json(Array.from({ length: 6 }, () => place)),
    ],
    ['an invalid coordinate', () => Response.json([{ ...place, lat: '91' }])],
    [
      'an invalid reference',
      () => Response.json([{ ...place, osm_type: 'elsewhere' }]),
    ],
    [
      'an oversized declared body',
      () => new Response('[]', { headers: { 'Content-Length': '65537' } }),
    ],
    ['an oversized streamed body', () => new Response(' '.repeat(65537))],
  ])(
    'rejects %s without retry or failure caching',
    async (_label, response) => {
      jest.useFakeTimers();
      const { provider, request } = setup();
      request.mockResolvedValueOnce(response());
      await expect(provider.lookup('Village')).resolves.toEqual({
        status: 'unavailable',
      });
      expect(request).toHaveBeenCalledTimes(1);
      jest.advanceTimersByTime(1000);
      request.mockResolvedValueOnce(Response.json([]));
      await expect(provider.lookup('Village')).resolves.toMatchObject({
        status: 'found',
      });
      expect(request).toHaveBeenCalledTimes(2);
    },
  );

  it('contains connection failures without retrying', async () => {
    const { provider, request } = setup();
    request.mockRejectedValueOnce(new TypeError('Network error'));
    await expect(provider.lookup('Village')).resolves.toEqual({
      status: 'unavailable',
    });
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('uses a bounded abort signal for the response body', async () => {
    const { provider, request } = setup();
    const deadline = new AbortController();
    const timeout = jest
      .spyOn(AbortSignal, 'timeout')
      .mockReturnValue(deadline.signal);
    request.mockImplementationOnce(
      async (_url, init) =>
        new Response(
          new ReadableStream({
            start(controller) {
              init?.signal?.addEventListener('abort', () =>
                controller.error(init.signal?.reason),
              );
            },
          }),
        ),
    );
    const lookup = provider.lookup('Village');
    expect(timeout).toHaveBeenCalledWith(3000);
    deadline.abort(new DOMException('Timed out', 'TimeoutError'));
    await expect(lookup).resolves.toEqual({ status: 'unavailable' });
    expect(request).toHaveBeenCalledTimes(1);
  });
});
