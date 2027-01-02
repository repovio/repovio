import { expect, test, type Page } from '@playwright/test';

const emptyPage = {
  items: [],
  meta: { hasNextPage: false, hasPrevPage: false, itemCount: 0, page: 1, pageCount: 0, perPage: 5 },
};

const repository = {
  enabled: true,
  id: 'repository-1',
  issueRetentionDays: 14,
  lastSyncAt: '2020-01-01T00:00:00.000Z',
  members: [],
  name: 'repovio',
  owner: 'twaelde',
  providerAccountId: 'provider-1',
  providerRepositoryId: '42',
  pullRequestRetentionDays: null,
  syncIntervalSeconds: 1_800,
  syncState: {
    attempt: 2,
    lastError: 'Provider rate limit reached.',
    progressCurrent: 2,
    progressPhase: 'SYNCING_ISSUES',
    progressTotal: 3,
    requestedAt: '2026-09-29T08:00:00.000Z',
    scopes: ['WORKFLOWS', 'ISSUES', 'PULL_REQUESTS'],
    startedAt: '2026-09-29T08:01:00.000Z',
    status: 'RUNNING',
  },
  url: 'https://github.com/repovio/repovio',
  workflowRunCount: 12,
  workflowRunRetentionDays: 30,
};

/** Mock the authenticated viewer shell and sidebar counters. */
async function mockViewerShell(page: Page, role: 'SYSTEM_ADMIN' | 'VIEWER' = 'VIEWER'): Promise<void> {
  await page.addInitScript(
    /** Initializes browser-side authentication and preferences before page scripts run. */ () =>
      window.localStorage.setItem('repovio.access-token', 'playwright-access-token'),
  );
  await page.route(
    '**/api/v1/auth/me',
    /** Supplies the mocked response for `/api/v1/auth/me`. */ (route) =>
      route.fulfill({ json: { id: 'viewer-1', role, username: 'viewer' } }),
  );
  await page.route(
    /\/api\/v1\/settings$/,
    /** Supplies the mocked response for the intercepted request. */ (route) =>
      route.fulfill({
        json: {
          dateTimeFormat: 'LOCALE_MEDIUM',
          issueRetentionDays: 90,
          pullRequestRetentionDays: 90,
          workflowRunRetentionDays: 90,
        },
      }),
  );
  await page.route(
    '**/api/v1/dashboard/awaiting-approval',
    /** Supplies the mocked response for `/api/v1/dashboard/awaiting-approval`. */ (route) =>
      route.fulfill({ json: [] }),
  );
  await page.route(
    /\/api\/v1\/workflow-runs\/needs-attention(?:\?.*)?$/,
    /** Supplies the mocked response for the intercepted request. */ (route) => route.fulfill({ json: emptyPage }),
  );
}

