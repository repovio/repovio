<template>
  <UCard data-guide="update-status" :ui="{ body: 'space-y-4' }">
    <template #header>
      <div class="flex flex-wrap items-center gap-2">
        <h2 class="font-semibold">
          {{ $t('updateRequests.state') }}
        </h2>
        <UBadge variant="subtle" :color="getColor(request.state)">
          {{ $t(`updateRequests.states.${request.state}`) }}
        </UBadge>
      </div>
    </template>

    <UAlert
      v-if="actionError"
      color="error"
      icon="i-lucide-circle-alert"
      variant="subtle"
      :title="$t('updateRequests.actionError')"
    />
    <p>
      {{
        request.cancelReason
          ? $t(`updateRequests.cancelReasons.${request.cancelReason}`)
          : $t(`updateRequests.descriptions.${request.state}`)
      }}
    </p>
    <p v-if="waitsForRunner" class="text-sm text-muted">
      {{
        request.runnerLastSeenAt
          ? $t('updateRequests.runnerLastSeen', { date: formatDateTime(request.runnerLastSeenAt) })
          : $t('updateRequests.runnerNeverSeen')
      }}
    </p>
    <p v-if="needsHelp && request.aiRepairBlocker" class="text-sm text-muted">
      {{ $t(`updateRequests.aiRepairBlockers.${request.aiRepairBlocker}`) }}
    </p>
    <div class="flex flex-wrap gap-2">
      <UButton
        v-if="request.canManage && request.state === 'AWAITING_MERGE'"
        icon="i-lucide-git-merge"
        :label="$t('updateRequests.confirmMerge')"
        @click="mergeOpen = true"
      />
      <UButton
        v-if="needsHelp && !request.aiRepairBlocker"
        icon="i-lucide-sparkles"
        :label="$t('updateRequests.allowAiRepair')"
        @click="aiRepairOpen = true"
      />
      <UButton
        v-if="request.pullRequestUrl"
        color="neutral"
        icon="i-lucide-git-pull-request"
        rel="noreferrer"
        target="_blank"
        variant="soft"
        :label="$t('updateRequests.pullRequest', { number: `#${request.pullRequestNumber}` })"
        :to="request.pullRequestUrl"
      />
      <UButton
        v-if="request.failureUrl"
        color="error"
        icon="i-lucide-circle-x"
        rel="noreferrer"
        target="_blank"
        variant="soft"
        :label="$t('updateRequests.failedCheck')"
        :to="request.failureUrl"
      />
      <UButton
        v-if="request.canManage && isActive(request.state)"
        color="error"
        icon="i-lucide-ban"
        variant="ghost"
        :label="$t('updateRequests.cancel')"
        :loading="cancelling"
        @click="cancel"
      />
    </div>
  </UCard>

  <ModulesUpdatesCommitConfirmDialog
    v-model:open="mergeOpen"
    icon="i-lucide-git-merge"
    :confirm-label="$t('updateRequests.confirmMerge')"
    :description="$t('updateRequests.confirmMergeDescription')"
    :head-sha="request.headSha"
    :loading="confirming"
    :title="$t('updateRequests.confirmMergeTitle')"
    @confirm="confirm(api.updateRequests.confirmMerge)"
  />
  <ModulesUpdatesCommitConfirmDialog
    v-model:open="aiRepairOpen"
    icon="i-lucide-sparkles"
    :confirm-label="$t('updateRequests.allowAiRepair')"
    :description="$t('updateRequests.aiRepairDescription', { minutes: request.aiTimeLimitMinutes })"
    :head-sha="request.headSha"
    :loading="confirming"
    :title="$t('updateRequests.aiRepairTitle')"
    @confirm="confirm(api.updateRequests.allowAiRepair)"
  />
</template>

<script setup lang="ts">
import { useRepovioApi } from '~/composables/api/repovio-api';
import { useDestructiveAction } from '~/composables/app/destructive-action';
import { useUpdateRequestState } from '~/composables/enums/update-request-state';
import { useDateTime } from '~/composables/use-date-time';
import type { UpdateRequestDetail } from '~/types/api/resources';
import { updateRequestTitle } from '~/util/update-request-title';

const props = defineProps<{ request: UpdateRequestDetail }>();
const emit = defineEmits<{
  /** Asks the page to load the current state after a refused action. */
  refresh: [];
  updated: [request: UpdateRequestDetail];
}>();

const { t } = useI18n();
const api = useRepovioApi();
const { formatDateTime } = useDateTime();
const { confirmDestructiveAction } = useDestructiveAction();
const { getColor, isActive } = useUpdateRequestState();
const actionError = ref(false);
const cancelling = ref(false);
const confirming = ref(false);
const mergeOpen = ref(false);
const aiRepairOpen = ref(false);
const needsHelp = computed(
  /** Derives the current value. */ () => props.request.canManage && props.request.state === 'NEEDS_HELP',
);
const waitsForRunner = computed(
  /** Derives the current value. */ () =>
    props.request.jobs.some(/** Checks one entry. */ ({ status }) => status === 'AVAILABLE' || status === 'LEASED'),
);

/** Cancel the update after a confirmation. The dialog keeps a failure and offers another attempt. */
async function cancel(): Promise<void> {
  cancelling.value = true;
  const target = updateRequestTitle(
    props.request,
    /** Name a bundle. */ (count) => t('updateRequests.bundleName', { count }),
  );
  /** Cancel the update and load its current state when the API refuses. */
  const action = async (): Promise<void> => {
    try {
      emit('updated', (await api.updateRequests.cancel(props.request.id)).data);
    } catch (error) {
      emit('refresh');
      throw error;
    }
  };
  /** Describe a refused cancellation. */
  const errorMessage = (): string => t('updateRequests.actionError');
  try {
    await confirmDestructiveAction(target, action, {
      cancelLabel: t('updateRequests.close'),
      confirmLabel: t('updateRequests.cancel'),
      description: t('updateRequests.cancelConfirm'),
      errorMessage,
      title: t('updateRequests.cancel'),
    });
  } finally {
    cancelling.value = false;
  }
}

/** Confirm the displayed commit for a merge or an AI repair. */
async function confirm(action: (id: string, headSha: string) => Promise<{ data: UpdateRequestDetail }>): Promise<void> {
  const { headSha, id } = props.request;
  if (!headSha) return;
  confirming.value = true;
  await perform(/** Provides the callback of perform. */ () => action(id, headSha));
  confirming.value = false;
  mergeOpen.value = false;
  aiRepairOpen.value = false;
}

/** Run one action and show its result or the changed state. */
async function perform(action: () => Promise<{ data: UpdateRequestDetail }>): Promise<void> {
  actionError.value = false;
  try {
    emit('updated', (await action()).data);
  } catch {
    actionError.value = true;
    emit('refresh');
  }
}
</script>
