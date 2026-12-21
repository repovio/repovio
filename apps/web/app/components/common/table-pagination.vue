<template>
  <QTablePagination
    v-model:items-per-page="itemsPerPage"
    v-model:page="page"
    class="mt-auto shrink-0 bg-default"
    :grouped="infinite"
    :loading="loading"
    :total-items="totalItems"
  >
    <template #left="{ start, end }">
      <UFieldGroup role="group" :aria-label="$t('querrykit.table.pagination.mode')">
        <UButton
          v-for="mode in modes"
          :key="mode"
          :aria-label="modeLabel(mode)"
          :aria-pressed="loadingMode === mode"
          :color="loadingMode === mode ? 'primary' : 'neutral'"
          :icon="mode === 'pagination' ? 'i-tabler-list-numbers' : 'i-tabler-infinity'"
          :title="modeLabel(mode)"
          :variant="loadingMode === mode ? 'solid' : 'outline'"
          @click="loadingMode = mode"
        />
      </UFieldGroup>
      <span v-if="infinite" class="text-sm text-muted" role="status">
        {{ $t('querrykit.table.pagination.loaded', { count: n(loadedItems), total: n(totalItems) }) }}
      </span>
      <span v-else-if="totalItems" class="hidden text-sm text-muted sm:block">
        {{ $t('querrykit.table.pagination.summary', { start: n(start), end: n(end), total: n(totalItems) }) }}
      </span>
    </template>
    <template #right>
      <UButton
        v-if="infinite && (error || hasMore)"
        variant="ghost"
        :disabled="loading"
        :loading="loading"
        :label="$t(error ? 'querrykit.table.pagination.retry' : 'querrykit.table.pagination.loadMore')"
        @click="emit('load-more')"
      />
    </template>
  </QTablePagination>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const modes = ['pagination', 'infinite'] as const;
const { n, t } = useI18n();
/** Name the icon for keyboard, pointer, and assistive technology users. */
function modeLabel(mode: (typeof modes)[number]): string {
  return t(`querrykit.table.pagination.${mode === 'pagination' ? 'paginated' : 'infinite'}`);
}
defineProps<{
  totalItems: number;
  loadedItems: number;
  hasMore: boolean;
  loading: boolean;
  error?: unknown;
}>();
const page = defineModel<number>('page', { required: true });
const itemsPerPage = defineModel<number>('itemsPerPage', { required: true });
const loadingMode = defineModel<(typeof modes)[number]>('loadingMode', { required: true });
const emit = defineEmits<{ 'load-more': [] }>();
const infinite = computed(
  /** Only infinite lists append batches when the footer becomes visible. */ () => loadingMode.value === 'infinite',
);
</script>
