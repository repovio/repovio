<template>
  <div v-if="decisions.length > 0" class="flex flex-wrap gap-2">
    <UButton
      v-for="kind in ordered"
      :key="kind"
      :class="compact ? ['min-h-11 justify-center px-4', getWidth(kind)] : undefined"
      :color="presentation[kind].color"
      :disabled="deciding !== null && deciding !== kind"
      :icon="presentation[kind].icon"
      :label="$t(`inbox.actions.${kind === 'APPROVE' && effect ? `APPROVE_AND_${effect}` : kind}`)"
      :loading="deciding === kind"
      :size="compact ? 'lg' : undefined"
      :variant="presentation[kind].variant"
      @click="emit('decide', kind)"
    />
  </div>
</template>

<script setup lang="ts">
import type { ButtonProps } from '#ui/types';

import type { AvailableWorkItemDecision } from '~/types/api/resources';

const props = defineProps<{
  /** Fills the action bar of a phone with large touch targets and the primary action on the right. */
  compact?: boolean;
  deciding: AvailableWorkItemDecision | null;
  decisions: AvailableWorkItemDecision[];
  /** Automation that an approval starts. */
  effect: 'MERGE' | 'PLAN' | null;
}>();
const emit = defineEmits<{ decide: [kind: AvailableWorkItemDecision] }>();

const presentation: Record<AvailableWorkItemDecision, Pick<ButtonProps, 'color' | 'icon' | 'variant'>> = {
  APPROVE: { color: 'primary', icon: 'i-lucide-check', variant: 'solid' },
  APPROVE_PLAN: { color: 'primary', icon: 'i-lucide-check', variant: 'solid' },
  RECONSIDER: { color: 'primary', icon: 'i-lucide-rotate-ccw', variant: 'solid' },
  REJECT: { color: 'neutral', icon: 'i-lucide-x', variant: 'outline' },
  REQUEST_CHANGES: { color: 'neutral', icon: 'i-lucide-message-square-reply', variant: 'outline' },
  RETRY: { color: 'primary', icon: 'i-lucide-rotate-cw', variant: 'solid' },
  WITHDRAW: { color: 'neutral', icon: 'i-lucide-undo-2', variant: 'outline' },
};
const priority: AvailableWorkItemDecision[] = [
  'APPROVE',
  'APPROVE_PLAN',
  'RETRY',
  'RECONSIDER',
  'WITHDRAW',
  'REQUEST_CHANGES',
  'REJECT',
];
const ordered = computed(
  /** Derives the current value. */ () => {
    const decisions = priority.filter(/** Keeps matching entries. */ (kind) => props.decisions.includes(kind));
    return props.compact ? decisions.reverse() : decisions;
  },
);

/** Share the width of a phone. Three actions need two rows on a phone, with the primary action in its own row. */
function getWidth(kind: AvailableWorkItemDecision): string | undefined {
  if (props.decisions.length < 3) return kind === ordered.value.at(-1) ? 'flex-1' : undefined;
  return kind === ordered.value.at(-1) ? 'basis-full' : 'flex-1';
}
</script>
