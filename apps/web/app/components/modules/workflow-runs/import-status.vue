<template>
  <div
    class="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm"
    data-import-status
    :class="{ 'border-t border-default px-4 py-2': state }"
  >
    <!-- The live region stays mounted and omits progress, so that only changes of the state are announced. -->
    <p class="flex items-center gap-2 font-medium" role="status">
      <template v-if="state">
        <UIcon class="size-4 shrink-0" aria-hidden="true" :class="styles[state].color" :name="styles[state].icon" />
        {{ $t(`workflowRuns.import.${state}`) }}
      </template>
    </p>
    <ModulesJobsSyncProgress v-if="state === 'running'" class="max-w-96 flex-1" :sync="syncState" />
    <ModulesJobsSyncNote v-else-if="state" class="text-muted" :sync="syncState" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

import type { RepositoryDetail } from '~/types/api/resources';
import { importState, type ImportState } from '~/util/sync-status';

const props = defineProps<{ syncState: RepositoryDetail['syncState'] }>();

const styles: Record<ImportState, { color: string; icon: string }> = {
  failed: { color: 'text-error', icon: 'i-lucide-circle-alert' },
  paused: { color: 'text-warning', icon: 'i-lucide-hourglass' },
  queued: { color: 'text-info', icon: 'i-lucide-clock' },
  running: { color: 'text-primary', icon: 'i-lucide-refresh-cw' },
};
const state = computed(/** Select the import state to explain. */ () => importState(props.syncState));
</script>
