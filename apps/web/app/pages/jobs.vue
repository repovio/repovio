<template>
  <LayoutPage
    :breadcrumbs="[
      { icon: 'i-lucide-layout-dashboard', label: $t('layout.dashboard'), to: '/' },
      { icon: 'i-lucide-list-checks', label: $t('jobs.title') },
    ]"
    :padded="false"
    :title="$t('jobs.title')"
  >
    <template v-if="isAdmin" #actions>
      <UButton
        data-guide="jobs-start"
        icon="i-lucide-play"
        :disabled="!summary || summary.idle + summary.failed + summary.warning === 0"
        :label="$t('jobs.runAll')"
        :loading="isPending('all')"
        @click="startAll"
      />
    </template>
    <template #summary>
      <div class="space-y-4 border-b border-default p-4 sm:p-6">
        <UCard :ui="{ body: 'p-0 sm:p-0' }">
          <div class="flex flex-col md:flex-row">
            <div class="min-w-0 flex-1 space-y-5 p-5 sm:p-7">
              <div class="flex items-start gap-3">
                <UIcon class="mt-0.5 size-6 shrink-0 text-primary" name="i-lucide-refresh-cw" aria-hidden="true" />
                <div class="min-w-0">
                  <h2 class="text-lg font-semibold">
                    {{ $t('jobs.repositorySync') }}
                  </h2>
                  <p class="mt-1 text-sm text-muted">
                    {{ $t('jobs.description') }}
                  </p>
                </div>
              </div>

              <div
                class="grid grid-cols-2 overflow-hidden rounded-lg sm:grid-cols-5"
                data-guide="jobs-summary"
                :aria-label="$t('jobs.summary')"
              >
                <div v-for="metric in summaryMetrics" :key="metric.key" class="bg-elevated px-4 py-3">
                  <p class="text-xs uppercase tracking-wide text-muted">
                    {{ metric.label }}
                  </p>
                  <p class="mt-1 text-2xl font-semibold tabular-nums">
                    {{ metric.value }}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </UCard>
      </div>
    </template>
    <template #table-actions>
      <CommonTableSearch v-model="search" />
      <CommonTableGrouping :groups="groups" />
    </template>
    <CommonTableGroups :groups="groups">
      <UTable
        sticky
        class="min-h-0 flex-1"
        data-guide="table"
        :aria-busy="loading"
        :columns="columns"
        :data="jobs"
        :empty="$t(loadError ? 'pageErrors.unavailable' : 'jobs.empty')"
        :loading="loading"
        :ui="{ th: 'first:pl-8 bg-neutral-100 dark:bg-neutral-950/20', td: 'first:pl-8' }"
      >
        <template #repository-cell="{ row }">
          <p class="font-medium">
            {{ row.original.repositoryOwner }}/{{ row.original.repositoryName }}
          </p>
        </template>
        <template #provider-cell="{ row }">
          <div>
            <p>
              {{ row.original.providerName }}
            </p>
            <p class="text-xs text-muted">
              {{ row.original.providerType }}
            </p>
          </div>
        </template>
        <template #status-cell="{ row }">
          <UBadge variant="subtle" :color="statusColor(row.original.status)">
            {{ $t(`jobs.status.${row.original.status}`) }}
          </UBadge>
        </template>
        <template #scopes-cell="{ row }">
          <div class="flex flex-wrap gap-1">
            <UBadge v-for="scope in row.original.scopes" :key="scope" color="neutral" variant="outline">
              {{ $t(`jobs.scopes.${scope}`) }}
            </UBadge>
          </div>
        </template>
        <template #progress-cell="{ row }">
          <div v-if="row.original.status === 'RUNNING'" class="min-w-40 space-y-1.5">
            <p class="text-xs text-muted">
              {{ progressLabel(row.original) }}
            </p>
            <UProgress
              v-if="row.original.progressTotal !== null && row.original.progressTotal > 0"
              size="xs"
              :aria-label="progressLabel(row.original)"
              :max="row.original.progressTotal"
              :model-value="row.original.progressCurrent ?? 0"
            />
            <UProgress v-else size="xs" :aria-label="progressLabel(row.original)" />
          </div>
          <span v-else class="text-sm text-muted">—</span>
        </template>
        <template #attempt-cell="{ row }">
          <span class="tabular-nums">{{ row.original.attempt }}</span>
        </template>
        <template #requestedAt-cell="{ row }">
          <span class="whitespace-nowrap text-xs text-muted">{{ formatTimestamp(row.original.requestedAt) }}</span>
        </template>
        <template #runAfter-cell="{ row }">
          <span class="whitespace-nowrap text-xs text-muted">{{ formatTimestamp(row.original.runAfter) }}</span>
        </template>
        <template #startedAt-cell="{ row }">
          <span class="whitespace-nowrap text-xs text-muted">{{ formatTimestamp(row.original.startedAt) }}</span>
        </template>
        <template #lastError-cell="{ row }">
          <ModulesJobsWarningDetails v-if="row.original.status === 'WARNING'" :job="row.original" />
          <p v-else-if="row.original.lastError" class="max-w-72 whitespace-normal text-xs text-error">
            {{ $t(`jobs.errors.${syncErrorKind(row.original.lastError)}`) }}
          </p>
          <span v-else class="text-sm text-muted">—</span>
        </template>
        <template v-if="isAdmin" #actions-header="{ column }">
          <span class="flex justify-end">{{ column.columnDef.header }}</span>
        </template>
        <template v-if="isAdmin" #actions-cell="{ row }">
          <div class="flex justify-end">
            <UButton
              color="neutral"
              variant="soft"
              :aria-label="startLabel(row.original)"
              :disabled="['PENDING', 'RUNNING'].includes(row.original.status)"
              :icon="['FAILED', 'WARNING'].includes(row.original.status) ? 'i-lucide-rotate-ccw' : 'i-lucide-play'"
              :label="startLabel(row.original)"
              :loading="isPending(row.original.id)"
              @click="start(row.original)"
            />
          </div>
        </template>
        <template #body-bottom>
          <CommonTableLoadSentinel
            v-if="loadingMode === 'infinite' && hasMore && !loading && !loadError"
            :key="jobs.length"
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
      :loaded-items="jobs.length"
      :has-more="hasMore"
      :loading="loading"
      :error="loadError"
      :total-items="totalItems"
      @load-more="loadMore"
    />
  </LayoutPage>
