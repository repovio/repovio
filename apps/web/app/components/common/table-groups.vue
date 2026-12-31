<template>
  <slot v-if="!groups.grouped" />
  <div v-else class="min-h-0 flex-1 overflow-auto p-4" data-guide="table" :aria-busy="groups.loading">
    <CommonTableGroupLevel :groups="groups" :level="0">
      <slot />
    </CommonTableGroupLevel>
  </div>
</template>

<script setup lang="ts">
import type { TableGroups } from '~/composables/api/table-groups';
import { usePageErrors } from '~/composables/app/page-errors';

const props = defineProps<{ groups: TableGroups }>();
const { t } = useI18n();

usePageErrors([
  {
    failed: /** Checks all levels. */ () => props.groups.failed,
    label: /** Names the part. */ () => t('pageErrors.parts.groups'),
    retry: props.groups.refresh,
  },
]);
</script>
