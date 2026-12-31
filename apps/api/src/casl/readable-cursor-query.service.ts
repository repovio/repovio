import { QueryService, type BaseDelegateTypeMap, type QueryOptionsMap } from '@querry-kit/nest/core';

import type { AppAbility } from './types.js';

type Page<T> = Awaited<ReturnType<QueryService['query']>> & { items: T[] };

/**
 * Query service that ignores the position of cursor records outside the caller's access.
 *
 * Prisma resolves a cursor without the authorization restriction of the query. An unreadable record would otherwise
 * disclose its existence and its sort position to every caller who knows its ID.
 *
 * @typeParam Table - Prisma delegate queried by the service.
 * @typeParam TypeMap - Prisma query types of the resource.
 * @typeParam Subject - CASL subject that restricts the resource.
 */
export abstract class ReadableCursorQueryService<
  Table extends QueryService['table'],
  TypeMap extends BaseDelegateTypeMap,
  Subject,
> extends QueryService<Table, TypeMap, Table, QueryOptionsMap<TypeMap>, AppAbility, Subject> {
  /**
   * Run a paginated query and treat an unreadable cursor record like a missing one.
   *
   * @param options - Validated filters, sorting, cursor, and pagination.
   * @param ability - CASL ability used to restrict the queried records and the cursor record.
   * @returns The requested page, or an empty page when the cursor record is missing or unreadable.
   * @typeParam T - Loaded record type.
   */
  override async query<T = unknown>(
    options: QueryOptionsMap<TypeMap>['query'],
    ability?: AppAbility,
  ): Promise<Page<T>> {
    const { cursor, page = 1, perPage = 10, where } = options;
    if (!cursor || (await this.findOne({ where: cursor }, ability))) return super.query<T>(options, ability);
    const itemCount = await this.count({ where }, ability);
    return { items: [], pageMeta: this.createPageMeta({ itemCount, pageOptions: { page, perPage } }) };
  }
}
