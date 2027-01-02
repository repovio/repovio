<template>
  <div class="min-w-40 space-y-1.5">
    <p class="text-xs text-muted">
      {{ label }}
    </p>
    <UProgress
      v-if="determinate"
      size="xs"
      :aria-label="label"
      :max="sync.progressTotal ?? undefined"
      :model-value="sync.progressCurrent ?? 0"
    />
    <UProgress v-else size="xs" :get-value-label="valueLabel" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

import type { RepositorySyncJob } from '~/types/api/resources';

const props = defineProps<{
  sync: Pick<RepositorySyncJob, 'progressCurrent' | 'progressPhase' | 'progressTotal'>;
}>();

const { t } = useI18n();
const determinate = computed(
  /** Require a usable total; an empty one would look like a finished phase. */ () =>
    props.sync.progressTotal !== null && props.sync.progressTotal > 0,
);
const label = computed(
  /** Describe the active phase and any determinate item count. */ () => {
    const phase = t(`jobs.phases.${props.sync.progressPhase ?? 'LOADING_REPOSITORY'}`);
    if (!determinate.value || props.sync.progressCurrent === null) return phase;
    return t('jobs.progressCount', { current: props.sync.progressCurrent, phase, total: props.sync.progressTotal });
  },
);

/** Name the indeterminate progress bar, which has no percentage; Nuxt UI applies `aria-label` only to its wrapper. */
function valueLabel(): string {
  return label.value;
}
</script>
