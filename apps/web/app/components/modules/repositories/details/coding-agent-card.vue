<template>
  <UCard>
    <template #header>
      <div class="flex items-start justify-between gap-3">
        <div>
          <h3 class="font-semibold">
            {{ $t('codingAgent.title') }}
          </h3>
          <p class="text-sm text-muted">
            {{ $t('codingAgent.description') }}
          </p>
        </div>
        <CommonDocsLink area="codingAgent" />
      </div>
    </template>
    <form class="space-y-4" @submit.prevent="save">
      <UAlert
        v-if="saveError"
        color="error"
        icon="i-lucide-circle-alert"
        variant="subtle"
        :title="$t('codingAgent.error')"
      />
      <div class="grid gap-4 sm:grid-cols-2">
        <UFormField name="codingAgent" :label="$t('codingAgent.agent')">
          <USelect v-model="codingAgent" class="w-full" :disabled="saving" :items="agentOptions" />
        </UFormField>
        <UFormField
          name="codingProjectKey"
          :error="keyValid ? undefined : $t('codingAgent.invalid')"
          :help="$t(`codingAgent.references.${codingAgent}.help`)"
          :label="$t(`codingAgent.references.${codingAgent}.label`)"
        >
          <UInput
            v-model.trim="codingProjectKey"
            autocapitalize="off"
            class="w-full"
            spellcheck="false"
            :disabled="saving"
            :maxlength="100"
          />
        </UFormField>
      </div>
      <UButton
        icon="i-lucide-save"
        type="submit"
        :disabled="!changed || !keyValid"
        :label="$t('codingAgent.save')"
        :loading="saving"
      />
    </form>
  </UCard>
</template>

<script setup lang="ts">
import { useRepovioApi } from '~/composables/api/repovio-api';
import { codingAgents, type Repository } from '~/types/api/resources';

const props = defineProps<{ repository: Repository }>();
const emit = defineEmits<{ updated: [repository: Repository] }>();

const { t } = useI18n();
const api = useRepovioApi();
const codingAgent = ref(props.repository.codingAgent);
const codingProjectKey = ref(props.repository.codingProjectKey ?? '');
const saving = ref(false);
const saveError = ref(false);
const agentOptions = computed(
  /** Derives the current value. */ () =>
    codingAgents.map(/** Projects each entry. */ (value) => ({ label: t(`codingAgent.agents.${value}`), value })),
);
const keyValid = computed(
  /** Derives the current value. */ () => /^(?:[A-Za-z0-9][A-Za-z0-9._-]*)?$/.test(codingProjectKey.value),
);
const changed = computed(
  /** Derives the current value. */ () =>
    codingAgent.value !== props.repository.codingAgent ||
    codingProjectKey.value !== (props.repository.codingProjectKey ?? ''),
);

/** Store the agent together with its project, because the name belongs to the agent. */
async function save(): Promise<void> {
  const input = { codingAgent: codingAgent.value, codingProjectKey: codingProjectKey.value || null };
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
