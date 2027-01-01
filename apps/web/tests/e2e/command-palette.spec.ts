import { expect, test, type Page } from '@playwright/test';
import { testRepository } from './fixtures/repository-detail';

const emptyPage = {
  items: [],
  meta: { hasNextPage: false, hasPrevPage: false, itemCount: 0, page: 1, pageCount: 0, perPage: 20 },
};
const providerAccount = {
  baseUrl: null,
  displayName: 'Repovio GitHub',
  enabled: true,
  id: 'provider-1',
  lastSyncAt: null,
  providerType: 'GITHUB',
};
const repository = {
  ...testRepository(),
  enabled: true,
  id: 'repository-1',
  lastSyncAt: null,
  name: 'repovio',
  owner: 'tobiaswaelde',
  providerAccountId: 'provider-1',
  url: 'https://github.com/repovio/repovio',
  workflowRunRetentionDays: null,
};
const workflowRun = {
  completedAt: '2026-09-10T00:01:00.000Z',
  displayTitle: 'Deploy main',
  durationMs: 60_000,
  id: 'workflow-run-1',
  providerCreatedAt: '2026-09-10T00:00:00.000Z',
  providerRunId: '42',
  providerType: 'GITHUB',
  repositoryId: 'repository-1',
  repositoryName: 'repovio',
  repositoryOwner: 'tobiaswaelde',
  startedAt: '2026-09-10T00:00:00.000Z',
  status: 'SUCCESS',
  url: 'https://github.com/repovio/repovio/actions/runs/42',
  workflowName: 'Repovio deployment',
};

/** Mock the authenticated shell and empty resource endpoints used by command-palette scenarios. */
async function mockCommandPaletteShell(page: Page, role: 'SYSTEM_ADMIN' | 'VIEWER'): Promise<void> {
  await page.addInitScript(
    /** Initializes browser-side authentication and preferences before page scripts run. */ () =>
      window.localStorage.setItem('repovio.access-token', 'playwright-access-token'),
  );
  await page.route(
    /\/api\/v1\/(?:issues|pull-requests)\?/,
    /** Finds no issues or pull requests. */ (route) => route.fulfill({ json: emptyPage }),
  );
  await page.route(
    '**/api/v1/auth/me',
    /** Supplies the mocked response for `/api/v1/auth/me`. */ (route) =>
      route.fulfill({ json: { id: `playwright-${role.toLowerCase()}`, role, username: 'playwright' } }),
  );
  await page.route(
    '**/api/v1/settings',
    /** Supplies the mocked response for `/api/v1/settings`. */ (route) =>
      route.fulfill({ json: { dateTimeFormat: 'LOCALE_MEDIUM', workflowRunRetentionDays: 30 } }),
  );
  await page.route(
    '**/api/v1/dashboard/awaiting-approval',
    /** Supplies the mocked response for `/api/v1/dashboard/awaiting-approval`. */ (route) =>
      route.fulfill({ json: [] }),
  );
  await page.route(
    '**/api/v1/dashboard/failures',
    /** Supplies the mocked response for `/api/v1/dashboard/failures`. */ (route) => route.fulfill({ json: [] }),
  );
  await page.route(
    '**/api/v1/dashboard/latest-runs',
    /** Supplies the mocked response for `/api/v1/dashboard/latest-runs`. */ (route) => route.fulfill({ json: [] }),
  );
  await page.route(
    '**/api/v1/dashboard/repositories**',
    /** Supplies the mocked response for `/api/v1/dashboard/repositories**`. */ (route) => route.fulfill({ json: [] }),
  );
  await page.route(
    '**/api/v1/dashboard/trend**',
    /** Supplies the mocked response for `/api/v1/dashboard/trend**`. */ (route) => route.fulfill({ json: [] }),
  );
  await page.route(
    '**/api/v1/dashboard/summary**',
    /** Supplies the mocked response for `/api/v1/dashboard/summary**`. */ (route) =>
      route.fulfill({
        json: {
          awaitingApprovalCount: 0,
          completedCount: 0,
          medianDurationMs: null,
          queuedCount: 0,
          runningCount: 0,
          statuses: { cancelled: 0, failed: 0, skipped: 0, success: 0, unknown: 0 },
          successRate: 0,
        },
      }),
  );
  await page.route(
    '**/api/v1/workflow-runs/needs-attention**',
    /** Supplies the mocked response for `/api/v1/workflow-runs/needs-attention**`. */ (route) =>
      route.fulfill({ json: emptyPage }),
  );
  await page.route(
    /\/api\/v1\/workflow-runs(?:\?.*)?$/,
    /** Supplies the mocked response for the intercepted request. */ (route) => {
      const search = new URL(route.request().url()).searchParams.get('search');
      return route.fulfill({ json: { ...emptyPage, items: search === 'flow' ? [workflowRun] : [] } });
    },
  );
  await page.route(
    /\/api\/v1\/repositories(?:\?.*)?$/,
    /** Supplies the mocked response for the intercepted request. */ (route) => {
      const search = new URL(route.request().url()).searchParams.get('search');
      return route.fulfill({ json: { ...emptyPage, items: search === 'flow' ? [repository] : [] } });
    },
  );
  await page.route(
    /\/api\/v1\/provider-accounts(?:\?.*)?$/,
    /** Supplies the mocked response for the intercepted request. */ (route) => {
      const search = new URL(route.request().url()).searchParams.get('search');
      return route.fulfill({ json: { ...emptyPage, items: search === 'flow' ? [providerAccount] : [] } });
    },
  );
  await page.route(
    '**/api/v1/provider-accounts/authentication-options',
    /** Supplies the mocked response for `/api/v1/provider-accounts/authentication-options`. */ (route) =>
      route.fulfill({ json: { oauthProviderTypes: [] } }),
  );
  await page.route(
    '**/api/v1/repositories/repository-1',
    /** Supplies the mocked response for `/api/v1/repositories/repository-1`. */ (route) =>
      route.fulfill({ json: repository }),
  );
  await page.route(
    '**/api/v1/repositories/repository-1/workflow-filters',
    /** Supplies the mocked response for `/api/v1/repositories/repository-1/workflow-filters`. */ (route) =>
      route.fulfill({ json: [] }),
  );
  await page.route(
    '**/api/v1/repositories/repository-1/memberships',
    /** Supplies the mocked response for `/api/v1/repositories/repository-1/memberships`. */ (route) =>
      route.fulfill({ json: [] }),
  );
  await page.route(
    /\/api\/v1\/users(?:\?.*)?$/,
    /** Supplies the mocked response for the intercepted request. */ (route) => route.fulfill({ json: emptyPage }),
  );
}

