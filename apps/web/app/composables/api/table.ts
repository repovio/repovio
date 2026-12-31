import type { Filtering } from '@querry-kit/nuxt-ui/types';
import { useTable as useQueryKitTable } from '@querry-kit/nuxt/table';
import type { TableColumn as QueryKitTableColumn } from '@querry-kit/nuxt/types';
import { refDebounced } from '@vueuse/core';
import { useRouteQuery } from '@vueuse/router';
import { computed, onScopeDispose, ref, type Ref, watch } from 'vue';
import { userSearchWhere } from '../../util/user-search';

import type { Endpoint, Endpoints } from '~/types/api/endpoints';
import type { ColumnDefinition } from '~/types/table';
import { useApi } from './api';
import { serializeApiReads } from './serialized-reads';

type TableRow<TEndpoint extends Endpoint> = Endpoints[TEndpoint]['dto'] & { id: string } & Record<string, unknown>;

/** Configuration for a typed Repovio Query Kit table. */
export interface UseTableOptions<TEndpoint extends Endpoint> {
  columnDefinition: Ref<readonly ColumnDefinition<TableRow<TEndpoint>>[]>;
  defaultItemsPerPage?: number;
  endpoint: TEndpoint;
  name: string;
  repositoryId?: string;
  scopeKind?: string;
  /** Use the endpoint's text search parameter or its authorized User filter contract. */
  searchMode?: 'parameter' | 'user';
  /** Serialize transport only for explicitly participating monitoring views. */
  serializeReads?: boolean;
  staticFields?: string[];
  staticFilter?: Ref<Record<string, unknown> | undefined>;
}

/**
 * Retain local renderer metadata while adapting columns to Query Kit's field-selection contract.
 *
 * @param columnDefinition - Reactive local table column definitions.
 * @returns Visible columns with their original metadata and a resolved Query Kit identifier.
 */
export function toQueryKitColumns<TItem extends Record<string, unknown>>(
  columnDefinition: readonly ColumnDefinition<TItem>[],
): QueryKitTableColumn<TItem>[] {
  return columnDefinition.flatMap(
    /** Flattens entries produced by the toQueryKitColumns mapping. */ (column) => {
      if (!column.id) return [];
      return [{ ...column } as QueryKitTableColumn<TItem>];
    },
  );
}

/**
 * Keep an actions column fixed at the far right without disturbing other user-selected pinned columns.
 *
 * @param columns - The currently visible renderer columns.
 * @param columnPinning - Persisted Query Kit pinning state.
 * @returns The original state when no actions column exists or it is already pinned right; otherwise corrected state.
 */
export function pinActionsColumnRight(
  columns: readonly { id?: string }[],
  columnPinning: Record<string, string[]>,
): Record<string, string[]> {
  if (
    !columns.some(
      /** Checks whether any entry satisfies `column.id === 'actions'`. */ (column) => column.id === 'actions',
    )
  )
    return columnPinning;

  const left = (columnPinning.left ?? []).filter(
    /** Keeps entries matching `columnId !== 'actions'`. */ (columnId) => columnId !== 'actions',
  );
  const right = (columnPinning.right ?? []).filter(
    /** Keeps entries matching `columnId !== 'actions'`. */ (columnId) => columnId !== 'actions',
  );
  if (left.length === (columnPinning.left ?? []).length && right.length !== (columnPinning.right ?? []).length) {
    return columnPinning;
  }

  return { ...columnPinning, left, right: [...right, 'actions'] };
}

/** Preserve global preferences while isolating Repository and category table identities. */
export function repositoryTableName(name: string, repositoryId?: string, kind?: string): string {
  return repositoryId ? `repository:${repositoryId}:${kind ? `security-alerts:${kind}` : name}` : name;
}

/** Keep fixed Repository scope outside all user-editable filtering constraints. */
export function withRepositoryScope(
  filter?: Record<string, unknown>,
  repositoryId?: string,
): Record<string, unknown> | undefined {
  return repositoryId ? { AND: [{ repositoryId }, ...(filter ? [filter] : [])] } : filter;
}

/** Accept only positive integer pagination addresses, including copied string query values. */
export function normalizeRepositoryPage(value: unknown): number {
  const page = typeof value === 'string' || typeof value === 'number' ? Number(value) : NaN;
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
}

