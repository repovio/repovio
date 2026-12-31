<template>
  <LayoutPage
    full-width
    :breadcrumbs="[
      { icon: 'i-lucide-layout-dashboard', label: $t('layout.dashboard'), to: '/' },
      { icon: 'i-lucide-bell', label: $t('layout.notifications'), to: '/notifications' },
      { label: $t('notifications.tabs.history') },
    ]"
    :padded="false"
    :title="$t('notifications.tabs.history')"
  >
    <template #table-actions>
      <CommonTableSearch v-model="search" />
      <CommonTableGrouping :groups="groups" />
      <QTableSorting v-model:sorting="sorting" :fields="sortableFields" shortcuts>
        <template #trigger="{ active, open, toggle }">
          <CommonTablePopoverTrigger kind="sorting" :active="active" :open="open" :toggle="toggle" />
        </template>
      </QTableSorting>
      <QTableFiltering v-model:filtering="filtering" :fields="filterFields" shortcuts>
        <template #trigger="{ active, open, toggle }">
          <CommonTablePopoverTrigger kind="filtering" :active="active" :open="open" :toggle="toggle" />
        </template>
      </QTableFiltering>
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
    </template>
    <CommonTableGroups :groups="groups">
      <UTable
        sticky
        v-model:column-pinning="columnPinning"
        class="min-h-0 flex-1"
        data-guide="table"
        :aria-busy="loading"
        :columns="columns"
        :data="items"
        :empty="$t(tableError ? 'pageErrors.unavailable' : 'notifications.historyView.empty')"
        :loading="loading"
        :ui="{ th: 'first:pl-8 bg-neutral-100 dark:bg-neutral-950/20', td: 'first:pl-8' }"
      >
        <template #createdAt-cell="{ row }">
          <span class="whitespace-nowrap text-sm">{{ formatDateTime(row.original.createdAt) }}</span>
        </template>
        <template #kind-cell="{ row }">
          <UBadge color="neutral" variant="outline">
            {{ $t(`notifications.deliveryKinds.${row.original.kind}`) }}
          </UBadge>
        </template>
        <template #eventType-cell="{ row }">
          <span>{{ row.original.eventType ? $t(`notifications.events.${row.original.eventType}`) : '—' }}</span>
        </template>
        <template #repositoryName-cell="{ row }">
          <span v-if="row.original.repositoryName" class="font-medium">
            {{ row.original.repositoryOwner }}/{{ row.original.repositoryName }}
          </span>
          <span v-else>—</span>
        </template>
        <template #subjectTitle-cell="{ row }">
          <UButton
            v-if="row.original.subjectUrl"
            color="neutral"
            trailing-icon="i-lucide-external-link"
            variant="link"
            target="_blank"
            :label="row.original.subjectTitle ?? '—'"
            :to="row.original.subjectUrl"
          />
          <span v-else>{{ row.original.subjectTitle ?? '—' }}</span>
        </template>
        <template #status-cell="{ row }">
          <UBadge variant="subtle" :color="statusColor(row.original.status)">
            {{ $t(`notificationDeliveryStatus.${row.original.status}`) }}
          </UBadge>
        </template>
        <template #dueAt-cell="{ row }">
          <span class="whitespace-nowrap text-sm text-muted">
            {{ row.original.dueAt ? formatDateTime(row.original.dueAt) : '—' }}
          </span>
        </template>
        <template #attempts-cell="{ row }">
          <span class="tabular-nums">{{ row.original.attempts.length }}</span>
        </template>
        <template #nextAttemptAt-cell="{ row }">
          <span class="whitespace-nowrap text-sm text-muted">
            {{ row.original.nextAttemptAt ? formatDateTime(row.original.nextAttemptAt) : '—' }}
          </span>
        </template>
        <template #finalError-cell="{ row }">
          <span class="line-clamp-2 max-w-72 text-sm text-error">
            {{ row.original.finalError ? formatNotificationError(row.original.finalError) : '—' }}
          </span>
        </template>
        <template #actions-header="{ column }">
          <span class="flex justify-end">{{ column.columnDef.header }}</span>
        </template>
        <template #actions-cell="{ row }">
          <div class="flex justify-end">
            <UButton
              color="neutral"
              icon="i-lucide-eye"
              variant="ghost"
              :aria-label="$t('notifications.historyView.details')"
              @click="openDetails(row.original)"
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
    <CommonTablePagination
      v-if="groups.showsRecords"
      v-model:items-per-page="itemsPerPage"
      v-model:page="page"
      v-model:loading-mode="loadingMode"
      class="border-t border-default"
      :loaded-items="items.length"
      :has-more="hasMore"
      :loading="loading"
      :error="tableError"
      :total-items="totalItems"
      @load-more="loadMore"
    />
    <ModulesNotificationsDeliveryDetailsDialog v-model:open="detailsOpen" :delivery="selectedDelivery" />
  </LayoutPage>
</template>

<script setup lang="ts">
import { FilterFieldType, type FilterField, type SortingField } from '@querry-kit/nuxt-ui/types';
import { computed, onMounted, ref } from 'vue';
import { useGroupedTable } from '~/composables/api/grouped-table';
import { useNotificationError } from '~/composables/app/notification-error';
import { usePageErrors } from '~/composables/app/page-errors';
import { useDateTime } from '~/composables/use-date-time';
import type { NotificationDelivery, NotificationDeliveryStatus } from '~/types/api/resources';
import type { ColumnDefinition } from '~/types/table';

