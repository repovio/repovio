import { expect, test, type Page } from '@playwright/test';

import { mockRepositoryApplication, testRepository } from './fixtures/repository-detail';

const path = '/repositories/repository-1/workflow-runs';
const completedAt = '2027-01-01T10:00:00.000Z';

/** Serve a changeable status and run list for one repository, and control the clock of the page. */
async function openImport(
  page: Page,
  initial: Record<string, unknown>,
  options: { lastSyncAt?: string | null; locale?: string } = {},
) {
  const { requests } = await mockRepositoryApplication(page);
  const server = {
    hasRuns: false,
    lastSyncAt: options.lastSyncAt ?? null,
    requests,
    statusRequests: 0,
    syncState: initial,
    unavailable: false,
  };
  await page.clock.install({ time: new Date('2027-01-01T12:00:00.000Z') });
  await page.route(
    '**/api/v1/repositories/repository-1',
    /** Return the current status of the mocked job. */ async (route) => {
      server.statusRequests += 1;
      if (server.unavailable) return route.fulfill({ status: 503 });
      const repository = testRepository();
      await route.fulfill({
        json: {
          ...repository,
          lastSyncAt: server.lastSyncAt,
          syncState: { ...repository.syncState, rateLimitedUntil: null, runAfter: null, ...server.syncState },
        },
      });
    },
  );
  await page.route(
    /\/api\/v1\/workflow-runs\?/,
    /** Return runs only after the mocked import has stored them. */ async (route) => {
      if (server.hasRuns) return route.fallback();
      await route.fulfill({
        json: {
          items: [],
          meta: { hasNextPage: false, hasPrevPage: false, itemCount: 0, page: 1, pageCount: 0, perPage: 25 },
        },
      });
    },
  );
  if (options.locale)
    await page
      .context()
      .addCookies([{ name: 'repovio-locale', value: options.locale, url: new URL(path, baseUrl()).origin }]);
  await page.goto(path);
  return server;
}

/** Return the address that the browser configuration also uses. */
function baseUrl(): string {
  return process.env.PLAYWRIGHT_BASE_URL ?? 'http://[::1]:3000';
}

test(
  'follows an import from the queue to its runs',
  /** Checks each phase and the table after completion without reloading. */ async ({ page }) => {
    const server = await openImport(page, { status: 'PENDING' });
    const status = page.locator('[data-import-status]');
    const announcement = status.getByRole('status');
    await expect(announcement).toHaveText('Import queued');
    await expect(page.getByText('Workflow runs are being retrieved.')).toBeVisible();
    await expect(page.getByText('No workflow runs are available.')).toHaveCount(0);

    server.syncState = { progressPhase: 'FETCHING_WORKFLOWS', status: 'RUNNING' };
    await page.clock.runFor(5_500);
    await expect(announcement).toHaveText('Import running');
    await expect(status.getByRole('progressbar', { name: 'Fetching workflows' })).not.toHaveAttribute('aria-valuenow');

    server.syncState = {
      progressCurrent: 7,
      progressPhase: 'PROCESSING_WORKFLOWS',
      progressTotal: 12,
      status: 'RUNNING',
    };
    await page.clock.runFor(5_500);
    await expect(status.getByText('Processing workflows: 7/12')).toBeVisible();
    await expect(status.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '7');
    await expect(announcement).toHaveText('Import running');

    server.syncState = { status: 'IDLE' };
    server.lastSyncAt = completedAt;
    server.hasRuns = true;
    await page.clock.runFor(5_500);
    await expect(page.getByText('Build repository-1')).toBeVisible();
    await expect(announcement).toHaveText('');
  },
);

test(
  'shows the normal empty state only after an import without runs',
  /** Checks an import that finishes between two requests of an idle page. */ async ({ page }) => {
    const server = await openImport(page, { status: 'IDLE' });
    await expect(page.getByText('Workflow runs have not been imported yet.')).toBeVisible();
    server.lastSyncAt = completedAt;
    await page.clock.runFor(30_500);
    await expect(page.getByText('No workflow runs are available.')).toBeVisible();
  },
);

