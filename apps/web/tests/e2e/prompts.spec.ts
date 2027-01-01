import { expect, type Page, test } from '@playwright/test';

import { mockLocalization } from './fixtures/localization';
import { mockRepositoryApplication } from './fixtures/repository-detail';

/** Built-in prompts, as the API describes them. */
const prompts = ['PLAN', 'IMPLEMENT', 'REQUEST_CHANGES'].map(
  /** Builds one prompt. */ (kind) => {
    const required = kind === 'REQUEST_CHANGES' ? 'feedback' : 'issue.body';
    const body = `${kind} for issue #{{issue.number}}\n\n{{${required}}}`;
    return {
      body,
      inheritedBody: body,
      kind,
      placeholders: [
        'issue.number',
        'issue.title',
        'issue.body',
        'issue.url',
        'repository',
        'branch',
        ...(kind === 'REQUEST_CHANGES' ? ['feedback'] : []),
      ],
      requiredPlaceholders: [required],
      source: 'BUILT_IN',
      updatedAt: null,
      updatedByUsername: null,
    };
  },
);

/** Store changed prompts like the API and record every change. */
async function mockPrompts(page: Page, scope: 'GLOBAL' | 'REPOSITORY'): Promise<string[]> {
  const changes: string[] = [];
  const bodies = new Map<string, string>();
  await page.route(
    /\/api\/v1\/prompt-templates/,
    /** Answers the intercepted request. */ async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      const kind = url.pathname.split('/').at(-1)!;
      if (request.method() === 'GET') {
        return route.fulfill({
          json: prompts.map(
            /** Replaces a changed prompt. */ (prompt) =>
              bodies.has(prompt.kind)
                ? {
                    ...prompt,
                    body: bodies.get(prompt.kind),
                    source: scope,
                    updatedAt: '2026-12-29T10:00:00.000Z',
                    updatedByUsername: 'vera',
                  }
                : prompt,
          ),
        });
      }
      changes.push(`${request.method()} ${kind}${url.search}`);
      if (kind === 'preview')
        return route.fulfill({ json: { prompt: 'Plan <issue-text-1>\nAdd an export as CSV.\n</issue-text-1>' } });
      if (request.method() === 'PUT') bodies.set(kind, (request.postDataJSON() as { body: string }).body);
      else bodies.delete(kind);
      return route.fulfill({ status: 204 });
    },
  );
  return changes;
}