</template>

<script setup lang="ts">
import type { TableColumn } from '#ui/types';
import { refDebounced, useLocalStorage } from '@vueuse/core';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { useModuleApi } from '~/composables/api/module-api';
import { useTableGroups, useTableGroupSelection } from '~/composables/api/table-groups';
import { useRepovioApi } from '~/composables/api/repovio-api';
import { usePageErrors } from '~/composables/app/page-errors';
import { useDateTime } from '~/composables/use-date-time';
import { usePendingActions } from '~/composables/use-pending-actions';
import { useAuthStore } from '~/store/auth';
import type { RepositorySyncJob, RepositorySyncJobStatus, RepositorySyncJobSummary } from '~/types/api/resources';
import { syncErrorKind } from '~/util/sync-error';

const refreshIntervalMs = 5_000;
const { t } = useI18n();
const api = useRepovioApi();
const jobsApi = useModuleApi('jobs/repository-sync');
const auth = useAuthStore();
const { formatDateTime } = useDateTime();
const { isPending, run: runPendingAction } = usePendingActions();
const isAdmin = computed(
  /** Derives is admin from the current reactive dependencies. */ () => auth.user?.role === 'SYSTEM_ADMIN',
);
const jobs = ref<RepositorySyncJob[]>([]);
const summary = ref<RepositorySyncJobSummary | null>(null);
const loading = ref(true);
const loadError = ref(false);
const page = ref(1);
const search = ref('');
const queryText = refDebounced(search, 250);
let requestVersion = 0;
const itemsPerPage = useLocalStorage('table:jobs:items-per-page', 10);
const totalItems = ref(0);
const loadingMode = useLocalStorage<'pagination' | 'infinite'>('table:jobs:loading-mode', 'pagination');
const loadedPages = ref(0);
const hasMore = ref(false);
const groupSelection = useTableGroupSelection({ list: 'jobs/repository-sync', name: 'jobs' });
const { recordWhere, showsRecords } = groupSelection;
const groups = useTableGroups(groupSelection, { search: queryText, where: undefined });
let refreshTimer: ReturnType<typeof setInterval> | undefined;

