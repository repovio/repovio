<template>
  <CommonTablePageFrame
    :breadcrumbs="[
      { icon: 'i-lucide-layout-dashboard', label: $t('layout.dashboard'), to: '/' },
      { icon: 'i-lucide-package-open', label: $t('packageUpdates.title') },
    ]"
    :padded="false"
    :title="$t('packageUpdates.title')"
  >
    <template #actions>
      <CommonTableSearch
        v-model="search"
        :label="$t('packageUpdates.search')"
        :placeholder="$t('packageUpdates.search')"
      />
      <USwitch v-if="canReadSecurity" v-model="securityOnly" :label="$t('packageUpdates.securityOnly')" />
      <div class="flex flex-wrap items-center justify-end gap-2">
        <UButton
          v-if="canApprove"
          icon="i-lucide-list-checks"
          :label="$t('updateRequests.approveBundle')"
          @click="bundleOpen = true"
        />
        <CommonRefreshButton :loading="refreshLoading" @refresh="refreshView" />
        <QTableGrouping
          v-model:grouping="grouping"
          :fields="[{ value: 'updateType', label: $t('packageUpdates.columns.updateType') }]"
        />
        <QTableSorting v-model:sorting="sorting" :fields="sortableFields" shortcuts>
          <template #trigger="{ active, open, toggle }">
            <CommonTablePopoverTrigger kind="sorting" :active="active" :open="open" :toggle="toggle" />
          </template>
        </QTableSorting>
        <CommonTableFiltering v-model:filtering="filtering" :fields="filterFields" :specialized-active="false" />
        <QTableOptions
          v-model:column-order="columnOrder"
          v-model:column-pinning="columnPinning"
          v-model:invisible-columns="columnVisibility"
          :columns="columnDefinition"
          shortcuts
        >
          <template #trigger="{ open, toggle }">
            <CommonTablePopoverTrigger kind="options" :open="open" :toggle="toggle" />
          </template>
        </QTableOptions>
      </div>
    </template>

    <template #summary>
      <div class="space-y-4 p-4 sm:p-6">
        <ModulesWorkItemsSummaryCards
          :loading="overviewLoading && !overview"
          :metrics="summaryMetrics"
          :title="$t('packageUpdates.summary')"
        />
        <ModulesUpdatesRequestList :requests="requests" />
      </div>
    </template>

    <template v-if="hasNotice" #before-table>
      <div class="space-y-4 px-4 pb-4 sm:px-6">
        <ModulesUpdatesInventoryAlert v-if="overview" :inventories="overview.inventories" />
        <ModulesUpdatesAvailabilityAlert :repositories="blockedRepositories" />
        <UButton
          v-if="repositoryId"
          color="neutral"
          size="sm"
          to="/updates"
          trailing-icon="i-lucide-x"
          variant="subtle"
          :aria-label="$t('packageUpdates.clearRepository')"
          :label="repositoryName ?? $t('packageUpdates.clearRepository')"
        />
      </div>
    </template>

    <CommonTableGroups
      label-prefix="packageUpdates.types"
      :failed="groupsFailed"
      :grouped="grouped"
      :groups="groups"
      :loading="groupsLoading"
      :selected="selected"
      @retry="refreshGroups"
      @toggle="toggleGroup"
    >
      <UTable
        sticky
        v-model:column-pinning="columnPinning"
        class="min-h-0 flex-1 overflow-x-auto"
        :columns="tableColumns"
        :data="items"
        :empty="$t(tableError ? 'pageErrors.unavailable' : 'packageUpdates.empty')"
        :loading="loading"
        :meta="rowMeta"
        :ui="{
          th: 'first:pl-6 whitespace-nowrap bg-neutral-100 dark:bg-neutral-950/20',
          td: 'first:pl-6 align-top',
        }"
        @select="openRow"
      >
        <template #select-header>
          <UCheckbox
            :aria-label="$t('updateRequests.selectShown')"
            :disabled="approvable(items).length === 0"
            :model-value="selection.stateOf(approvable(items))"
            @update:model-value="selection.toggleAll(approvable(items))"
          />
        </template>
        <template #select-cell="{ row }">
          <div data-row-navigation-ignore>
            <UCheckbox
              v-if="canSelect(row.original)"
              :aria-label="
                $t('updateRequests.selectUpdate', {
                  package: row.original.packageName,
                  version: row.original.newVersion,
                })
              "
              :model-value="selection.selectedIds.value.has(row.original.id)"
              @update:model-value="selection.toggle(row.original)"
            />
          </div>
        </template>
        <template #packageName-cell="{ row }">
          <div class="flex items-center gap-2">
            <NuxtLink
              v-if="row.original.activeRequestId"
              class="font-medium text-highlighted hover:underline"
              :to="`/updates/${row.original.activeRequestId}`"
            >
              {{ row.original.packageName }}
            </NuxtLink>
            <span v-else class="font-medium text-highlighted">{{ row.original.packageName }}</span>
            <UBadge
              v-if="row.original.fixesSecurityAlert"
              color="error"
              icon="i-lucide-shield-alert"
              variant="subtle"
              :title="$t('packageUpdates.securityHint')"
            >
              {{ $t('packageUpdates.securityBadge') }}
            </UBadge>
          </div>
        </template>
        <template #currentVersion-cell="{ row }">
          <span class="font-mono text-xs">{{ row.original.currentVersion }}</span>
        </template>
        <template #newVersion-cell="{ row }">
          <span class="font-mono text-xs text-highlighted">{{ row.original.newVersion }}</span>
        </template>
        <template #updateType-cell="{ row }">
          <UBadge variant="subtle" :color="row.original.updateType === 'MAJOR' ? 'warning' : 'neutral'">
            {{ $t(`packageUpdates.types.${row.original.updateType}`) }}
          </UBadge>
        </template>
        <template #repositoryName-cell="{ row }">
          {{ row.original.repositoryOwner }}/{{ row.original.repositoryName }}
        </template>
        <template #manifest-cell="{ row }">
          <span class="font-mono text-xs">{{ row.original.manifest }}</span>
        </template>
        <template #createdAt-cell="{ row }">
          <span class="whitespace-nowrap text-sm text-muted">{{ formatDateTime(row.original.createdAt) }}</span>
        </template>
        <template #actions-cell="{ row }">
          <div class="flex justify-end" data-row-navigation-ignore>
            <ModulesUpdatesRequestStateLink
              v-if="row.original.activeRequestId && row.original.activeRequestState"
              :request-id="row.original.activeRequestId"
              :state="row.original.activeRequestState"
            />
            <UButton
              v-else-if="canSelect(row.original)"
              icon="i-lucide-check"
              size="sm"
              variant="soft"
              :aria-label="`${$t('updateRequests.approve')} ${row.original.packageName} ${row.original.newVersion}`"
              :label="$t('updateRequests.approve')"
              @click="openPlan([row.original])"
            />
          </div>
        </template>
        <template #body-bottom>
          <CommonTableLoadSentinel
            v-if="loadingMode === 'infinite' && hasMore && !loading && !tableError"
            :key="items.length"
            @load-more="loadMore"
          />
        </template>
      </UTable>
    </CommonTableGroups>
    <ModulesUpdatesSelectionBar
      v-if="selection.selected.value.length > 0"
      :count="selection.selected.value.length"
      @approve="openPlan(selection.selected.value)"
      @clear="selection.clear()"
    />
    <CommonTablePagination
      v-if="!grouped || selected"
      v-model:items-per-page="itemsPerPage"
      v-model:loading-mode="loadingMode"
      v-model:page="page"
      class="border-t border-default"
      :total-items="totalItems"
      :loaded-items="items.length"
      :has-more="hasMore"
      :loading="loading"
      :error="tableError"
      @load-more="loadMore"
    />
  </CommonTablePageFrame>

  <ModulesUpdatesApprovalDialog
    v-model:open="bundleOpen"
    :initial-repository-id="repositoryId"
    :repositories="approvableRepositories"
    @approved="handleApproved"
  />
  <ModulesUpdatesApprovalPlanDialog v-model:open="planOpen" :updates="plannedUpdates" @finished="handleApproved" />
