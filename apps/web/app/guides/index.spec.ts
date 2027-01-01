import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { canUseGuide, guideAccess } from '@repovio/schemas';
import { describe, expect, it } from 'vitest';

import { getAccessibleGuides, needsEntry } from '../util/guides';
import { guides, pageGuides } from './index';

const locales = join(import.meta.dirname, '../../i18n/locales');

/** Read a text by its key, for example `guides.steps.table.tools.title`. */
function getText(messages: unknown, key: string): unknown {
  return key
    .split('.')
    .reduce(
      /** Combines two entries. */ (value, part) => (value as Record<string, unknown> | undefined)?.[part],
      messages,
    );
}

describe(
  'page guides',
  /** Groups scenarios for page guides. */ () => {
    it(
      'have unique keys and at most five steps',
      /** Verifies that it have unique keys and at most five steps. */ () => {
        expect(new Set(pageGuides.map(/** Projects each entry. */ ({ key }) => key)).size).toBe(pageGuides.length);
        for (const { key, steps } of pageGuides) {
          expect(steps.length, key).toBeGreaterThan(0);
          expect(steps.length, key).toBeLessThanOrEqual(5);
        }
      },
    );

    it(
      'exist for every key that the API stores',
      /** Verifies that it exist for every key that the API stores. */ () => {
        expect(guides.map(/** Projects each entry. */ ({ key }) => key).sort()).toEqual(
          Object.keys(guideAccess).sort(),
        );
      },
    );

    it(
      'link to the documentation in all settings',
      /** Verifies that it link to the documentation in all settings. */ () => {
        const settings = pageGuides.filter(/** Keeps matching entries. */ ({ key }) => key.startsWith('settings'));
        expect(settings).toHaveLength(7);
        for (const { key, steps } of settings) {
          expect(
            steps.some(/** Checks one entry. */ ({ docs }) => docs),
            key,
          ).toBe(true);
        }
      },
    );

    it.each(['VIEWER', 'MANAGER', 'SYSTEM_ADMIN'] as const)(
      'give a %s the guides that the API stores',
      /** Verifies that it give a %s the guides that the API stores. */ (role) => {
        const accessible = getAccessibleGuides(guides, role).map(/** Projects each entry. */ ({ key }) => key);
        expect(accessible).toEqual(
          guides
            .map(/** Projects each entry. */ ({ key }) => key)
            .filter(/** Keeps matching entries. */ (key) => canUseGuide(role, key)),
        );
      },
    );

    it.each(readdirSync(locales))(
      'have all their texts in %s',
      /** Verifies that it have all their texts in %s. */ (file) => {
        const messages: unknown = JSON.parse(readFileSync(join(locales, file), 'utf8'));
        const keys = guides.flatMap(
          /** Projects and flattens each entry. */ ({ description, key, steps, title, ...guide }) => [
            title,
            description,
            ...(needsEntry(guide) ? [`guides.help.needsEntry.${key}`] : []),
            ...steps.flatMap(
              /** Projects and flattens each entry. */ ({ lastStepLabel, links, nextLabel, problems, text }) => [
                `guides.steps.${text}.title`,
                `guides.steps.${text}.description`,
                ...[
                  lastStepLabel,
                  nextLabel,
                  problems,
                  ...(links ?? []).map(/** Projects each entry. */ ({ label }) => label),
                ].filter(/** Keeps matching entries. */ (label) => label !== undefined),
              ],
            ),
          ],
        );
        expect(keys.filter(/** Keeps matching entries. */ (key) => typeof getText(messages, key) !== 'string')).toEqual(
          [],
        );
      },
    );
  },
);
