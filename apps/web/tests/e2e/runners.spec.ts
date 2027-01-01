import { expect, test, type Page } from '@playwright/test';
import type { CreateApiToken, CreateRunner, Runner, UpdateRunner } from '@repovio/schemas';

import { localeMessages, mockLocalization } from './fixtures/localization';

const secret = `repovio_api_${'r'.repeat(43)}`;
const repositories = [
  { id: '30b7b20a-159a-42c7-a283-0246848d5ab3', name: 'website', owner: 'acme' },
  { id: '7f0df4a5-53b0-4bb3-9d5f-4cf0f7e4ab11', name: 'api', owner: 'acme' },
];

/** Describe a stored runner with the fields that matter to a scenario. */
function runnerFixture(overrides: Partial<Runner> = {}): Runner {
  return {
    createdAt: '2026-12-01T10:00:00.000Z',
    id: '9d8c5f0e-7f43-4a3f-8a39-f0f0b3b6b7a1',
    lastSeenAt: null,
    name: 'Builder',
    repositories: [repositories[0]!],
    revokedAt: null,
    ...overrides,
  };
}

/** Serve runner administration with observable requests and controllable responses. */
async function mockRunners(page: Page, initial: Runner[] = []) {
  const state = {
    failList: false,
    release: Promise.resolve(),
    runners: initial,
    saves: [] as Array<CreateRunner | UpdateRunner>,
    status: 200,
    tokens: [] as CreateApiToken[],
  };
  await page.route(
    /\/api\/v1\/repositories(?:\?|$)/,
    /** Offers two repositories. */ (route) =>
      route.fulfill({
        json: {
          items: repositories,
          meta: { hasNextPage: false, hasPrevPage: false, itemCount: 2, page: 1, pageCount: 1, perPage: 100 },
        },
      }),
  );
  await page.route(
    /\/api\/v1\/api-tokens$/,
    /** Creates a token for the runner. */ (route) => {
      const input = route.request().postDataJSON() as CreateApiToken;
      state.tokens.push(input);
      return route.fulfill({
        json: {
          ...input,
          createdAt: '2026-12-01T10:00:00.000Z',
          id: 'token-id',
          lastUsedAt: null,
          revokedAt: null,
          runnerName: 'Builder',
          status: 'ACTIVE',
          token: secret,
          tokenPrefix: secret.slice(0, 20),
          userId: 'locale-user',
          username: 'locale-user',
        },
        status: 201,
      });
    },
  );
  await page.route(
    /\/api\/v1\/runners(?:\/[^/?]+)?$/,
    /** Answers administration like the API. */ async (route) => {
      const method = route.request().method();
      if (method === 'GET')
        return state.failList ? route.fulfill({ status: 500, json: {} }) : route.fulfill({ json: state.runners });
      if (method === 'DELETE') {
        state.runners = state.runners.map(
          /** Revokes the runner and releases its repositories. */ (runner) => ({
            ...runner,
            repositories: [],
            revokedAt: '2026-12-02T10:00:00.000Z',
          }),
        );
        return route.fulfill({ status: 204 });
      }
      const input = route.request().postDataJSON() as CreateRunner;
      state.saves.push(input);
      await state.release;
      if (state.status !== 200) return route.fulfill({ status: state.status, json: {} });
      const runner = runnerFixture({
        name: input.name,
        repositories: repositories.filter(
          /** Assigns the selected repositories. */ ({ id }) => input.repositoryIds.includes(id),
        ),
      });
      state.runners = [runner];
      return route.fulfill({ json: runner, status: method === 'POST' ? 201 : 200 });
    },
  );
  return state;
}

