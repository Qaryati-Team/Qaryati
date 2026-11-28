import type {
  VillageCandidateLookup,
  VillageCandidateLookupResult,
  VillageCandidateProvider,
  VillagePlaceCandidate,
} from '../application/lookup-village-candidates';

export const DEFAULT_NOMINATIM_BASE_URL = 'https://nominatim.openstreetmap.org';
const SEARCH_LIMIT = 5;
const REQUEST_INTERVAL_MS = 1000;
const REQUEST_TIMEOUT_MS = 3000;
const MAX_RESPONSE_BYTES = 64 * 1024;
const CACHE_TTL_MS = 10 * 60_000;
const CACHE_LIMIT = 128;
const USER_AGENT = 'Qaryati/0.1 (+https://github.com/Qaryati-Team/Qaryati)';
const ATTRIBUTION = Object.freeze({
  text: '© OpenStreetMap contributors',
  url: 'https://www.openstreetmap.org/copyright',
});

export class NominatimVillageCandidateProvider implements VillageCandidateProvider {
  private readonly endpoint: URL;
  private readonly cache = new Map<
    string,
    { readonly expiresAt: number; readonly lookup: VillageCandidateLookup }
  >();
  private nextRequestAt = 0;
  private inFlight = false;

  constructor(
    baseUrl: string,
    private readonly request: typeof fetch = fetch,
  ) {
    const base = new URL(baseUrl);
    if (
      base.protocol !== 'https:' ||
      base.username ||
      base.password ||
      base.search ||
      base.hash
    ) {
      throw new Error('Invalid Nominatim base URL.');
    }
    base.pathname = base.pathname.replace(/\/?$/, '/');
    this.endpoint = new URL('search', base);
  }

  async lookup(query: string): Promise<VillageCandidateLookupResult> {
    const now = performance.now();
    const cached = this.cache.get(query);
    if (cached && cached.expiresAt > now) {
      return { status: 'found', lookup: cached.lookup };
    }
    this.cache.delete(query);
    if (this.inFlight || now < this.nextRequestAt) {
      return { status: 'rate-limited' };
    }

    this.inFlight = true;
    let response: Response | undefined;
    try {
      const url = new URL(this.endpoint);
      url.search = new URLSearchParams({
        q: query,
        format: 'jsonv2',
        featureType: 'settlement',
        limit: String(SEARCH_LIMIT),
      }).toString();

      const options: RequestInit = {
        headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
        redirect: 'manual',
        credentials: 'omit',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      };
      this.nextRequestAt = performance.now() + REQUEST_INTERVAL_MS;
      response = await this.request(url, options);
      if (response.status === 429) {
        const retryAfter = response.headers.get('retry-after');
        if (retryAfter) {
          const delay = /^\d+$/.test(retryAfter)
            ? Number(retryAfter) * 1000
            : Date.parse(retryAfter) - Date.now();
          if (Number.isFinite(delay)) {
            this.nextRequestAt = Math.max(
              this.nextRequestAt,
              performance.now() + delay,
            );
          }
        }
        return { status: 'rate-limited' };
      }
      if (!response.ok || response.redirected) return { status: 'unavailable' };

      const candidates = await readCandidates(response);
      const lookup = Object.freeze({
        provider: 'openstreetmap-nominatim',
        attribution: ATTRIBUTION,
        verification: 'unverified' as const,
        candidates,
      });
      if (this.cache.size === CACHE_LIMIT) {
        const oldest = this.cache.keys().next().value;
        if (oldest !== undefined) this.cache.delete(oldest);
      }
      this.cache.set(query, {
        expiresAt: performance.now() + CACHE_TTL_MS,
        lookup,
      });
      return { status: 'found', lookup };
    } catch {
      return { status: 'unavailable' };
    } finally {
      // Release unused bodies (including rejected HTTP responses).
      if (response?.body && !response.bodyUsed) {
        void response.body.cancel().catch(() => undefined);
      }
      this.inFlight = false;
    }
  }
}

async function readCandidates(
  response: Response,
): Promise<readonly VillagePlaceCandidate[]> {
  if (
    !response.body ||
    Number(response.headers.get('content-length')) > MAX_RESPONSE_BYTES
  ) {
    throw new Error('Invalid provider response size.');
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let bytes = 0;
  let json = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_RESPONSE_BYTES)
        throw new Error('Provider response too large.');
      json += decoder.decode(value, { stream: true });
    }
  } catch (error) {
    void reader.cancel().catch(() => undefined);
    throw error;
  } finally {
    reader.releaseLock();
  }

  const rows: unknown = JSON.parse(json + decoder.decode());
  if (!Array.isArray(rows) || rows.length > SEARCH_LIMIT) {
    throw new Error('Invalid provider candidate list.');
  }
  return Object.freeze(rows.map(readCandidate));
}

function readCandidate(row: unknown): VillagePlaceCandidate {
  if (!row || typeof row !== 'object')
    throw new Error('Invalid provider candidate.');
  const { display_name, osm_type, osm_id, lat, lon } = row as Record<
    string,
    unknown
  >;
  if (
    typeof display_name !== 'string' ||
    !display_name.trim() ||
    display_name.length > 500 ||
    /\p{Cc}/u.test(display_name) ||
    (osm_type !== 'node' && osm_type !== 'way' && osm_type !== 'relation')
  ) {
    throw new Error('Invalid provider candidate.');
  }
  const id =
    typeof osm_id === 'number' && Number.isSafeInteger(osm_id)
      ? String(osm_id)
      : osm_id;
  if (typeof id !== 'string' || !/^[1-9]\d{0,19}$/.test(id)) {
    throw new Error('Invalid provider reference.');
  }
  return Object.freeze({
    name: display_name.trim(),
    externalReference: `https://www.openstreetmap.org/${osm_type}/${id}`,
    ...(lat === undefined && lon === undefined
      ? {}
      : {
          coordinates: Object.freeze({
            latitude: coordinate(lat, 90),
            longitude: coordinate(lon, 180),
          }),
        }),
  });
}

function coordinate(value: unknown, limit: number): number {
  if (typeof value !== 'string' || !/^-?\d+(?:\.\d+)?$/.test(value)) {
    throw new Error('Invalid provider coordinate.');
  }
  const number = Number(value);
  if (!Number.isFinite(number) || Math.abs(number) > limit) {
    throw new Error('Provider coordinate out of range.');
  }
  return number;
}