const columns = computed<TableColumn<RepositorySyncJob>[]>(
  /** Derives columns from the current reactive dependencies. */ () => [
    { accessorKey: 'repositoryName', header: t('jobs.columns.repository'), id: 'repository' },
    { accessorKey: 'providerName', header: t('jobs.columns.provider'), id: 'provider' },
    { accessorKey: 'status', header: t('jobs.columns.status'), id: 'status' },
    { accessorKey: 'scopes', header: t('jobs.columns.scopes'), id: 'scopes' },
    { accessorKey: 'progressPhase', header: t('jobs.columns.progress'), id: 'progress' },
    { accessorKey: 'attempt', header: t('jobs.columns.attempt'), id: 'attempt' },
    { accessorKey: 'requestedAt', header: t('jobs.columns.requestedAt'), id: 'requestedAt' },
    { accessorKey: 'runAfter', header: t('jobs.columns.runAfter'), id: 'runAfter' },
    { accessorKey: 'startedAt', header: t('jobs.columns.startedAt'), id: 'startedAt' },
    { accessorKey: 'lastError', header: t('jobs.columns.error'), id: 'lastError' },
    ...(isAdmin.value ? [{ header: t('jobs.columns.actions'), id: 'actions' } as TableColumn<RepositorySyncJob>] : []),
  ],
);
const summaryMetrics = computed(
  /** Derives summary metrics from the current reactive dependencies. */ () => [
    { key: 'running', label: t('jobs.status.RUNNING'), value: summary.value?.running ?? 0 },
    { key: 'waiting', label: t('jobs.waiting'), value: summary.value?.pending ?? 0 },
    { key: 'failed', label: t('jobs.status.FAILED'), value: summary.value?.failed ?? 0 },
    { key: 'warning', label: t('jobs.status.WARNING'), value: summary.value?.warning ?? 0 },
    { key: 'idle', label: t('jobs.status.IDLE'), value: summary.value?.idle ?? 0 },
  ],
);

definePageMeta({ fullWidth: true });
useHead({ title: computed(/** Derives title from the current reactive dependencies. */ () => t('jobs.title')) });

/** Load the current queue summary and requested repository page. */
async function load(showLoading = false, append = false): Promise<void> {
  const version = ++requestVersion;
  if (showLoading) loading.value = true;
  try {
    const infinite = loadingMode.value === 'infinite';
    const first = infinite ? (append ? loadedPages.value + 1 : 1) : page.value;
    const last = infinite && !append ? Math.max(1, loadedPages.value) : first;
    const rows = new Map(
      (append ? jobs.value : []).map(/** Retain already fetched identities. */ (job) => [job.id, job]),
    );
    const [initial, summaryResponse] = await Promise.all([
      showsRecords.value ? readPage(first) : { data: { items: [], meta: { itemCount: 0, pageCount: 0 } } },
      api.jobs.summary(),
      showLoading ? undefined : groups.refresh(),
    ]);
    let result = initial;
    let current = first;
    while (version === requestVersion) {
      for (const job of result.data.items) rows.set(job.id, job);
      if (current >= last || current >= result.data.meta.pageCount) break;
      result = await readPage(++current);
    }
    if (version !== requestVersion) return;
    jobs.value = [...rows.values()];
    totalItems.value = result.data.meta.itemCount;
    loadedPages.value = current;
    hasMore.value = current < result.data.meta.pageCount;
    summary.value = summaryResponse.data;
    loadError.value = false;
  } catch {
    if (version === requestVersion) loadError.value = true;
  } finally {
    if (version === requestVersion) loading.value = false;
  }
}

