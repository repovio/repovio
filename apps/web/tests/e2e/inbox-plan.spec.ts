import { expect, type Page, test } from '@playwright/test';

import { createItem, type Item, mockInbox } from './fixtures/inbox';

const body = [
  '## Export orders',
  '',
  '1. Add the route.',
  '2. Add the button.',
  '',
  '<script>window.hacked = true</script><img src="x" onerror="window.hacked = true">',
  '[Open](javascript:window.hacked=true)',
  '',
  `\`${'wide'.repeat(60)}\``,
].join('\n');

/** Build an issue whose plan waits for approval. */
function createPlanned(overrides: Record<string, unknown> = {}): Item {
  /** Build one revision. */
  const createPlan = (revision: number) => ({
    body: revision === 2 ? body : 'The first idea.',
    commentUrl: `https://github.test/example/shop/issues/42#issuecomment-${revision}`,
    commitSha: String(revision).repeat(40),
    createdAt: '2026-12-29T08:00:00.000Z',
    id: `plan-${revision}`,
    revision,
  });
  return createItem('item-42', {
    agentTaskStatus: 'SUCCEEDED',
    branchName: 'repovio/issue-42-1a2b3c4d',
    decisions: ['APPROVE_PLAN', 'REQUEST_CHANGES', 'REJECT'],
    plans: [createPlan(2), createPlan(1)],
    plansAfterApproval: true,
    session: { agent: 'OPENCODE', id: 'ses_4f2a', lastUsedAt: '2026-12-29T08:00:00.000Z' },
    state: 'PLANNED',
    title: 'Export orders as CSV',
    ...overrides,
  });
}

/** Show the application in one language. */
async function setLocale(page: Page, baseURL: string | undefined, value: string): Promise<void> {
  await page.context().addCookies([{ name: 'repovio-locale', url: baseURL!, value }]);
}

for (const width of [360, 1440]) {
  test.describe(
    `${width} pixels`,
    /** Provides the callback of describe. */ () => {
      test.use({ viewport: { height: 800, width } });

      test(
        'show the plan first and approve it',
        /** Verifies that it show the plan first and approve it. */ async ({ page }, testInfo) => {
          const item = createPlanned();
          await mockInbox(page, [item]);
          await page.goto('/inbox/item-42');
          const details = page.locator('[data-inbox-details]');
          const plan = details.locator('[data-inbox-plan]');
          await expect(plan.getByRole('heading', { name: 'Export orders' })).toBeVisible();
          await expect(plan.locator('script, img[onerror], a[href^="javascript:"]')).toHaveCount(0);
          expect(await page.evaluate(/** Runs in the browser page. */ () => 'hacked' in window)).toBe(false);
          await expect(plan.getByRole('link', { name: 'Comment on the issue' })).toHaveAttribute(
            'href',
            /#issuecomment-2$/u,
          );
          await expect(details.getByText('Description of Export orders as CSV')).toBeHidden();
          await expect(details.getByText('ses_4f2a')).toBeVisible();
          await expect(details.getByText(/only in your local network/u)).toBeVisible();
          expect(
            await page.evaluate(/** Runs in the browser page. */ () => document.documentElement.scrollWidth),
          ).toBeLessThanOrEqual(width);
          for (const name of ['Approve plan', 'Request changes', 'Reject']) {
            const button = details.getByRole('button', { exact: true, name });
            await expect(button).toBeInViewport({ ratio: 1 });
            const { height } = (await button.boundingBox())!;
            if (width < 1024) expect(height).toBeGreaterThanOrEqual(44);
            else expect(height).toBe((await page.locator('[data-manual-refresh]').boundingBox())!.height);
          }
          await page.screenshot({ path: testInfo.outputPath(`plan-${width}.png`) });

          await details.getByRole('button', { name: 'Description' }).click();
          await expect(details.getByText('Description of Export orders as CSV')).toBeVisible();
          await plan.getByRole('combobox', { name: 'Choose a revision' }).click();
          await page.getByRole('option', { name: 'Revision 1' }).click();
          await expect(plan.getByText('The first idea.')).toBeVisible();
          await expect(plan.getByText('This is an older revision.', { exact: false })).toBeVisible();

          await details.getByRole('button', { name: 'Approve plan' }).click();
          await expect.poll(/** Provides the callback of poll. */ () => item.state).toBe('IN_PROGRESS');
        },
      );

      test(
        'request changes with a comment',
        /** Verifies that it request changes with a comment. */ async ({ page }, testInfo) => {
          const item = createPlanned();
          await mockInbox(page, [item]);
          let failures = 1;
          const requests: unknown[] = [];
          await page.route(
            '**/decisions',
            /** Answers the intercepted request. */ async (route) => {
              requests.push(route.request().postDataJSON());
              if (failures-- > 0) return route.fulfill({ json: {}, status: 500 });
              return route.fallback();
            },
          );
          await page.goto('/inbox/item-42');
          await page.locator('[data-inbox-details]').getByRole('button', { name: 'Request changes' }).click();
          const dialog = page.getByRole('dialog', { name: 'Request changes' });
          const comment = dialog.getByRole('textbox', { name: 'What should change?' });
          await expect(comment).toBeFocused();
          const send = dialog.getByRole('button', { name: 'Send to agent' });
          await expect(send).toBeDisabled();
          await comment.fill('Split the second task.');
          await page.screenshot({ path: testInfo.outputPath(`change-request-${width}.png`) });
          await send.click();
          await expect(page.getByText('The decision could not be saved.', { exact: true })).toBeVisible();
          await expect(comment).toHaveValue('Split the second task.');
          await send.click();
          await expect(dialog).toHaveCount(0);
          expect(item.state).toBe('APPROVED');
          expect(requests.at(-1)).toEqual({
            comment: 'Split the second task.',
            fingerprint: item.fingerprint,
            kind: 'REQUEST_CHANGES',
          });

          await page.goto('/inbox/item-42?view=IN_PROGRESS');
          await expect(page.getByText('Split the second task.')).toBeVisible();
        },
      );

      test(
        'start a failed task again',
        /** Verifies that it start a failed task again. */ async ({ page }, testInfo) => {
          const item = createPlanned({
            agentTaskStatus: 'FAILED',
            decisions: ['REJECT', 'RETRY'],
            plans: [],
            state: 'FAILED',
            stateReason: 'TIME_LIMIT',
          });
          await mockInbox(page, [item]);
          await page.goto('/inbox/item-42');
          const details = page.locator('[data-inbox-details]');
          await expect(details.getByText('The last step failed')).toBeVisible();
          await expect(details.getByText('The time limit was reached')).toBeVisible();
          await expect(details.getByText('ses_4f2a')).toBeVisible();
          await page.screenshot({ path: testInfo.outputPath(`failed-plan-${width}.png`) });
          await details.getByRole('button', { name: 'Start again' }).click();
          await expect.poll(/** Provides the callback of poll. */ () => item.state).toBe('APPROVED');
        },
      );
    },
  );
}

