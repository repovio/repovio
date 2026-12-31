<template>
  <QTableGrouping :fields="fields" :grouping="groups.grouping" shortcuts @update:grouping="update" />
</template>

<script setup lang="ts">
import { maximumGroupLevels, type TableGroups } from '~/composables/api/table-groups';
import { useGroupLabels } from '~/composables/enums/group-labels';

const props = defineProps<{ groups: TableGroups }>();
const { fieldLabel } = useGroupLabels();
const fields = computed(
  /** Offers no further field once all levels are used. */ () =>
    props.groups.fields.map(
      /** Names one field. */ (value) => ({
        disabled: props.groups.grouping.length >= maximumGroupLevels,
        label: fieldLabel(value),
        value,
      }),
    ),
);

/** Divide the table by other fields. */
function update(grouping: string[]): void {
  // The groups are shared state of the table and this menu.
  const { groups } = props;
  groups.grouping = grouping;
}
</script>
