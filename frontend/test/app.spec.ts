import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const themes = ['light', 'dark'] as const;
type Theme = (typeof themes)[number];

async function startInTheme(page: Page, theme: Theme) {
  if (theme === 'dark') {
    await page.addInitScript(() =>
      localStorage.setItem('qaryati.theme', 'dark'),
    );
  }
}

test('shared shell navigates with active states and manages keyboard focus', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Palestinian Heritage Archive · Qaryati');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Every Village Has a Story.',
  );
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('link', { name: 'Skip to content' }),
  ).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();

  const primary = page.getByRole('navigation', { name: 'Primary' });
  await expect(primary.getByRole('link', { name: 'Home' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await primary.getByRole('link', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
  await expect(primary.getByRole('link', { name: 'Sign in' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(page.getByRole('main')).toBeFocused();
  await expect(page.getByRole('contentinfo')).toBeVisible();
});

test('mobile navigation is keyboard operable and closes after selection', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const toggle = page.getByRole('button', { name: 'Open navigation menu' });
  const close = page.getByRole('button', { name: 'Close navigation menu' });
  const primary = page.getByRole('navigation', { name: 'Primary' });
  await expect(primary).toBeHidden();
  await toggle.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Navigation' })).toBeVisible();
  await expect(close).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(primary.getByRole('link', { name: 'Home' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.click();
  await primary.getByRole('link', { name: 'Workspace' }).click();
  await expect(
    page.getByRole('heading', { name: 'Contributor workspace', exact: true }),
  ).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(primary).toBeHidden();
  await toggle.click();
  await primary.getByRole('link', { name: 'Workspace' }).press('Enter');
  await expect(toggle).toBeFocused();
  await expect(primary).toBeHidden();
});

for (const theme of themes) {
  test.describe(theme + ' access boundaries', () => {
    test('sign-in validates the preview inputs without submitting or persisting credentials', async ({
      page,
    }) => {
      await startInTheme(page, theme);
      await page.goto('/sign-in');
      const form = page.getByRole('main').locator('form');
      const submit = form.getByRole('button', { name: 'Sign in', exact: true });
      const identifier = page.getByRole('textbox', {
        name: 'Account identifier',
      });
      const password = page.getByLabel('Password', { exact: true });
      await expect(
        page.getByText('Sign-in is unavailable', { exact: true }),
      ).toBeVisible();
      await expect(submit).toBeDisabled();
      await expect(submit).toHaveAccessibleDescription(
        /Authentication isn’t connected yet/,
      );

      await identifier.fill('   ');
      await page.keyboard.press('Tab');
      await expect(identifier).toHaveAccessibleDescription(
        'Enter an account identifier.',
      );
      await expect(identifier).toHaveAttribute('aria-invalid', 'true');
      await page.keyboard.press('Tab');
      await expect(password).toHaveAccessibleDescription('Enter a password.');

      const requests: string[] = [];
      page.on('request', (request) => requests.push(request.method()));
      await identifier.fill('preview-id');
      await expect(identifier).not.toHaveAttribute('aria-invalid');
      await password.fill('example only');
      await expect(password).toHaveAttribute('type', 'password');
      await page.getByRole('button', { name: 'Show password' }).press('Enter');
      await expect(password).toHaveAttribute('type', 'text');
      await expect(password).toHaveValue('example only');
      await page.getByRole('button', { name: 'Hide password' }).press('Enter');
      await expect(password).toHaveAttribute('type', 'password');
      await password.press('Enter');
      await expect(page).toHaveURL(/\/sign-in$/);
      await expect(submit).toBeDisabled();
      expect(requests).toEqual([]);
      expect(
        await page.evaluate(() => [
          Object.keys(localStorage),
          sessionStorage.length,
        ]),
      ).toEqual([theme === 'dark' ? ['qaryati.theme'] : [], 0]);
      expect(await page.context().cookies()).toEqual([]);
    });

    test('workspace is restricted, labels synthetic activity, and links to its sections', async ({
      page,
    }) => {
      await startInTheme(page, theme);
      await page.goto('/workspace');
      await expect(
        page.getByText('Access restricted', { exact: true }),
      ).toBeVisible();
      await expect(page.getByText('Account unavailable')).toBeVisible();
      await expect(
        page.getByText('Access required', { exact: true }),
      ).toHaveCount(3);
      await expect(page.getByText('Synthetic preview')).toBeVisible();
      await expect(
        page.getByRole('region', { name: 'Workspace tools' }).getByRole('link'),
      ).toHaveCount(0);
      const sidebar = page.getByRole('navigation', {
        name: 'Workspace sections',
      });
      await sidebar.getByRole('link', { name: 'Recent activity' }).click();
      await expect(page).toHaveURL(/#recent-activity$/);
      await expect(
        page.getByRole('heading', { name: 'Recent activity' }),
      ).toBeFocused();
      await expect(
        sidebar.getByRole('link', { name: 'Recent activity' }),
      ).toHaveAttribute('aria-current', 'location');
      await sidebar.getByRole('link', { name: 'Overview' }).click();
      await expect(
        page.getByRole('heading', { name: 'Contributor workspace' }),
      ).toBeFocused();
      await page.goto('/workspace/information/new?role=admin');
      await expect(
        page.getByRole('heading', { name: 'Page not found' }),
      ).toBeVisible();
    });
  });
}

test('loads a deferred route with feedback, then displays its content', async ({
  page,
}) => {
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/WorkspacePage.tsx*', async (route) => {
    await gate;
    await route.continue();
  });

  await page.goto('/workspace', { waitUntil: 'domcontentloaded' });
  try {
    await expect(page.getByRole('status')).toHaveText('Loading page');
  } finally {
    release();
  }
  await expect(
    page.getByRole('heading', { name: 'Contributor workspace' }),
  ).toBeVisible();
});

test('a failed route load uses the generic error screen and can be retried', async ({
  page,
}) => {
  await page.route('**/WorkspacePage.tsx*', (route) => route.abort(), {
    times: 1,
  });
  await page.goto('/workspace');
  await expect(
    page.getByRole('heading', { name: 'Something went wrong' }),
  ).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Primary' })).toBeVisible();
  await page.getByRole('button', { name: 'Reload page' }).click();
  await expect(
    page.getByRole('heading', { name: 'Contributor workspace' }),
  ).toBeVisible();
});

for (const [path, heading] of [
  ['/unknown-route', 'Page not found'],
  ['/not-found', 'Page not found'],
  ['/forbidden', 'Access restricted'],
  ['/unavailable', 'Service unavailable'],
] as const) {
  test(`renders ${path} with working recovery navigation`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: heading })).toBeVisible();
    await page.getByRole('link', { name: 'Back to home' }).click();
    await expect(page).toHaveURL('/');
  });
}

const routes = [
  '/',
  '/sign-in',
  '/workspace',
  '/forbidden',
  '/unavailable',
  '/not-found',
];

for (const theme of themes) {
  test.describe(theme + ' responsive and accessible pages', () => {
    for (const width of [320, 390, 768, 1024, 1440, 1920]) {
      test(`key pages fit the ${width}px viewport`, async ({ page }) => {
        await startInTheme(page, theme);
        await page.setViewportSize({ width, height: 900 });

        for (const path of routes) {
          await page.goto(path);
          await expect(page.locator('html')).toHaveAttribute(
            'data-theme',
            theme,
          );
          await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
          await page.evaluate(() => document.fonts.ready);
          const shell = await page
            .getByRole('main')
            .locator('.page-container')
            .boundingBox();
          expect(shell?.width, path).toBeGreaterThanOrEqual(
            Math.min(width, 1360) - 1,
          );
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth),
            path,
          ).toBeLessThanOrEqual(width);

          if (path === '/sign-in') {
            await expect(
              page.getByRole('heading', {
                name: 'Sign In to Contributor Portal',
              }),
            ).toBeVisible();
            const panel = await page
              .getByRole('main')
              .locator('form')
              .boundingBox();
            expect(panel?.x).toBeGreaterThanOrEqual(16);
            expect(panel && panel.x + panel.width).toBeLessThanOrEqual(
              width - 16,
            );
          }
        }
      });
    }

    for (const path of routes) {
      test(`passes automated WCAG checks on ${path}`, async ({ page }) => {
        await startInTheme(page, theme);
        for (const width of [390, 1440]) {
          await page.setViewportSize({ width, height: 900 });
          await page.goto(path);
          await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
          if (path === '/sign-in') {
            await page.getByLabel('Account identifier').focus();
            await page.keyboard.press('Tab');
          }
          const violations = async () =>
            (
              await new AxeBuilder({ page })
                .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
                .analyze()
            ).violations;
          expect(await violations(), width + 'px').toEqual([]);

          if (path === '/' && width === 390) {
            await page
              .getByRole('button', { name: 'Open navigation menu' })
              .click();
            expect(await violations(), 'mobile drawer').toEqual([]);
          }
        }
      });
    }
  });
}