/** Request one bounded batch; polling re-reads the visible batches without resetting the scroll position. */
function readPage(batch: number) {
  return jobsApi.query({
    page: batch,
    perPage: itemsPerPage.value,
    search: queryText.value.trim() || undefined,
    where: recordWhere.value ? JSON.stringify(recordWhere.value) : undefined,
  });
}

/** Append the next jobs batch or retry the initial failed request. */
function loadMore(): void {
  if (!loading.value) void load(true, loadedPages.value > 0);
}

/** Queue every currently idle or failed repository synchronization. */
async function startAll(): Promise<void> {
  await runPendingAction(
    'all',
    /** Performs start all while retaining the initiating action’s pending state. */ async () => {
      await api.jobs.startAll();
      await load();
    },
  );
}

/** Queue one idle or failed repository synchronization. */
async function start(job: RepositorySyncJob): Promise<void> {
  await runPendingAction(
    job.id,
    /** Performs start while retaining the initiating action’s pending state. */ async () => {
      await api.jobs.start(job.id);
      await load();
    },
  );
}

/** Return the localized action label for one repository job. */
function startLabel(job: RepositorySyncJob): string {
  return t(['FAILED', 'WARNING'].includes(job.status) ? 'jobs.retry' : 'jobs.run');
}

/** Map job states to semantic badge colors. */
function statusColor(status: RepositorySyncJobStatus): 'neutral' | 'info' | 'success' | 'error' | 'warning' {
  if (status === 'RUNNING') return 'success';
  if (status === 'PENDING') return 'info';
  if (status === 'FAILED') return 'error';
  if (status === 'WARNING') return 'warning';
  return 'neutral';
}

/** Describe the active synchronization phase and any determinate item count. */
function progressLabel(job: RepositorySyncJob): string {
  const phase = job.progressPhase ? t(`jobs.phases.${job.progressPhase}`) : t('jobs.phases.LOADING_REPOSITORY');
  if (job.progressCurrent === null || job.progressTotal === null) return phase;
  return t('jobs.progressCount', { current: job.progressCurrent, phase, total: job.progressTotal });
}

/** Format an optional persisted job timestamp. */
function formatTimestamp(value: string | null): string {
  return value ? formatDateTime(value) : '—';
}

watch(
  /** Recognizes another group by its content. */ () => JSON.stringify(recordWhere.value),
  /** Hides the records of the previous group until the answer arrives. */ () => {
    jobs.value = [];
  },
  { flush: 'sync' },
);
watch(
  [queryText, loadingMode, itemsPerPage, recordWhere],
  /** Reset pagination before the filtered jobs query runs. */ () => {
    page.value = 1;
    loadedPages.value = 0;
    hasMore.value = false;
  },
  { flush: 'sync' },
);
watch(
  [page, itemsPerPage, queryText, loadingMode, recordWhere],
  /** Synchronizes jobs when the observed state changes. */ () => void load(true),
);
usePageErrors([
  {
    failed: loadError,
    label: /** Names the part. */ () => t('jobs.title'),
    retry: /** Loads the jobs with visible progress. */ () => load(true),
  },
]);
onMounted(
  /** Initializes component subscriptions and data after mounting. */ () => {
    void load(true);
    refreshTimer = setInterval(
      /** Do not supersede an explicit load-more request with polling. */ () => {
        if (!loading.value) void load();
      },
      refreshIntervalMs,
    );
  },
);
onBeforeUnmount(
  /** Releases component resources and subscriptions before disposal. */ () => {
    if (refreshTimer) clearInterval(refreshTimer);
  },
);
</script>
