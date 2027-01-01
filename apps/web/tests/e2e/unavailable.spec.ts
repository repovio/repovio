import { expect, test, type Page, type Route } from '@playwright/test';

import { expectNoHorizontalOverflow, mockWorkspace, outdatedResponse } from './fixtures/workspace';

const failures: Record<string, (route: Route) => Promise<void>> = {
  /** Refuses too many requests. */
  'a rate limit': (route) => route.fulfill({ json: { statusCode: 429 }, status: 429 }),
  /** Fails inside the server. */
  'a server error': (route) => route.fulfill({ json: { statusCode: 500 }, status: 500 }),
  /** Refuses the connection. */
  'no answer': (route) => route.abort('connectionrefused'),
};

/** Mock a workspace whose session check gets the returned answer as long as it is set. */
async function mockSession(page: Page, answer: (route: Route) => Promise<void>, role?: string) {
  const session: { answer?: (route: Route) => Promise<void> } = { answer };
  await mockWorkspace(page, { role });
  await page.route(
    '**/api/v1/auth/me',
    /** Answers the intercepted request. */ (route) => (session.answer ? session.answer(route) : route.fallback()),
  );
  return session;
}

/** Locate the message. */
function message(page: Page) {
  return page.getByRole('alert').filter({ hasText: 'Repovio is temporarily unavailable' });
}

/** Locate the button that checks again. */
function retry(page: Page) {
  return page.getByRole('button', { name: 'Try again' });
}

for (const [name, answer] of Object.entries(failures))
  test(
    `keeps the address after ${name} and opens the page afterwards`,
    /** Provides the callback of test. */ async ({ page }) => {
      const session = await mockSession(page, answer);
      const requests: string[] = [];
      page.on(
        'request',
        /** Provides the callback of on. */ (request) => {
          if (request.url().includes('/api/v1/')) requests.push(new URL(request.url()).pathname);
        },
      );
      const address = '/issues?search=login#main-content';
      await page.goto(address);
      await expect(message(page)).toBeVisible();
      await expect(page).toHaveURL(address);
      await expect(page).toHaveTitle('Repovio is temporarily unavailable · Repovio');
      expect(requests.every(/** Checks one entry. */ (path) => path.endsWith('/auth/me'))).toBe(true);

      await retry(page).click();
      await expect.poll(/** Provides the callback of poll. */ () => requests.length).toBe(2);
      await expect(message(page)).toBeVisible();
      await expect(retry(page)).toBeEnabled();

      session.answer = undefined;
      await retry(page).click();
      await expect(page.getByText('No matching work items.')).toBeVisible();
      await expect(message(page)).toHaveCount(0);
      await expect(page).toHaveURL(address);
      await expect(page.getByRole('navigation', { name: 'Primary navigation' })).toBeVisible();
    },
  );

test(
  'loads the button until the session was checked',
  /** Verifies that it loads the button until the session was checked. */ async ({ page }) => {
    const session = await mockSession(page, failures['a rate limit']!);
    await page.goto('/issues');
    await expect(message(page)).toBeVisible();
    let finish = /** Replaced below. */ (): void => undefined;
    const finished = new Promise<void>(/** Provides the callback. */ (resolve) => (finish = resolve));
    session.answer = /** Provides the callback. */ async (route) => {
      await finished;
      await route.fallback();
    };
    await retry(page).click();
    await expect(retry(page)).toBeDisabled();
    await expect(message(page)).toBeVisible();
    finish();
    await expect(page.getByText('No matching work items.')).toBeVisible();
  },
);

test(
  'opens the sign-in page when the session has expired in the meantime',
  /** Verifies that it opens the sign-in page when the session has expired in the meantime. */ async ({ page }) => {
    const session = await mockSession(page, failures['a rate limit']!);
    await page.goto('/issues');
    await expect(message(page)).toBeVisible();
    session.answer = /** Provides the callback. */ (route) => route.fulfill({ json: { statusCode: 401 }, status: 401 });
    await retry(page).click();
    await expect(page).toHaveURL(/\/auth\/signin$/);
    await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
    expect(
      await page.evaluate(/** Runs in the browser page. */ () => window.localStorage.getItem('repovio.access-token')),
    ).toBeNull();
  },
);

for (const path of ['/admin/settings/system', '/alerts/dependencies'])
  test(
    `checks the access to ${path} before it opens`,
    /** Provides the callback of test. */ async ({ page }) => {
      const session = await mockSession(page, failures['a server error']!, 'VIEWER');
      await page.goto(path);
      await expect(message(page)).toBeVisible();
      await expect(page).toHaveURL(path);

      const requests: string[] = [];
      page.on('request', /** Provides the callback of on. */ (request) => requests.push(request.url()));
      session.answer = undefined;
      await retry(page).click();
      await expect(page).toHaveURL('/');
      await expect(page.getByRole('navigation', { name: 'Primary navigation' })).toBeVisible();
      expect(requests.filter(/** Keeps matching entries. */ (url) => /oidc|smtp|security-alerts\?/.test(url))).toEqual(
        [],
      );
    },
  );

test(
  'keeps the sign-in page available while the session cannot be checked',
  /** Verifies that it keeps the sign-in page available while the session cannot be checked. */ async ({ page }) => {
    await mockSession(page, failures['a server error']!);
    await page.goto('/auth/signin');
    await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
    await expect(message(page)).toHaveCount(0);
  },
);

test(
  'shows the message to signed-out users when the setup status is missing',
  /** Verifies that it shows the message to signed-out users when the setup status is missing. */ async ({ page }) => {
    await mockWorkspace(page, { signedIn: false });
    let fail = true;
    await page.route(
      '**/api/v1/auth/setup-status',
      /** Answers the intercepted request. */ (route) =>
        fail ? route.fulfill({ json: {}, status: 429 }) : route.fallback(),
    );
    await page.goto('/auth/signin');
    await expect(message(page)).toBeVisible();
    fail = false;
    await retry(page).click();
    await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
  },
);

test(
  'shows the banner for a missing database update above the message',
  /** Verifies that it shows the banner for a missing database update above the message. */ async ({ page }) => {
    await mockWorkspace(page, { schema: /** Reports a missing update. */ () => 'outdated' });
    await page.route(
      '**/api/v1/auth/me',
      /** Answers the intercepted request. */ (route) => route.fulfill(outdatedResponse),
    );
    await page.goto('/issues');
    await expect(page.locator('[data-database-update-banner]')).toHaveCount(1);
    await expect(message(page)).toBeVisible();
  },
);

for (const theme of ['light', 'dark'])
  test(
    `fits small and large screens in ${theme} mode`,
    /** Provides the callback of test. */ async ({ page }, testInfo) => {
      await page.addInitScript(
        /** Provides the callback of addInitScript. */ (mode) => window.localStorage.setItem('nuxt-color-mode', mode),
        theme,
      );
      await mockSession(page, failures['a rate limit']!);
      await page.goto('/issues');
      for (const width of [1280, 360]) {
        await page.setViewportSize({ height: 720, width });
        await expect(message(page)).toBeVisible();
        await expectNoHorizontalOverflow(page);
        await page.screenshot({ path: testInfo.outputPath(`unavailable-${theme}-${width}.png`) });
      }
    },
  );
