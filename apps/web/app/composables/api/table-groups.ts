import { andWhere } from '@querry-kit/nuxt/utils';
import { type GroupedList, groupFields, GroupResultSchema, type GroupValue, groupValueWhere } from '@repovio/schemas';
import { useLocalStorage } from '@vueuse/core';
import { computed, type MaybeRefOrGetter, onScopeDispose, reactive, ref, toValue, watch } from 'vue';

import { useApi } from './api';
import { repositoryTableName } from './table';

/** Largest number of fields that divide one table. */
export const maximumGroupLevels = 2;

const groupsPerPage = 25;
// The interface accepts one more group than it returns on a full page.
const maximumLoadedGroups = 1000;

type Filter = Record<string, unknown>;

/** Records with one common value. */
export interface TableGroup {
  count: number;
  /** Name of a related record, such as a repository. */
  name?: string;
  value: GroupValue;
}

/** Groups that divide a table, or an open group, by one field. */
export interface TableGroupLevel {
  failed: boolean;
  groups: TableGroup[];
  hasMore: boolean;
  loading: boolean;
}

/** Table whose groups are selected. */
export interface TableGroupSelectionOptions {
  /** Fields of this view, if it offers fewer than the list supports. */
  fields?: MaybeRefOrGetter<readonly string[] | undefined>;
  list: GroupedList;
  /** Stable name under which the browser stores the selection. */
  name: string;
  repositoryId?: string;
  scopeKind?: string;
}

/**
 * Store by which fields a table is grouped and which group is open.
 *
 * @param options - Table and the fields that it offers.
 * @returns The selection and the filter for the records of the open group.
 */
export function useTableGroupSelection(options: TableGroupSelectionOptions) {
  const name = repositoryTableName(options.name, options.repositoryId, options.scopeKind);
  const stored = useLocalStorage<string[]>(`table:${name}:grouping`, []);
  const fields = computed(
    /** Offers the fields that distinguish records of this view. */ () => {
      const offered = toValue(options.fields);
      return (groupFields[options.list] as readonly string[]).filter(
        /** Leaves out fields with a single value in the view of a repository. */ (field) =>
          (!offered || offered.includes(field)) &&
          !(options.repositoryId && ['repositoryId', 'providerType'].includes(field)),
      );
    },
  );
  const grouping = computed({
    /** Ignores stored fields that the view does not offer. */
    get: () =>
      (Array.isArray(stored.value) ? stored.value : [])
        .filter(
          /** Keeps every offered field once. */ (field, index, all) =>
            fields.value.includes(field) && all.indexOf(field) === index,
        )
        .slice(0, maximumGroupLevels),
    /** Stores the selection for the next visit. */
    set: (value: string[]) => {
      stored.value = value.slice(0, maximumGroupLevels);
    },
  });
  const path = ref<GroupValue[]>([]);
  const grouped = computed(/** Checks whether the table is divided. */ () => grouping.value.length > 0);
  const showsRecords = computed(
    /** Checks whether the table shows records instead of groups alone. */ () =>
      !grouped.value || path.value.length === grouping.value.length,
  );
  const recordWhere = computed(
    /** Selects the records of the open group, or none while no group is open. */ () =>
      grouped.value ? (showsRecords.value ? pathWhere(path.value) : { id: { in: [] } }) : undefined,
  );

  /** Describe the records of a group and its parents. */
  function pathWhere(values: readonly GroupValue[]): Filter | undefined {
    return andWhere(
      ...values.map(
        /** Describes one level. */ (value, level) =>
          groupValueWhere(options.list, grouping.value[level] as never, value) as Filter,
      ),
    );
  }

  return { fields, grouped, grouping, list: options.list, path, pathWhere, recordWhere, showsRecords };
}

/** Selection of the groups of one table. */
export type TableGroupSelection = ReturnType<typeof useTableGroupSelection>;

/** Current criteria of the table, which also restrict its groups. */
export interface TableGroupCriteria {
  search?: MaybeRefOrGetter<string | undefined>;
  sorting?: MaybeRefOrGetter<readonly { desc?: boolean; id: string }[]>;
  where: MaybeRefOrGetter<Filter | undefined>;
}

/** Create a level without groups. */
function emptyLevel(): TableGroupLevel {
  return { failed: false, groups: [], hasMore: false, loading: false };
}

/**
 * Load the groups of a table and of its open group.
 *
 * @param selection - Fields that divide the table, and the open group.
 * @param criteria - Filters, search, and order of the table.
 * @returns Reactive groups with the actions of the user.
 */
