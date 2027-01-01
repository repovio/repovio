import { expect, type Locator, type Page, test } from '@playwright/test';

import { mockWorkspace } from './fixtures/workspace';

/** Create an issue or pull request in the form of its list. */
function createEntry(id: string, number: string, title: string) {
  return { id, number, repositoryName: 'shop', repositoryOwner: 'example', state: 'OPEN', title };
}

/** Answer the search of a list by its text and by an exact number. */
async function mockList(page: Page, list: string, found: object[], exact: object[] = []): Promise<void> {
  await page.route(
    new RegExp(`/api/v1/${list}\\?`),
    /** Distinguishes both requests by their filter. */ (route) => {
      const items = new URL(route.request().url()).searchParams.get('where') ? exact : found;
      return route.fulfill({ json: { items, meta: { itemCount: items.length, page: 1, pageCount: 1, perPage: 20 } } });
    },
  );
}

/** Open the search with the keyboard and enter a text. */
async function searchFor(page: Page, text: string): Promise<Locator> {
  await page.getByRole('button', { name: 'Open search' }).click();
  const dialog = page.getByRole('dialog', { exact: true, name: 'Search' });
  await dialog.getByPlaceholder('Search or type a command').fill(text);
  return dialog;
}

for (const text of ['#264', '264']) {
  test(
    `finds the number ${text} first`,
    /** Verifies exact numbers and the links. */ async ({ page }) => {
      await mockWorkspace(page);
      await mockList(
        page,
        'issues',
        [createEntry('issue-9', '1264', 'Newer issue')],
        [createEntry('issue-1', '264', 'Search crash')],
      );
      await mockList(page, 'pull-requests', [createEntry('pull-1', '264', 'Repair search')]);
      await page.goto('/');
      const dialog = await searchFor(page, text);
      const options = dialog.getByRole('option');
      await expect(options.nth(0)).toContainText('#264 Search crash');
      await expect(options.nth(1)).toContainText('#1264 Newer issue');
      await expect(options.nth(2)).toContainText('#264 Repair search');
      await options.nth(0).click();
      await expect(page).toHaveURL(/\/issues\/issue-1$/);
    },
  );
}

test(
  'names a failed kind and loads it again',
  /** Verifies independent results. */ async ({ page }) => {
    let failing = true;
    await mockWorkspace(page, { fail: /** Fails for issues. */ (path) => failing && path === 'issues' });
    await mockList(page, 'pull-requests', [createEntry('pull-1', '7', 'Repair search')]);
    await page.goto('/');
    const dialog = await searchFor(page, 'search');
    await expect(dialog.getByRole('option', { name: /Repair search/ })).toBeVisible();
    const failure = dialog.getByRole('option', { name: /Could not load: Issues\./ });
    await expect(failure).toBeVisible();
    failing = false;
    await failure.click();
    await expect(failure).toHaveCount(0);
    await expect(dialog).toBeVisible();
  },
);

for (const [text, action] of [
  ['Add provider', 'Add provider account'],
  ['Add repository', 'Add repositories'],
  ['Add channel', 'Add notification channel'],
] as const) {
  test(
    `finds "${action}" by the text of its button`,
    /** Verifies the dialog of the action. */ async ({ page }) => {
      await mockWorkspace(page);
      await page.goto('/');
      const dialog = await searchFor(page, text);
      await dialog.getByRole('option', { name: new RegExp(`^${action}`) }).click();
      await expect(page.getByRole('dialog', { name: action })).toBeVisible();
    },
  );
}

test(
  'removes the dialog from the address when it closes',
  /** Verifies shared addresses. */ async ({ page }) => {
    await mockWorkspace(page);
    await page.goto('/notifications?dialog=add&tab=x');
    await expect(page.getByRole('dialog', { name: 'Add notification channel' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(/\/notifications\?tab=x$/);
  },
);

test(
  'ignores the dialog for users without access',
  /** Verifies viewers. */ async ({ page }) => {
    await mockWorkspace(page, { role: 'VIEWER' });
    await page.goto('/notifications?dialog=add');
    await expect(page).toHaveURL(/\/notifications$/);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  },
);

test(
  'changes the color mode and the language',
  /** Verifies actions with values. */ async ({ page }) => {
    await mockWorkspace(page);
    await page.goto('/');
    let dialog = await searchFor(page, 'color mode');
    await dialog.getByRole('option', { name: 'Change color mode' }).click();
    await dialog.getByRole('option', { exact: true, name: 'Light' }).click();
    await expect(page.locator('html')).toHaveClass(/light/);
    dialog = await searchFor(page, 'language');
    await dialog.getByRole('option', { name: 'Change language' }).click();
    await dialog.getByRole('option', { name: 'Deutsch' }).click();
    await expect(page.getByRole('button', { name: 'Suche öffnen' })).toBeVisible();
  },
);

test(
  'opens the shortcuts and signs out',
  /** Verifies the remaining actions. */ async ({ page }) => {
    await mockWorkspace(page);
    await page.route('**/api/v1/auth/signout', /** Ends the session. */ (route) => route.fulfill({ status: 204 }));
    await page.goto('/');
    let dialog = await searchFor(page, 'shortcuts');
    await dialog.getByRole('option', { name: 'Show keyboard shortcuts' }).click();
    await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible();
    await page.keyboard.press('Escape');
    dialog = await searchFor(page, 'sign out');
    await dialog.getByRole('option', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/auth\/signin/);
  },
);
