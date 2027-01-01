import { describe, expect, it } from 'vitest';

import { findPlaceholderProblems } from './prompt-placeholders';

describe(
  'findPlaceholderProblems',
  /** Groups scenarios for findPlaceholderProblems. */ () => {
    it.each([
      ['Plan {{ issue.body }} on {{branch}}', { missing: [], unknown: [] }],
      ['Plan {{issue.text}}', { missing: ['issue.body'], unknown: ['issue.text'] }],
      ['Plan { {issue.body} }', { missing: ['issue.body'], unknown: [] }],
      ['{{issue.body}} {{}}', { missing: [], unknown: [''] }],
    ])(
      'checks %s',
      /** Verifies that it checks %s. */ (body, expected) => {
        expect(findPlaceholderProblems(body, ['issue.body', 'branch'], ['issue.body'])).toEqual(expected);
      },
    );
  },
);
