import { expect, type Locator, test } from '@playwright/test';

import { createItem, mockInbox } from './fixtures/inbox';

/** Two repositories with entries in all views. */
function createItems() {
  const api = { repositoryId: 'repository-2', repositoryName: 'api' };
  return [
    createItem('item-42', { title: 'Export orders as CSV' }),
    createItem('item-41', { kind: 'PULL_REQUEST', title: 'Load product images later' }),
    createItem('item-17', { ...api, title: 'Rate limit for the sign-in' }),
    createItem('item-9', { ...api, decisions: ['WITHDRAW'], state: 'APPROVED', title: 'Approved earlier' }),
  ];
}

test(
  'groups the entries by repository and collapses groups',
  /** Verifies that it groups the entries by repository and collapses groups. */ async ({ page }) => {
    await mockInbox(page, createItems());
    await page.goto('/inbox');

    const list = page.locator('[data-inbox-list]');
    await expect(list.getByRole('button', { name: 'example/shop 2' })).toBeVisible();
    await expect(list.getByRole('link', { name: /Issue #42 New .*Export orders as CSV.*Description/ })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Inbox' }).first()).toContainText('3');
    await list.getByRole('button', { name: 'example/shop 2' }).click();
    await expect(list.getByRole('link')).toHaveCount(1);
  },
);

test(
  'keeps the view and filters after a reload',
  /** Verifies that it keeps the view and filters after a reload. */ async ({ page }) => {
    await mockInbox(page, createItems());
    await page.goto('/inbox');

    await page.getByRole('combobox', { name: 'Type' }).click();
    await page.getByRole('option', { name: 'Issues' }).click();
    await page.getByRole('combobox', { name: 'Repository' }).click();
    await page.getByRole('option', { name: 'example/api' }).click();
    const list = page.locator('[data-inbox-list]');
    await expect(list.getByRole('link')).toHaveCount(1);
    await page.getByRole('tab', { name: /In progress/ }).click();
    await expect(list.getByRole('link', { name: /Approved earlier/ })).toBeVisible();
    await expect(page).toHaveURL(/\/inbox\?view=IN_PROGRESS&kind=ISSUE&repository=repository-2$/);
    await page.reload();
    await expect(list.getByRole('link', { name: /Approved earlier/ })).toBeVisible();
    await expect(page.getByRole('combobox', { name: 'Repository' })).toHaveText('example/api');
  },
);

test(
  'explains an empty inbox and an empty filter',
  /** Verifies that it explains an empty inbox and an empty filter. */ async ({ page }) => {
    await mockInbox(page, [createItem('item-1')]);
    await page.goto('/inbox?kind=PULL_REQUEST');
    await expect(page.getByText('No entries match these filters.')).toBeVisible();
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(page.locator('[data-inbox-list]').getByRole('link')).toHaveCount(1);
    await page.getByRole('tab', { name: /In progress/ }).click();
    await expect(page.getByText('Nothing is in progress.')).toBeVisible();
  },
);

test(
  'rejects several entries together',
  /** Verifies that it rejects several entries together. */ async ({ page }) => {
    await mockInbox(page, createItems());
    await page.goto('/inbox');
    await page.getByRole('checkbox', { name: 'Select Export orders as CSV' }).click();
    await page.getByRole('checkbox', { name: 'Select Rate limit for the sign-in' }).click();
    await expect(page.getByText('2 selected')).toBeVisible();
    await page.getByRole('button', { exact: true, name: 'Reject' }).first().click();
    await expect(page.getByText('Rejected: 2').first()).toBeVisible();
    await expect(page.locator('[data-inbox-list]').getByRole('link')).toHaveCount(1);
  },
);

test(
  'moves between entries with the keyboard',
  /** Verifies that it moves between entries with the keyboard. */ async ({ page }) => {
    await mockInbox(page, createItems());
    await page.goto('/inbox');
    const rows = page.locator('[data-inbox-row]');
    await rows.first().focus();
    await page.keyboard.press('ArrowDown');
    await expect(rows.nth(1)).toBeFocused();
    await page.keyboard.press('ArrowUp');
    await expect(rows.first()).toBeFocused();
    await rows.nth(2).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/inbox\/item-17$/);
  },
);

test(
  'fits a narrow phone',
  /** Verifies that it fits a narrow phone. */ async ({ page }, testInfo) => {
    await page.setViewportSize({ height: 780, width: 360 });
    await mockInbox(page, createItems());
    await page.goto('/inbox');
    await expect(page.locator('[data-inbox-list]').getByRole('link')).toHaveCount(3);
    await page.screenshot({ path: testInfo.outputPath('inbox-list-360.png') });
    expect(
      await page.evaluate(/** Runs in the browser page. */ () => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(360);
  },
);

for (const [locale, label] of [
  ['en', 'Needs decision'],
  ['de', 'Zu entscheiden'],
] as const)
  for (const width of [360, 768, 1440])
    test(
      `shows the views with large counts in ${locale} at ${width} pixels`,
      /** Provides the callback of test. */ async ({ page }, testInfo) => {
        await page.setViewportSize({ height: 780, width });
        await page.context().addCookies([{ name: 'repovio-locale', url: 'http://127.0.0.1:3000', value: locale }]);
        await mockInbox(page, createItems());
        await page.route(
          '**/api/v1/work-items/summary',
          /** Answers the intercepted request. */ (route) =>
            route.fulfill({ json: { finished: 1234, inProgress: 27, needsDecision: 128 } }),
        );
        await page.goto('/inbox');
        const tabs = page.getByRole('tab');
        await expect(tabs).toHaveText([/128/, /27/, /1234/]);
        await expect(tabs.first()).toContainText(label);
        // The replacement font is wider and is only visible until the font of the application is loaded.
        await page.evaluate(
          /** Runs in the browser page. */ () => document.fonts.ready.then(/** Handles the result. */ () => undefined),
        );
        for (const tab of await tabs.all()) {
          await tab.click();
          await expect(tab).toHaveAttribute('aria-selected', 'true');
          const tabBox = (await tab.boundingBox())!;
          for (const text of await tab.locator('span span span').all()) {
            const box = (await text.boundingBox())!;
            expect(box.x).toBeGreaterThanOrEqual(tabBox.x);
            expect(box.x + box.width).toBeLessThanOrEqual(tabBox.x + tabBox.width);
            // Exact widths, because the browser rounds `scrollWidth` and `offsetWidth` depending on the position.
            const contentWidth = await text.evaluate(
              /** Runs in the browser page. */ (element) => {
                const range = document.createRange();
                range.selectNodeContents(element);
                return range.getBoundingClientRect().width;
              },
            );
            expect(contentWidth, `width of "${await text.textContent()}"`).toBeLessThanOrEqual(box.width + 0.1);
          }
        }
        const list = (await page.getByRole('tablist').boundingBox())!;
        const pane = (await page.getByRole('tablist').locator('xpath=../..').boundingBox())!;
        expect(Math.round(list.x - pane.x)).toBe(Math.round(pane.x + pane.width - list.x - list.width));
        await tabs.nth(1).focus();
        await page.keyboard.press('ArrowLeft');
        await expect(tabs.first()).toBeFocused();
        await expect(page.locator('[data-inbox-list]').getByRole('link')).toHaveCount(3);
        await page.screenshot({
          animations: 'disabled',
          path: testInfo.outputPath(`inbox-views-${locale}-${width}.png`),
        });
        expect(
          await page.evaluate(/** Runs in the browser page. */ () => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width);
      },
    );

for (const [locale, names] of [
  [
    'en',
    {
      clearFilters: 'Clear filters',
      clearSelection: 'Clear selection',
      loadMore: 'Load more',
      reject: 'Reject',
      repository: 'Repository',
      select: 'Select Export orders as CSV',
      type: 'Type',
    },
  ],
  [
    'de',
    {
      clearFilters: 'Filter zurücksetzen',
      clearSelection: 'Auswahl aufheben',
      loadMore: 'Mehr laden',
      reject: 'Ablehnen',
      repository: 'Repository',
      select: 'Export orders as CSV auswählen',
      type: 'Typ',
    },
  ],
] as const)
  test(
    `uses larger list controls only on narrow screens in ${locale}`,
    /** Provides the callback of test. */ async ({ baseURL, page }, testInfo) => {
      await page.context().addCookies([{ name: 'repovio-locale', url: baseURL!, value: locale }]);
      await mockInbox(page, createItems());
      // Another page of entries is available.
      await page.route(
        /\/api\/v1\/work-items\?/,
        /** Answers the intercepted request. */ (route) => {
          if (!route.request().url().includes('kind=ISSUE')) return route.fallback();
          const items = createItems().filter(
            /** Keeps matching entries. */ ({ kind, state }) => kind === 'ISSUE' && state === 'NEW',
          );
          const meta = { hasNextPage: true, hasPrevPage: false, itemCount: 200, page: 1, pageCount: 2, perPage: 100 };
          return route.fulfill({ json: { items, meta } });
        },
      );
      await page.goto('/inbox?kind=ISSUE');
      const filters = page.locator('[data-inbox-filters]');
      const list = page.locator('[data-inbox-list]');
      const selection = page.getByRole('status').filter({ hasText: /^1 / }).locator('xpath=..');
      await page.getByRole('checkbox', { name: names.select }).click();

      /** The wide layout uses the default size, like the refresh button. The narrow layout uses larger controls. */
      const checkHeights = async (controls: Locator[], width: number) => {
        const refresh = (await page.locator('[data-manual-refresh]').boundingBox())!;
        for (const control of controls)
          await expect
            .poll(
              /** Provides the callback of poll. */ async () => (await control.boundingBox())!.height,
              `${control} at ${width} pixels`,
            )
            .toBe(width < 1024 ? 36 : refresh.height);
        expect(
          await page.evaluate(/** Runs in the browser page. */ () => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width);
      };
      // The selection and the filters stay while the layout changes.
      for (const width of [1440, 1024, 768, 360]) {
        await page.setViewportSize({ height: 780, width });
        await checkHeights(
          [
            filters.getByRole('combobox', { name: names.type }),
            filters.getByRole('combobox', { name: names.repository }),
            selection.getByRole('button', { name: names.clearSelection }),
            selection.getByRole('button', { name: names.reject }),
            list.getByRole('button', { name: names.loadMore }),
          ],
          width,
        );
        await page.screenshot({ path: testInfo.outputPath(`inbox-controls-${locale}-${width}.png`) });
      }

      await page.goto('/inbox?kind=PULL_REQUEST&repository=repository-2');
      for (const width of [360, 1440]) {
        await page.setViewportSize({ height: 780, width });
        await checkHeights([list.getByRole('button', { name: names.clearFilters })], width);
      }
    },
  );
