import { expect, test } from '@playwright/test';
import { expectTableHover } from './fixtures/table-hover';

test(
  'lists approval-gated workflows with provider and pull-request actions',
  /** Verifies lists approval-gated workflows with provider and pull-request actions. */ async ({ page }) => {
    await page.addInitScript(
      /** Initializes browser-side authentication and preferences before page scripts run. */ () =>
        window.localStorage.setItem('repovio.access-token', 'playwright-access-token'),
    );
    await page.route(
      '**/api/v1/auth/me',
      /** Supplies the mocked response for `/api/v1/auth/me`. */ (route) =>
        route.fulfill({ json: { id: 'playwright', role: 'VIEWER', username: 'playwright' } }),
    );
    await page.route(
      '**/api/v1/dashboard/awaiting-approval',
      /** Supplies the mocked response for the navigation. */ (route) => route.fulfill({ json: [] }),
    );
    await page.route(
      '**/api/v1/workflow-runs/awaiting-approval?**',
      /** Supplies the approval queue, which is empty for other search texts. */ (route) => {
        const searched = new URL(route.request().url()).searchParams.get('where')?.includes('missing');
        const items = searched
          ? []
          : [
              {
                displayTitle: 'Deploy pull request',
                id: 'run-1',
                providerCreatedAt: '2026-09-09T08:00:00.000Z',
                providerType: 'GITHUB',
                repositoryName: 'repovio',
                repositoryOwner: 'twaelde',
                reviewUrl: 'https://github.com/twaelde/repovio/pull/12',
                url: 'https://github.com/twaelde/repovio/actions/runs/42',
              },
            ];
        return route.fulfill({
          json: { items, meta: { itemCount: items.length, page: 1, pageCount: 1, perPage: 25 } },
        });
      },
    );
    await page.route(
      '**/api/v1/workflow-runs/needs-attention**',
      /** Supplies the mocked response for `/api/v1/workflow-runs/needs-attention**`. */ (route) =>
        route.fulfill({
          json: {
            items: [],
            meta: { hasNextPage: false, hasPrevPage: false, itemCount: 3, page: 1, pageCount: 3, perPage: 1 },
          },
        }),
    );

    await page.goto('/workflows/awaiting-approval');

    const workflowRunNavigation = page
      .getByRole('navigation', { name: 'Primary navigation' })
      .getByRole('region', { name: 'Workflow runs' });
    await expect(workflowRunNavigation.getByRole('link', { name: 'All runs' })).toHaveAttribute(
      'href',
      '/workflow-runs',
    );
    await expect(workflowRunNavigation.getByRole('link', { name: 'Awaiting approval' })).toHaveAttribute(
      'href',
      '/workflows/awaiting-approval',
    );
    await expect(workflowRunNavigation.getByRole('link', { name: 'Awaiting approval' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(workflowRunNavigation.getByRole('link', { name: 'Needs attention' })).toHaveAttribute(
      'href',
      '/workflow-runs/needs-attention',
    );
    await expect(page.getByRole('heading', { name: 'Awaiting approval' })).toBeVisible();
    const table = page.locator('[data-awaiting-approval-table]');
    await expect(table).toBeVisible();
    const notice = page.locator('[data-provider-approval-notice]');
    await expect(notice).toHaveCSS('border-radius', '0px');
    await expect(notice).toHaveCSS('border-top-width', '0px');
    await expect(notice).toHaveCSS('box-shadow', 'none');
    await expect(notice).toHaveCSS('margin-top', '0px');
    await expect
      .poll(
        /** Evaluates `table.evaluate((element) => element.parentElement?.hasAttribute('data-page-content'))` when expect .poll invokes this callback. */ () =>
          table.evaluate(
            /** Reads or updates browser state for the awaiting approval scenario. */ (element) =>
              element.parentElement?.hasAttribute('data-page-content'),
          ),
      )
      .toBe(true);
    await expect
      .poll(
        /** Reads the observable state until the browser assertion settles. */ () =>
          page.locator('[data-provider-approval-notice]').evaluate(
            /** Reads or updates browser state for the awaiting approval scenario. */ (notice) => {
              const noticeBounds = notice.getBoundingClientRect();
              const contentBounds = notice.closest('[data-page-shell]')?.getBoundingClientRect();
              return Boolean(
                contentBounds && noticeBounds.left >= contentBounds.left && noticeBounds.right <= contentBounds.right,
              );
            },
          ),
      )
      .toBe(true);
    await expect(page.getByText('twaelde/repovio', { exact: true })).toBeVisible();
    await expect(table.getByText('GitHub', { exact: true })).toBeVisible();
    await expectTableHover(page, table);
    const approveLink = page.getByRole('link', { name: 'Approve in provider' });
    await expect(approveLink).toHaveAttribute('href', 'https://github.com/twaelde/repovio/actions/runs/42');
    const reviewLink = page.getByRole('link', { name: 'Open pull request' });
    await expect(reviewLink).toHaveAttribute('href', 'https://github.com/twaelde/repovio/pull/12');
    await approveLink.hover();
    await expect(
      page.locator('[data-slot="content"][data-side]').filter({ hasText: 'Approve in provider' }),
    ).toBeVisible();
    await page.mouse.move(0, 0);
    await reviewLink.hover();
    await expect(
      page.locator('[data-slot="content"][data-side]').filter({ hasText: 'Open pull request' }),
    ).toBeVisible();
    await expect(page.locator('table')).not.toContainText(/\b(?:AM|PM)\b/);

    await page.getByPlaceholder('Search workflows or repositories').fill('missing');
    await expect(page.getByText('No workflows are currently awaiting approval.')).toBeVisible();
  },
);
