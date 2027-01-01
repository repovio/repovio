import { andWhere, filteringToWhere } from '@querry-kit/nuxt/utils';
import type { GroupedList } from '@repovio/schemas';
import { computed, type MaybeRefOrGetter, shallowRef, watch } from 'vue';

import type { Endpoint } from '~/types/api/endpoints';
import { useTable, type UseTableOptions } from './table';
import { useTableGroups, useTableGroupSelection } from './table-groups';

/** Table that can be divided into groups. */
export type GroupedTableOptions<E extends Endpoint & GroupedList> = UseTableOptions<E> & {
  /** Fields of this view, if it offers fewer than the list supports. */
  groupFields?: MaybeRefOrGetter<readonly string[] | undefined>;
};

/**
 * Provide a table that shows all records, or the records of the open group.
 *
 * @param options - Endpoint, columns, filters, and the offered fields.
 * @returns The state of the table with its groups.
 */
export function useGroupedTable<E extends Endpoint & GroupedList>(options: GroupedTableOptions<E>) {
  const selection = useTableGroupSelection({
    fields: options.groupFields,
    list: options.endpoint,
    name: options.name,
    repositoryId: options.repositoryId,
    scopeKind: options.scopeKind,
  });
  const table = useTable({
    ...options,
    staticFilter: computed(
      /** Combines the filters of the view with the open group. */ () =>
        andWhere(options.staticFilter?.value, selection.recordWhere.value),
    ),
  });
  const groups = useTableGroups(selection, {
    search: /** Reads a search that is no filter. */ () =>
      options.searchMode === 'parameter' ? table.debouncedSearch.value : undefined,
    sorting: table.sorting,
    where: /** Reads all criteria except for the open group. */ () =>
      andWhere(table.scopeWhere(options.staticFilter?.value), filteringToWhere(table.filtering.value)),
  });
  const replacedItems = shallowRef<unknown>();
  watch(
    /** Recognizes another group by its content. */ () => JSON.stringify(selection.recordWhere.value),
    /** Starts on the first page and hides the records of the previous group until the answer arrives. */ () => {
      replacedItems.value = table.items.value;
      table.page.value = 1;
    },
    { flush: 'sync' },
  );
  const items = computed(
    /** Shows every record once, even if records move between pages while the list grows. */ () => {
      if (!selection.showsRecords.value || table.items.value === replacedItems.value) return [];
      if (table.loadingMode.value !== 'infinite') return table.items.value;
      return [
        ...new Map(
          table.items.value.map(/** Keeps the latest copy of a record. */ (item) => [item.id, item] as const),
        ).values(),
      ];
    },
  );
  return {
    ...table,
    groups,
    items,
    loading: computed(/** Includes the groups. */ () => groups.loading || table.loading.value),
    /** Refresh the records together with their groups. */
    async refresh(): Promise<void> {
      await Promise.all([table.refresh(), groups.refresh()]);
    },
  };
}
