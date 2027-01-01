import { expect, test, type Page } from '@playwright/test';

import { expectNoHorizontalOverflow, mockWorkspace } from './fixtures/workspace';

/** Pages from the bug report with the parts that failed there. */
const reportedPages = [
  { empty: 'No repositories are tracked.', parts: 'Repositories, Webhook status', path: '/repositories' },
  { parts: 'Issues, Summary, Filter options, Repository filter', path: '/issues' },
  { parts: 'Pull requests, Summary, Filter options, Repository filter', path: '/pull-requests' },
  { parts: 'Package updates, Summary, Approved updates', path: '/updates' },
  { parts: 'Workflow runs, Repository filter', path: '/workflow-runs' },
  { parts: 'Alerts, Summary, Filter options', path: '/alerts/dependencies' },
  { parts: 'Notifications, Recipients and repositories', path: '/notifications' },
  { parts: 'Delivery history', path: '/notifications/history' },
  { parts: 'Provider accounts', path: '/admin/providers' },
  { parts: 'Users', path: '/admin/users' },
];

/** Locate the common message of the page. */
function pageError(page: Page) {
  return page.locator('[data-page-error]');
}

for (const { empty, parts, path } of reportedPages) {
  test(
    `shows one error with all failed parts on ${path}`,
    /** Provides the callback of test. */ async ({ page }) => {
      await mockWorkspace(page, { fail: /** Fails every request. */ () => true });
      await page.goto(path);

      await expect(pageError(page)).toHaveText(new RegExp(`^Could not load: ${parts}\\s*Try again$`));
      await expect(pageError(page)).toHaveCount(1);
      await expect(page.getByText('Not available', { exact: true })).toBeVisible();
      if (empty) await expect(page.getByText(empty)).toHaveCount(0);
      for (const width of [1169, 390]) {
        await page.setViewportSize({ height: 800, width });
        await expectNoHorizontalOverflow(page);
      }
    },
  );
}

test(
  'keeps the issues usable when only the repository filter fails',
  /** Verifies that it keeps the issues usable when only the repository filter fails. */ async ({ page }) => {
    let fail = true;
    await mockWorkspace(page, { fail: /** Fails one request at first. */ (path) => fail && path === 'repositories' });
    await page.goto('/issues');

    await expect(pageError(page)).toContainText('Could not load: Repository filter');
    await expect(page.getByText('No matching work items.')).toBeVisible();

    fail = false;
    await pageError(page).getByRole('button', { name: 'Try again' }).click();
    await expect(pageError(page)).toHaveCount(0);
  },
);

test(
  'keeps parts in the message that fail again',
  /** Verifies that it keeps parts in the message that fail again. */ async ({ page }) => {
    let recovered = false;
    await mockWorkspace(page, {
      fail: /** Keeps one request failing. */ (path) => !recovered || path === 'package-updates/overview',
    });
    await page.goto('/updates');
    await expect(pageError(page)).toContainText('Package updates, Summary, Approved updates');

    recovered = true;
    await pageError(page).getByRole('button', { name: 'Try again' }).click();
    await expect(pageError(page)).toHaveText(/^Could not load: Summary\s*Try again$/);
  },
);
