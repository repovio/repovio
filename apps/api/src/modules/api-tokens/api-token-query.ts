import { BadRequestException } from '@nestjs/common';
import { queryFields } from '@repovio/schemas';

import { PublicQueryPipe } from '../../util/resource-contract.js';

/** Relations whose fields belong to the queried resource and therefore to the permission of its route. */
const permittedRelations = new Set(['actor', 'assignees', 'author', 'label', 'labels', 'repository', 'workflow']);

/** Every other relation of the public query contract, such as members or the repositories of a provider account. */
const refusedRelations = new Set(
  Object.values(queryFields).flatMap(
    /** Collects the refused relations of one model. */ (fields) =>
      Object.entries(fields)
        .filter(
          /** Keeps fields that refer to another model. */ ([name, { type }]) =>
            type in queryFields && !permittedRelations.has(name),
        )
        .map(/** Projects the field name. */ ([name]) => name),
  ),
);

/**
 * Refuse filters, sorting, and selections that reach beyond the resource of a route.
 *
 * A filter discloses data even when the response does not contain it, because the caller sees whether a record matches.
 *
 * @param query - Raw query parameters of a request with an API token.
 * @returns No return value.
 * @throws BadRequestException - The query uses a relation outside the permission of the route.
 */
export function assertApiTokenQuery(query: unknown): void {
  const { cursor, distinct, include, orderBy, select, where } = new PublicQueryPipe().transform(query ?? {}, {
    type: 'query',
  }) as Record<string, unknown>;
  assertRelations({ cursor, distinct, include, orderBy, select, where });
}

/**
 * Search structured query options for refused relations.
 *
 * @param value - Query option or a nested part of it.
 * @returns No return value.
 * @throws BadRequestException - A key names a refused relation.
 */
function assertRelations(value: unknown): void {
  if (!value || typeof value !== 'object') return;
  for (const [key, nested] of Object.entries(value)) {
    if (refusedRelations.has(key)) throw new BadRequestException(`API tokens cannot query ${key}.`);
    assertRelations(nested);
  }
}
