<template>
  <div class="space-y-2">
    <p v-if="!state.groups.length" class="text-sm text-muted" role="status">
      {{ message }}
    </p>
    <QTableGroup
      v-for="group in state.groups"
      :key="JSON.stringify(group.value)"
      :count="group.count"
      :expanded="isOpen(group.value)"
      :label="valueLabel(groups.list, field, group.value, group.name)"
      @toggle="groups.toggle(level, group.value)"
    >
      <template v-if="isOpen(group.value)">
        <CommonTableGroupLevel v-if="level + 1 < groups.grouping.length" :groups="groups" :level="level + 1">
          <slot />
        </CommonTableGroupLevel>
        <slot v-else />
      </template>
    </QTableGroup>
    <UButton
      v-if="state.hasMore"
      color="neutral"
      variant="ghost"
      :label="$t('querrykit.table.pagination.loadMore')"
      :loading="state.loading"
      @click="groups.loadMore(level)"
    />
  </div>
</template>

<script setup lang="ts">
import type { GroupValue } from '@repovio/schemas';

import type { TableGroups } from '~/composables/api/table-groups';
import { useGroupLabels } from '~/composables/enums/group-labels';

const props = defineProps<{ groups: TableGroups; level: number }>();
const { t } = useI18n();
const { valueLabel } = useGroupLabels();
const state = computed(/** Reads the groups of this level. */ () => props.groups.levels[props.level]!);
const field = computed(/** Reads the field of this level. */ () => props.groups.grouping[props.level] ?? '');
const message = computed(
  /** Explains why no groups are visible. The page reports a failure. */ () => {
    if (state.value.failed) return t('pageErrors.unavailable');
    return t(state.value.loading ? 'querrykit.table.grouping.loading' : 'querrykit.table.grouping.noGroups');
  },
);

/** Check whether a group shows its content. */
function isOpen(value: GroupValue): boolean {
  return props.groups.path.length > props.level && props.groups.path[props.level] === value;
}
</script>
