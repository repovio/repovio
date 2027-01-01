<template>
  <UAlert
    v-if="item.state === 'FAILED'"
    color="error"
    icon="i-lucide-circle-alert"
    variant="subtle"
    :description="item.stateReason ? $t(`inbox.reasons.${item.stateReason}`) : undefined"
    :title="$t(item.pullRequest ? 'inbox.details.mergeFailed' : 'inbox.details.failed')"
  />
  <UAlert
    v-if="blocker"
    color="warning"
    icon="i-lucide-triangle-alert"
    variant="subtle"
    :description="$t(`inbox.blockers.${blocker}`)"
    :title="$t('inbox.details.approvalUnavailable')"
  />
  <p v-else-if="note" class="text-sm text-muted">
    {{ $t(`inbox.details.${note}`) }}
  </p>
</template>

<script setup lang="ts">
import type { WorkItemDetail } from '~/types/api/resources';

const props = defineProps<{ item: WorkItemDetail }>();
/** The reason matters only while a decision is pending. */
const blocker = computed(
  /** Derives the current value. */ () =>
    ['FAILED', 'NEW'].includes(props.item.state) ? props.item.approvalBlocker : null,
);
/** Explains what happens next, or what the primary action does. */
const note = computed(
  /** Derives the current value. */ () => {
    const { agentTaskStatus, decisions, mergesAfterApproval, plansAfterApproval, state } = props.item;
    if (state === 'APPROVED' && agentTaskStatus === 'AVAILABLE') return 'agentWaiting';
    if (state === 'APPROVED' && agentTaskStatus === 'LEASED') return 'agentWorking';
    if (decisions.includes('APPROVE_PLAN')) return 'approvePlanNote';
    if (!decisions.includes('APPROVE')) return null;
    if (plansAfterApproval) return 'planNote';
    return mergesAfterApproval ? 'mergeNote' : 'approveNote';
  },
);
</script>