</template>

<script setup lang="ts">
import { FilterFieldType, type FilterField, type SortingField } from '@querry-kit/nuxt-ui/types';
import { refDebounced } from '@vueuse/core';

import { useMonitoringTable } from '~/composables/api/monitoring-table';
import { useRepovioApi } from '~/composables/api/repovio-api';
import { usePageErrors } from '~/composables/app/page-errors';
import { useAutoRefresh } from '~/composables/app/auto-refresh';
import { useTableRowNavigation } from '~/composables/app/table-row-navigation';
import { useUpdateSelection } from '~/composables/app/update-selection';
import { useDateTime } from '~/composables/use-date-time';
import type {
  PackageUpdate,
  PackageUpdateOverview,
  UpdateRepositoryStatus,
  UpdateRequest,
} from '~/types/api/resources';
import type { ColumnDefinition } from '~/types/table';

type UpdateRow = PackageUpdate & Record<string, unknown>;
type UpdateColumn = ColumnDefinition<UpdateRow> & { header: string; id: string };
const { t } = useI18n();
const toast = useToast();
const api = useRepovioApi();
const route = useRoute();
const { formatDateTime } = useDateTime();
const search = ref('');
const debouncedSearch = refDebounced(search, 250);
const securityOnly = ref(false);
const overview = ref<PackageUpdateOverview | null>(null);
const overviewLoading = ref(true);
const overviewError = ref(false);
const repositoryStatuses = ref<UpdateRepositoryStatus[]>([]);
const requests = ref<UpdateRequest[]>([]);
const requestsError = ref(false);
const bundleOpen = ref(false);
const planOpen = ref(false);
const plannedUpdates = ref<PackageUpdate[]>([]);
const selection = useUpdateSelection();
const approvableRepositories = computed(
  /** Derives the current value. */ () =>
    repositoryStatuses.value.filter(/** Keeps matching entries. */ ({ blocker, canManage }) => canManage && !blocker),
);
const blockedRepositories = computed(
  /** Derives the current value. */ () =>
    repositoryStatuses.value.filter(/** Keeps matching entries. */ ({ blocker, canManage }) => canManage && blocker),
);
const approvableIds = computed(
  /** Derives the current value. */ () =>
    new Set(approvableRepositories.value.map(/** Projects each entry. */ (status) => status.repositoryId)),
);
const canApprove = computed(/** Derives the current value. */ () => approvableRepositories.value.length > 0);
const canReadSecurity = computed(/** Derives the current value. */ () => typeof overview.value?.security === 'number');
const repositoryId = computed(
  /** Derives the current value. */ () =>
    typeof route.query.repositoryId === 'string' ? route.query.repositoryId : undefined,
);
const repositories = computed(
  /** Derives the current value. */ () =>
    (overview.value?.inventories ?? []).map(
      /** Projects each entry. */ (inventory) => ({
        label: `${inventory.repositoryOwner}/${inventory.repositoryName}`,
        value: inventory.repositoryId,
      }),
    ),
);
const repositoryName = computed(
  /** Derives the current value. */ () =>
    repositories.value.find(/** Finds the matching entry. */ ({ value }) => value === repositoryId.value)?.label,
);
const columnDefinition = computed<UpdateColumn[]>(
  /** Derives the current value. */ () => [
    { accessorKey: 'packageName', header: t('packageUpdates.columns.package'), id: 'packageName' },
    { accessorKey: 'currentVersion', header: t('packageUpdates.columns.currentVersion'), id: 'currentVersion' },
    { accessorKey: 'newVersion', header: t('packageUpdates.columns.newVersion'), id: 'newVersion' },
    { accessorKey: 'updateType', header: t('packageUpdates.columns.updateType'), id: 'updateType' },
    { accessorKey: 'repositoryName', header: t('packageUpdates.columns.repository'), id: 'repositoryName' },
    { accessorKey: 'manifest', header: t('packageUpdates.columns.manifest'), id: 'manifest' },
    { accessorKey: 'manager', header: t('packageUpdates.columns.manager'), id: 'manager' },
    { accessorKey: 'createdAt', header: t('packageUpdates.columns.found'), id: 'createdAt' },
    { enableHiding: false, header: '', id: 'actions' },
  ],
);
const sortableFields = computed<SortingField[]>(
  /** Derives the current value. */ () => [
    { label: t('packageUpdates.columns.package'), value: 'packageName' },
    { label: t('packageUpdates.columns.updateType'), value: 'updateType' },
    { label: t('packageUpdates.columns.found'), value: 'createdAt' },
  ],
);
const filterFields = computed<FilterField[]>(
  /** Derives the current value. */ () => [
    {
      label: t('packageUpdates.columns.updateType'),
      type: FilterFieldType.Enum,
      value: 'updateType',
      values: ['MAJOR', 'MINOR', 'PATCH'].map(
        /** Projects each entry. */ (value) => ({ label: t(`packageUpdates.types.${value}`), value }),
      ),
    },
    {
      label: t('packageUpdates.columns.repository'),
      type: FilterFieldType.Enum,
      value: 'repositoryId',
      values: repositories.value,
    },
    {
      label: t('packageUpdates.columns.manager'),
      type: FilterFieldType.Enum,
      value: 'manager',
      values: (overview.value?.managers ?? []).map(/** Projects each entry. */ (value) => ({ label: value, value })),
    },
  ],
);
const staticFilter = computed(
  /** Derives the current value. */ () => ({
    AND: [
      ...(repositoryId.value ? [{ repositoryId: repositoryId.value }] : []),
      ...(securityOnly.value ? [{ fixesSecurityAlert: true }] : []),
      ...(debouncedSearch.value.trim()
        ? [{ packageName: { contains: debouncedSearch.value.trim(), mode: 'insensitive' } }]
        : []),
    ],
  }),
);
const table = useMonitoringTable({
  columnDefinition,
  defaultItemsPerPage: 25,
  endpoint: 'package-updates',
  name: 'package-updates',
  serializeReads: true,
  staticFields: [
    'id',
    'repositoryId',
    'repositoryOwner',
    'fixesSecurityAlert',
    'activeRequestId',
    'activeRequestState',
  ],
  staticFilter,
});
const {
  columnOrder,
  columnPinning,
  columnVisibility,
  columns,
  error: tableError,
  filtering,
  grouped,
  grouping,
  groups,
  groupsFailed,
  groupsLoading,
  hasMore,
  initialize,
  items,
  itemsPerPage,
  loading,
  loadingMode,
  loadMore,
  page,
  refresh,
  refreshGroups,
  selected,
  sorting,
  toggleGroup,
  totalItems,
} = table;
// The selection column is no data column, so it stays out of the stored table options.
const tableColumns = computed(
  /** Derives the current value. */ () => [
    ...(canApprove.value ? [{ enableHiding: false, header: '', id: 'select' }] : []),
    ...columns.value,
  ],
);
const { loading: refreshLoading, refresh: refreshView } = useAutoRefresh(
  refreshAll,
  /** Provides the callback of useAutoRefresh. */ () => loading.value || overviewLoading.value,
);
const hasNotice = computed(
  /** Derives the current value. */ () =>
    Boolean(
      repositoryId.value ||
      blockedRepositories.value.length > 0 ||
      (overview.value &&
        (overview.value.inventories.length === 0 ||
          overview.value.inventories.some(/** Checks one entry. */ ({ outdated }) => outdated))),
    ),
);
const rowMeta = {
  class: {
    /** Show which rows open a page. */
    tr: (row: { original: UpdateRow }) => (row.original.activeRequestId ? 'cursor-pointer' : 'cursor-default'),
  },
};
const navigateToRequest = useTableRowNavigation<PackageUpdate>(
  /** Provides the callback of useTableRowNavigation. */ (update) => `/updates/${update.activeRequestId}`,
);
const summaryMetrics = computed(
  /** Derives the current value. */ () => [
    {
      icon: 'i-lucide-package-open',
      label: t('packageUpdates.available'),
      value: String(overview.value?.available ?? '—'),
    },
    ...(canReadSecurity.value
      ? [
          {
            icon: 'i-lucide-shield-alert',
            label: t('packageUpdates.security'),
            value: String(overview.value?.security),
          },
        ]
      : []),
    { icon: 'i-lucide-arrow-big-up', label: t('packageUpdates.major'), value: String(overview.value?.major ?? '—') },
    {
      icon: 'i-lucide-git-fork',
      label: t('packageUpdates.repositories'),
      value: String(overview.value?.inventories.length ?? '—'),
    },
  ],
);

