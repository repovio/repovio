<template>
  <LayoutPage
    :breadcrumbs="[
      { icon: 'i-lucide-layout-dashboard', label: $t('layout.dashboard'), to: '/' },
      { icon: 'i-lucide-git-branch', label: $t('layout.repositories') },
    ]"
    :description="$t('repositories.description')"
    :padded="false"
    :title="$t('repositories.title')"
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
      <UButton
        v-if="isAdmin"
        data-guide="repository-add"
        icon="i-lucide-plus"
        :aria-label="$t('repositories.add')"
        @click="openAddDialog"
      >
        <span class="hidden sm:inline">{{ $t('repositories.add') }}</span>
      </UButton>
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
        :empty="$t(tableError ? 'pageErrors.unavailable' : 'repositories.empty')"
        :loading="loading"
        :ui="{
          th: 'first:pl-8 bg-neutral-100 dark:bg-neutral-950/20',
          td: 'first:pl-8',
          tr: 'data-[selected]:cursor-pointer',
        }"
        @select="selectRow"
      >
        <template #name-cell="{ row }">
          <NuxtLink class="font-medium hover:underline" :to="`/repositories/${row.original.id}`">
            {{ row.original.name }}
          </NuxtLink>
        </template>
        <template #enabled-cell="{ row }">
          <UBadge variant="subtle" :color="row.original.enabled ? 'success' : 'neutral'">
            {{ row.original.enabled ? $t('repositories.enabled') : $t('repositories.disabled') }}
          </UBadge>
        </template>
        <template #id-cell="{ row }">
          <USkeleton v-if="webhookConfigurationsLoading" class="h-5 w-24" />
          <ModulesRepositoriesWebhookBadge
            v-else-if="!webhookConfigurationsError"
            :source="webhookConfiguration(row.original.id)?.source"
            :configured="webhookConfiguration(row.original.id)?.configured"
          />
          <UBadge v-else color="neutral" variant="subtle">
            {{ $t('repositories.webhook.unavailable') }}
          </UBadge>
        </template>
        <template #members-cell="{ row }">
          <UAvatarGroup size="sm" :max="5">
            <UTooltip v-for="member in row.original.members" :key="member.userId" :text="getUserIdentityLabel(member)">
              <CommonUserAvatar
                size="sm"
                :avatar-source="member.avatarSource"
                :avatar-updated-at="member.avatarUpdatedAt"
                :first-name="member.firstName"
                :last-name="member.lastName"
                :user-id="member.userId"
                :username="member.username"
              />
            </UTooltip>
          </UAvatarGroup>
        </template>
        <template #workflowRunRetentionDays-cell="{ row }">
          <span class="text-sm text-muted">
            {{ row.original.workflowRunRetentionDays ?? $t('repositories.default') }}
          </span>
        </template>
        <template #workflowRunCount-cell="{ row }">
          <span class="tabular-nums">{{ row.original.workflowRunCount ?? 0 }}</span>
        </template>
        <template #lastSyncAt-cell="{ row }">
          <span class="whitespace-nowrap text-sm text-muted">{{ formatLastSync(row.original.lastSyncAt) }}</span>
        </template>
        <template #actions-header="{ column }">
          <span class="flex justify-end">{{ column.columnDef.header }}</span>
        </template>
        <template #actions-cell="{ row }">
          <div class="flex justify-end gap-1" data-row-navigation-ignore>
            <UTooltip :text="$t('dashboard.openProvider')">
              <UButton
                color="neutral"
                icon="i-tabler-external-link"
                rel="noreferrer"
                target="_blank"
                variant="ghost"
                :aria-label="$t('dashboard.openProvider')"
                :to="row.original.url"
              />
            </UTooltip>
            <UTooltip :text="isAdmin ? $t('repositoryDetails.edit') : $t('repositoryDetails.open')">
              <UButton
                color="neutral"
                icon="i-lucide-settings-2"
                variant="ghost"
                :aria-label="isAdmin ? $t('repositoryDetails.edit') : $t('repositoryDetails.open')"
                :to="`/repositories/${encodeURIComponent(row.original.id)}${isAdmin ? '/settings' : ''}`"
              />
            </UTooltip>
            <UTooltip
              v-if="isAdmin"
              :text="row.original.enabled ? $t('repositories.disable') : $t('repositories.enable')"
            >
              <span class="inline-flex">
                <UButton
                  color="neutral"
                  variant="ghost"
                  :aria-label="row.original.enabled ? $t('repositories.disable') : $t('repositories.enable')"
                  :disabled="isPending(row.original.id)"
                  :icon="row.original.enabled ? 'i-lucide-pause' : 'i-lucide-play'"
                  :loading="isPending(row.original.id)"
                  @click="toggle(row.original)"
                />
              </span>
            </UTooltip>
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
    <ModulesRepositoriesAddDialog v-if="isAdmin" v-model:open="dialogOpen" @created="handleRepositoryCreated" />
  </LayoutPage>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useTableRowNavigation } from '~/composables/app/table-row-navigation';

