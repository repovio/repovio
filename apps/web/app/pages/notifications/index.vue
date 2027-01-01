<template>
  <LayoutPage
    full-width
    :breadcrumbs="[
      { icon: 'i-lucide-layout-dashboard', label: $t('layout.dashboard'), to: '/' },
      { icon: 'i-lucide-bell', label: $t('layout.notifications') },
    ]"
    :padded="false"
    :title="$t('notifications.title')"
  >
    <template #table-actions>
      <CommonDocsLink area="notificationChannels" />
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
      <UButton
        v-if="auth.user?.role === 'SYSTEM_ADMIN'"
        data-guide="channel-add"
        icon="i-lucide-plus"
        :label="$t('notifications.channels.add')"
        @click="openCreate"
      />
      <UTooltip v-if="auth.user?.role === 'SYSTEM_ADMIN'" :text="$t('notifications.tabs.history')">
        <UButton
          color="neutral"
          icon="i-lucide-history"
          to="/notifications/history"
          variant="soft"
          :aria-label="$t('notifications.tabs.history')"
        />
      </UTooltip>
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
        :empty="$t(tableError ? 'pageErrors.unavailable' : 'notifications.channels.empty')"
        :loading="loading"
        :ui="{
          th: 'first:pl-8 bg-neutral-100 data-[pinned=right]:bg-neutral-100 dark:bg-neutral-950/20 dark:data-[pinned=right]:bg-neutral-950',
          td: 'first:pl-8 data-[pinned=right]:bg-default',
        }"
      >
        <template #type-cell="{ row }">
          <UBadge color="neutral" variant="subtle">
            {{ typeLabel(row.original.type) }}
          </UBadge>
        </template>
        <template #urlScheme-cell="{ row }">
          <span class="text-sm text-muted">
            {{
              row.original.browserRecipients.length > 0
                ? row.original.browserRecipients.map(getUserIdentityLabel).join(', ')
                : row.original.urlScheme
            }}
          </span>
        </template>
        <template #deliveryMode-cell="{ row }">
          <span class="whitespace-nowrap text-sm">
            {{ $t(`notifications.deliveryModes.${row.original.deliveryMode}`) }}
          </span>
        </template>
        <template #eventSubscriptions-cell="{ row }">
          <div class="flex max-w-96 flex-wrap gap-1">
            <UBadge
              v-for="event in row.original.eventSubscriptions"
              :key="event.eventType"
              color="neutral"
              variant="outline"
            >
              {{ $t(`notifications.events.${event.eventType}`) }}
            </UBadge>
          </div>
        </template>
        <template #enabled-cell="{ row }">
          <UBadge variant="subtle" :color="row.original.enabled ? 'success' : 'neutral'">
            {{ row.original.enabled ? $t('notifications.enabled') : $t('notifications.disabled') }}
          </UBadge>
        </template>
        <template #updatedAt-cell="{ row }">
          <span class="whitespace-nowrap text-sm text-muted">{{ formatDateTime(row.original.updatedAt) }}</span>
        </template>
        <template #actions-header="{ column }">
          <span class="flex justify-end">{{ column.columnDef.header }}</span>
        </template>
        <template #actions-cell="{ row }">
          <div v-if="row.original.canManage" class="flex justify-end gap-1">
            <UButton
              color="neutral"
              icon="i-lucide-send"
              variant="ghost"
              :aria-label="$t('notifications.channels.test')"
              :disabled="isPending(row.original.id) || !canTest()"
              :loading="isPending(`test:${row.original.id}`)"
              @click="testChannel(row.original)"
            />
            <UButton
              color="neutral"
              icon="i-lucide-pencil"
              variant="ghost"
              :aria-label="$t('notifications.channels.edit')"
              :disabled="isPending(row.original.id)"
              @click="openEdit(row.original)"
            />
            <UButton
              color="neutral"
              variant="ghost"
              :aria-label="
                row.original.enabled ? $t('notifications.channels.disable') : $t('notifications.channels.enable')
              "
              :icon="row.original.enabled ? 'i-lucide-pause' : 'i-lucide-play'"
              :loading="isPending(`toggle:${row.original.id}`)"
              @click="toggle(row.original)"
            />
            <UButton
              color="error"
              icon="i-lucide-trash-2"
              variant="ghost"
              :aria-label="$t('notifications.channels.delete')"
              :loading="isPending(`delete:${row.original.id}`)"
              @click="remove(row.original.id)"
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

    <ModulesNotificationsChannelDialog
      v-model:open="dialogOpen"
      :channel="selectedChannel"
      :browser-push-available="push.availability.value === 'available'"
      :browser-push-availability="push.availability.value"
      :browser-push-refreshing="push.refreshing.value"
      :on-refresh-browser-push="push.refresh"
      :repositories="manageableRepositories"
      @saved="handleSaved"
    />
  </LayoutPage>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useDestructiveAction } from '~/composables/app/destructive-action';
