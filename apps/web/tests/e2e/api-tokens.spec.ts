import { expect, test, type Page } from '@playwright/test';
import type { ApiToken, CreateApiToken } from '@repovio/schemas';

import { localeMessages, mockLocalization } from './fixtures/localization';

const secret = `repovio_api_${'a'.repeat(43)}`;
const repositoryId = '30b7b20a-159a-42c7-a283-0246848d5ab3';

/** Describe stored token metadata with the fields that matter to a scenario. */
function tokenFixture(overrides: Partial<ApiToken> = {}): ApiToken {
  return {
    allRepositories: true,
    createdAt: '2026-12-01T10:00:00.000Z',
    expiresAt: null,
    id: 'token-id',
    lastUsedAt: null,
    name: 'Status script',
    permissions: ['work-items:read'],
    repositoryIds: [],
    revokedAt: null,
    runnerId: null,
    runnerName: null,
    status: 'ACTIVE',
    tokenPrefix: secret.slice(0, 20),
    userId: 'locale-user',
    username: 'locale-user',
    ...overrides,
  };
}

/** Serve token management with observable requests and controllable responses. */
async function mockTokens(page: Page, initial: ApiToken[] = []) {
  const state = {
    creations: [] as CreateApiToken[],
    failCreation: false,
    failList: false,
    release: Promise.resolve(),
    tokens: initial,
  };
  await page.route(
    /\/api\/v1\/repositories(?:\?|$)/,
    /** Offers one repository for a selection. */ (route) =>
      route.fulfill({
        json: {
          items: [{ id: repositoryId, name: 'website', owner: 'acme' }],
          meta: { hasNextPage: false, hasPrevPage: false, itemCount: 1, page: 1, pageCount: 1, perPage: 100 },
        },
      }),
  );
  await page.route(
    /\/api\/v1\/api-tokens(?:\/[^/?]+)?$/,
    /** Answers creation, revocation, and listing like the API. */ async (route) => {
      const method = route.request().method();
      if (method === 'DELETE') {
        state.tokens = state.tokens.map(
          /** Revokes the addressed token. */ (token) =>
            route.request().url().endsWith(token.id)
              ? { ...token, revokedAt: '2026-12-02T10:00:00.000Z', status: 'REVOKED' as const }
              : token,
        );
        return route.fulfill({ status: 204 });
      }
      if (method === 'POST') {
        const input = route.request().postDataJSON() as CreateApiToken;
        state.creations.push(input);
        await state.release;
        if (state.failCreation) return route.fulfill({ status: 403, json: { message: 'Forbidden' } });
        const created = tokenFixture({ ...input, expiresAt: input.expiresAt ?? null, runnerId: null });
        state.tokens = [created, ...state.tokens];
        return route.fulfill({ json: { ...created, token: secret }, status: 201 });
      }
      return state.failList ? route.fulfill({ status: 500, json: {} }) : route.fulfill({ json: state.tokens });
    },
  );
  return state;
}

test(
  'creates a token for selected repositories, shows it once, and revokes it',
  /** Verifies the complete lifecycle including the pending state. */ async ({ page }, testInfo) => {
    await mockLocalization(page, { role: 'SYSTEM_ADMIN' });
    const state = await mockTokens(page);
    let release!: () => void;
    state.release = new Promise<void>(
      /** Retains the resolver so that the test controls the response. */ (resolve) => {
        release = resolve;
      },
    );
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/admin/settings/api-tokens');
    await expect(page.getByText('You have no API tokens.')).toBeVisible();
    await page.getByRole('button', { name: 'Create token' }).click();

    const dialog = page.getByRole('dialog');
    const submit = dialog.getByRole('button', { name: 'Create token' });
    await expect(submit).toBeDisabled();
    await dialog.getByRole('textbox', { name: 'Token name' }).fill('  Status script ');
    await dialog.getByRole('checkbox', { name: 'Read issues and pull requests' }).click();
    await dialog.getByRole('checkbox', { name: 'All repositories' }).click();
    await expect(submit).toBeDisabled();
    await dialog.getByRole('button', { name: 'Repositories' }).click();
    await page.getByRole('option', { name: 'acme/website' }).click();
    await page.keyboard.press('Escape');
    await page.screenshot({ path: testInfo.outputPath('form.png') });
    await submit.click();
    await expect(submit).toBeDisabled();
    release();

    await expect(dialog.getByRole('textbox', { name: 'API token' })).toHaveValue(secret);
    await dialog.getByRole('button', { name: 'Copy token' }).click();
    expect(await page.evaluate(/** Reads the copied secret. */ () => navigator.clipboard.readText())).toBe(secret);
    await page.screenshot({ path: testInfo.outputPath('secret.png') });
    await page.mouse.click(5, 5);
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Done' }).click();
    expect(state.creations).toEqual([
      {
        allRepositories: false,
        expiresAt: null,
        name: 'Status script',
        permissions: ['work-items:read'],
        repositoryIds: [repositoryId],
        runnerId: null,
      },
    ]);

    await expect(page.getByRole('list', { name: 'API tokens' })).toContainText('Repositories: 1');
    await expect(page.locator('body')).not.toContainText(secret);
    await page.getByRole('button', { name: 'Create token' }).click();
    await expect(dialog.getByRole('textbox', { name: 'Token name' })).toHaveValue('');
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: 'Revoke' }).click();
    await expect(page.getByRole('dialog')).toContainText('Programs that use it lose access immediately.');
    await page.getByRole('dialog').getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(page.getByText('Revoked', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Revoke' })).toHaveCount(0);
  },
);

