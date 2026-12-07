import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import process from 'node:process';

const [, , tokenFile, port = '3188'] = process.argv;
assert(
  tokenFile && /^[0-9]{1,5}$/.test(port),
  'Supply a local token file and port.',
);
const readerToken = (await readFile(tokenFile, 'utf8')).trim();
assert(/^qar_[A-Za-z0-9_-]{43}$/.test(readerToken));
const prefix = `http://127.0.0.1:${port}/api/v1`;
let requests = 0;

async function call(path, status = 200, { auth = false, method = 'GET' } = {}) {
  const response = await fetch(prefix + path, {
    method,
    headers: auth ? { Authorization: 'Bearer ' + readerToken } : {},
    redirect: 'error',
  });
  assert.equal(response.status, status, `${method} ${path}`);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  requests++;
  return response.json();
}

const villages = new Map([
  ['بورين', [3044, 32.18452, 35.25015, 7]],
  ['بيتا', [12503, 32.142272, 35.2856583, 6]],
  ['سبسطية', [3430, 32.27562, 35.19873, 6]],
  ['عورتا', [7550, 32.16108, 35.28388, 6]],
  ['تل', [5525, 32.20068, 35.21293, 5]],
]);

function citations(rows) {
  assert(rows.length > 0);
  for (const row of rows) {
    assert(
      row.title &&
        row.publisher &&
        row.locator &&
        row.modification &&
        row.attribution,
    );
    assert.equal(row.accessedOn, '2026-12-06');
    assert.equal(new URL(row.revisionUrl).protocol, 'https:');
    assert.equal(new URL(row.licenseUrl).protocol, 'https:');
    assert(!('sourceId' in row));
  }
}

const list = await call('/villages');
assert.equal(list.items.length, villages.size);
assert.deepEqual(
  new Set(list.items.map(({ displayName }) => displayName)),
  new Set(villages.keys()),
);
for (const { id, displayName } of list.items) {
  const path = '/villages/' + id;
  const [expected, latitude, longitude, claimCount] = villages.get(displayName);
  const detail = await call(path);
  assert.equal(detail.displayName, displayName);
  assert(detail.englishName);
  assert.equal(detail.governorate, 'Nablus Governorate');
  assert.deepEqual(
    [detail.point.latitude, detail.point.longitude],
    [latitude, longitude],
  );
  assert(detail.nearbyPlaces.length > 0);
  assert(!('pcbsMatchingCode' in detail));
  citations(detail.citations);

  const population = (
    await call(path + '/population-observations', 200, { auth: true })
  ).items;
  assert.equal(population.length, displayName === 'عورتا' ? 2 : 1);
  const projection = population.find(
    ({ populationValueKind }) => populationValueKind === 'projected',
  );
  assert.equal(projection.populationCount, String(expected));
  assert.deepEqual(projection.referencePeriod, {
    state: 'known',
    value: '2021',
    precision: 'year',
    qualifier: 'mid-year',
  });
  citations([projection.sourceAttribution]);
  assert.equal(projection.sourceAttribution.license, 'CC BY 4.0');
  if (displayName === 'عورتا') {
    const census = population.find(
      ({ populationValueKind }) => populationValueKind === 'observed',
    );
    assert.equal(census.populationCount, '7054');
    assert.match(census.basis, /adjusted census total/);
    assert.equal(census.referencePeriod.value, '2017');
    assert.equal(census.sourceAttribution.license, 'CC0 1.0');
  }

  const claims = (await call(path + '/knowledge-claims', 200, { auth: true }))
    .items;
  assert.equal(claims.length, claimCount);
  for (const { claimId, citations: sources, topic, qualifier } of claims) {
    assert(topic && qualifier);
    citations(sources);
    const reply = await call(path + '/knowledge-claims/' + claimId, 200, {
      auth: true,
    });
    assert.equal(reply.claimId, claimId);
    assert(!('meaningRevision' in reply) && !('evidenceVersion' in reply));
  }
  await call(path + '/population-observations', 401);
  await call(path + '/knowledge-claims', 401);
}
assert.deepEqual(Object.keys(list.items[0]).sort(), ['displayName', 'id']);
const firstPage = await call('/villages?limit=2');
assert(firstPage.page.hasMore);
assert.equal(
  (await call('/villages?limit=2&cursor=' + firstPage.page.nextCursor)).items
    .length,
  2,
);
await call('/villages?classification=Public', 400);
await call('/villages', 404, { method: 'POST' });
await call('/villages/unknown', 404);

const collection = JSON.parse(
  await readFile(
    new URL(
      '../../docs/architecture/api/apidog-real-data-02.postman_collection.json',
      import.meta.url,
    ),
    'utf8',
  ),
);
for (const { name, request } of collection.item) {
  assert.equal(request.method, 'GET');
  assert(request.url.startsWith('{{baseUrl}}/'));
  const response = await call(request.url.slice('{{baseUrl}}'.length), 200, {
    auth: request.auth.type === 'bearer',
  });
  if (name === 'Arabic search' || name === 'English search') {
    assert.equal(response.items.length, 1);
    assert.equal(response.items[0].displayName, 'بورين');
  }
  if (name === 'Sebastia World Heritage') {
    assert.match(response.statement, /79 ha/);
    assert(
      response.citations.some(({ license }) => license === 'CC BY-SA 4.0'),
    );
  }
}
process.stdout.write(
  `${requests} local HTTP checks passed, including all ${collection.item.length} Apidog collection requests.\n`,
);