/** Open the request that applies an update. Other updates have no page of their own. */
function openRow(event: Event, row: { original: UpdateRow }): void {
  if (row.original.activeRequestId) void navigateToRequest(event, row);
}

/** Load the counts and the state of all package inventories. */
async function loadOverview(): Promise<void> {
  overviewLoading.value = true;
  try {
    overview.value = (await api.packageUpdates.overview()).data;
    overviewError.value = false;
    // Users can lose the access to alerts after they filtered by them.
    if (!canReadSecurity.value) securityOnly.value = false;
  } catch {
    overviewError.value = true;
  } finally {
    overviewLoading.value = false;
  }
}

/** Load the latest approvals and the repositories in which the user can approve updates. */
async function loadRequests(): Promise<void> {
  try {
    const [recent, repositoriesResponse] = await Promise.all([
      api.updateRequests.listRecent(repositoryId.value),
      api.updateRequests.repositories(),
    ]);
    requests.value = recent.data.items;
    repositoryStatuses.value = repositoriesResponse.data;
    requestsError.value = false;
  } catch {
    requestsError.value = true;
  }
}

/** Decide whether the user can approve an update now. */
function canSelect(update: PackageUpdate): boolean {
  return !update.activeRequestId && approvableIds.value.has(update.repositoryId);
}

