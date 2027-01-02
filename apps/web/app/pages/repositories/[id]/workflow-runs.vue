<template>
  <ModulesWorkflowRunsTablePage
    :key="repositoryId"
    ref="table"
    embedded
    endpoint="workflow-runs"
    name="workflow-runs"
    :repository-id="repositoryId"
    :breadcrumbs="[]"
    :title="$t('workflowRuns.title')"
    :empty="$t(importEmptyMessage(repository))"
  >
    <template v-if="repository" #before-table>
      <ModulesWorkflowRunsImportStatus :sync-state="repository.syncState" />
    </template>
  </ModulesWorkflowRunsTablePage>
</template>

<script setup lang="ts">
import { useTemplateRef, watch } from 'vue';

import { useImportStatusPolling } from '~/composables/api/import-status-polling';
import { useRepositoryDetail } from '~/composables/api/repository-detail';
import { importEmptyMessage, isSyncActive } from '~/util/sync-status';

definePageMeta({ fullWidth: true });
const detail = useRepositoryDetail();
const { repository, repositoryId } = detail;
const table = useTemplateRef<{ refresh: () => Promise<void> }>('table');

useImportStatusPolling(detail);
watch(
  repository,
  /** Show imported runs when a job ends, also if it ran completely between two status requests. */ (
    current,
    previous,
  ) => {
    if (!current || current.id !== previous?.id) return;
    const ended = isSyncActive(previous.syncState.status) && !isSyncActive(current.syncState.status);
    if (ended || current.lastSyncAt !== previous.lastSyncAt) void table.value?.refresh();
  },
);
</script>