export function useTableGroups(selection: TableGroupSelection, criteria: TableGroupCriteria) {
  const { fields, grouped, grouping, list, path, pathWhere, showsRecords } = selection;
  const api = useApi();
  const lifetime = new AbortController();
  onScopeDispose(/** Cancels requests when the table leaves. */ () => lifetime.abort());
  const levels = ref<TableGroupLevel[]>(Array.from({ length: maximumGroupLevels }, emptyLevel));
  const versions = Array.from({ length: maximumGroupLevels }, /** Starts without a request. */ () => 0);
  // A text recognizes changes of the content, so that new objects with the same content keep the open group.
  const scope = computed(
    /** Describes everything that determines the groups. */ () =>
      grouped.value
        ? JSON.stringify({
            grouping: grouping.value,
            orders: grouping.value.map(readOrder),
            search: toValue(criteria.search)?.trim(),
            where: toValue(criteria.where),
          })
        : '',
  );

  /** Use the order of the table for a field that is also sorted. */
  function readOrder(field: string): 'asc' | 'desc' {
    const rule = toValue(criteria.sorting)?.find(/** Finds the rule of the field. */ ({ id }) => id === field);
    return rule?.desc ? 'desc' : 'asc';
  }

  /** Discard a level and answers that are still on their way. */
  function reset(level: number): void {
    versions[level]!++;
    levels.value[level] = emptyLevel();
  }

  /** Load the first groups of a level, at least as many as before. */
  async function load(level: number, count = Math.max(groupsPerPage, levels.value[level]?.groups.length ?? 0)) {
    const field = grouping.value[level];
    if (!field) return;
    const version = ++versions[level]!;
    const state = levels.value[level]!;
    const take = Math.min(count, maximumLoadedGroups);
    const search = toValue(criteria.search)?.trim();
    state.failed = false;
    state.loading = true;
    try {
      const response = await api.get<unknown>(`/${list}/group-by`, {
        params: {
          _count: JSON.stringify({ _all: true }),
          by: JSON.stringify([field]),
          orderBy: JSON.stringify({ [field]: readOrder(field) }),
          ...(search ? { search } : {}),
          skip: 0,
          take: take + 1,
          where: JSON.stringify(andWhere(toValue(criteria.where), pathWhere(path.value.slice(0, level))) ?? {}),
        },
        signal: lifetime.signal,
      });
      if (version !== versions[level]) return;
      const { items, labels } = GroupResultSchema.parse(response.data);
      state.hasMore = items.length > take && take < maximumLoadedGroups;
      state.groups = items.slice(0, take).map(
        /** Reads the value under the name of its field. */ (row) => {
          const value = row[field] as GroupValue;
          return { count: row._count._all, name: labels?.[String(value)], value };
        },
      );
      const open = path.value.length > level;
      if (open && !state.groups.some(/** Finds the open group. */ ({ value }) => value === path.value[level]))
        path.value = path.value.slice(0, level);
    } catch {
      if (version !== versions[level]) return;
      Object.assign(state, { failed: true, groups: [], hasMore: false });
      path.value = path.value.slice(0, level);
    } finally {
      if (version === versions[level]) state.loading = false;
    }
  }

  /** Load the next groups of a level. */
  async function loadMore(level: number): Promise<void> {
    await load(level, levels.value[level]!.groups.length + groupsPerPage);
  }

  /** Open a group and close its neighbor, or close the open group. */
  function toggle(level: number, value: GroupValue): void {
    const isOpen = path.value.length > level && path.value[level] === value;
    for (let below = level + 1; below < maximumGroupLevels; below++) reset(below);
    path.value = [...path.value.slice(0, level), ...(isOpen ? [] : [value])];
    if (!isOpen) void load(level + 1);
  }

  /** Load the visible levels again and keep the open group while it exists. */
  async function refresh(): Promise<void> {
    await Promise.all(
      grouping.value.flatMap(
        /** Loads levels below open groups only. */ (_field, level) =>
          path.value.length >= level ? [load(level)] : [],
      ),
    );
  }

  watch(
    scope,
    /** Hides groups immediately when they no longer match the criteria. */ () => {
      path.value = [];
      levels.value.forEach(/** Discards one level. */ (_state, level) => reset(level));
      void load(0);
    },
    { flush: 'sync', immediate: true },
  );

  return reactive({
    failed: computed(
      /** Checks whether a level could not be loaded. */ () =>
        levels.value.some(/** Reads one level. */ ({ failed }) => failed),
    ),
    fields,
    grouped,
    grouping,
    levels,
    list,
    loading: computed(
      /** Checks whether a level is loading. */ () =>
        levels.value.some(/** Reads one level. */ ({ loading }) => loading),
    ),
    loadMore,
    path,
    refresh,
    showsRecords,
    toggle,
  });
}

/** Groups of one table with the actions of the user. */
export type TableGroups = ReturnType<typeof useTableGroups>;