test(
  'adds a runner, creates its token, edits, and revokes it',
  /** Verifies the complete administration. */ async ({ page }, testInfo) => {
    await mockLocalization(page, { role: 'SYSTEM_ADMIN' });
    const state = await mockRunners(page);
    let release!: () => void;
    state.release = new Promise<void>(
      /** Retains the resolver so that the test controls the response. */ (resolve) => {
        release = resolve;
      },
    );
    await page.goto('/admin/settings/runners');
    await expect(page.getByText('No runners exist.')).toBeVisible();
    await page.getByRole('button', { name: 'Add runner' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add runner' });
    const submit = dialog.getByRole('button', { name: 'Add runner' });
    await expect(submit).toBeDisabled();
    await dialog.getByRole('textbox', { name: 'Name' }).fill(' Builder ');
    await dialog.getByRole('button', { name: 'Repositories' }).click();
    await page.getByRole('option', { name: 'acme/website' }).click();
    await page.keyboard.press('Escape');
    await submit.click();
    await expect(submit).toBeDisabled();
    release();

    const tokenDialog = page.getByRole('dialog', { name: 'Create a token for Builder' });
    await expect(tokenDialog.getByRole('textbox', { name: 'Token name' })).toHaveValue('Builder');
    await expect(tokenDialog).toContainText('This token depends on your account.');
    await expect(tokenDialog.getByRole('checkbox', { name: 'Read repositories' })).toHaveCount(0);
    await tokenDialog.getByRole('checkbox', { name: 'Set status labels' }).click();
    await page.screenshot({ path: testInfo.outputPath('token.png') });
    await tokenDialog.getByRole('button', { name: 'Create token' }).click();
    await expect(tokenDialog.getByRole('textbox', { name: 'API token' })).toHaveValue(secret);
    await tokenDialog.getByRole('button', { name: 'Done' }).click();
    expect(state.tokens).toEqual([
      {
        allRepositories: true,
        expiresAt: null,
        name: 'Builder',
        permissions: ['runner:labels'],
        repositoryIds: [],
        runnerId: runnerFixture().id,
      },
    ]);

    await page.getByRole('button', { name: 'Edit' }).click();
    const editDialog = page.getByRole('dialog', { name: 'Edit runner' });
    await expect(editDialog.getByRole('textbox', { name: 'Name' })).toHaveValue('Builder');
    await editDialog.getByRole('button', { name: 'Repositories' }).click();
    await page.getByRole('option', { name: 'acme/api' }).click();
    await page.keyboard.press('Escape');
    await editDialog.getByRole('button', { name: 'Save' }).click();
    await expect(editDialog).toBeHidden();
    await expect(page.getByRole('list', { name: 'Runners' })).toContainText('acme/website, acme/api');
    expect(state.saves).toEqual([
      { name: 'Builder', repositoryIds: [repositories[0]!.id] },
      { name: 'Builder', repositoryIds: repositories.map(/** Projects the identifier. */ ({ id }) => id) },
    ]);

    await page.getByRole('button', { name: 'Revoke' }).click();
    const confirmation = page.getByRole('dialog', { name: 'Confirm removal' });
    await expect(confirmation).toContainText('All its tokens stop working');
    await confirmation.getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(page.getByText('Revoked', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Edit' })).toHaveCount(0);
  },
);

test(
  'explains conflicts and recovers from errors',
  /** Verifies visible errors without losing input. */ async ({ page }) => {
    await mockLocalization(page, { role: 'SYSTEM_ADMIN' });
    const state = await mockRunners(page);
    state.failList = true;
    await page.goto('/admin/settings/runners');
    await expect(page.getByText('Could not load: Runners')).toBeVisible();
    state.failList = false;
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByText('No runners exist.')).toBeVisible();

    await page.getByRole('button', { name: 'Add runner' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: 'Name' }).fill('Builder');
    state.status = 409;
    await dialog.getByRole('button', { name: 'Add runner' }).click();
    await expect(dialog.getByText('Another runner already uses one of the repositories.')).toBeVisible();
    state.status = 500;
    await dialog.getByRole('button', { name: 'Add runner' }).click();
    await expect(dialog.getByText('The runner could not be saved.')).toBeVisible();
    await expect(dialog.getByRole('textbox', { name: 'Name' })).toHaveValue('Builder');
  },
);

for (const role of ['VIEWER', 'MANAGER'] as const) {
  test(
    `hides runners from the role ${role}`,
    /** Verifies navigation and direct access. */ async ({ page }) => {
      await mockLocalization(page, { role });
      await mockRunners(page);
      await page.goto('/admin/settings/api-tokens');
      await expect(page.getByRole('link', { name: 'API tokens', exact: true })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Runners' })).toHaveCount(0);
      await page.goto('/admin/settings/runners');
      await expect(page).toHaveURL('/');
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
    `fits the runner overview in ${code} at ${width} pixels`,
    /** Verifies long content, states, and direction. */ async ({ page }, testInfo) => {
      const messages = localeMessages(code).runners;
      await page.setViewportSize({ height: 900, width });
      await mockLocalization(page, { role: 'SYSTEM_ADMIN' });
      await mockRunners(page, [
        runnerFixture({
          lastSeenAt: '2026-12-02T10:00:00.000Z',
          name: 'A-very-long-runner-name-without-spaces-that-has-to-wrap-in-narrow-windows',
          repositories,
        }),
        runnerFixture({ id: 'empty', name: 'Idle', repositories: [] }),
        runnerFixture({ id: 'revoked', name: 'Old', repositories: [], revokedAt: '2026-12-02T10:00:00.000Z' }),
      ]);
      await page
        .context()
        .addCookies([{ name: 'repovio-locale', url: testInfo.project.use.baseURL as string, value: code }]);
      await page.goto('/admin/settings/runners');
      await expect(page.locator('html')).toHaveAttribute('dir', ['ar', 'ur'].includes(code) ? 'rtl' : 'ltr');
      await expect(page.getByText(messages.noRepositories, { exact: true })).toBeVisible();
      const revoked = page.getByRole('listitem').filter({ hasText: 'Old' });
      await expect(revoked).toContainText(messages.revoked);
      await expect(revoked.getByRole('button')).toHaveCount(0);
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
