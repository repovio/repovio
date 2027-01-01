import { expect, test } from '@playwright/test';

import { mockWorkspace } from './fixtures/workspace';

for (const [path, area, address] of [
  ['/admin/settings/runners', 'runners', 'runners#add-a-runner'],
  ['/admin/settings/api-tokens', 'API tokens', 'api-tokens#create-a-token'],
  ['/admin/settings/mcp', 'MCP access', 'mcp#create-an-access-token'],
  ['/admin/settings/system', 'status labels', 'inbox#show-the-status-as-labels'],
  ['/admin/settings/authentication', 'single sign-on', 'authentication#openid-connect-single-sign-on'],
  ['/admin/users', 'users and roles', 'users#review-accounts'],
  ['/admin/providers', 'provider accounts', 'provider-accounts#connect-a-provider'],
  ['/notifications', 'notification channels', 'notifications#create-a-destination'],
] as const) {
  test(
    `links ${path} to its section of the handbook`,
    /** Verifies one link. */ async ({ page }, testInfo) => {
      await mockWorkspace(page);
      await page.goto(path);
      const link = page.getByRole('link', { name: `Open documentation for ${area} (new tab)` });
      await expect(link).toHaveAttribute('href', `https://repovio.de/docs/${address}`);
      await expect(link).toHaveAttribute('target', '_blank');
      await page.screenshot({ path: testInfo.outputPath('docs-link.png') });
    },
  );
}

test(
  'links the missing database update for administrators only',
  /** Verifies the banner. */ async ({ page }) => {
    await mockWorkspace(page, { schema: /** Reports a missing update. */ () => 'outdated' });
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'How to fix this' })).toHaveAttribute(
      'href',
      'https://repovio.de/docs/deployment#database-update-missing',
    );
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await mockWorkspace(page, { role: 'VIEWER', schema: /** Reports a missing update. */ () => 'outdated' });
    await page.reload();
    await expect(page.locator('[data-database-update-banner]')).toBeVisible();
    await expect(page.getByRole('link', { name: 'How to fix this' })).toHaveCount(0);
  },
);