test(
  'shows repository freshness, activity, provider links, and a partial section error',
  /** Verifies shows repository freshness, activity, provider links, and a partial section error. */ async (
    { page },
    testInfo,
  ) => {
    await mockViewerShell(page);
    let releaseRepository: (() => void) | undefined;
    const repositoryResponse = new Promise<void>(
      /** Retains the response resolver so this test controls request completion. */ (resolve) => {
        releaseRepository = resolve;
      },
    );
    await page.route(
      '**/api/v1/repositories/repository-1',
      /** Supplies the mocked response for `/api/v1/repositories/repository-1`. */ async (route) => {
        await repositoryResponse;
        await route.fulfill({ json: repository });
      },
    );
    await page.route(
      /\/api\/v1\/workflow-runs\?.*$/,
      /** Supplies the mocked response for the intercepted request. */ (route) =>
        route.fulfill({
          json: {
            ...emptyPage,
            items: [
              {
                completedAt: '2026-09-29T08:05:00.000Z',
                displayTitle: 'Build main',
                id: 'run-1',
                providerCreatedAt: '2026-09-29T08:00:00.000Z',
                status: 'SUCCESS',
                url: 'https://github.com/repovio/repovio/actions/runs/1',
                workflowName: 'Build',
              },
            ],
          },
        }),
    );
    await page.route(
      /\/api\/v1\/issues\?.*$/,
      /** Supplies the mocked response for the intercepted request. */ (route) => route.fulfill({ status: 500 }),
    );
    await page.route(
      /\/api\/v1\/pull-requests\?.*$/,
      /** Supplies the mocked response for the intercepted request. */ (route) =>
        route.fulfill({
          json: {
            ...emptyPage,
            items: [
              {
                id: 'pull-request-1',
                number: '17',
                providerUpdatedAt: '2026-09-29T08:04:00.000Z',
                state: 'OPEN',
                title: 'Improve repository details',
                url: 'https://github.com/repovio/repovio/pull/17',
              },
            ],
          },
        }),
    );

    await page.goto('/repositories/repository-1');
    await expect(page.locator('.animate-pulse').first()).toBeVisible();
    releaseRepository?.();

    await expect(page).toHaveTitle('twaelde/repovio · Repovio');
    await expect(page.getByText('Repository data is stale')).toBeVisible();
    await expect(
      page.getByText('The provider rate limit was reached. Synchronization will resume automatically.'),
    ).toHaveCount(0);
    await expect(page.getByText('Active synchronization: Workflows, Issues, Pull requests')).toBeVisible();
    await expect(page.getByText('Build main')).toBeVisible();
    await expect(page.getByText('Improve repository details')).toBeVisible();
    await expect(page.getByText('Could not load: Issues')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Open in provider' }).first()).toHaveAttribute('href', repository.url);
    await expect(page.getByRole('heading', { name: 'Repository settings' })).toHaveCount(0);
    await page.screenshot({ path: testInfo.outputPath('repository-detail-desktop.png'), fullPage: true });
    await page.setViewportSize({ height: 844, width: 390 });
    await expect
      .poll(
        /** Evaluates `page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)` when expect .poll invokes this callback. */ () =>
          page.evaluate(
            /** Reads or updates browser state for the repository detail scenario. */ () =>
              document.documentElement.scrollWidth <= document.documentElement.clientWidth,
          ),
      )
      .toBe(true);
    await page.screenshot({ path: testInfo.outputPath('repository-detail-narrow.png'), fullPage: true });
  },
);

test(
  'explains a provider rate limit that holds the synchronization',
  /** Verifies the reason and the retry time without an error of this repository. */ async ({ page }, testInfo) => {
    await mockViewerShell(page);
    await page.route(
      '**/api/v1/repositories/repository-1',
      /** Supplies the mocked response for `/api/v1/repositories/repository-1`. */ (route) =>
        route.fulfill({
          json: {
            ...repository,
            syncState: {
              ...repository.syncState,
              lastError: null,
              rateLimitedUntil: '2027-01-01T12:30:00.000Z',
              runAfter: '2027-01-01T12:00:00.000Z',
              status: 'PENDING',
            },
          },
        }),
    );
    await page.route(
      /\/api\/v1\/(?:workflow-runs|issues|pull-requests|security-alerts)\?.*$/,
      /** Supplies the mocked response for the intercepted request. */ (route) => route.fulfill({ json: emptyPage }),
    );

    await page.goto('/repositories/repository-1');

    await expect(page.getByText('Synchronization paused')).toBeVisible();
    await expect(
      page.getByText(/The provider rate limit was reached\..* Earliest next attempt: Jan 1, 2027, 13:30/),
    ).toBeVisible();
    await expect(page.getByText('Latest error')).toHaveCount(0);
    await page.screenshot({ path: testInfo.outputPath('repository-rate-limit.png') });
  },
);

test(
  'shows never-synchronized and empty states',
  /** Verifies shows never-synchronized and empty states. */ async ({ page }) => {
    await mockViewerShell(page);
    await page.route(
      '**/api/v1/repositories/repository-1',
      /** Supplies the mocked response for `/api/v1/repositories/repository-1`. */ (route) =>
        route.fulfill({
          json: {
            ...repository,
            lastSyncAt: null,
            syncState: { ...repository.syncState, lastError: null, status: 'IDLE' },
          },
        }),
    );
    await page.route(
      /\/api\/v1\/(?:workflow-runs|issues|pull-requests|security-alerts)\?.*$/,
      /** Supplies the mocked response for the intercepted request. */ (route) => route.fulfill({ json: emptyPage }),
    );

    await page.goto('/repositories/repository-1');

    await expect(page.getByText('This repository has never been synchronized.')).toBeVisible();
    await expect(page.getByText(/No .* found for this repository\./)).toHaveCount(3);
  },
);

test(
  'updates repository-specific retention overrides',
  /** Verifies updates repository-specific retention overrides. */ async ({ page }, testInfo) => {
    await mockViewerShell(page, 'SYSTEM_ADMIN');
    let releaseUpdate: (() => void) | undefined;
    const updateGate = new Promise<void>(
      /** Retains the response resolver so this test controls request completion. */ (resolve) => {
        releaseUpdate = resolve;
      },
    );
    await page.route(
      '**/api/v1/repositories/repository-1',
      /** Supplies the mocked response for `/api/v1/repositories/repository-1`. */ async (route) => {
        if (route.request().method() === 'PATCH') {
          expect(route.request().postDataJSON()).toEqual({
            enabled: true,
            issueRetentionDays: 21,
            pullRequestRetentionDays: 45,
            workflowRunRetentionDays: null,
          });
          await updateGate;
        }
        await route.fulfill({ json: repository });
      },
    );
    await page.route(
      /\/api\/v1\/(?:workflow-runs|issues|pull-requests|security-alerts)\?.*$/,
      /** Supplies the mocked response for the intercepted request. */ (route) => route.fulfill({ json: emptyPage }),
    );

    await page.goto('/repositories/repository-1/settings');
    await expect(page.getByRole('heading', { name: 'Repository settings' })).toBeVisible();
    await expect(page.getByRole('spinbutton', { name: 'Workflow-run retention (days)' })).toHaveValue('30');
    await expect(page.getByRole('spinbutton', { name: 'Closed issue retention (days)' })).toHaveValue('14');
    await expect(page.getByRole('spinbutton', { name: 'Closed pull request retention (days)' })).toHaveValue('');

    await page.getByRole('spinbutton', { name: 'Workflow-run retention (days)' }).fill('');
    await page.getByRole('spinbutton', { name: 'Closed issue retention (days)' }).fill('21');
    await page.getByRole('spinbutton', { name: 'Closed pull request retention (days)' }).fill('45');
    const saveButton = page.getByRole('button', { name: 'Save' });
    await saveButton.click();
    await expect(saveButton).toBeDisabled();
    await page.screenshot({ path: testInfo.outputPath('repository-retention-saving.png'), fullPage: true });
    releaseUpdate?.();
    await expect(saveButton).toBeEnabled();
  },
);

test(
  'shows the permission error without loading repository activity',
  /** Verifies shows the permission error without loading repository activity. */ async ({ page }) => {
    await mockViewerShell(page);
    let activityRequests = 0;
    await page.route(
      '**/api/v1/repositories/repository-1',
      /** Supplies the mocked response for `/api/v1/repositories/repository-1`. */ (route) =>
        route.fulfill({ status: 404 }),
    );
    await page.route(
      /\/api\/v1\/(?:workflow-runs|issues|pull-requests)\?.*$/,
      /** Supplies the mocked response for the intercepted request. */ (route) => {
        activityRequests += 1;
        return route.fulfill({ json: emptyPage });
      },
    );

    await page.goto('/repositories/repository-1');

    await expect(page.getByText('This repository was not found or is not available to you.')).toBeVisible();
    expect(activityRequests).toBe(0);
  },
);
