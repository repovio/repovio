<template>
  <div class="space-y-4">
    <UFormField name="eventStates">
      <div class="space-y-3 rounded-lg border border-default p-4">
        <div>
          <h3 class="font-semibold">
            {{ $t('notifications.fields.events') }}
          </h3>
          <p class="text-sm text-muted">
            {{ $t('notifications.channels.eventsDescription') }}
          </p>
        </div>
        <div
          v-for="group in notificationEventGroups"
          :key="group.key"
          class="space-y-2"
          role="group"
          :aria-labelledby="`${id}-${group.key}`"
        >
          <h4 class="px-3">
            <UCheckbox
              :id="`notification-group-${group.key}`"
              :label="$t(`notifications.eventGroups.${group.key}`)"
              :model-value="groupState(group.events)"
              :ui="{ label: 'font-semibold' }"
              @update:model-value="setGroup(group.events, $event === true)"
            >
              <template #label="{ label }">
                <span :id="`${id}-${group.key}`">{{ label }}</span>
              </template>
            </UCheckbox>
          </h4>
          <div v-for="eventType in group.events" :key="eventType" class="space-y-3 rounded-md bg-elevated p-3">
            <UCheckbox
              v-model="eventStates[eventType].selected"
              :id="`notification-event-${eventType}`"
              :label="$t(`notifications.events.${eventType}`)"
            />
            <div v-if="eventStates[eventType].selected" class="grid gap-3 pl-7 sm:grid-cols-2">
              <UFormField
                :name="`eventStates.${eventType}.repositoryIds`"
                :label="$t('notifications.fields.repositoryFilters')"
              >
                <USelectMenu
                  v-model="eventStates[eventType].repositoryIds"
                  multiple
                  class="w-full"
                  value-key="value"
                  :items="repositoryOptions"
                  :placeholder="$t('notifications.fields.allRepositories')"
                />
              </UFormField>
              <UFormField
                v-if="group.key === 'WORKFLOW_RUNS'"
                :name="`eventStates.${eventType}.workflowPatterns`"
                :label="$t('notifications.fields.workflowPatterns')"
              >
                <UInput
                  v-model="eventStates[eventType].workflowPatterns"
                  class="w-full"
                  placeholder="ci-*, release-*"
                />
              </UFormField>
            </div>
          </div>
        </div>
      </div>
    </UFormField>
  </div>
</template>

<script setup lang="ts">
import type { ChannelForm } from '~/composables/app/notification-channel-draft';
import type { NotificationEventType } from '~/types/api/resources';
import { notificationEventGroups, type NotificationEventState } from '~/util/notification-event-groups';
const form = defineModel<ChannelForm>('form', { required: true });
defineProps<{ repositoryOptions: Array<{ label: string; value: string }> }>();
const id = useId();
const eventStates = computed(
  /** Read the shared event selection model. */ () =>
    form.value.eventStates as Record<NotificationEventType, NotificationEventState>,
);

/** Return whether all, none, or only some events of a group are selected. */
function groupState(events: NotificationEventType[]): boolean | 'indeterminate' {
  const selected = events.filter(/** Keeps selected events. */ (type) => eventStates.value[type].selected).length;
  if (selected === 0) return false;
  return selected === events.length || 'indeterminate';
}

/** Select or clear all events of a group. Their filters stay. */
function setGroup(events: NotificationEventType[], selected: boolean): void {
  for (const eventType of events) eventStates.value[eventType].selected = selected;
}
</script>
