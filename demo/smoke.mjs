import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import process from 'node:process';

const [, , tokenFile, port = '3300'] = process.argv;
assert(
  tokenFile && /^\d{1,5}$/.test(port),
  'Supply a token file and localhost API port.',
);
const tokens = JSON.parse(await readFile(tokenFile, 'utf8'));
for (const name of [
  'contributor',
  'verifier',
  'retirement',
  'ungranted',
  'expired',
  'revoked',
]) {
  if (!/^qar_[A-Za-z0-9_-]{43}$/.test(tokens[name])) {
    throw new Error(`Missing or invalid ${name} demo session.`);
  }
}

const create = {
  names: [{ text: 'Demo Smoke Village', roles: ['current-common'] }],
  identityContext: {
    status: 'resolved',
    facts: [{ kind: 'place', description: 'Fictional smoke location' }],
  },
  geography: {
    administrativeAffiliation: { state: 'unknown' },
    proximity: { state: 'unknown' },
  },
  changeReason: 'Synthetic demo smoke creation',
};
const edit = {
  expectedRevision: 1,
  changeReason: 'Synthetic demo smoke update',
  names: [{ text: 'Demo Smoke Workshop', roles: ['current-common'] }],
};

async function check(
  label,
  expected,
  path,
  { method = 'GET', token, body } = {},
) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch(`http://127.0.0.1:${port}/api/v1${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    redirect: 'error',
    signal: AbortSignal.timeout(5000),
  });
  assert.equal(response.status, expected, label);
  if (path.includes('/population-observations'))
    assert.equal(response.headers.get('cache-control'), 'no-store', label);
  if (expected >= 400) {
    assert.match(
      response.headers.get('content-type') ?? '',
      /^application\/problem\+json/,
    );
  }
  const result = await response.json();
  if (expected >= 400) assert.equal(result.status, expected, label);
  process.stdout.write(`${label}: ${expected}\n`);
  return result;
}

const health = await check('Database ready', 200, '/health');
assert.deepEqual(health, { status: 'ok', database: 'up' });
const { items } = await check('Eligible Village list', 200, '/villages');
assert.deepEqual(items, [
  { id: 'final01-demo-orchard', displayName: 'Demo Orchard' },
  { id: 'final01-demo-ridge', displayName: 'Demo Ridge' },
]);
const village = await check(
  'Eligible Village detail',
  200,
  '/villages/final01-demo-orchard',
);
assert.deepEqual(village, items[0]);
await check('Unlisted Village', 404, '/villages/final01-demo-editable');

const search = await check(
  'Search approved Village names',
  200,
  '/villages?q=ORCH',
);
assert.deepEqual(search.items, [items[0]]);
const filter = await check(
  'Filter exact approved Village name',
  200,
  '/villages?name=Demo%20Ridge',
);
assert.deepEqual(filter.items, [items[1]]);
const pageQuery = '/villages?sort=-name&limit=1';
const firstPage = await check(
  'Descending Village order and first page',
  200,
  pageQuery,
);
assert.deepEqual(firstPage.items, [items[1]]);
assert.equal(firstPage.page.hasMore, true);
assert.equal(typeof firstPage.page.nextCursor, 'string');
const finalPage = await check(
  'Next Village page',
  200,
  pageQuery + '&cursor=' + encodeURIComponent(firstPage.page.nextCursor),
);
assert.deepEqual(finalPage, {
  items: [items[0]],
  page: { hasMore: false, nextCursor: null },
});
await check('Invalid Village page size', 400, '/villages?limit=101');
const hiddenSearch = await check(
  'Unlisted Village omitted from search',
  200,
  '/villages?q=workshop&limit=1',
);
assert.deepEqual(hiddenSearch, {
  items: [],
  page: { hasMore: false, nextCursor: null },
});

const populationPath = '/villages/final01-demo-orchard/population-observations';
await check('Population history requires authentication', 401, populationPath);
const history = await check(
  'Authenticated Population history with Source attribution',
  200,
  populationPath,
  { token: tokens.ungranted },
);
assert.deepEqual(history, {
  items: [
    {
      populationCount: '1200',
      referencePeriod: { state: 'known', value: '2020', precision: 'year' },
      sourceAttribution: { title: 'Fictional Coursework Population Register' },
    },
    {
      populationCount: '1350',
      referencePeriod: {
        state: 'known',
        value: '2024-05-16',
        precision: 'day',
      },
      sourceAttribution: { title: 'Fictional Coursework Population Register' },
    },
  ],
});
const emptyHistory = await check(
  'Eligible Village with empty Population history',
  200,
  '/villages/final01-demo-ridge/population-observations',
  { token: tokens.ungranted },
);
assert.deepEqual(emptyHistory, { items: [] });
await check(
  'Hidden Village Population history',
  404,
  '/villages/final01-demo-editable/population-observations',
  { token: tokens.ungranted },
);
await check(
  'Invalid Population History query',
  400,
  populationPath + '?fields=sourceId',
  { token: tokens.ungranted },
);
await check('Revoked Population History session', 401, populationPath, {
  token: tokens.revoked,
});

for (const [label, status, token] of [
  ['Missing session', 401, undefined],
  ['Invalid session', 401, 'qar_' + 'A'.repeat(43)],
  ['Expired session', 401, tokens.expired],
  ['Revoked session', 401, tokens.revoked],
  ['Valid session without grant', 403, tokens.ungranted],
]) {
  await check(label, status, '/villages', {
    method: 'POST',
    token,
    body: create,
  });
}

const token = tokens.contributor;
await check('Invalid payload', 400, '/villages', {
  method: 'POST',
  token,
  body: {},
});
const created = await check('Scoped creation', 201, '/villages', {
  method: 'POST',
  token,
  body: create,
});
assert.equal(typeof created.villageId, 'string');
await check(
  'Created Village stays unlisted',
  404,
  '/villages/' + encodeURIComponent(created.villageId),
);
await check('Wrong Village scope', 403, '/villages/final01-demo-orchard', {
  method: 'PATCH',
  token,
  body: edit,
});
const updated = await check(
  'Scoped update',
  200,
  '/villages/final01-demo-editable',
  {
    method: 'PATCH',
    token,
    body: edit,
  },
);
assert.deepEqual(updated, { villageId: 'final01-demo-editable', revision: 2 });

const { overview, retirement } = tokens.targets;
const knowledgeCollection = (villageId) =>
  `/villages/${encodeURIComponent(villageId)}/knowledge-claims`;
const knowledgeDetail = ({ villageId, claimId }) =>
  `${knowledgeCollection(villageId)}/${encodeURIComponent(claimId)}`;
const overviewPath = knowledgeDetail(overview);
const listPath = knowledgeCollection(overview.villageId);

await check('Knowledge collection requires authentication', 401, listPath);
const knowledge = await check('Eligible Knowledge collection', 200, listPath, {
  token,
});
assert(knowledge.items.some(({ claimId }) => claimId === overview.claimId));
const statement = await check(
  'Attributed Knowledge detail',
  200,
  overviewPath,
  {
    token,
  },
);
assert.equal(statement.meaningRevision, overview.meaningRevision);
assert.equal(statement.evidenceVersion, overview.evidenceVersion);
assert(
  statement.sources.some(({ sourceTitle }) => /^Fictional/.test(sourceTitle)),
);
await check(
  'Incorrect Village does not disclose a Knowledge claim',
  404,
  knowledgeDetail({ ...overview, villageId: 'final01-demo-ridge' }),
  { token },
);

const claimInput = {
  statement: 'A fictional teaching example.',
  origins: [{ sourceId: 'fictional:source/1', locator: 'Fictional exercise' }],
  reason: 'Coursework smoke creation',
};
await check('Knowledge creation requires a grant', 403, listPath, {
  method: 'POST',
  token: tokens.ungranted,
  body: claimInput,
});
const claim = await check('Scoped Knowledge creation', 201, listPath, {
  method: 'POST',
  token,
  body: claimInput,
});
assert.equal(claim.meaningRevision, 1);
const claimPath = knowledgeDetail({ ...overview, claimId: claim.claimId });
const revisionInput = {
  expectedRevision: 1,
  statement: 'Updated fictional teaching example.',
  citations: [
    { sourceId: 'fictional:source/1', locator: 'Fictional revised exercise' },
  ],
  changeReason: 'Coursework smoke revision',
};
const revision = await check(
  'Scoped immutable Knowledge revision',
  201,
  claimPath + '/revisions',
  {
    method: 'POST',
    token,
    body: revisionInput,
  },
);
assert.deepEqual(revision, { claimId: claim.claimId, meaningRevision: 2 });
const sourceInput = {
  expectedRevision: 2,
  expectedEvidenceVersion: 2,
  citation: {
    sourceRef: 'fictional:source/2',
    locator: 'Fictional corroboration',
  },
  changeReason: 'Coursework smoke citation',
};
await check(
  'Citation with a stale meaning revision',
  409,
  claimPath + '/citations',
  {
    method: 'POST',
    token,
    body: { ...sourceInput, expectedRevision: 1 },
  },
);
const citation = await check(
  'Citation attached to the exact revision',
  201,
  claimPath + '/citations',
  {
    method: 'POST',
    token,
    body: sourceInput,
  },
);
assert.equal(citation.subjectRevision, 2);
assert.equal(citation.evidenceVersion, 3);

const assessmentInput = {
  target: {
    kind: 'knowledge_claim',
    villageId: overview.villageId,
    targetId: overview.claimId,
    revision: overview.meaningRevision,
  },
  expectedEvidenceVersion: overview.evidenceVersion,
  changeReason: 'Coursework independent assessment',
};
await check('Assessment requires authentication', 401, '/assessments', {
  method: 'POST',
  body: assessmentInput,
});
await check('Author cannot verify their own claim', 403, '/assessments', {
  method: 'POST',
  token,
  body: assessmentInput,
});
await check(
  'Verifier must submit an exact evidence version',
  409,
  '/assessments',
  {
    method: 'POST',
    token: tokens.verifier,
    body: {
      ...assessmentInput,
      expectedEvidenceVersion: overview.evidenceVersion + 1,
    },
  },
);
const assessment = await check(
  'Independent verification recorded',
  201,
  '/assessments',
  {
    method: 'POST',
    token: tokens.verifier,
    body: assessmentInput,
  },
);
assert.deepEqual(assessment, {
  claimId: overview.claimId,
  meaningRevision: overview.meaningRevision,
  assessedEvidenceVersion: overview.evidenceVersion,
});

const retirementInput = {
  target: {
    kind: 'knowledge_claim',
    villageId: retirement.villageId,
    targetId: retirement.claimId,
    expectedRevision: retirement.meaningRevision,
  },
  changeReason: 'Coursework controlled retirement',
};
await check('Retirement requires the exact scoped grant', 403, '/retirements', {
  method: 'POST',
  token: tokens.verifier,
  body: retirementInput,
});
const retired = await check(
  'Authorized controlled retirement',
  201,
  '/retirements',
  {
    method: 'POST',
    token: tokens.retirement,
    body: retirementInput,
  },
);
assert.deepEqual(retired, { claimId: retirement.claimId });
await check('Retired detail is hidden', 404, knowledgeDetail(retirement), {
  token,
});
const remaining = await check(
  'Retired claim is absent from the current collection',
  200,
  knowledgeCollection(retirement.villageId),
  { token },
);
assert(!remaining.items.some(({ claimId }) => claimId === retirement.claimId));