definePageMeta({ middleware: 'admin' });

type DeliveryRow = NotificationDelivery & Record<string, unknown>;
type DeliveryColumn = ColumnDefinition<DeliveryRow> & { header: string; id: string };
const { t } = useI18n();
const { formatDateTime } = useDateTime();
const { formatNotificationError } = useNotificationError();
const detailsOpen = ref(false);
const selectedDelivery = ref<NotificationDelivery | null>(null);
const columnDefinition = computed<DeliveryColumn[]>(
  /** Derives column definition from the current reactive dependencies. */ () => [
    { accessorKey: 'createdAt', header: t('notifications.columns.createdAt'), id: 'createdAt' },
    { accessorKey: 'kind', header: t('notifications.columns.kind'), id: 'kind' },
    { accessorKey: 'eventType', header: t('notifications.columns.event'), id: 'eventType' },
    { accessorKey: 'repositoryName', header: t('notifications.columns.repository'), id: 'repositoryName' },
    { accessorKey: 'subjectTitle', header: t('notifications.columns.subject'), id: 'subjectTitle' },
    {
      accessorKey: 'notificationChannelName',
      header: t('notifications.columns.channel'),
      id: 'notificationChannelName',
    },
    { accessorKey: 'status', header: t('notifications.columns.status'), id: 'status' },
    { accessorKey: 'dueAt', header: t('notifications.columns.digest'), id: 'dueAt' },
    { header: t('notifications.columns.attempts'), id: 'attempts' },
    { accessorKey: 'nextAttemptAt', header: t('notifications.columns.nextAttempt'), id: 'nextAttemptAt' },
    { accessorKey: 'finalError', header: t('notifications.columns.error'), id: 'finalError' },
    { enableHiding: false, header: t('notifications.columns.actions'), id: 'actions' },
  ],
);
const sortableFields = computed<SortingField[]>(
  /** Derives sortable fields from the current reactive dependencies. */ () => [
    { label: t('notifications.columns.createdAt'), value: 'createdAt' },
    { label: t('notifications.columns.kind'), value: 'kind' },
    { label: t('notifications.columns.status'), value: 'status' },
    { label: t('notifications.columns.digest'), value: 'dueAt' },
    { label: t('notifications.columns.nextAttempt'), value: 'nextAttemptAt' },
  ],
);
const filterFields = computed<FilterField[]>(
  /** Derives filter fields from the current reactive dependencies. */ () => [
    {
      label: t('notifications.columns.kind'),
      type: FilterFieldType.Enum,
      value: 'kind',
      values: ['EVENT', 'TEST'].map(
        /** Projects each entry using `({ label: t(`notifications.deliveryKinds.${value}`), value })`. */ (value) => ({
          label: t(`notifications.deliveryKinds.${value}`),
          value,
        }),
      ),
    },
    {
      label: t('notifications.columns.status'),
      type: FilterFieldType.Enum,
      value: 'status',
      values: ['PENDING', 'DELIVERED', 'FAILED'].map(
        /** Projects each entry using `({ label: t(`notificationDeliveryStatus.${value}`), value, })`. */ (value) => ({
          label: t(`notificationDeliveryStatus.${value}`),
          value,
        }),
      ),
    },
  ],
);
const deliveryTable = useGroupedTable({
  searchMode: 'parameter',
  columnDefinition,
  defaultItemsPerPage: 10,
  endpoint: 'notification-deliveries/query',
  name: 'notification-deliveries',
  staticFields: [
    'id',
    'kind',
    'eventType',
    'notificationChannelId',
    'notificationChannelName',
    'notificationChannelType',
    'repositoryId',
    'repositoryOwner',
    'repositoryName',
    'subjectKind',
    'subjectTitle',
    'subjectUrl',
    'attempts',
    'status',
    'finalError',
    'dueAt',
  ],
});
const {
  columnOrder,
  columnVisibility,
  columns,
  search,
  loadingMode,
  hasMore,
  loadMore,
  error: tableError,
  filtering,
  items,
  itemsPerPage,
  loading,
  page,
  sorting,
  totalItems,
  groups,
} = deliveryTable;
const columnPinning = computed({
  /** Reads the column pinning binding. */
  get: () => ({ left: deliveryTable.columnPinning.value.left, right: deliveryTable.columnPinning.value.right }),
  /** Writes the column pinning binding. */
  set: (value: { left?: string[]; right?: string[] }) => {
    deliveryTable.columnPinning.value = value;
  },
});
/** Maps the current delivery or token state to its UI color. */
function statusColor(status: NotificationDeliveryStatus): 'info' | 'success' | 'error' {
  return status === 'DELIVERED' ? 'success' : status === 'FAILED' ? 'error' : 'info';
}
/** Opens details. */
function openDetails(delivery: NotificationDelivery): void {
  selectedDelivery.value = delivery;
  detailsOpen.value = true;
}
usePageErrors([
  {
    failed: /** Checks the table. */ () => Boolean(tableError.value),
    label: /** Names the part. */ () => t('notifications.tabs.history'),
    retry: deliveryTable.refresh,
  },
]);
onMounted(/** Initializes component subscriptions and data after mounting. */ () => void deliveryTable.initialize());
</script>
