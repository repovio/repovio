<template>
  <UCard :ui="{ body: 'space-y-4' }">
    <template #header>
      <div class="flex items-start justify-between gap-3">
        <div>
          <h3 class="font-semibold">
            {{ $t('repositoryDetails.automation.title') }}
          </h3>
          <p class="text-sm text-muted">
            {{ $t('repositoryDetails.automation.description') }}
          </p>
        </div>
        <CommonDocsLink area="automation" />
      </div>
    </template>
    <UAlert
      v-if="saveError"
      color="error"
      icon="i-lucide-circle-alert"
      variant="subtle"
      :title="$t('updateRequests.settingsError')"
    />
    <USwitch
      :description="$t('repositoryDetails.automation.labelsDescription')"
      :disabled="saving !== null"
      :label="$t('repositoryDetails.automation.labels')"
      :loading="saving === 'labelsEnabled'"
      :model-value="repository.labelsEnabledAt !== null"
      @update:model-value="save('labelsEnabled', $event)"
    />
    <USwitch
      :description="$t('repositoryDetails.automation.mergesDescription')"
      :disabled="saving !== null"
      :label="$t('repositoryDetails.automation.merges')"
      :loading="saving === 'mergesEnabled'"
      :model-value="repository.mergesEnabledAt !== null"
      @update:model-value="save('mergesEnabled', $event)"
    />
    <USwitch
      :description="$t('repositoryDetails.automation.agentDescription')"
      :disabled="saving !== null"
      :label="$t('repositoryDetails.automation.agent')"
      :loading="saving === 'agentTasksEnabled'"
      :model-value="repository.agentTasksEnabledAt !== null"
      @update:model-value="save('agentTasksEnabled', $event)"
    />
    <template v-if="repository.agentTasksEnabledAt">
      <p v-if="!repository.codingProjectKey" class="text-sm text-warning">
        {{ $t('repositoryDetails.automation.agentProject') }}
      </p>
      <form class="flex flex-wrap items-end gap-2" @submit.prevent="save('agentTimeLimitMinutes', agentTimeLimit)">
        <UFormField name="agentTimeLimitMinutes" :label="$t('repositoryDetails.automation.agentTimeLimit')">
          <UInputNumber v-model="agentTimeLimit" :disabled="saving !== null" :max="480" :min="5" />
        </UFormField>
        <UButton
          color="neutral"
          type="submit"
          variant="soft"
          :disabled="saving !== null || agentTimeLimit === repository.agentTimeLimitMinutes"
          :label="$t('repositoryDetails.automation.agentSave')"
          :loading="saving === 'agentTimeLimitMinutes'"
        />
      </form>
    </template>
  </UCard>
</template>

<script setup lang="ts">
import { useRepovioApi } from '~/composables/api/repovio-api';
import type { Repository } from '~/types/api/resources';

const props = defineProps<{ repository: Repository }>();
const emit = defineEmits<{ updated: [repository: Repository] }>();

type Automation = 'agentTasksEnabled' | 'agentTimeLimitMinutes' | 'labelsEnabled' | 'mergesEnabled';

const api = useRepovioApi();
const saving = ref<Automation | null>(null);
const saveError = ref(false);
const agentTimeLimit = ref(props.repository.agentTimeLimitMinutes);

/** Let the runner act on later decisions and status changes, or stop it. */
async function save(automation: Automation, value: boolean | number): Promise<void> {
  saving.value = automation;
  saveError.value = false;
  try {
    const { data } = await api.repositories.update(props.repository.id, { [automation]: value });
    const { agentTasksEnabledAt, agentTimeLimitMinutes, labelsEnabledAt, mergesEnabledAt } = data;
    emit('updated', {
      ...props.repository,
      agentTasksEnabledAt,
      agentTimeLimitMinutes,
      labelsEnabledAt,
      mergesEnabledAt,
    });
  } catch {
    saveError.value = true;
  } finally {
    saving.value = null;
  }
}
</script>
