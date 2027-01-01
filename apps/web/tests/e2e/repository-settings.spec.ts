import { expect, test, type Page } from '@playwright/test';
import type { AssignRunner, Runner } from '@repovio/schemas';

import { localeMessages } from './fixtures/localization';
import { mockRepositoryApplication, testRepository } from './fixtures/repository-detail';

const tabs = ['General', 'Webhook', 'Workflow filters', 'Updates and automation', 'Members', 'Group access'];
const values = ['general', 'webhook', 'workflow-filters', 'automation', 'members', 'groups'];

/** Find only visible, current-visit Settings content. */
function panel(page: import('@playwright/test').Page) {
  return page.locator('[data-settings-section]:visible');
}

test(
  'Settings tabs restore history and load sections only once per visit',
  /** Verify the real secondary navigation and request boundary. */ async ({ page }) => {
    const { requests } = await mockRepositoryApplication(page);
    await page.goto('/repositories/repository-1/settings');
    const navigation = page.getByRole('navigation', { name: 'Repository settings sections', exact: true });
    await expect(navigation.getByRole('link')).toHaveCount(6);
    await expect(panel(page)).toHaveAttribute('data-settings-section', 'general');
    expect(
      requests.some(
        /** Detect premature privileged supporting requests. */ (url) =>
          /webhook-configurations|workflow-filters|memberships|user-groups/.test(url),
      ),
    ).toBe(false);
    const retention = page.getByRole('spinbutton', { name: 'Workflow-run retention (days)', exact: true });
    await retention.fill('77');
    for (let index = 1; index < tabs.length; index++) {
      await navigation.getByRole('link', { name: tabs[index], exact: true }).click();
      await expect(page).toHaveURL(`/repositories/repository-1/settings?tab=${values[index]}`);
      await expect(panel(page)).toHaveAttribute('data-settings-section', values[index]);
    }
    await page.goBack();
    await expect(panel(page)).toHaveAttribute('data-settings-section', 'members');
    await page.goForward();
    await expect(panel(page)).toHaveAttribute('data-settings-section', 'groups');
    await navigation.getByRole('link', { name: 'General', exact: true }).click();
    await expect(retention).toHaveValue('77');
    await expect(page.getByRole('heading', { name: 'Members', exact: true })).toHaveCount(0);
    await navigation.getByRole('link', { name: 'Webhook', exact: true }).click();
    expect(
      requests.filter(
        /** Count safe webhook metadata loads across repeated visits. */ (url) =>
          url.includes('webhook-configurations'),
      ),
    ).toHaveLength(1);
    await expect(page).toHaveURL('/repositories/repository-1/settings?tab=webhook');
    await expect(panel(page)).toHaveAttribute('data-settings-section', 'webhook');
    await page.reload();
    await expect(panel(page)).toHaveAttribute('data-settings-section', 'webhook');
    await page.goto('/repositories/repository-2/settings');
    await expect(page.getByRole('spinbutton', { name: 'Workflow-run retention (days)', exact: true })).toHaveValue(
      '30',
    );
  },
);

for (const query of ['tab=unknown', 'tab=', 'tab=members&tab=groups']) {
  test(
    `normalizes malformed Settings selection ${query}`,
    /** Preserve unrelated URL state without a redirect loop. */ async ({ page }) => {
      await mockRepositoryApplication(page);
      await page.goto(`/repositories/repository-1/settings?source=shared&${query}#details`);
      await expect(page).toHaveURL('/repositories/repository-1/settings?source=shared#details');
      await expect(panel(page)).toHaveAttribute('data-settings-section', 'general');
    },
  );
}

for (const role of ['VIEWER', 'MANAGER'] as const) {
  test(
    `all Settings tabs remain administrator-only for ${role}`,
    /** Direct query destinations must not load restricted data. */ async ({ page }) => {
      const { requests } = await mockRepositoryApplication(page, role);
      for (const value of values) {
        requests.length = 0;
        await page.goto(`/repositories/repository-1/settings?tab=${value}`);
        await expect(page).toHaveURL('/');
        expect(
          requests.some(
            /** Reject any supporting administration data disclosure. */ (url) =>
              /webhook-configurations|workflow-filters|memberships|user-groups/.test(url),
          ),
        ).toBe(false);
      }
    },
  );
}

