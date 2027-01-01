<template>
  <LayoutPage
    :breadcrumbs="[
      { icon: 'i-lucide-layout-dashboard', label: $t('layout.dashboard'), to: '/' },
      { icon: 'i-lucide-list-tree', label: $t('layout.workflowRuns'), to: '/workflow-runs' },
      { icon: 'i-lucide-shield-alert', label: $t('awaitingApproval.title') },
    ]"
    :description="$t('awaitingApproval.description')"
    :padded="false"
    :title="$t('awaitingApproval.title')"
  >
    <template #table-actions>
      <CommonTableSearch
        v-model="search"
        :label="$t('awaitingApproval.searchPlaceholder')"
        :placeholder="$t('awaitingApproval.searchPlaceholder')"
      />
      <CommonTableGrouping :groups="groups" />
      <CommonRefreshButton :loading="refreshLoading" @refresh="refreshView" />
    </template>

    <template #before-table>
      <UAlert
        color="warning"
        class="shrink-0 rounded-none ring-0 border-0 [box-shadow:none]"
        data-guide="approval-notice"
        data-provider-approval-notice
        icon="i-lucide-info"
        variant="subtle"
        :description="$t('awaitingApproval.providerApprovalDescription')"
        :title="$t('awaitingApproval.providerApprovalTitle')"
      />
    </template>
    <CommonTableGroups :groups="groups">
      <UTable
        sticky
        class="min-h-0 flex-1 overflow-x-auto"
        data-guide="table"
        :aria-busy="loading"
        data-awaiting-approval-table
        :columns="columns"
        :data="items"
        :empty="$t(tableError ? 'pageErrors.unavailable' : 'awaitingApproval.empty')"
        :loading="loading"
        :ui="{
          th: 'first:pl-6 whitespace-nowrap bg-neutral-100 dark:bg-neutral-950/20',
          td: 'first:pl-6 whitespace-nowrap',
        }"
      >
        <template #displayTitle-cell="{ row }">
          <span class="font-medium">{{ row.original.displayTitle }}</span>
        </template>
        <template #repositoryName-cell="{ row }">
          <span>{{ row.original.repositoryOwner }}/{{ row.original.repositoryName }}</span>
        </template>
        <template #providerType-cell="{ row }">
          <EnumsProviderTypeBadge variant="subtle" :value="row.original.providerType" />
        </template>
        <template #providerCreatedAt-cell="{ row }">
          <span class="whitespace-nowrap text-sm text-muted">{{ formatDateTime(row.original.providerCreatedAt) }}</span>
        </template>
        <template #actions-header="{ column }">
          <span class="flex justify-end">{{ column.columnDef.header }}</span>
        </template>
        <template #actions-cell="{ row }">
          <div class="flex justify-end gap-2">
            <UTooltip v-if="row.original.reviewUrl" :text="$t('awaitingApproval.openReview')">
              <UButton
                color="neutral"
                icon="i-tabler-external-link"
                rel="noreferrer"
                size="sm"
                target="_blank"
                variant="ghost"
                :aria-label="$t('awaitingApproval.openReview')"
                :label="$t('awaitingApproval.openReview')"
                :to="row.original.reviewUrl"
              />
            </UTooltip>
            <UTooltip :text="$t('awaitingApproval.approveInProvider')">
              <UButton
                color="warning"
                icon="i-tabler-external-link"
                rel="noreferrer"
                size="sm"
                target="_blank"
                variant="soft"
                :aria-label="$t('awaitingApproval.approveInProvider')"
                :label="$t('awaitingApproval.approveInProvider')"
                :to="row.original.url"
              />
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
      v-model:loading-mode="loadingMode"
      v-model:page="page"
      :total-items="totalItems"
      :loaded-items="items.length"
      :has-more="hasMore"
      :loading="loading"
      :error="tableError"
      @load-more="loadMore"
    />
  </LayoutPage>
</template>

<script setup lang="ts">
import { refDebounced } from '@vueuse/core';
import { computed, onMounted, ref } from 'vue';

import { useGroupedTable } from '~/composables/api/grouped-table';
import { useAutoRefresh } from '~/composables/app/auto-refresh';
import { usePageErrors } from '~/composables/app/page-errors';
import { useDateTime } from '~/composables/use-date-time';
import type { WorkflowRun } from '~/types/api/resources';
import type { ColumnDefinition } from '~/types/table';
import { workflowRunSearchWhere } from '~/util/workflow-run-search';

type RunColumn = ColumnDefinition<Record<string, unknown> & WorkflowRun> & { header: string; id: string };

definePageMeta({ fullWidth: true });

const { t } = useI18n();
const { formatDateTime } = useDateTime();
const search = ref('');
const debouncedSearch = refDebounced(search, 250);
const columnDefinition = computed<RunColumn[]>(
  /** Derives columns from the current reactive dependencies. */ () => [
    { accessorKey: 'displayTitle', header: t('dashboard.workflow'), id: 'displayTitle' },
    { accessorKey: 'repositoryName', header: t('repositories.columns.name'), id: 'repositoryName' },
    { accessorKey: 'providerType', header: t('repositories.addSteps.provider'), id: 'providerType' },
    { accessorKey: 'providerCreatedAt', header: t('awaitingApproval.waitingSince'), id: 'providerCreatedAt' },
    { header: t('repositories.columns.actions'), id: 'actions' },
  ],
);
const {
  columns,
  error: tableError,
  groups,
  hasMore,
  initialize,
  items,
  itemsPerPage,
  loading,
  loadingMode,
  loadMore,
  page,
  refresh,
  totalItems,
} = useGroupedTable({
  columnDefinition,
  defaultItemsPerPage: 25,
  endpoint: 'workflow-runs/awaiting-approval',
  name: 'awaiting-approval',
  serializeReads: true,
  staticFields: ['id', 'repositoryOwner', 'reviewUrl', 'url'],
  staticFilter: computed(
    /** Searches the title, the workflow, and the repository. */ () => workflowRunSearchWhere(debouncedSearch.value),
  ),
});
const { refresh: refreshView, loading: refreshLoading } = useAutoRefresh(refresh, loading);

useHead({
  title: computed(/** Derives title from the current reactive dependencies. */ () => t('awaitingApproval.title')),
});
usePageErrors([
  {
    failed: /** Checks the table. */ () => Boolean(tableError.value),
    label: /** Names the part. */ () => t('awaitingApproval.title'),
    retry: refresh,
  },
]);
onMounted(/** Initializes component subscriptions and data after mounting. */ () => void initialize());
</script>
