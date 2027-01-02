import { expect, test } from '@playwright/test';
import locales from '../../content/locales.json' with { type: 'json' };
import manifest from '../../content/versions.json' with { type: 'json' };

test(
  'every language fits the full header at the navigation breakpoint and the landing page on phones',
  /** Verify long translations neither overflow the page nor wrap or overlap in the header. */ async ({ page }) => {
    test.setTimeout(90_000);
    for (const code of Object.keys(locales)) {
      const route = code === 'en' ? '/' : `/${code}`;
      for (const width of [320, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(route);
        const size = await page.evaluate(
          /** Compare rendered content with the available page and header space. */ () => {
            const row = document.querySelector('header > div')!;
            return {
              page: document.body.scrollWidth - window.innerWidth,
              header: row.scrollWidth - row.clientWidth,
            };
          },
        );
        expect(size.page, `${code} ${width}: page overflow`).toBeLessThanOrEqual(0);
        expect(size.header, `${code} ${width}: header overflow`).toBeLessThanOrEqual(0);
      }
      await expect(page.getByTestId('features-menu')).toBeVisible();
    }
  },
);

test(
  'headings on the dark band stay readable in both color modes',
  /** Verify the title utility overrides the shared title color. */ async ({ page }) => {
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme });
      await page.goto('/');
      await expect(page.getByRole('heading', { name: 'Visibility without provider mutations.' })).toHaveCSS(
        'color',
        'rgb(255, 255, 255)',
      );
    }
  },
);

test(
  'handbook bookmark targets are not focusable and published pages have translated labels',
  /** Verify anchor-only links and the sidebar on a page containing both. */ async ({ page }) => {
    await page.goto(`/docs/${manifest.stable}/installation`);
    await expect(page.locator('#before-you-begin')).toHaveCount(1);
    await expect(page.locator('article button[id]')).toHaveCount(0);
    await expect(page.getByTestId('docs-navigation').first()).not.toContainText('postgresql-18-upgrade');
  },
);

test(
  'the site serves its own fonts',
  /** Verify font files load from the website without third-party requests. */ async ({ page, baseURL }) => {
    const fonts: string[] = [];
    page.on(
      'request',
      /** Collect font requests. */ (request) => {
        if (request.resourceType() === 'font') fonts.push(request.url());
      },
    );
    await page.goto('/');
    await page.evaluate(
      /** Wait for pending font loads. */ async () => {
        await document.fonts.ready;
      },
    );
    expect(fonts.length).toBeGreaterThan(0);
    for (const url of fonts) expect(url.startsWith(baseURL!)).toBe(true);
  },
);
