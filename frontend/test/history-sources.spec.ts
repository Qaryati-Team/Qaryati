import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const fixture = '/test/fixtures/history-sources.html';

test('renders explicitly synthetic accounts, uncertainty and safe attribution without backend requests', async ({
  page,
}) => {
  const backendRequests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/api/') || request.method() !== 'GET')
      backendRequests.push(request.url());
  });
  await page.goto(fixture);
  await expect(
    page.getByRole('region', { name: 'History & Heritage' }),
  ).toBeVisible();
  await expect(
    page.getByText('Synthetic demonstration', { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('article')).toHaveCount(3);
  await expect(
    page.getByRole('heading', { name: 'An imagined gathering place' }),
  ).toBeVisible();
  await expect(
    page.getByText('Evidence not reviewed', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Evidence unresolved', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Competing evidence', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Accounts differ', { exact: true }),
  ).toBeVisible();
  await expect(page.getByText('Meaning revision 2')).toBeVisible();
  await expect(page.getByText(/Meaning revision/)).toHaveCount(1);
  await expect(page.getByText('Fictional community notebook')).toBeVisible();
  await expect(page.getByText('DEMO-NOTE-01')).toBeVisible();
  await expect(page.getByText('Illustrative leaf A')).toBeVisible();
  await expect(page.getByText('Source unknown', { exact: true })).toBeVisible();
  await expect(
    page.getByText('Source details restricted', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Citation not provided', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Additional source metadata is restricted.'),
  ).toBeVisible();
  await expect(
    page.getByText(
      'This account is not presented as verified historical fact.',
    ),
  ).toHaveCount(3);
  await expect(page.getByRole('link')).toHaveCount(0);
  expect(backendRequests).toEqual([]);
});

for (const [state, message, role] of [
  ['loading', 'Loading history and heritage', 'status'],
  ['empty', 'No history to display', 'status'],
  ['ready-empty', 'No history to display', 'status'],
  ['restricted', 'History restricted', null],
  ['unavailable', 'History unavailable', 'alert'],
] as const) {
  test(`provides accessible ${state} feedback without records`, async ({
    page,
  }) => {
    await page.goto(`${fixture}?state=${state}`);
    await expect(page.getByText(message, { exact: true })).toBeVisible();
    await expect(page.getByRole('article')).toHaveCount(0);
    if (role) await expect(page.getByRole(role)).toContainText(message);
    if (state === 'loading')
      await expect(page.getByRole('status')).toHaveCount(1);
  });
}

test('omits undisclosed summary, origin, revision and citations instead of inventing values', async ({
  page,
}) => {
  await page.goto(`${fixture}?state=withheld`);
  await expect(
    page.getByText('Summary not disclosed in this presentation.'),
  ).toBeVisible();
  await expect(
    page.getByText('No permitted citation references are available.'),
  ).toBeVisible();
  await expect(page.getByText(/Meaning revision/)).toHaveCount(0);
  await expect(page.getByText(/Origin context:/)).toHaveCount(0);
  await page.goto(`${fixture}?state=source-unavailable`);
  await expect(
    page.getByText('Source unavailable', { exact: true }),
  ).toBeVisible();
});

test('conceals raw records rather than rendering their protected fields', async ({
  page,
}) => {
  await page.goto(`${fixture}?state=raw`);
  await expect(
    page.getByText('History restricted', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Source details restricted', { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('article')).toHaveCount(0);
  expect(await page.locator('body').innerText()).not.toContain('SECRET');
  expect(await page.locator('body').innerHTML()).not.toContain('SECRET');
});

test('DTO boundary rejects absent permission, raw private fields and hostile accessors; snapshots safe text', async ({
  page,
}) => {
  await page.goto(fixture);
  const checks = await page.evaluate(async () => {
    const modulePath = '/src/features/history-sources/presentation.ts';
    const { createHistoryPresentation, createCitationPresentation } =
      await import(modulePath);
    const base = {
      visibility: 'permitted',
      heading: 'Synthetic',
      uncertainty: 'uncertain',
      evidence: 'unreviewed',
      citations: [],
    };
    const rejected = (fn: () => unknown) => {
      try {
        fn();
        return false;
      } catch {
        return true;
      }
    };
    let getterInvoked = false;
    const hostile = Object.defineProperty({ ...base }, 'summary', {
      get() {
        getterInvoked = true;
        return { visibility: 'permitted', text: 'SECRET' };
      },
    });
    const citation = createCitationPresentation({
      state: 'attributed',
      visibility: 'permitted',
      reference: 'DEMO',
      locator: '<script>synthetic</script>',
    });
    const summary = {
      visibility: 'permitted',
      text: 'Original synthetic text',
    };
    const item = createHistoryPresentation({
      ...base,
      summary,
      citations: [citation],
    });
    summary.text = 'Changed';
    return {
      noPermission: rejected(() =>
        createHistoryPresentation({ ...base, visibility: undefined }),
      ),
      noSourcePermission: rejected(() =>
        createCitationPresentation({ state: 'attributed', title: 'SECRET' }),
      ),
      rawContact: rejected(() =>
        createCitationPresentation({
          state: 'attributed',
          visibility: 'permitted',
          privateContact: 'SECRET',
        }),
      ),
      restrictedLocator: rejected(() =>
        createCitationPresentation({ state: 'restricted', locator: 'SECRET' }),
      ),
      undisclosedSummary: rejected(() =>
        createHistoryPresentation({ ...base, summary: { text: 'SECRET' } }),
      ),
      verifiedFlag: rejected(() =>
        createHistoryPresentation({ ...base, verified: true }),
      ),
      accessor: rejected(() => createHistoryPresentation(hostile)),
      throwingProxy: rejected(() =>
        createHistoryPresentation(
          new Proxy(
            {},
            {
              ownKeys() {
                throw new Error('SECRET');
              },
            },
          ),
        ),
      ),
      getterInvoked,
      snapshot: item.summary.text,
      frozen:
        Object.isFrozen(item) &&
        Object.isFrozen(item.summary) &&
        Object.isFrozen(item.citations) &&
        Object.isFrozen(citation),
      restrictedByDefault: citation.metadata === 'restricted',
    };
  });
  expect(checks).toEqual({
    noPermission: true,
    noSourcePermission: true,
    rawContact: true,
    restrictedLocator: true,
    undisclosedSummary: true,
    verifiedFlag: true,
    accessor: true,
    throwingProxy: true,
    getterInvoked: false,
    snapshot: 'Original synthetic text',
    frozen: true,
    restrictedByDefault: true,
  });
});

for (const theme of ['light', 'dark']) {
  for (const width of [390, 768, 1440]) {
    test(`${theme}: responsive and accessible at ${width}px`, async ({
      page,
    }, testInfo) => {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(`${fixture}?theme=${theme}`);
      await page.evaluate(() => document.fonts.ready);
      const articles = page.getByRole('article');
      const first = await articles.nth(0).boundingBox();
      const second = await articles.nth(1).boundingBox();
      expect(first).not.toBeNull();
      expect(second).not.toBeNull();
      if (width >= 1024) expect(Math.abs(first!.y - second!.y)).toBeLessThan(2);
      else expect(second!.y).toBeGreaterThan(first!.y + first!.height);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      expect(
        (
          await new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
            .analyze()
        ).violations,
      ).toEqual([]);
      if (theme === 'light' && width !== 768)
        await page.screenshot({
          path: testInfo.outputPath(`history-${width}.png`),
          fullPage: true,
        });
      await page.goto(`${fixture}?theme=${theme}&state=long`);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await expect(
        page.getByText('Attribution available', { exact: true }),
      ).toBeVisible();
    });
  }
}

test('does not register a public history catalog route', async ({ page }) => {
  await page.goto('/history');
  await expect(
    page.getByRole('heading', { name: 'Page not found' }),
  ).toBeVisible();
});