/** Return the platform shortcut rendered by Nuxt UI's meta key. */
async function commandPaletteShortcut(page: Page): Promise<'Meta+K' | 'Control+K'> {
  return (await page.evaluate(
    /** Reads or updates browser state for the command palette shortcut scenario. */ () =>
      /Macintosh|Mac OS X/.test(navigator.userAgent),
  ))
    ? 'Meta+K'
    : 'Control+K';
}

test(
  'opens globally, restores focus, supports keyboard navigation, and opens resource results',
  /** Verifies opens globally, restores focus, supports keyboard navigation, and opens resource results. */ async (
    { page },
    testInfo,
  ) => {
    await mockCommandPaletteShell(page, 'SYSTEM_ADMIN');
    await page.goto('/');

    const trigger = page.getByRole('button', { name: 'Open search' });
    await expect(trigger).toHaveCount(1);
    await expect(page.getByRole('combobox', { name: 'Search', exact: true })).toHaveCount(0);
    const palette = page.getByRole('dialog', { name: 'Search', exact: true });
    const paletteSearch = page.getByPlaceholder('Search or type a command');
    const shortcut = await commandPaletteShortcut(page);

    await trigger.click();
    await expect(palette).toBeVisible();
    await expect(paletteSearch).toBeFocused();
    await page.screenshot({
      animations: 'disabled',
      path: testInfo.outputPath('command-palette-desktop.png'),
      fullPage: true,
    });
    await page.keyboard.press('Escape');
    await expect(palette).not.toBeVisible();
    await expect(trigger).toBeFocused();

    await trigger.focus();
    await page.keyboard.press(shortcut);
    await expect(palette).toBeVisible();
    await expect(paletteSearch).toBeFocused();
    await expect(palette.getByRole('option', { name: 'Dashboard', exact: true })).toHaveAttribute('data-highlighted');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await expect
      .poll(
        /** Evaluates `palette.locator('[data-highlighted]').allTextContents()` when expect.poll invokes this callback. */ () =>
          palette.locator('[data-highlighted]').allTextContents(),
      )
      .toEqual(['All runs']);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/workflow-runs$/);

    await expect(palette).not.toBeVisible();
    await page.keyboard.press(shortcut);
    await expect(palette).toBeVisible();
    await paletteSearch.fill('flow');
    await expect(palette.getByRole('option', { name: /Repovio GitHub/ })).toBeVisible();
    await expect(palette.getByRole('option', { name: /Repovio deployment/ })).toBeVisible();
    await palette
      .getByRole('option', { name: /tobiaswaelde\/repovio/ })
      .first()
      .click();
    await expect(page).toHaveURL(/\/repositories\/repository-1$/);
    await expect(page.getByRole('navigation', { name: 'Repository navigation', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Synchronization', exact: true })).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'tobiaswaelde/repovio' })).toHaveCount(0);

    await page.setViewportSize({ height: 844, width: 390 });
    await page.keyboard.press(shortcut);
    await expect(palette).toBeVisible();
    await expect
      .poll(
        /** Evaluates `page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)` when expect .poll invokes this callback. */ () =>
          page.evaluate(
            /** Reads or updates browser state for the command palette scenario. */ () =>
              document.documentElement.scrollWidth <= document.documentElement.clientWidth,
          ),
      )
      .toBe(true);
    await page.screenshot({
      animations: 'disabled',
      path: testInfo.outputPath('command-palette-mobile.png'),
      fullPage: true,
    });
  },
);

test(
  'starts the existing provider creation dialog from an administrative command',
  /** Verifies starts the existing provider creation dialog from an administrative command. */ async ({ page }) => {
    await mockCommandPaletteShell(page, 'SYSTEM_ADMIN');
    await page.goto('/');

    await page.getByRole('button', { name: 'Open search' }).click();
    const palette = page.getByRole('dialog', { name: 'Search', exact: true });
    await page.getByPlaceholder('Search or type a command').fill('Add provider account');
    await palette.getByRole('option', { name: /Add provider account/ }).click();

    const providerDialog = page.getByRole('dialog', { name: 'Add provider account' });
    await expect(providerDialog).toBeVisible();
    await providerDialog.getByRole('button', { name: 'GitHub', exact: true }).click();
    await expect(providerDialog.getByRole('button', { name: 'Verify and add provider' })).toBeEnabled();
  },
);

test(
  'starts the existing repository creation dialog from an administrative command',
  /** Verifies starts the existing repository creation dialog from an administrative command. */ async ({ page }) => {
    await mockCommandPaletteShell(page, 'SYSTEM_ADMIN');
    await page.goto('/');

    await page.getByRole('button', { name: 'Open search' }).click();
    const palette = page.getByRole('dialog', { name: 'Search', exact: true });
    await page.getByPlaceholder('Search or type a command').fill('Add repositories');
    await palette.getByRole('option', { name: /Add repositories/ }).click();

    const repositoryDialog = page.getByRole('dialog', { name: 'Add repositories' });
    await expect(repositoryDialog).toBeVisible();
    await expect(
      repositoryDialog.getByText('Add and enable a provider account before adding a repository.'),
    ).toBeVisible();
  },
);

test(
  'hides administrative navigation and creation actions from viewers',
  /** Verifies hides administrative navigation and creation actions from viewers. */ async ({ page }) => {
    await mockCommandPaletteShell(page, 'VIEWER');
    let providerSearchRequests = 0;
    await page.unroute(/\/api\/v1\/provider-accounts(?:\?.*)?$/);
    await page.route(
      /\/api\/v1\/provider-accounts(?:\?.*)?$/,
      /** Supplies the mocked response for the intercepted request. */ (route) => {
        providerSearchRequests += 1;
        return route.fulfill({ status: 403 });
      },
    );

    await page.goto('/');
    await page.getByRole('button', { name: 'Open search' }).click();
    const palette = page.getByRole('dialog', { name: 'Search', exact: true });
    await expect(palette).toBeVisible();
    await expect(palette.getByText('Provider accounts', { exact: true })).toHaveCount(0);
    await expect(palette.getByText('Add provider account', { exact: true })).toHaveCount(0);
    await expect(palette.getByText('Add repositories', { exact: true })).toHaveCount(0);

    await page.getByPlaceholder('Search or type a command').fill('provider');
    await expect(palette.getByText('No matching commands or resources found.')).toBeVisible();
    expect(providerSearchRequests).toBe(0);
  },
);

for (const role of ['SYSTEM_ADMIN', 'VIEWER'] as const) {
  test(
    `shortcut dialog supports menu, focus, keyboard, and themes for ${role}`,
    /** Verifies shortcut dialog supports menu, focus, keyboard, and themes for [role]. */ async (
      { page },
      testInfo,
    ) => {
      await mockCommandPaletteShell(page, role);
      await page.goto('/');
      const userMenu = page.getByRole('button', { name: 'playwright', exact: true });
      const dialog = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
      await userMenu.click();
      const menuItem = page.getByRole('menuitem', { name: 'Keyboard shortcuts' });
      await menuItem.focus();
      await page.keyboard.press('Enter');
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole('row')).toHaveCount(4);
      await expect(dialog.getByRole('row').filter({ hasText: 'Open search' })).toHaveCount(2);
      const close = dialog.getByRole('button', { name: 'Close', exact: true });
      await expect(close).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(close).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(close).toBeFocused();
      await page.screenshot({ animations: 'disabled', path: testInfo.outputPath('shortcuts-desktop-dark.png') });
      await page.keyboard.press('Escape');
      await expect(dialog).not.toBeVisible();
      await expect(userMenu).toBeFocused();
      await page.keyboard.press('?');
      await expect(dialog).toBeVisible();
      await page.keyboard.press('?');
      await expect(dialog).not.toBeVisible();
      await expect(userMenu).toBeFocused();
      await page.keyboard.press('/');
      const search = page.getByPlaceholder('Search or type a command');
      await expect(search).toBeFocused();
      await page.keyboard.press('?');
      await expect(dialog).not.toBeVisible();
      await page.keyboard.press('Escape');
      await userMenu.focus();
      await page.setViewportSize({ width: 390, height: 844 });
      await page.evaluate(
        /** Reads or updates browser state for the command palette scenario. */ () => {
          document.documentElement.classList.remove('dark');
          document.documentElement.classList.add('light');
        },
      );
      await page.keyboard.press('?');
      await expect(dialog).toBeVisible();
      await expect
        .poll(
          /** Evaluates `page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)` when expect.poll invokes this callback. */ () =>
            page.evaluate(
              /** Reads or updates browser state for the command palette scenario. */ () =>
                document.documentElement.scrollWidth <= window.innerWidth,
            ),
        )
        .toBe(true);
      await page.screenshot({ animations: 'disabled', path: testInfo.outputPath('shortcuts-mobile-light.png') });
      await close.click();
      await expect(dialog).not.toBeVisible();
      await expect(userMenu).toBeFocused();
    },
  );
}

test(
  'documents and runs Command+K on macOS and slash after navigation',
  /** Verifies documents and runs Command+K on macOS and slash after navigation. */ async ({ page }) => {
    await mockCommandPaletteShell(page, 'VIEWER');
    await page.addInitScript(
      /** Initializes browser-side authentication and preferences before page scripts run. */ () =>
        Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' }),
    );
    await page.goto('/');
    const menu = page.getByRole('button', { name: 'playwright', exact: true });
    await menu.click();
    await page.getByRole('menuitem', { name: 'Keyboard shortcuts' }).click();
    const dialog = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
    await expect(dialog.getByRole('row').filter({ hasText: 'Open search' }).filter({ hasText: '⌘' })).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(menu).toBeFocused();
    await page.keyboard.press('Meta+K');
    const palette = page.getByRole('dialog', { name: 'Search', exact: true });
    await expect(palette).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByRole('link', { name: 'All runs', exact: true }).click();
    await page.getByRole('button', { name: 'Open search' }).focus();
    await page.keyboard.press('/');
    await expect(page.getByPlaceholder('Search or type a command')).toBeFocused();
    await page.keyboard.press('Escape');
    await menu.focus();
    await page.keyboard.press('?');
    await expect(dialog).toBeVisible();
  },
);

test(
  'keeps editable controls and other dialogs isolated from global search shortcuts',
  /** Verifies keeps editable controls and other dialogs isolated from global search shortcuts. */ async ({ page }) => {
    await mockCommandPaletteShell(page, 'SYSTEM_ADMIN');
    await page.goto('/');
    const shortcut = await commandPaletteShortcut(page);
    const palette = page.getByRole('dialog', { name: 'Search', exact: true });
    await page.getByRole('button', { name: 'Open search' }).click();
    await page.getByPlaceholder('Search or type a command').fill('Add provider account');
    await page.getByRole('option', { name: /Add provider account/ }).click();
    const providerDialog = page.getByRole('dialog', { name: 'Add provider account' });
    await expect(providerDialog).toBeVisible();
    await providerDialog.getByRole('button', { name: 'GitHub', exact: true }).click();
    const input = providerDialog.getByRole('textbox').first();
    await input.fill('');
    await input.press('/');
    await expect(input).toHaveValue('/');
    await input.press(shortcut);
    await expect(palette).not.toBeVisible();
    await providerDialog.getByRole('button', { name: 'Close', exact: true }).focus();
    await page.keyboard.press('/');
    await page.keyboard.press(shortcut);
    await expect(providerDialog).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Search', exact: true })).not.toBeVisible();
  },
);

for (const locale of ['en', 'de'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(
      `unified search layout in ${locale} and ${theme}`,
      /** Verifies unified search layout in [locale] and [theme]. */ async ({ page }, testInfo) => {
        await mockCommandPaletteShell(page, 'VIEWER');
        await page
          .context()
          .addCookies([{ name: 'repovio-locale', value: locale, url: testInfo.project.use.baseURL! }]);
        await page.addInitScript(
          /** Initializes browser-side authentication and preferences before page scripts run. */ (mode) =>
            window.localStorage.setItem('nuxt-color-mode', mode),
          theme,
        );
        await page.goto('/');
        const title = locale === 'de' ? 'Suche' : 'Search';
        const trigger = page.getByRole('button', { name: locale === 'de' ? 'Suche öffnen' : 'Open search' });
        await expect(trigger).toHaveCount(1);
        await expect(trigger).toBeVisible();
        await expect(page.locator('html')).toHaveClass(new RegExp(theme));
        for (const width of [1440, 390]) {
          await page.setViewportSize({ width, height: 900 });
          await expect(trigger).toBeVisible();
          await expect
            .poll(
              /** Evaluates `(await trigger.boundingBox())!.height` when expect.poll invokes this callback. */ async () =>
                (await trigger.boundingBox())!.height,
            )
            .toBeLessThanOrEqual(40);
          await expect(trigger.locator('[data-slot="label"]')).toHaveCSS('white-space', 'nowrap');
          await page.screenshot({ animations: 'disabled', path: testInfo.outputPath(`search-trigger-${width}.png`) });
          await trigger.click();
          const palette = page.getByRole('dialog', { name: title, exact: true });
          await expect(palette).toBeVisible();
          await expect(palette.getByRole('textbox')).toBeFocused();
          await expect
            .poll(
              /** Evaluates `page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)` when expect .poll invokes this callback. */ () =>
                page.evaluate(
                  /** Reads or updates browser state for the command palette scenario. */ () =>
                    document.documentElement.scrollWidth <= window.innerWidth,
                ),
            )
            .toBe(true);
          await page.screenshot({ animations: 'disabled', path: testInfo.outputPath(`search-dialog-${width}.png`) });
          await page.keyboard.press('Escape');
          await expect(trigger).toBeFocused();
        }
      },
    );
  }
}

test(
  'closing cancels active requests and reopening starts with an empty search',
  /** Verifies closing cancels active requests and reopening starts with an empty search. */ async ({ page }) => {
    await mockCommandPaletteShell(page, 'SYSTEM_ADMIN');
    const pending: Array<() => Promise<void>> = [];
    await page.route(
      /\/api\/v1\/(?:issues|provider-accounts|pull-requests|repositories|workflow-runs)\?/,
      /** Supplies the mocked response for the intercepted request. */ async (route) => {
        if (new URL(route.request().url()).searchParams.get('search') !== 'obsolete') {
          return route.fulfill({ json: emptyPage });
        }
        await new Promise<void>(
          /** Defers the obsolete search response until the test explicitly releases it. */ (resolve) => {
            pending.push(
              /** Completes the delayed search response or tolerates its cancellation. */ async () => {
                try {
                  await route.fulfill({ json: { ...emptyPage, items: [] } });
                } catch {
                  // Closing the search should abort the intercepted request.
                } finally {
                  resolve();
                }
              },
            );
          },
        );
      },
    );
    await page.goto('/');
    const trigger = page.getByRole('button', { name: 'Open search' });
    await trigger.click();
    const input = page.getByPlaceholder('Search or type a command');
    const palette = page.getByRole('dialog', { name: 'Search', exact: true });
    const failedRequests: string[] = [];
    page.on(
      'requestfailed',
      /** Handles 'requestfailed' events for this subscription. */ (request) => {
        if (request.url().includes('search=obsolete')) failedRequests.push(request.url());
      },
    );
    await input.fill('obsolete');
    await expect
      .poll(/** Evaluates `pending.length` when expect.poll invokes this callback. */ () => pending.length)
      .toBe(5);
    await page.keyboard.press('Escape');
    await expect(palette).not.toBeVisible();
    await expect
      .poll(
        /** Evaluates `failedRequests.length` when expect.poll invokes this callback. */ () => failedRequests.length,
      )
      .toBe(5);
    await expect(trigger).toBeFocused();
    await trigger.click();
    await expect(input).toHaveValue('');
    await Promise.all(pending.map(/** Projects each entry using `complete()`. */ (complete) => complete()));
    await expect(palette.getByRole('option', { name: 'Dashboard', exact: true })).toBeVisible();
    await expect(palette).not.toContainText('obsolete');
  },
);
