import { describe, expect, it } from 'vitest';

import { createInboxQuery, parseInboxFilters } from './inbox-filters';

describe(
  'inbox filters',
  /** Groups scenarios for inbox filters. */ () => {
    it(
      'survive the address',
      /** Verifies that it survive the address. */ () => {
        const filters = { kind: 'ISSUE', repositoryId: 'repository-1', view: 'FINISHED' } as const;
        expect(createInboxQuery(filters)).toEqual({ kind: 'ISSUE', repository: 'repository-1', view: 'FINISHED' });
        expect(parseInboxFilters(createInboxQuery(filters))).toEqual(filters);
      },
    );

    it(
      'use defaults for missing and unknown values',
      /** Verifies that it use defaults for missing and unknown values. */ () => {
        expect(createInboxQuery({ view: 'NEEDS_DECISION' })).toEqual({});
        expect(parseInboxFilters({ kind: 'OTHER', repository: ['a', 'b'], view: 'OTHER' })).toEqual({
          kind: undefined,
          repositoryId: undefined,
          view: 'NEEDS_DECISION',
        });
      },
    );
  },
);
