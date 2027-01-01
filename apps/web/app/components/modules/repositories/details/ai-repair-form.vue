<template>
  <form class="space-y-4 border-t border-default pt-4" @submit.prevent="save">
    <div class="flex items-start justify-between gap-3">
      <div>
        <h4 class="font-medium">
          {{ $t('updateRequests.aiSettingsTitle') }}
        </h4>
        <p class="text-sm text-muted">
          {{ $t('updateRequests.aiSettingsDescription') }}
        </p>
      </div>
      <CommonDocsLink area="aiRepair" />
    </div>
    <UAlert
      v-if="saveError"
      color="error"
      icon="i-lucide-circle-alert"
      variant="subtle"
      :title="$t('updateRequests.settingsError')"
    />
    <UFormField :label="$t('updateRequests.aiTimeLimit')">
      <UInputNumber v-model="aiTimeLimitMinutes" class="w-full sm:max-w-xs" :max="240" :min="1" />
    </UFormField>
    <UButton
      icon="i-lucide-save"
      type="submit"
      :disabled="!changed"
      :label="$t('updateRequests.saveSettings')"
      :loading="saving"
    />
  </form>
</template>

<script setup lang="ts">
import { useRepovioApi } from '~/composables/api/repovio-api';
import type { Repository } from '~/types/api/resources';

const props = defineProps<{ repository: Repository }>();
const emit = defineEmits<{ updated: [repository: Repository] }>();

const api = useRepovioApi();
const aiTimeLimitMinutes = ref(props.repository.aiTimeLimitMinutes);
const saving = ref(false);
const saveError = ref(false);
const changed = computed(
  /** Derives the current value. */ () => aiTimeLimitMinutes.value !== props.repository.aiTimeLimitMinutes,
);

/** Store the time limit of an AI repair. */
async function save(): Promise<void> {
  const input = { aiTimeLimitMinutes: aiTimeLimitMinutes.value };
  saving.value = true;
  saveError.value = false;
  try {
    await api.repositories.update(props.repository.id, input);
    emit('updated', { ...props.repository, ...input });
  } catch {
    saveError.value = true;
  } finally {
    saving.value = false;
  }
}
</script>