/**
 * Provide persistent, route-aware Query Kit table state for a Repovio resource endpoint.
 *
 * @param options - Endpoint, query configuration, and full renderer column metadata.
 * @returns Query Kit table state plus Nuxt UI-compatible filtering state.
 */
export const useTable = <TEndpoint extends Endpoint>(options: UseTableOptions<TEndpoint>) => {
  const routePage = useRouteQuery('page', 1, { transform: Number });
  if (options.repositoryId) {
    watch(
      routePage,
      /** Normalize invalid scoped addresses without changing global table behavior. */ (value) => {
        const page = normalizeRepositoryPage(value);
        if (page !== value) routePage.value = page;
      },
      { immediate: true, flush: 'sync' },
    );
  }
  const columns = computed<QueryKitTableColumn<TableRow<TEndpoint>>[]>(
    /** Derives columns from the current reactive dependencies. */ () =>
      toQueryKitColumns(options.columnDefinition.value),
  );
  const api = useApi();
  const search = ref('');
  const debounced = refDebounced(search, 250);
  if (options.serializeReads) {
    const controller = new AbortController();
    serializeApiReads(api, controller.signal);
    onScopeDispose(/** Cancel active and queued reads when this table identity leaves. */ () => controller.abort());
  }

  /** Add the repository and a search for users to a filter. */
  function scopeWhere(filter: Record<string, unknown> | undefined): Record<string, unknown> | undefined {
    if (options.searchMode !== 'user' || !debounced.value.trim())
      return withRepositoryScope(filter, options.repositoryId);
    const match = userSearchWhere(debounced.value);
    return withRepositoryScope(filter ? { AND: [filter, match] } : match, options.repositoryId);
  }

  const table = useQueryKitTable<TableRow<TEndpoint>>({
    api,
    columns,
    defaultItemsPerPage: options.defaultItemsPerPage,
    endpoint: options.endpoint,
    persistenceKey: repositoryTableName(options.name, options.repositoryId, options.scopeKind),
    routePage,
    staticFields: options.staticFields,
    staticFilter: computed(
      /** Keep fixed filters and repository scope when narrowing a user search. */ () =>
        scopeWhere(options.staticFilter?.value),
    ),
  });

  api.interceptors.request.use(
    /** Keep the endpoint's timestamp/ID default when Querry-Kit adds only its synthetic infinite-mode ID order. */
    (request) => {
      if (options.searchMode === 'parameter' && debounced.value.trim()) {
        request.params = { ...request.params, search: debounced.value.trim() };
      }
      if (table.loadingMode.value === 'infinite' && !table.sorting.value.length && request.url) {
        const [path, search] = request.url.split('?');
        const params = new URLSearchParams(search);
        if (params.get('orderBy') === '[{"id":"asc"}]') {
          params.delete('orderBy');
          request.url = `${path}?${params}`;
        }
      }
      return request;
    },
  );
  if (options.searchMode) {
    watch(
      debounced,
      /** Start a new query on the first page; page and filter watchers refresh automatically. */ () => {
        if (table.page.value !== 1) table.page.value = 1;
        else if (options.searchMode === 'parameter') void table.refresh();
      },
      { flush: 'sync' },
    );
  }

  watch(
    [columns, table.columnPinning],
    /** Synchronizes use table when the observed state changes. */
    ([currentColumns, currentPinning]) => {
      const correctedPinning = pinActionsColumnRight(currentColumns, currentPinning);
      if (correctedPinning !== currentPinning) table.columnPinning.value = correctedPinning;
    },
    { deep: true, immediate: true },
  );

  if (options.repositoryId) {
    watch(
      [table.loading, table.totalPages],
      /** Recover stale addresses only after a successful response. */ () => {
        if (!table.loading.value && !table.error.value && table.page.value > Math.max(1, table.totalPages.value))
          table.page.value = Math.max(1, table.totalPages.value);
      },
    );
  }
  const items = computed(
    /** Never present retained scoped rows as successful results after a failed query. */ () =>
      options.repositoryId && table.error.value && table.loadingMode.value !== 'infinite' ? [] : table.items.value,
  );
  return {
    ...table,
    items,
    search,
    debouncedSearch: debounced,
    scopeWhere,
    filtering: table.filtering as Ref<Filtering>,
  };
};
