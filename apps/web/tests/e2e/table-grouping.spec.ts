import { expect, type Locator, type Page, test } from '@playwright/test';

import { mockWorkspace } from './fixtures/workspace';

const lists = [
  ['/issues', 'issues'],
  ['/pull-requests', 'pull-requests'],
  ['/workflow-runs', 'workflow-runs'],
  ['/workflow-runs/needs-attention', 'workflow-runs/needs-attention'],
  ['/workflows/awaiting-approval', 'workflow-runs/awaiting-approval'],
  ['/alerts/dependencies', 'security-alerts'],
  ['/updates', 'package-updates'],
  ['/repositories', 'repositories'],
  ['/jobs', 'jobs/repository-sync'],
  ['/notifications', 'notification-channels/query'],
  ['/notifications/history', 'notification-deliveries/query'],
  ['/admin/users', 'users'],
  ['/admin/providers', 'provider-accounts'],
] as const;

/** Answer requests for groups and return their parameters. */
async function mockGroups(page: Page, list: string): Promise<{ by: string; where: string }[]> {
  const requests: { by: string; where: string }[] = [];
  await page.route(
    `**/api/v1/${list}/group-by?**`,
    /** Returns a named group and one without a value. */ (route) => {
      const query = new URL(route.request().url()).searchParams;
      const [field] = JSON.parse(query.get('by')!) as [string];
      const where = query.get('where')!;
      requests.push({ by: field, where });
      const inner = where.includes('value-1');
      return route.fulfill({
        json: {
          items: [
            { _count: { _all: inner ? 5 : 2 }, [field]: 'value-1' },
            { _count: { _all: inner ? 4 : 1 }, [field]: null },
          ],
          labels: { 'value-1': `Example of ${field}` },
        },
      });
    },
  );
  return requests;
}

/** Divide the table by the first offered field. */
async function addGrouping(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Group by', exact: true }).click();
  await page.getByRole('combobox', { name: 'Select grouping field' }).click();
  await page.getByRole('option').first().click();
  await page.getByRole('button', { name: 'Add grouping' }).click();
}

/** Find a group by its number of records. */
function groupButton(scope: Locator | Page, count: number): Locator {
  return scope.getByRole('button', { name: new RegExp(`${count} items`) });
}

for (const [path, list] of lists) {
  test(
    `groups ${path} on two levels`,
    /** Verifies the groups and the records of one table. */ async ({ page }) => {
      await mockWorkspace(page);
      const requests = await mockGroups(page, list);
      await page.goto(path);
      await addGrouping(page);
      await page.getByRole('combobox', { name: 'Select grouping field' }).click();
      await page.getByRole('option').first().click();
      await page.getByRole('button', { name: 'Add grouping' }).click();
      await expect(page.getByRole('button', { name: 'Add grouping' })).toBeDisabled();
      await page.keyboard.press('Escape');

      const outer = groupButton(page, 2);
      await expect(outer).toHaveAttribute('aria-expanded', 'false');
      await expect(page.getByRole('table').and(page.locator('main table'))).toHaveCount(0);
      await outer.press('Enter');
      const inner = groupButton(page, 4);
      await expect(inner).toBeVisible();
      expect(requests.at(-1)!.by).not.toBe(requests.at(0)!.by);
      expect(requests.at(-1)!.where).toContain('value-1');

      const records = page.waitForRequest(
        /** Matches the records of both groups. */ (request) => {
          const url = new URL(request.url());
          const where = url.searchParams.get('where') ?? '';
          return url.pathname === `/api/v1/${list}` && where.includes('value-1') && where.includes('null');
        },
      );
      await inner.click();
      await records;
      await expect(page.locator('main table')).toBeVisible();

      await page.reload();
      await expect(groupButton(page, 2)).toHaveAttribute('aria-expanded', 'false');
    },
  );
}

test(
  'reports groups that cannot be loaded once and loads them again',
  /** Verifies the message of the page. */ async ({ page }) => {
    await mockWorkspace(page);
    let available = false;
    await page.route(
      '**/api/v1/issues/group-by?**',
      /** Fails until the server is available again. */ (route) =>
        available
          ? route.fulfill({ json: { items: [{ _count: { _all: 3 }, state: 'OPEN' }] } })
          : route.fulfill({ json: { message: 'Failed' }, status: 500 }),
    );
    await page.goto('/issues');
    await addGrouping(page);
    await page.keyboard.press('Escape');
    await expect(page.getByText('Could not load: Groups')).toHaveCount(1);
    available = true;
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(groupButton(page, 3)).toBeVisible();
    await expect(page.getByText('Could not load: Groups')).toHaveCount(0);
  },
);

test(
  'shows groups on a narrow screen',
  /** Verifies the layout without horizontal scrolling. */ async ({ page }) => {
    await page.setViewportSize({ height: 800, width: 360 });
    await mockWorkspace(page);
    await mockGroups(page, 'issues');
    await page.goto('/issues');
    await addGrouping(page);
    await page.keyboard.press('Escape');
    await groupButton(page, 2).click();
    await expect(page.locator('main table')).toBeVisible();
    const overflow = await page.evaluate(
      /** Compares the page with the window. */ () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  },
);