/** Check that the page does not scroll sideways. */
async function expectNoOverflow(page: Page): Promise<void> {
  expect(
    await page.evaluate(
      /** Runs in the browser page. */ () =>
        document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(0);
}

test(
  'changes, previews, and resets a global prompt',
  /** Covers the validation, the preview, and the reset. */ async ({ page }, testInfo) => {
    await mockLocalization(page, { role: 'SYSTEM_ADMIN' });
    const changes = await mockPrompts(page, 'GLOBAL');
    await page.goto('/admin/settings/prompts');
    const editor = page.getByRole('textbox', { name: 'Prompt' });
    const save = page.getByRole('button', { name: 'Save prompt' });
    await expect(page.getByText('Default text of Repovio')).toBeVisible();
    await expect(save).toBeDisabled();

    await editor.fill('Plan {{issue.text}}');
    await expect(page.getByText('Unknown placeholders: {{issue.text}}')).toBeVisible();
    await expect(save).toBeDisabled();
    await editor.fill('Plan ');
    await expect(page.getByText('The text must contain {{issue.body}}.')).toBeVisible();
    await page.getByRole('button', { name: '{{issue.body}}' }).click();
    await expect(editor).toHaveValue('Plan {{issue.body}}');
    await expect(editor).toBeFocused();

    await page.getByRole('button', { name: 'Preview' }).click();
    await expect(page.getByRole('region', { name: 'Preview with an example issue' })).toContainText('<issue-text-1>');
    for (const width of [360, 768, 1440]) {
      await page.setViewportSize({ height: 900, width });
      await expectNoOverflow(page);
      await page.screenshot({ path: testInfo.outputPath(`prompts-${width}.png`) });
    }
    await save.click();
    await expect(page.getByText('The prompt was saved.', { exact: true }).first()).toBeVisible();
    await expect(page.getByText(/^Text for all repositories · Changed by vera/u)).toBeVisible();

    await page.getByRole('button', { name: 'Reset' }).click();
    const dialog = page.getByRole('dialog', { name: 'Remove your changed text?' });
    await dialog.getByRole('button', { name: 'Reset' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(editor).toHaveValue(prompts[0]!.body);
    expect(changes).toEqual(['POST preview', 'PUT PLAN', 'DELETE PLAN']);
  },
);

test(
  'changes a prompt of a repository as manager without access to the global prompts',
  /** Covers the prompts of a repository. */ async ({ page }) => {
    await mockRepositoryApplication(page, 'MANAGER');
    const changes = await mockPrompts(page, 'REPOSITORY');
    await page.goto('/repositories/repository-1');
    await page.getByRole('combobox', { name: 'Task' }).click();
    await page.getByRole('option', { name: 'Request changes' }).click();
    await page.getByRole('textbox', { name: 'Prompt' }).fill('Only {{feedback}}');
    await page.getByRole('button', { name: 'Save prompt' }).click();
    await expect(page.getByText(/^Own text of this repository/u)).toBeVisible();
    expect(changes).toEqual(['PUT REQUEST_CHANGES?repositoryId=repository-1']);

    await page.goto('/admin/settings');
    await expect(page.getByRole('link', { name: 'API tokens' })).toBeVisible();
    await expect(page.getByRole('link', { exact: true, name: 'Prompts' })).toHaveCount(0);
  },
);

test(
  'hides the prompts of a repository that the user does not manage',
  /** Covers the refusal of the API. */ async ({ page }) => {
    await mockRepositoryApplication(page, 'MANAGER');
    await page.route(
      /\/api\/v1\/prompt-templates/,
      /** Refuses the access. */ (route) => route.fulfill({ json: {}, status: 403 }),
    );
    const refused = page.waitForResponse(/\/api\/v1\/prompt-templates/);
    await page.goto('/repositories/repository-1');
    await refused;
    await expect(page.getByText('Prompts for agents')).toHaveCount(0);
  },
);

test(
  'loads the prompts again after an error',
  /** Covers the message and its retry. */ async ({ page }) => {
    await mockLocalization(page, { role: 'SYSTEM_ADMIN' });
    await mockPrompts(page, 'GLOBAL');
    let failures = 1;
    await page.route(
      /\/api\/v1\/prompt-templates$/,
      /** Fails once. */ (route) => (failures-- > 0 ? route.fulfill({ json: {}, status: 500 }) : route.fallback()),
    );
    await page.goto('/admin/settings/prompts');
    await expect(page.getByText('Could not load: Prompts for agents')).toBeVisible();
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('textbox', { name: 'Prompt' })).toHaveValue(prompts[0]!.body);
  },
);

for (const [locale, title] of [
  ['de', 'Prompts für Agenten'],
  ['ar', 'موجّهات الوكلاء'],
] as const)
  test(
    `shows the prompts on a phone in ${locale}`,
    /** Covers long texts and the reading direction. */ async ({ baseURL, context, page }, testInfo) => {
      await mockLocalization(page, { role: 'SYSTEM_ADMIN' });
      await context.addCookies([{ name: 'repovio-locale', url: baseURL!, value: locale }]);
      await mockPrompts(page, 'GLOBAL');
      await page.setViewportSize({ height: 800, width: 360 });
      await page.goto('/admin/settings/prompts');
      await expect(page.getByText(title)).toBeVisible();
      await expectNoOverflow(page);
      await page.screenshot({ path: testInfo.outputPath(`prompts-${locale}.png`) });
    },
  );
