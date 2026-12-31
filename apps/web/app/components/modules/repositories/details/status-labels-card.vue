<template>
  <UCard :ui="{ body: 'space-y-4' }">
    <template #header>
      <h3 class="font-semibold">
        {{ $t('settings.statusLabels.title') }}
      </h3>
      <p class="text-sm text-muted">
        {{ $t('settings.statusLabels.repositoryDescription') }}
      </p>
    </template>
    <UAlert
      v-if="saveError"
      color="error"
      icon="i-lucide-circle-alert"
      variant="subtle"
      :title="$t('updateRequests.settingsError')"
    />
    <USwitch
      :label="$t('settings.statusLabels.enable')"
      :loading="saving"
      :model-value="repository.labelsEnabledAt !== null"
      @update:model-value="saveLabels"
    />
  </UCard>
</template>

<script setup lang="ts">
import { useRepovioApi } from '~/composables/api/repovio-api';
import type { Repository } from '~/types/api/resources';

const props = defineProps<{ repository: Repository }>();
const emit = defineEmits<{ updated: [repository: Repository] }>();

const api = useRepovioApi();
const saving = ref(false);
const saveError = ref(false);

/** Let the runner mirror later status changes as labels, or stop it. */
async function saveLabels(labelsEnabled: boolean): Promise<void> {
  saving.value = true;
  saveError.value = false;
  try {
    const { labelsEnabledAt } = (await api.repositories.update(props.repository.id, { labelsEnabled })).data;
    emit('updated', { ...props.repository, labelsEnabledAt });
  } catch {
    saveError.value = true;
  } finally {
    saving.value = false;
  }
}
</script>
