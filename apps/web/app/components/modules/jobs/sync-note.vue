<template>
  <span v-if="error">
    {{ $t(`jobs.errors.${error}`) }}
    <template v-if="retryAt">{{ $t('jobs.retryAt', { time: formatDateTime(retryAt) }) }}</template>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue';

import { useDateTime } from '~/composables/use-date-time';
import { currentSyncError, earliestRetry, type SyncStatusSource } from '~/util/sync-status';

const props = defineProps<{ sync: SyncStatusSource }>();

const { formatDateTime } = useDateTime();
const error = computed(/** Select the reason that still applies. */ () => currentSyncError(props.sync));
const retryAt = computed(/** Select the next attempt of a waiting job. */ () => earliestRetry(props.sync));
</script>