import { getUserIdentityLabel } from '~/utils/user-identity';

import { FilterFieldType, type FilterField, type SortingField } from '@querry-kit/nuxt-ui/types';
import { notificationChannelTypes, notificationDeliveryModes, urgentSeverities } from '@repovio/schemas';
import { useRepovioApi } from '~/composables/api/repovio-api';
import { useGroupedTable } from '~/composables/api/grouped-table';
import { useBrowserPush } from '~/composables/app/browser-push';
import { useNotificationError } from '~/composables/app/notification-error';
import { usePageErrors } from '~/composables/app/page-errors';
import { addDialogName, useQueryDialog } from '~/composables/app/query-dialog';
import { useDateTime } from '~/composables/use-date-time';
import { usePendingActions } from '~/composables/use-pending-actions';
import { useAuthStore } from '~/store/auth';
import type { NotificationChannel, NotificationChannelType } from '~/types/api/resources';
import type { ColumnDefinition } from '~/types/table';

type ChannelRow = NotificationChannel & Record<string, unknown>;
type ChannelColumn = ColumnDefinition<ChannelRow> & { header: string; id: string };

const { confirmDestructiveAction } = useDestructiveAction();
const { t } = useI18n();
const toast = useToast();
const api = useRepovioApi();
const auth = useAuthStore();
const push = useBrowserPush();
const { formatDateTime } = useDateTime();
const { formatNotificationError } = useNotificationError();
const { isPending, run: runPendingAction } = usePendingActions();
const dialogOpen = useQueryDialog(addDialogName, {
  allowed: /** Checks who can add channels. */ () => auth.user?.role === 'SYSTEM_ADMIN',
  onOpen: /** Starts with an empty channel. */ () => {
    selectedChannel.value = null;
  },
});
const selectedChannel = ref<NotificationChannel | null>(null);
const channelOptionsError = ref(false);
const manageableRepositories = ref<Array<{ id: string; name: string; owner: string }>>([]);
const columnDefinition = computed<ChannelColumn[]>(
  /** Derives column definition from the current reactive dependencies. */ () => [
    { accessorKey: 'name', header: t('notifications.columns.name'), id: 'name' },
    { accessorKey: 'type', header: t('notifications.columns.type'), id: 'type' },
    { header: t('notifications.columns.target'), id: 'urlScheme' },
    { accessorKey: 'deliveryMode', header: t('notifications.columns.deliveryMode'), id: 'deliveryMode' },
    { header: t('notifications.columns.events'), id: 'eventSubscriptions' },
    { accessorKey: 'enabled', header: t('notifications.columns.status'), id: 'enabled' },
    { accessorKey: 'updatedAt', header: t('notifications.columns.updatedAt'), id: 'updatedAt' },
    { enableHiding: false, header: t('notifications.columns.actions'), id: 'actions' },
  ],
);
const sortableFields = computed<SortingField[]>(
  /** Derives sortable fields from the current reactive dependencies. */ () => [
    { label: t('notifications.columns.name'), value: 'name' },
    { label: t('notifications.columns.type'), value: 'type' },
    { label: t('notifications.columns.status'), value: 'enabled' },
    { label: t('notifications.columns.updatedAt'), value: 'updatedAt' },
  ],
);
const filterFields = computed<FilterField[]>(
  /** Derives filter fields from the current reactive dependencies. */ () => [
    {
      label: t('notifications.columns.type'),
      type: FilterFieldType.Enum,
      value: 'type',
      values: notificationChannelTypes.map(
        /** Projects each entry using `({ label: typeLabel(value), value })`. */ (value) => ({
          label: typeLabel(value),
          value,
        }),
      ),
    },
    { label: t('notifications.columns.status'), type: FilterFieldType.Boolean, value: 'enabled' },
    {
      label: t('notifications.columns.deliveryMode'),
      type: FilterFieldType.Enum,
      value: 'deliveryMode',
      values: notificationDeliveryModes.map(
        /** Labels a delivery mode. */ (value) => ({ label: t(`notifications.deliveryModes.${value}`), value }),
      ),
    },
    {
      label: t('notifications.fields.urgentSeverity'),
      type: FilterFieldType.Enum,
      value: 'urgentSeverity',
      values: urgentSeverities.map(
        /** Labels a severity. */ (value) => ({ label: t(`notifications.urgentSeverities.${value}`), value }),
      ),
    },
  ],
);
const channelTable = useGroupedTable({
  searchMode: 'parameter',
  columnDefinition,
  defaultItemsPerPage: 10,
  endpoint: 'notification-channels/query',
  name: 'notification-channels',
  staticFields: [
    'id',
    'type',
    'urlScheme',
    'browserRecipients',
    'deliveryMode',
    'urgentSeverity',
    'eventSubscriptions',
    'enabled',
    'canManage',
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
} = channelTable;
const columnPinning = computed({
  /** Reads the column pinning binding. */
  get: () => ({ left: channelTable.columnPinning.value.left, right: channelTable.columnPinning.value.right }),
  /** Writes the column pinning binding. */
  set: (value: { left?: string[]; right?: string[] }) => {
    channelTable.columnPinning.value = value;
  },
});

/** Provides the type label fixture for this scenario. */
function typeLabel(type: NotificationChannelType): string {
  return t(`notifications.channelTypes.${type}`);
}

/** Checks whether the caller can test. */
function canTest(): boolean {
  return auth.user?.role === 'SYSTEM_ADMIN';
}

/** Opens create. */
function openCreate(): void {
  selectedChannel.value = null;
  dialogOpen.value = true;
}

/** Opens edit. */
function openEdit(channel: NotificationChannel): void {
  selectedChannel.value = channel;
  dialogOpen.value = true;
}

/** Refresh saved channels and reject a failed table read so the dialog can retry without another write. */
async function handleSaved(): Promise<void> {
  await channelTable.refresh();
  if (tableError.value) throw new Error('Notification channel refresh failed.');
}

/** Toggles index. */
async function toggle(channel: NotificationChannel): Promise<void> {
  await runPendingAction(
    `toggle:${channel.id}`,
    /** Performs toggle while retaining the initiating action’s pending state. */ async () => {
      await api.notificationChannels.update(channel.id, { enabled: !channel.enabled });
      await channelTable.refresh();
    },
  );
}

/** Removes index. */
async function remove(id: string): Promise<void> {
  await confirmDestructiveAction(
    items.value.find(/** Find the affected channel. */ (channel) => channel.id === id)?.name ?? id,
    /** Perform the confirmed action and await its dependent UI updates. */ async () => {
      await runPendingAction(
        `delete:${id}`,
        /** Performs remove while retaining the initiating action’s pending state. */ async () => {
          await api.notificationChannels.delete(id);
          await channelTable.refresh();
        },
      );
    },
  );
}

/** Provides the test channel fixture for this scenario. */
async function testChannel(channel: NotificationChannel): Promise<void> {
  await runPendingAction(
    `test:${channel.id}`,
    /** Performs test channel while retaining the initiating action’s pending state. */ async () => {
      const { data } = await api.notificationChannels.test(channel.id);
      toast.add({
        color: data.status === 'DELIVERED' ? 'success' : 'error',
        description: data.finalError ? formatNotificationError(data.finalError) : undefined,
        title: t(
          data.status === 'DELIVERED' ? 'notifications.channels.testSuccess' : 'notifications.channels.testFailure',
        ),
      });
    },
  );
}

/** Load the repositories that system administrators can use in the rules of a channel. */
async function loadChannelOptions(): Promise<void> {
  if (auth.user?.role !== 'SYSTEM_ADMIN') return;
  try {
    manageableRepositories.value = (await api.notificationChannels.manageableRepositories()).data;
    channelOptionsError.value = false;
  } catch {
    channelOptionsError.value = true;
  }
}

watch(
  dialogOpen,
  /** Refresh readiness for each draft and invalidate results when its dialog closes. */ (shown) => {
    if (shown) void push.refresh();
    else push.cancelRefresh();
  },
);

usePageErrors([
  {
    failed: /** Checks the table. */ () => Boolean(tableError.value),
    label: /** Names the part. */ () => t('notifications.title'),
    retry: channelTable.refresh,
  },
  {
    failed: channelOptionsError,
    label: /** Names the part. */ () => t('pageErrors.parts.channelOptions'),
    retry: loadChannelOptions,
  },
]);
onMounted(
  /** Initializes component subscriptions and data after mounting. */ () => {
    void channelTable.initialize();
    void loadChannelOptions();
  },
);
</script>
