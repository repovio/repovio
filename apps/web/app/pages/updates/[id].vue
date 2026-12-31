<template>
  <LayoutPage
    :breadcrumbs="[
      { icon: 'i-lucide-layout-dashboard', label: $t('layout.dashboard'), to: '/' },
      { icon: 'i-lucide-package-open', label: $t('updateRequests.back'), to: '/updates' },
      ...(request ? [{ label: `${request.repositoryOwner}/${request.repositoryName}` }] : []),
      { label: title },
    ]"
    :title="title"
  >
    <template #actions>
      <CommonRefreshButton :loading="refreshLoading" @refresh="refresh" />
    </template>
    <div v-if="request" class="grid items-start gap-6 lg:grid-cols-3">
      <div class="space-y-6 lg:col-span-2">
        <ModulesUpdatesRequestStatusCard :request="request" @refresh="load" @updated="request = $event" />
        <ModulesUpdatesRequestItemsCard data-guide="update-items" :items="request.items" />
      </div>
      <ModulesUpdatesRequestHistoryCard data-guide="update-history" :request="request" />
    </div>
    <div v-else-if="loading" class="grid gap-6 lg:grid-cols-3">
      <USkeleton class="h-72 w-full lg:col-span-2" />
      <USkeleton class="h-72 w-full" />
    </div>
  </LayoutPage>
</template>

<script setup lang="ts">
import { useRepovioApi } from '~/composables/api/repovio-api';
import { useAutoRefresh } from '~/composables/app/auto-refresh';
import { usePageErrors } from '~/composables/app/page-errors';
import type { UpdateRequestDetail } from '~/types/api/resources';
import { updateRequestTitle } from '~/util/update-request-title';

definePageMeta({ fullWidth: true });

const route = useRoute();
const { t } = useI18n();
const api = useRepovioApi();
const request = ref<UpdateRequestDetail>();
const loading = ref(false);
const loadError = ref(false);
const title = computed(
  /** Derives the current value. */ () =>
    request.value
      ? updateRequestTitle(
          request.value,
          /** Provides the callback of updateRequestTitle. */ (count) => t('updateRequests.bundleName', { count }),
        )
      : t('packageUpdates.title'),
);

/** Load the current state and history of the update. */
async function load(): Promise<void> {
  if (loading.value) return;
  loading.value = true;
  try {
    request.value = (await api.updateRequests.get(String(route.params.id))).data;
    loadError.value = false;
  } catch {
    loadError.value = true;
  } finally {
    loading.value = false;
  }
}

// The shared automatic refresh shows the progress of a running update.
const { loading: refreshLoading, refresh } = useAutoRefresh(load, loading);
usePageErrors([{ failed: loadError, label: title, retry: load }]);
onMounted(/** Starts the browser-side behavior. */ () => void load());
</script>