test('defaults to light even with a dark OS preference and restores explicit choices', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto('/');
  const root = page.locator('html');
  const meta = page.locator('meta[name="theme-color"]');
  const dark = page.getByRole('button', { name: 'Switch to dark mode' });
  const light = page.getByRole('button', { name: 'Switch to light mode' });
  await expect(root).toHaveAttribute('data-theme', 'light');
  await expect(root).toHaveCSS('color-scheme', 'light');
  await expect(root).toHaveCSS('background-color', 'rgb(245, 240, 230)');
  await expect(meta).toHaveAttribute('content', '#F5F0E6');
  expect(
    await page.evaluate(() => localStorage.getItem('qaryati.theme')),
  ).toBeNull();
  await expect(dark).toHaveCSS('transition-property', 'none');

  await dark.press('Enter');
  await expect(light).toBeFocused();
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await expect(root).toHaveCSS('color-scheme', 'dark');
  await expect(root).toHaveCSS('background-color', 'rgb(23, 29, 24)');
  await expect(meta).toHaveAttribute('content', '#171D18');
  expect(await page.evaluate(() => localStorage.getItem('qaryati.theme'))).toBe(
    'dark',
  );

  await page
    .getByRole('navigation', { name: 'Primary' })
    .getByRole('link', { name: 'Sign in' })
    .click();
  await expect(root).toHaveAttribute('data-theme', 'dark');

  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    '**/src/main.tsx',
    async (route) => {
      await gate;
      await route.continue();
    },
    { times: 1 },
  );
  await page.reload({ waitUntil: 'commit' });
  try {
    await expect(root).toHaveAttribute('data-theme', 'dark');
    await expect(root).toHaveCSS('background-color', 'rgb(23, 29, 24)');
    await expect(meta).toHaveAttribute('content', '#171D18');
    await expect(page.locator('#root')).toBeEmpty();
  } finally {
    release();
  }

  await light.press('Space');
  await expect(root).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(dark).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('qaryati.theme'))).toBe(
    'light',
  );
});

test('switches themes inside the small mobile drawer and keeps the active theme on navigation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open navigation menu' }).click();
  const drawer = page.getByRole('dialog', { name: 'Navigation' });
  const root = page.locator('html');
  await drawer
    .getByRole('button', { name: 'Switch to dark mode' })
    .press('Enter');
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await drawer.getByRole('link', { name: 'Workspace' }).click();
  await expect(drawer).toBeHidden();
  await expect(
    page.getByRole('button', { name: 'Switch to light mode' }),
  ).toBeVisible();
  await expect(root).toHaveAttribute('data-theme', 'dark');
});

test('keeps theme controls usable if browser storage is blocked', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Storage disabled', 'SecurityError');
      },
    });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Switch to dark mode' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});