/** Return the shown updates that the user can approve. */
function approvable(updates: readonly PackageUpdate[]): PackageUpdate[] {
  return updates.filter(canSelect);
}

/** Show the planned pull requests for updates before they are approved. */
function openPlan(updates: PackageUpdate[]): void {
  plannedUpdates.value = updates;
  planOpen.value = true;
}

/** Stop offering updates, for example because they were approved. */
function removeUpdates(ids: ReadonlySet<string>): void {
  selection.clear(ids);
  // A closing dialog keeps its content.
  if (planOpen.value)
    plannedUpdates.value = plannedUpdates.value.filter(/** Keeps matching entries. */ ({ id }) => !ids.has(id));
}

/** Stay in the table and show the new state of approved updates. */
async function handleApproved(approvedIds: string[]): Promise<void> {
  if (approvedIds.length > 0) {
    removeUpdates(new Set(approvedIds));
    toast.add({ color: 'success', title: t('updateRequests.approved', { count: approvedIds.length }) });
  }
  // A failed approval can still have reached the API, so the table is loaded again in every case.
  await Promise.all([refresh(), loadOverview(), loadRequests()]);
}

/** Refresh the table, the counts, and the latest approvals. */
async function refreshAll(): Promise<void> {
  await Promise.all([refresh(), loadOverview(), loadRequests()]);
}

usePageErrors([
  {
    failed: /** Checks the table. */ () => Boolean(tableError.value),
    label: /** Names the part. */ () => t('packageUpdates.title'),
    retry: refresh,
  },
  { failed: overviewError, label: /** Names the part. */ () => t('pageErrors.parts.summary'), retry: loadOverview },
  { failed: requestsError, label: /** Names the part. */ () => t('updateRequests.listTitle'), retry: loadRequests },
]);
onMounted(
  /** Starts the browser-side behavior. */ () => {
    void initialize();
    void loadOverview();
  },
);
watch(repositoryId, /** Reacts to a change. */ () => void loadRequests(), { immediate: true });
// Updates that somebody else approved, or whose answer got lost, are in progress and cannot be approved again.
watch(
  items,
  /** Reacts to a change. */ (updates) => {
    removeUpdates(
      new Set(
        updates
          .filter(/** Keeps matching entries. */ ({ activeRequestId }) => activeRequestId)
          .map(/** Projects each entry. */ ({ id }) => id),
      ),
    );
    if (plannedUpdates.value.length === 0) planOpen.value = false;
  },
);
</script>
