<template>
  <UCard data-inbox-plan>
    <template #header>
      <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h3 class="font-semibold">
          {{ $t('inbox.plan.title') }}
          <span v-if="plans.length === 1" class="font-normal text-muted">
            {{ $t('inbox.plan.revision', { revision: plan.revision }) }}
          </span>
        </h3>
        <USelect
          v-if="plans.length > 1"
          v-model="selectedId"
          class="min-w-40"
          size="lg"
          :aria-label="$t('inbox.plan.select')"
          :items="options"
        />
      </div>
      <p class="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-muted">
        <ModulesInboxRelativeTime :value="plan.createdAt" />
        <span aria-hidden="true">·</span>
        <code>
          {{ plan.commitSha.slice(0, 7) }}
        </code>
        <span aria-hidden="true">·</span>
        <ULink
          class="inline-flex min-h-11 items-center underline"
          rel="noreferrer"
          target="_blank"
          :to="plan.commentUrl"
        >
          {{ $t('inbox.plan.comment') }}
        </ULink>
      </p>
    </template>
    <p v-if="earlier || plan.id !== plans[0]!.id" class="mb-4 text-sm text-warning">
      {{ $t(earlier ? 'inbox.plan.earlier' : 'inbox.plan.outdated') }}
    </p>
    <CommonSafeMarkdown :source="plan.body" />
  </UCard>
</template>

<script setup lang="ts">
import type { WorkItemPlan } from '~/types/api/resources';

const props = defineProps<{
  /** The plans belong to content that was approved before. */
  earlier: boolean;
  /** At least one plan, with the newest revision first. */
  plans: WorkItemPlan[];
}>();

const { t } = useI18n();
const selectedId = ref(props.plans[0]!.id);
const plan = computed(
  /** Derives the current value. */ () =>
    props.plans.find(/** Finds the matching entry. */ ({ id }) => id === selectedId.value) ?? props.plans[0]!,
);
const options = computed(
  /** Derives the current value. */ () =>
    props.plans.map(
      /** Projects each entry. */ ({ id, revision }) => ({ label: t('inbox.plan.revision', { revision }), value: id }),
    ),
);

// A decision always applies to the newest plan, so a new revision replaces the displayed one.
watch(
  /** Reacts to a change. */ () => props.plans[0]!.id,
  /** Reacts to a change. */ (id) => (selectedId.value = id),
);
</script>
