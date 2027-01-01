import { groupQuerySchemas } from '@repovio/schemas';

import { PublicQueryPipe } from './resource-contract.js';

/** Send query parameters through the production pipe. */
function transform(query: Record<string, unknown>): Record<string, unknown> {
  return new PublicQueryPipe().transform(query, { type: 'query' }) as Record<string, unknown>;
}

describe(
  'PublicQueryPipe',
  /** Groups scenarios for query parameters. */ () => {
    it(
      'keeps the types of values in a JSON filter',
      /** Verifies text that looks like another type. */ () => {
        const where = {
          AND: [{ milestone: '2026' }, { milestone: { contains: 'true' } }, { draft: true }, { count: 3 }],
        };
        expect(transform({ where: JSON.stringify(where) })).toEqual({ where });
      },
    );

    it(
      'still reads the dotted notation and leaves invalid JSON to the validation',
      /** Verifies other notations. */ () => {
        expect(transform({ 'where.enabled': 'true' })).toEqual({ where: { enabled: true } });
        expect(transform({ where: '{' }).where).not.toEqual({});
      },
    );

    it.each([
      [{ 'orderBy[state]': 'desc' }, { state: 'desc' }],
      [{ 'orderBy[_count][_all]': 'desc' }, { _count: { _all: 'desc' } }],
    ])(
      'reads a group request in the notation of Query Kit clients: %j',
      /** Verifies one request. */ (order, orderBy) => {
        const query = transform({
          ...order,
          'by[0]': 'state',
          '_count[_all]': 'true',
          skip: '0',
          take: '26',
          where: '{"repositoryId":"r"}',
        });
        expect(groupQuerySchemas.issues.parse(query)).toEqual({
          by: ['state'],
          orderBy,
          _count: { _all: true },
          skip: 0,
          take: 26,
          where: { repositoryId: 'r' },
        });
      },
    );
  },
);