import { FilterFieldType, type FilterField, type SortingField } from '@querry-kit/nuxt-ui/types';
import { useRepovioApi } from '~/composables/api/repovio-api';
import { useGroupedTable } from '~/composables/api/grouped-table';
import { usePageErrors } from '~/composables/app/page-errors';
import { useDateTime } from '~/composables/use-date-time';
import { usePendingActions } from '~/composables/use-pending-actions';
import { useAuthStore } from '~/store/auth';
import type { Repository, RepositoryWebhookConfiguration } from '~/types/api/resources';
import type { ColumnDefinition } from '~/types/table';
import { getUserIdentityLabel } from '~/utils/user-identity';

type RepositoryRow = Repository & Record<string, unknown>;
type RepositoryTableColumn = ColumnDefinition<RepositoryRow> & { header: string; id: string };

definePageMeta({ fullWidth: true });

const selectRow = useTableRowNavigation<{ id: string }>(
  /** Resolve the existing full Repository Overview. */ (item) => `/repositories/${encodeURIComponent(item.id)}`,
);
const { t } = useI18n();
const { formatDateTime } = useDateTime();
const api = useRepovioApi();
const auth = useAuthStore();
const isAdmin = computed(
  /** Derives is admin from the current reactive dependencies. */ () => auth.user?.role === 'SYSTEM_ADMIN',
);
const dialogOpen = ref(false);
const webhookConfigurations = ref<RepositoryWebhookConfiguration[]>([]);
const webhookConfigurationsLoading = ref(false);
const webhookConfigurationsError = ref(false);
const { isPending, run: runPendingAction } = usePendingActions();
const columnDefinition = computed<RepositoryTableColumn[]>(
  /** Derives column definition from the current reactive dependencies. */ () => {
    const columns: RepositoryTableColumn[] = [
      { accessorKey: 'owner', header: t('repositories.columns.owner'), id: 'owner' },
      { accessorKey: 'name', header: t('repositories.columns.name'), id: 'name' },
      { accessorKey: 'enabled', header: t('repositories.columns.status'), id: 'enabled' },
      { accessorKey: 'members', header: t('repositories.columns.members'), id: 'members' },
      { accessorKey: 'workflowRunCount', header: t('repositories.columns.workflowRuns'), id: 'workflowRunCount' },
      {
        accessorKey: 'workflowRunRetentionDays',
        header: t('repositories.columns.retention'),
        id: 'workflowRunRetentionDays',
      },
      { accessorKey: 'lastSyncAt', header: t('repositories.columns.lastSync'), id: 'lastSyncAt' },
    ];
    // The status is loaded separately; reusing the already-required `id` field keeps it out of the resource projection.
    if (isAdmin.value) columns.push({ header: t('repositories.columns.webhook'), id: 'id' });
    columns.push({ enableHiding: false, header: t('repositories.columns.actions'), id: 'actions' });
    return columns;
  },
);
const sortableFields = computed<SortingField[]>(
  /** Derives sortable fields from the current reactive dependencies. */ () => [
    { label: t('repositories.columns.owner'), value: 'owner' },
    { label: t('repositories.columns.name'), value: 'name' },
    { label: t('repositories.columns.status'), value: 'enabled' },
    { label: t('repositories.columns.retention'), value: 'workflowRunRetentionDays' },
    { label: t('repositories.columns.lastSync'), value: 'lastSyncAt' },
  ],
);
const filterFields = computed<FilterField[]>(
  /** Derives filter fields from the current reactive dependencies. */ () => [
    { label: t('repositories.columns.status'), type: FilterFieldType.Boolean, value: 'enabled' },
  ],
);
const repositoryTable = useGroupedTable({
  searchMode: 'parameter',
  columnDefinition,
  defaultItemsPerPage: 10,
  endpoint: 'repositories',
  name: 'repositories',
  staticFields: ['id', 'enabled', 'url', 'workflowRunRetentionDays'],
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
} = repositoryTable;
const columnPinning = computed({
  /** Reads the column pinning binding. */
  get: () => ({ left: repositoryTable.columnPinning.value.left, right: repositoryTable.columnPinning.value.right }),
  /** Writes the column pinning binding. */
  set: (value: { left?: string[]; right?: string[] }) => {
    repositoryTable.columnPinning.value = value;
  },
});

useHead({
  title: computed(/** Derives title from the current reactive dependencies. */ () => t('repositories.title')),
});

/** Format a repository's last successful synchronization in the active interface locale. */
function formatLastSync(lastSyncAt: string | null): string {
  if (!lastSyncAt) return t('repositories.neverSynced');
  return formatDateTime(lastSyncAt);
}

/** Resolve safe webhook metadata for one repository. */
function webhookConfiguration(repositoryId: string): RepositoryWebhookConfiguration | undefined {
  return webhookConfigurations.value.find(
    /** Finds the first entry matching `configuration.repositoryId === repositoryId`. */ (configuration) =>
      configuration.repositoryId === repositoryId,
  );
}

/** Load repository webhook states only for system administrators. */
async function loadWebhookConfigurations(): Promise<void> {
  if (!isAdmin.value) return;
  webhookConfigurationsLoading.value = true;
  webhookConfigurationsError.value = false;
  try {
    webhookConfigurations.value = (await api.repositories.webhookConfigurations()).data;
  } catch {
    webhookConfigurations.value = [];
    webhookConfigurationsError.value = true;
  } finally {
    webhookConfigurationsLoading.value = false;
  }
}

/** Open the dialog used to discover a provider-owned repository. */
function openAddDialog(): void {
  dialogOpen.value = true;
}

defineShortcuts({
  /** Opens the create dialog when its keyboard shortcut is allowed. */
  shift_n: () => {
    if (isAdmin.value) openAddDialog();
  },
});

/** Refresh the list from its first page after the dialog adds a repository. */
async function handleRepositoryCreated(): Promise<void> {
  page.value = 1;
  await Promise.all([repositoryTable.refresh(), loadWebhookConfigurations()]);
}

/** Enable or disable a repository without changing its retention configuration. */
async function toggle(repository: Repository): Promise<void> {
  await runPendingAction(
    repository.id,
    /** Performs toggle while retaining the initiating action’s pending state. */ async () => {
      await api.repositories.update(repository.id, {
        enabled: !repository.enabled,
        workflowRunRetentionDays: repository.workflowRunRetentionDays,
      });
      repositoryTable.updateRow({ ...repository, enabled: !repository.enabled } as RepositoryRow);
    },
  );
}

usePageErrors([
  {
    failed: /** Checks the table. */ () => Boolean(tableError.value),
    label: /** Names the part. */ () => t('repositories.title'),
    retry: repositoryTable.refresh,
  },
  {
    failed: webhookConfigurationsError,
    label: /** Names the part. */ () => t('pageErrors.parts.webhooks'),
    retry: loadWebhookConfigurations,
  },
]);
onMounted(
  /** Initializes component subscriptions and data after mounting. */ () =>
    void Promise.all([repositoryTable.initialize(), loadWebhookConfigurations()]),
);
</script>