test(
  'drafts and pending mutations survive tab switches but not a new visit',
  /** Keep response lifetime attached to its mounted panel without persistent storage. */ async ({ page }) => {
    await mockRepositoryApplication(page);
    let release!: () => void;
    const gate = new Promise<void>(
      /** Retain deterministic completion control. */ (resolve) => {
        release = resolve;
      },
    );
    let creates = 0;
    await page.route(
      '**/api/v1/repositories/repository-1/workflow-filters',
      /** Exercise the real create transport while holding its response. */ async (route) => {
        if (route.request().method() !== 'POST') return route.fulfill({ json: [] });
        creates++;
        const body = route.request().postDataJSON();
        await gate;
        await route.fulfill({ json: { id: 'filter-1', repositoryId: 'repository-1', ...body } });
      },
    );
    await page.goto('/repositories/repository-1/settings?tab=workflow-filters');
    await page.getByPlaceholder('e.g. build-*').fill('release-*');
    const navigation = page.getByRole('navigation', { name: 'Repository settings sections', exact: true });
    await navigation.getByRole('link', { name: 'General', exact: true }).click();
    await navigation.getByRole('link', { name: 'Workflow filters', exact: true }).click();
    await expect(page.getByPlaceholder('e.g. build-*')).toHaveValue('release-*');
    await page.getByRole('button', { name: 'Add workflow filter', exact: true }).click();
    await expect.poll(/** Read actual request count before switching panels. */ () => creates).toBe(1);
    await navigation.getByRole('link', { name: 'General', exact: true }).click();
    await navigation.getByRole('link', { name: 'Workflow filters', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Add workflow filter', exact: true })).toBeDisabled();
    release();
    await expect(page.getByText('release-*', { exact: true })).toBeVisible();
    expect(creates).toBe(1);
    await page.getByPlaceholder('e.g. build-*').fill('discard-*');
    await page
      .getByRole('navigation', { name: 'Repository navigation', exact: true })
      .getByRole('link', { name: 'Overview', exact: true })
      .click();
    await page
      .getByRole('navigation', { name: 'Repository navigation', exact: true })
      .getByRole('link', { name: 'Repository settings', exact: true })
      .click();
    await navigation.getByRole('link', { name: 'Workflow filters', exact: true }).click();
    await expect(page.getByPlaceholder('e.g. build-*')).toHaveValue('');
  },
);

test(
  'synthetic webhook drafts remain memory-only for one Settings visit',
  /** Retain secret input across tabs and dispose it on exit. */ async ({ page }) => {
    await mockRepositoryApplication(page);
    await page.route(
      '**/api/v1/repositories/webhook-configurations',
      /** Supply safe synthetic repository webhook metadata. */ (route) =>
        route.fulfill({
          json: [
            {
              repositoryId: 'repository-1',
              providerType: 'GITHUB',
              configured: false,
              lastDeliveryAt: null,
              callbackUrl: 'https://example.test/webhook/repository-1',
            },
          ],
        }),
    );
    await page.goto('/repositories/repository-1/settings?tab=webhook');
    await page.getByRole('button', { name: 'Generate secret', exact: true }).click();
    const secret = page.getByLabel('Signing secret');
    await secret.fill('synthetic-draft-not-a-credential');
    const navigation = page.getByRole('navigation', { name: 'Repository settings sections', exact: true });
    await navigation.getByRole('link', { name: 'General', exact: true }).click();
    await expect(secret).toBeHidden();
    await navigation.getByRole('link', { name: 'Webhook', exact: true }).click();
    await expect(secret).toHaveValue('synthetic-draft-not-a-credential');
    expect(
      await page.evaluate(
        /** Inspect only synthetic persistence evidence. */ () =>
          JSON.stringify({ ...localStorage, ...sessionStorage }),
      ),
    ).not.toContain('synthetic-draft-not-a-credential');
    await page
      .getByRole('navigation', { name: 'Repository navigation', exact: true })
      .getByRole('link', { name: 'Overview', exact: true })
      .click();
    await page
      .getByRole('navigation', { name: 'Repository navigation', exact: true })
      .getByRole('link', { name: 'Repository settings', exact: true })
      .click();
    await navigation.getByRole('link', { name: 'Webhook', exact: true }).click();
    await expect(secret).toHaveValue('');
  },
);

test(
  'saves the coding agent and turns on package updates',
  /** Exercise the settings that a runner reads. */ async ({ page }) => {
    await mockRepositoryApplication(page);
    const saves: unknown[] = [];
    const repository = {
      ...testRepository(),
      aiTimeLimitMinutes: 30,
      codingAgent: 'OPENCODE',
      codingProjectKey: null,
      labelsEnabledAt: null as string | null,
      updatesEnabled: false,
    };
    await page.route(
      '**/api/v1/repositories/repository-1',
      /** Return the settings, and collect every change. */ (route) => {
        if (route.request().method() === 'PATCH') {
          const change = route.request().postDataJSON() as { labelsEnabled?: boolean };
          saves.push(change);
          if (change.labelsEnabled) repository.labelsEnabledAt = '2026-12-29T12:00:00.000Z';
          return route.fulfill({ json: repository });
        }
        return route.fulfill({ json: repository });
      },
    );
    await page.route(
      '**/api/v1/update-requests/repositories',
      /** Report a repository without a runner. */ (route) =>
        route.fulfill({
          json: [
            {
              blocker: 'NO_RUNNER',
              canManage: true,
              repositoryId: 'repository-1',
              repositoryName: 'repository-1',
              repositoryOwner: 'team',
              runnerLastSeenAt: null,
            },
          ],
        }),
    );
    await page.goto('/repositories/repository-1/settings?tab=automation');
    const project = page.getByRole('textbox', { name: 'OpenChamber project' });
    await project.fill('../secret');
    await expect(page.getByText('Use letters, digits, periods, hyphens, and underscores.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save agent' })).toBeDisabled();
    await project.fill('repovio');
    await page.getByRole('button', { name: 'Save agent' }).click();
    await expect(page.getByRole('button', { name: 'Save agent' })).toBeDisabled();
    await page.getByRole('switch', { name: 'Allow updates for this repository' }).click();
    await expect(page.getByText('No runner is assigned.')).toBeVisible();
    await page.getByRole('spinbutton', { name: 'Time limit in minutes' }).fill('45');
    await page.getByRole('spinbutton', { name: 'Time limit in minutes' }).press('Tab');
    await page.getByRole('button', { name: 'Save AI settings' }).click();
    const labels = page.getByRole('switch', { name: 'Show the status as a label' });
    await expect(labels).not.toBeChecked();
    await labels.click();
    await expect(labels).toBeChecked();
    await expect
      .poll(/** Read the collected changes. */ () => saves)
      .toEqual([
        { codingAgent: 'OPENCODE', codingProjectKey: 'repovio' },
        { updatesEnabled: true },
        { aiTimeLimitMinutes: 45 },
        { labelsEnabled: true },
      ]);
  },
);

for (const width of [360, 1440])
  test(
    `turns on merges and agent tasks at ${width} pixels`,
    /** Exercise the opt-ins and the time limit. */ async ({ page }, testInfo) => {
      await page.setViewportSize({ height: 900, width });
      await mockRepositoryApplication(page);
      const changes: unknown[] = [];
      let repository: object = {
        ...testRepository(),
        agentTasksEnabledAt: null,
        agentTimeLimitMinutes: 120,
        aiTimeLimitMinutes: 30,
        codingAgent: 'OPENCODE',
        codingProjectKey: null,
        labelsEnabledAt: null,
        mergesEnabledAt: null,
        updatesEnabled: false,
      };
      await page.route(
        '**/api/v1/repositories/repository-1',
        /** Return the settings, and collect every change. */ (route) => {
          if (route.request().method() === 'PATCH') {
            const change = route.request().postDataJSON() as Record<string, unknown>;
            changes.push(change);
            const enabledAt = '2026-12-29T08:00:00.000Z';
            repository = {
              ...repository,
              ...(change.mergesEnabled ? { mergesEnabledAt: enabledAt } : {}),
              ...(change.agentTasksEnabled ? { agentTasksEnabledAt: enabledAt } : {}),
              ...(change.agentTimeLimitMinutes ? { agentTimeLimitMinutes: change.agentTimeLimitMinutes } : {}),
            };
          }
          return route.fulfill({ json: repository });
        },
      );
      await page.goto('/repositories/repository-1/settings?tab=automation');
      const merges = page.getByRole('switch', { name: 'Merge approved pull requests' });
      await merges.click();
      await expect(merges).toBeChecked();
      await page.getByRole('switch', { name: 'Let an agent plan approved issues' }).click();
      await expect(page.getByText(/Enter the project under “Coding agent” first/u)).toBeVisible();
      const save = page.getByRole('button', { name: 'Save time limit' });
      await expect(save).toBeDisabled();
      await page.getByLabel('Time limit per task in minutes').fill('60');
      await page.getByLabel('Time limit per task in minutes').blur();
      await merges.scrollIntoViewIfNeeded();
      await page.screenshot({ path: testInfo.outputPath(`automation-${width}.png`) });
      await save.click();
      await expect(save).toBeDisabled();
      await expect
        .poll(/** Read the collected changes. */ () => changes)
        .toEqual([{ mergesEnabled: true }, { agentTasksEnabled: true }, { agentTimeLimitMinutes: 60 }]);
    },
  );

/** Describe a stored runner with the repositories that it has. */
function runnerFixture(name: string, repositoryIds: string[] = [], overrides: Partial<Runner> = {}): Runner {
  return {
    createdAt: '2026-12-01T10:00:00.000Z',
    id: `runner-${name}`,
    lastSeenAt: null,
    name,
    repositories: repositoryIds.map(/** Describes one repository. */ (id) => ({ id, name: id, owner: 'team' })),
    revokedAt: null,
    ...overrides,
  };
}

/** Serve the runners and store assignments like the API. */
async function mockRunnerAssignment(page: Page, runners: Runner[]) {
  const state = {
    failList: false,
    release: Promise.resolve(),
    runners,
    saves: [] as AssignRunner[],
    status: 204,
  };
  await mockRepositoryApplication(page);
  await page.route(
    '**/api/v1/repositories/repository-1',
    /** Return a repository that permits updates. */ (route) =>
      route.fulfill({ json: { ...testRepository(), codingAgent: 'OPENCODE', updatesEnabled: true } }),
  );
  await page.route(
    '**/api/v1/update-requests/repositories',
    /** Report a missing runner from the stored assignment. */ (route) => {
      const assigned = state.runners.some(
        /** Finds an assignment. */ ({ repositories }) =>
          repositories.some(/** Compares the repository. */ ({ id }) => id === 'repository-1'),
      );
      return route.fulfill({ json: [{ blocker: assigned ? null : 'NO_RUNNER', repositoryId: 'repository-1' }] });
    },
  );
  await page.route(
    '**/api/v1/runners',
    /** List the runners or fail. */ (route) =>
      state.failList ? route.fulfill({ json: {}, status: 500 }) : route.fulfill({ json: state.runners }),
  );
  await page.route(
    '**/api/v1/repositories/repository-1/runner',
    /** Move the repository to the requested runner. */ async (route) => {
      const input = route.request().postDataJSON() as AssignRunner;
      state.saves.push(input);
      await state.release;
      if (state.status === 204)
        state.runners = state.runners.map(
          /** Keeps the other repositories of each runner. */ (runner) => ({
            ...runner,
            repositories: [
              ...runner.repositories.filter(/** Removes the repository. */ ({ id }) => id !== 'repository-1'),
              ...(runner.id === input.runnerId ? [{ id: 'repository-1', name: 'repository-1', owner: 'team' }] : []),
            ],
          }),
        );
      return route.fulfill({ status: state.status });
    },
  );
  return state;
}

test(
  'assigns, changes, and clears the runner of a repository',
  /** Exercise every change with its warning and loading state. */ async ({ page }) => {
    const state = await mockRunnerAssignment(page, [
      runnerFixture('Builder', ['repository-2'], { lastSeenAt: '2026-12-02T10:00:00.000Z' }),
      runnerFixture('Spare'),
      runnerFixture('Old', [], { revokedAt: '2026-12-02T10:00:00.000Z' }),
    ]);
    await page.goto('/repositories/repository-1/settings?tab=automation');
    const select = page.getByRole('combobox', { name: 'Runner' });
    const save = page.getByRole('button', { name: 'Save runner' });
    await expect(select).toHaveText('No runner');
    await expect(save).toBeDisabled();
    await expect(page.getByText('No runner is assigned.')).toBeVisible();

    await select.click();
    await expect(page.getByRole('option')).toHaveText(['No runner', 'Builder', 'Spare']);
    await page.getByRole('option', { name: 'Builder' }).click();
    await expect(page.getByText(/Last contact .*2026/)).toBeVisible();
    await expect(page.getByText(/loses access/)).toHaveCount(0);
    let release!: () => void;
    state.release = new Promise<void>(
      /** Retains the resolver so that the test controls the response. */ (resolve) => {
        release = resolve;
      },
    );
    await save.click();
    await expect(save).toBeDisabled();
    await expect(save.locator('.animate-spin')).toBeVisible();
    await expect(select).toBeDisabled();
    release();
    await expect(select).toBeEnabled();
    await expect(select).toHaveText('Builder');
    await expect(page.getByText('No runner is assigned.')).toHaveCount(0);

    await select.click();
    await page.getByRole('option', { name: 'Spare' }).click();
    await expect(page.getByText('No contact yet')).toBeVisible();
    await expect(page.getByText('Builder loses access to this repository as soon as you save.')).toBeVisible();
    await save.click();
    await expect(page.getByText(/loses access/)).toHaveCount(0);
    await expect(select).toHaveText('Spare');

    await select.click();
    await page.getByRole('option', { name: 'No runner' }).click();
    await expect(page.getByText('Spare loses access to this repository as soon as you save.')).toBeVisible();
    await save.click();
    await expect(page.getByText('No runner is assigned.')).toBeVisible();
    await expect(save).toBeDisabled();
    expect(state.saves).toEqual([{ runnerId: 'runner-Builder' }, { runnerId: 'runner-Spare' }, { runnerId: null }]);
  },
);

test(
  'explains missing runners and failed assignments',
  /** Verify loading errors, the empty state, and a kept selection. */ async ({ page }) => {
    const state = await mockRunnerAssignment(page, []);
    state.failList = true;
    await page.goto('/repositories/repository-1/settings?tab=automation');
    await expect(page.getByText('Could not load: Runner')).toBeVisible();
    state.failList = false;
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByText('No active runner exists.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Add runner' })).toHaveAttribute('href', '/admin/settings/runners');

    state.runners = [runnerFixture('Builder', ['repository-1']), runnerFixture('Spare')];
    await page.reload();
    const select = page.getByRole('combobox', { name: 'Runner' });
    await expect(select).toHaveText('Builder');
    await select.click();
    await page.getByRole('option', { name: 'Spare' }).click();
    state.status = 404;
    await page.getByRole('button', { name: 'Save runner' }).click();
    await expect(page.getByText('The runner could not be assigned. It may have been revoked.')).toBeVisible();
    await expect(select).toHaveText('Spare');
    await expect(page.getByText('Builder loses access to this repository as soon as you save.')).toBeVisible();
  },
);