test(
  'keeps the input after a refusal and recovers from a loading error',
  /** Verifies visible errors and retries. */ async ({ page }) => {
    await mockLocalization(page, { role: 'MANAGER' });
    const state = await mockTokens(page);
    state.failList = true;
    state.failCreation = true;
    await page.goto('/admin/settings/api-tokens');
    await expect(page.getByText('Could not load: API tokens')).toBeVisible();
    state.failList = false;
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByText('You have no API tokens.')).toBeVisible();

    await page.getByRole('button', { name: 'Create token' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: 'Token name' }).fill('Script');
    await dialog.getByRole('checkbox', { name: 'Read repositories' }).click();
    await dialog.getByRole('button', { name: 'Create token' }).click();
    await expect(dialog.getByText('The token could not be created.', { exact: false })).toBeVisible();
    await expect(dialog.getByRole('textbox', { name: 'Token name' })).toHaveValue('Script');
  },
);

for (const role of ['VIEWER', 'MANAGER', 'SYSTEM_ADMIN'] as const) {
  test(
    `offers ${role} only permissions within the role`,
    /** Verifies that no unavailable permission is offered. */ async ({ page }) => {
      await mockLocalization(page, { role });
      await mockTokens(page);
      await page.goto('/admin/settings/api-tokens');
      await page.getByRole('button', { name: 'Create token' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByRole('checkbox', { name: 'Read repositories' })).toBeVisible();
      await expect(dialog.getByRole('checkbox', { name: 'Read security alerts' })).toHaveCount(
        role === 'VIEWER' ? 0 : 1,
      );
      await expect(dialog.getByRole('checkbox', { name: 'Read package updates' })).toHaveCount(0);
    },
  );
}

for (const { code, width } of [
  { code: 'en', width: 390 },
  { code: 'de', width: 1440 },
  { code: 'ar', width: 390 },
  { code: 'ur', width: 1440 },
]) {
  test(
    `fits the token overview in ${code} at ${width} pixels`,
    /** Verifies long content, tokens of other users, and direction. */ async ({ page }, testInfo) => {
      const messages = localeMessages(code).apiTokens;
      await page.setViewportSize({ height: 900, width });
      await mockLocalization(page, { role: 'SYSTEM_ADMIN' });
      await mockTokens(page, [
        tokenFixture({
          name: 'A-very-long-token-name-without-spaces-that-has-to-wrap-in-narrow-windows',
          permissions: ['repositories:read', 'work-items:read', 'workflow-runs:read', 'security-alerts:read'],
        }),
        tokenFixture({ expiresAt: '2026-12-02T10:00:00.000Z', id: 'expired', name: 'Backup', status: 'EXPIRED' }),
        tokenFixture({ id: 'other', name: 'Report', userId: 'other-user', username: 'ada' }),
      ]);
      await page
        .context()
        .addCookies([{ name: 'repovio-locale', url: testInfo.project.use.baseURL as string, value: code }]);
      await page.goto('/admin/settings/api-tokens');
      await expect(page.locator('html')).toHaveAttribute('dir', ['ar', 'ur'].includes(code) ? 'rtl' : 'ltr');
      await expect(page.getByRole('list', { name: messages.othersTitle })).toContainText(
        messages.owner.replace('{name}', 'ada'),
      );
      await expect(page.getByText(messages.status.EXPIRED, { exact: true })).toBeVisible();
      expect(
        await page.evaluate(
          /** Compares the content with the window width. */ () =>
            document.documentElement.scrollWidth <= document.documentElement.clientWidth,
        ),
      ).toBe(true);
      await page.screenshot({ fullPage: true, path: testInfo.outputPath('overview.png') });
    },
  );
}