test(
  'separates a failed import from an empty repository',
  /** Checks the failure, a queued retry, and the last known status during an outage. */ async ({ page }) => {
    const server = await openImport(page, {
      lastError: 'Provider network request failed.',
      runAfter: '2027-01-01T12:05:00.000Z',
      status: 'PENDING',
    });
    const status = page.locator('[data-import-status]');
    await expect(status).toContainText('Import queued');
    await expect(status).toContainText('The provider could not be reached because of a network failure.');
    await expect(status).toContainText('Earliest next attempt: Jan 1, 2027, 13:05');

    server.syncState = { lastError: 'Provider network request failed.', status: 'FAILED' };
    await page.clock.runFor(5_500);
    await expect(status.getByRole('status')).toHaveText('Import failed');
    await expect(status).not.toContainText('Earliest next attempt');
    await expect(page.getByText('Workflow runs have not been imported yet.')).toBeVisible();

    server.unavailable = true;
    const before = server.statusRequests;
    await page.clock.runFor(30_500);
    await expect.poll(/** Wait for the failed request. */ () => server.statusRequests).toBeGreaterThan(before);
    await expect(status.getByRole('status')).toHaveText('Import failed');
  },
);

for (const [name, syncState] of [
  ['a warning', { status: 'WARNING', warningKinds: ['CODE'] }],
  ['a job without workflows', { scopes: ['ISSUES'], status: 'RUNNING' }],
] as const) {
  test(
    `shows no import status for ${name}`,
    /** Checks that unrelated job states do not explain workflow runs. */ async ({ page }) => {
      await openImport(page, syncState, { lastSyncAt: completedAt });
      await expect(page.getByText('No workflow runs are available.')).toBeVisible();
      await expect(page.locator('[data-import-status]')).toHaveText('');
    },
  );
}

test(
  'shows a manual fetch immediately',
  /** Checks the assumed state and the stored state that replaces it. */ async ({ page }) => {
    const server = await openImport(page, { status: 'IDLE' }, { lastSyncAt: completedAt });
    await expect(page.getByText('No workflow runs are available.')).toBeVisible();
    server.syncState = { progressPhase: 'FETCHING_WORKFLOWS', status: 'RUNNING' };
    await page.getByRole('button', { name: 'Fetch workflow runs' }).click();
    await expect(page.locator('[data-import-status]')).toContainText('Fetching workflows');
  },
);

for (const [timezoneId, time] of [
  ['America/New_York', 'Jan 1, 2027, 07:30'],
  ['Asia/Tokyo', 'Jan 1, 2027, 21:30'],
] as const) {
  test.describe(
    `rate limit in ${timezoneId}`,
    /** Use the timezone of the browser. */ () => {
      test.use({ timezoneId });
      test(
        'explains a hold and clears it when it expires',
        /** Checks a hold that another repository caused, then an outdated error of this job. */ async ({ page }) => {
          const server = await openImport(page, {
            rateLimitedUntil: '2027-01-01T12:30:00.000Z',
            runAfter: '2027-01-01T11:59:00.000Z',
            status: 'PENDING',
          });
          const status = page.locator('[data-import-status]');
          await expect(status.getByRole('status')).toHaveText('Import paused');
          await expect(status).toContainText(
            'The provider rate limit was reached. Synchronization will resume automatically.',
          );
          await expect(status).toContainText(`Earliest next attempt: ${time}`);
          await expect(page.getByText('Workflow runs are being retrieved.')).toBeVisible();

          server.syncState = { lastError: 'Provider rate limit reached.', status: 'PENDING' };
          await page.clock.runFor(5_500);
          await expect(status.getByRole('status')).toHaveText('Import queued');
          await expect(status).not.toContainText('rate limit');
        },
      );
    },
  );
}

for (const locale of ['en', 'de', 'ar']) {
  test(
    `keeps the status readable in ${locale}`,
    /** Checks the layout at both supported widths and keeps screenshots for review. */ async ({ page }, testInfo) => {
      const server = await openImport(
        page,
        { progressCurrent: 7, progressPhase: 'PROCESSING_WORKFLOWS', progressTotal: 12, status: 'RUNNING' },
        { locale },
      );
      const status = page.locator('[data-import-status]');
      await expect(status.getByRole('progressbar')).toBeVisible();
      for (const state of ['running', 'paused', 'retry', 'failed']) {
        if (state !== 'running') {
          server.syncState = {
            lastError: 'Provider network request failed.',
            rateLimitedUntil: state === 'paused' ? '2027-01-01T12:30:00.000Z' : null,
            runAfter: '2027-01-01T12:05:00.000Z',
            status: state === 'failed' ? 'FAILED' : 'PENDING',
          };
          const text = await status.textContent();
          await page.clock.runFor(5_500);
          await expect(status).not.toHaveText(text!);
        }
        for (const width of [1440, 390]) {
          await page.setViewportSize({ height: 844, width });
          const box = (await status.boundingBox())!;
          expect(box.x).toBeGreaterThanOrEqual(0);
          expect(box.x + box.width).toBeLessThanOrEqual(width);
          await page.screenshot({ path: testInfo.outputPath(`import-${state}-${locale}-${width}.png`) });
        }
      }
    },
  );
}
