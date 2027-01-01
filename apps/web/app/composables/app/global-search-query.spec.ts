import { describe, expect, it } from 'vitest';

import { parseGlobalSearchQuery, preferExactNumber } from './global-search-query';

describe(
  'global search query',
  /** Groups scenarios for global search query. */ () => {
    it.each([
      ['#264', { isNumber: true, term: '264' }],
      [' 7 ', { isNumber: true, term: '7' }],
      ['264 crash', { isNumber: false, term: '264 crash' }],
      ['#bug', { isNumber: false, term: '#bug' }],
      ['#', { isNumber: false, term: '#' }],
    ])(
      'reads %s',
      /** Verifies that it reads %s. */ (input, expected) => {
        expect(parseGlobalSearchQuery(input)).toEqual(expected);
      },
    );

    it(
      'puts exact numbers of all repositories first and shows every entry once',
      /** Verifies that it puts exact numbers of all repositories first and shows every entry once. */ () => {
        const items = [
          { id: 'a', number: '1264' },
          { id: 'b', number: '264' },
          { id: 'c', number: '2640' },
          { id: 'd', number: '264' },
          { id: 'b', number: '264' },
        ];
        expect(preferExactNumber(items, '264').map(/** Projects each entry. */ ({ id }) => id)).toEqual([
          'b',
          'd',
          'a',
          'c',
        ]);
      },
    );
  },
);