test(
  'names the plan as the effect of an approval and follows the agent',
  /** Verifies that it names the plan as the effect of an approval and follows the agent. */ async ({ page }) => {
    const item = createItem('item-42', { plansAfterApproval: true });
    await mockInbox(page, [item]);
    await page.goto('/inbox/item-42');
    const details = page.locator('[data-inbox-details]');
    await expect(details.getByText(/An agent creates a plan/u)).toBeVisible();
    await expect(details.getByRole('button', { name: 'Approve and create plan' })).toBeVisible();

    Object.assign(item, { agentTaskStatus: 'LEASED', decisions: ['WITHDRAW'], state: 'APPROVED' });
    await page.goto('/inbox/item-42?view=IN_PROGRESS');
    await expect(details.getByText(/The agent is working on the plan/u)).toBeVisible();

    Object.assign(item, { approvalBlocker: 'NO_PROJECT', decisions: ['REJECT'], state: 'NEW' });
    await page.goto('/inbox/item-42');
    await expect(details.getByText(/No project of a coding agent is set/u)).toBeVisible();
  },
);

test(
  'keeps the comment when the plan changed in the meantime',
  /** Verifies that it keeps the comment when the plan changed in the meantime. */ async ({ page }) => {
    const item = createPlanned();
    await mockInbox(page, [item]);
    await page.goto('/inbox/item-42');
    const details = page.locator('[data-inbox-details]');
    await details.getByRole('button', { name: 'Request changes' }).click();
    const comment = page.getByRole('textbox', { name: 'What should change?' });
    await comment.fill('Shorter');
    item.fingerprint = 'c'.repeat(64);
    await page.getByRole('button', { name: 'Send to agent' }).click();
    await expect(details.getByRole('alert')).toContainText('This entry has changed');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await details.getByRole('button', { name: 'Request changes' }).click();
    await expect(comment).toHaveValue('Shorter');
  },
);

test(
  'shows a plan in German',
  /** Verifies that it shows a plan in German. */ async ({ baseURL, page }, testInfo) => {
    await setLocale(page, baseURL, 'de');
    await mockInbox(page, [createPlanned()]);
    await page.goto('/inbox/item-42');
    for (const width of [360, 768, 1440]) {
      await page.setViewportSize({ height: 800, width });
      await expect(page.getByRole('button', { name: 'Plan freigeben' })).toBeInViewport({ ratio: 1 });
      await expect(page.getByRole('button', { name: 'Änderungen anfordern' })).toBeInViewport({ ratio: 1 });
      expect(
        await page.evaluate(/** Runs in the browser page. */ () => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await page.screenshot({ path: testInfo.outputPath(`plan-de-${width}.png`) });
    }
  },
);
