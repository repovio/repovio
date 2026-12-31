<template>
  <section class="flex min-h-0 min-w-0 flex-col" data-inbox-details :aria-busy="loading">
    <div v-if="compact" class="flex shrink-0 items-center justify-between border-b border-default px-2 py-1">
      <UButton
        class="min-h-11"
        color="neutral"
        icon="i-lucide-chevron-left"
        size="lg"
        variant="ghost"
        :label="$t('inbox.title')"
        :to="backTo"
      />
      <UButton
        v-if="subject"
        class="min-h-11 min-w-11 justify-center"
        color="neutral"
        icon="i-lucide-external-link"
        rel="noreferrer"
        size="lg"
        target="_blank"
        variant="ghost"
        :aria-label="$t('workItems.openProvider')"
        :to="subject.url"
      />
    </div>

    <div ref="scroller" class="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
      <div class="mx-auto max-w-4xl space-y-5">
        <div v-if="loadError" class="space-y-3">
          <UAlert color="error" icon="i-lucide-circle-alert" variant="subtle" :title="$t('inbox.details.loadError')" />
          <UButton
            color="neutral"
            size="lg"
            variant="soft"
            :label="$t('inbox.retry')"
            :loading="loading"
            @click="emit('retry')"
          />
        </div>
        <template v-else-if="item">
          <UAlert
            v-if="outdated"
            color="warning"
            icon="i-lucide-triangle-alert"
            role="alert"
            variant="subtle"
            :description="$t('inbox.details.changedDescription')"
            :title="$t('inbox.details.changedTitle')"
          />
          <ModulesInboxDetailsHeader ref="header" :item="item" />
          <div v-if="!compact" class="flex flex-wrap items-center gap-2">
            <ModulesInboxDecisionActions
              :deciding="deciding"
              :decisions="item.decisions"
              :effect="effect"
              @decide="decide"
            />
            <UButton
              v-if="subject"
              class="ml-auto"
              color="neutral"
              rel="noreferrer"
              target="_blank"
              trailing-icon="i-lucide-external-link"
              variant="outline"
              :label="$t('workItems.openProvider')"
              :to="subject.url"
            />
          </div>
          <ModulesInboxDetailsApprovalNote :item="item" />
          <UAlert
            v-if="item.updateRequestId"
            color="info"
            icon="i-lucide-package-open"
            variant="subtle"
            :actions="[
              {
                color: 'neutral',
                label: $t('inbox.details.openPackageUpdate'),
                size: 'lg',
                to: `/updates/${item.updateRequestId}`,
              },
            ]"
            :title="$t('inbox.details.packageUpdate')"
          />
          <ModulesInboxDetailsChanges v-if="item.pullRequest" :pull-request="item.pullRequest" />
          <ModulesInboxDetailsPlan
            v-if="item.plans.length > 0 && showsPlanFirst"
            :key="`plan-${item.id}`"
            :earlier="false"
            :plans="item.plans"
          />
          <ModulesInboxDetailsDescription
            :key="`description-${item.id}`"
            :body="subject?.body"
            :collapsible="item.plans.length > 0 && showsPlanFirst"
          />
          <ModulesInboxDetailsPlan
            v-if="item.plans.length > 0 && !showsPlanFirst"
            :key="`earlier-plan-${item.id}`"
            :earlier="item.state === 'NEW'"
            :plans="item.plans"
          />
          <ModulesInboxDetailsSession v-if="item.session" :branch-name="item.branchName" :session="item.session" />
          <ModulesInboxDetailsComments :key="item.id" :id="item.id" />
          <ModulesInboxDetailsHistory :transitions="item.history" />
        </template>
        <template v-else-if="loading">
          <USkeleton class="h-24 w-full" />
          <USkeleton class="h-64 w-full" />
        </template>
        <div v-else class="py-16 text-center text-muted">
          <UIcon class="mx-auto size-8" name="i-lucide-mail-open" />
          <p class="mt-3">
            {{ $t('inbox.details.select') }}
          </p>
        </div>
      </div>
    </div>

    <ModulesInboxDecisionActions
      v-if="compact && item"
      compact
      class="shrink-0 border-t border-default bg-elevated p-3"
      data-inbox-action-bar
      :deciding="deciding"
      :decisions="item.decisions"
      :effect="effect"
      @decide="decide"
    />
    <ModulesInboxDecisionChangeRequest
      v-model:comment="requestedChanges"
      v-model:open="requesting"
      :saving="deciding === 'REQUEST_CHANGES'"
      @submit="emit('decide', 'REQUEST_CHANGES', $event)"
    />
  </section>
</template>

<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router';

import type { AvailableWorkItemDecision, WorkItemDetail } from '~/types/api/resources';

const props = defineProps<{
  /** Moves the focus to the heading once an entry was opened. */
  autofocus: boolean;
  backTo: RouteLocationRaw;
  /** Shows the details as a page of their own with the actions at the lower edge. */
  compact: boolean;
  deciding: AvailableWorkItemDecision | null;
  item: WorkItemDetail | null;
  loadError: boolean;
  loading: boolean;
  outdated: boolean;
}>();
const emit = defineEmits<{
  decide: [kind: AvailableWorkItemDecision, comment?: string];
  /** Asks the page to load the entry again. */
  retry: [];
}>();

const scroller = useTemplateRef<HTMLElement>('scroller');
const header = useTemplateRef<{ focus: () => void }>('header');
const subject = computed(/** Derives the current value. */ () => props.item?.issue ?? props.item?.pullRequest ?? null);
const effect = computed(
  /** Derives the current value. */ () => {
    if (props.item?.mergesAfterApproval) return 'MERGE';
    return props.item?.plansAfterApproval ? 'PLAN' : null;
  },
);
/** Before that, the plan belongs to other content or is being revised. */
const showsPlanFirst = computed(
  /** Derives the current value. */ () =>
    ['PLANNED', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'].includes(props.item?.state ?? ''),
);
const requesting = ref(false);
const requestedChanges = ref('');

/** Ask for the comment before requesting changes. Every other decision needs no further input. */
function decide(kind: AvailableWorkItemDecision): void {
  if (kind === 'REQUEST_CHANGES') requesting.value = true;
  else emit('decide', kind);
}

// A failed request keeps the dialog open. Changed content closes it and keeps the text.
watch(
  /** Reacts to a change. */ () => [props.item?.id, props.item?.fingerprint, props.item?.state] as const,
  /** Reacts to a change. */ ([id], [previousId]) => {
    requesting.value = false;
    if (id !== previousId) requestedChanges.value = '';
  },
);

// An outdated decision shows the changed content from the top.
watch(
  /** Reacts to a change. */ () => [props.item?.id, props.outdated] as const,
  /** Reacts to a change. */ ([id, outdated]) => {
    if (!id) return;
    if (scroller.value) scroller.value.scrollTop = 0;
    if (props.autofocus || outdated) header.value?.focus();
  },
  { flush: 'post', immediate: true },
);
</script>
