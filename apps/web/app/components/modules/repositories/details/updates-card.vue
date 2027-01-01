<template>
  <UCard :ui="{ body: 'space-y-4' }">
    <template #header>
      <div class="flex items-start justify-between gap-3">
        <div>
          <h3 class="font-semibold">
            {{ $t('updateRequests.settingsTitle') }}
          </h3>
          <p class="text-sm text-muted">
            {{ $t('updateRequests.settingsDescription') }}
          </p>
        </div>
        <CommonDocsLink area="packageUpdates" />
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
      :label="$t('updateRequests.settingsLabel')"
      :loading="saving"
      :model-value="repository.updatesEnabled"
      @update:model-value="save"
    />
    <p v-if="repository.updatesEnabled && status?.blocker" class="text-sm text-warning">
      {{ $t(`updateRequests.blockers.${status.blocker}`) }}
    </p>
    <ModulesRepositoriesDetailsAiRepairForm
      v-if="repository.updatesEnabled"
      :repository="repository"
      @updated="emit('updated', $event)"
    />
  </UCard>
</template>

<script setup lang="ts">
import { useRepovioApi } from '~/composables/api/repovio-api';
import type { Repository, UpdateRepositoryStatus } from '~/types/api/resources';

const props = defineProps<{
  repository: Repository;
  /** Runner stored since the page was opened. Each change can remove or add a reason. */
  runnerId?: string | null;
}>();
const emit = defineEmits<{ updated: [repository: Repository] }>();

const api = useRepovioApi();
const saving = ref(false);
const saveError = ref(false);
const status = ref<UpdateRepositoryStatus>();

/** Load the remaining reason why updates cannot be approved. The setting works without it. */
async function loadStatus(): Promise<void> {
  try {
    status.value = (await api.updateRequests.repositories()).data.find(
      /** Finds the matching entry. */ ({ repositoryId }) => repositoryId === props.repository.id,
    );
  } catch {
    status.value = undefined;
  }
}

/** Turn approvals on or off for the repository. */
async function save(updatesEnabled: boolean): Promise<void> {
  saving.value = true;
  saveError.value = false;
  try {
    await api.repositories.update(props.repository.id, { updatesEnabled });
    emit('updated', { ...props.repository, updatesEnabled });
    await loadStatus();
  } catch {
    saveError.value = true;
  } finally {
    saving.value = false;
  }
}

watch(
  /** Observes stored assignments. */ () => props.runnerId,
  /** Updates the remaining reason. */ () => void loadStatus(),
);
onMounted(/** Starts the browser-side behavior. */ () => void loadStatus());
</script>