for (const { code, width } of [
  { code: 'en', width: 390 },
  { code: 'de', width: 1440 },
  { code: 'ar', width: 390 },
])
  test(
    `fits the runner card in ${code} at ${width} pixels`,
    /** Verify long names, the warning, and the text direction. */ async ({ page }, testInfo) => {
      const messages = localeMessages(code).repositoryDetails.runner;
      const name = 'A-very-long-runner-name-without-spaces-that-has-to-wrap-in-narrow-windows';
      await page.setViewportSize({ height: 900, width });
      await mockRunnerAssignment(page, [runnerFixture(name, ['repository-1']), runnerFixture('Spare')]);
      await page
        .context()
        .addCookies([{ name: 'repovio-locale', url: testInfo.project.use.baseURL as string, value: code }]);
      await page.goto('/repositories/repository-1/settings?tab=automation');
      await expect(page.locator('html')).toHaveAttribute('dir', code === 'ar' ? 'rtl' : 'ltr');
      await page.getByRole('combobox', { name: messages.title }).click();
      await page.getByRole('option', { name: messages.none }).click();
      await expect(page.getByText(messages.revokes.replace('{name}', name))).toBeVisible();
      expect(
        await page.evaluate(
          /** Compares the content with the window width. */ () =>
            document.documentElement.scrollWidth <= document.documentElement.clientWidth,
        ),
      ).toBe(true);
      await page.screenshot({ path: testInfo.outputPath('runner.png') });
    },
  );
