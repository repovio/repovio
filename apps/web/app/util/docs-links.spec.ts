import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { brandingDefaults } from '../../shared/branding';
import { docsLinks, docsUrl, translatedDocsLocales } from './docs-links';

const handbook = join(__dirname, '../../../website/content');
const languages = ['en', ...translatedDocsLocales];

describe(
  'documentation links',
  /** Groups checks of the addresses. */ () => {
    it(
      'knows every language of the handbook',
      /** Compares the languages with the folders. */ () => {
        const folders = readdirSync(handbook).filter(
          /** Finds the languages. */ (name) => existsSync(join(handbook, name, 'docs/next')),
        );
        expect([...languages].sort()).toEqual(folders.sort());
      },
    );

    it.each(Object.entries(docsLinks))(
      'finds the section of %s in every language',
      /** Compares one link with the sections. */ (_area, link) => {
        const [page, section] = link.split('#');
        for (const language of languages) {
          const file = join(handbook, language, 'docs/next', `${page}.md`);
          expect(readFileSync(file, 'utf8'), `${language}/${page}`).toContain(`<a id="${section}"></a>`);
        }
      },
    );

    it(
      'opens the handbook in the language of the user',
      /** Checks translated and other languages. */ () => {
        const documentation = brandingDefaults.brandDocsUrl;
        expect(docsUrl('apiTokens', documentation, 'en')).toBe('https://repovio.de/docs/api-tokens#create-a-token');
        expect(docsUrl('apiTokens', documentation, 'de')).toBe('https://repovio.de/de/docs/api-tokens#create-a-token');
        expect(docsUrl('apiTokens', documentation, 'nl')).toBe('https://repovio.de/docs/api-tokens#create-a-token');
      },
    );

    it(
      'respects the documentation of the installation',
      /** Checks changed and removed documentation. */ () => {
        expect(docsUrl('apiTokens', 'https://example.com/help', 'de')).toBe('https://example.com/help');
        expect(docsUrl('apiTokens', '', 'de')).toBeUndefined();
      },
    );
  },
);
