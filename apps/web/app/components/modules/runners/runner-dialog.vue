<template>
  <UModal
    v-model:open="open"
    :description="$t('runners.createDescription')"
    :dismissible="!saving"
    :title="$t(runner ? 'runners.editTitle' : 'runners.create')"
  >
    <template #body>
      <UForm class="space-y-5" :state="form" @submit="save">
        <UAlert v-if="error" color="error" icon="i-lucide-circle-alert" variant="subtle" :title="$t(error)" />
        <UFormField name="name" :label="$t('runners.name')" required>
          <UInput v-model="form.name" class="w-full" maxlength="100" />
        </UFormField>
        <UFormField
          name="repositoryIds"
          :error="repositoriesError ? $t('apiTokens.repositoriesError') : undefined"
          :help="$t('runners.repositoriesHelp')"
          :label="$t('runners.repositories')"
        >
          <USelectMenu
            v-model="form.repositoryIds"
            class="w-full"
            multiple
            value-key="value"
            :items="repositories"
            :loading="repositoriesLoading"
          />
        </UFormField>
        <div class="flex justify-end border-t border-default pt-4">
          <UButton
            type="submit"
            :disabled="!form.name.trim()"
            :label="$t(runner ? 'runners.save' : 'runners.create')"
            :loading="saving"
          />
        </div>
      </UForm>
    </template>
  </UModal>
</template>

<script setup lang="ts">
import { isAxiosError } from 'axios';

import { useRepovioApi } from '~/composables/api/repovio-api';
import type { CreateRunner, Runner } from '~/types/api/resources';
import { loadWorkflowRunRepositoryFilterOptions } from '~/utils/workflow-run-filtering';

const props = defineProps<{ runner?: Runner }>();
const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ created: [runner: Runner]; saved: [] }>();
const api = useRepovioApi();
const form = reactive<CreateRunner>({ name: '', repositoryIds: [] });
const repositories = ref<Array<{ label: string; value: string }>>([]);
const repositoriesLoading = ref(false);
const repositoriesError = ref(false);
const saving = ref(false);
const error = ref<'runners.conflict' | 'runners.saveError'>();

watch(
  open,
  /** Starts each opening with the current values of the runner. */ (isOpen) => {
    if (!isOpen) return;
    form.name = props.runner?.name ?? '';
    form.repositoryIds = props.runner?.repositories.map(/** Projects the identifier. */ ({ id }) => id) ?? [];
    error.value = undefined;
    void loadRepositories();
  },
);

/** Loads the repositories that can be assigned. */
async function loadRepositories(): Promise<void> {
  repositoriesLoading.value = true;
  repositoriesError.value = false;
  try {
    repositories.value = await loadWorkflowRunRepositoryFilterOptions(
      /** Loads one page of repositories. */ async (page) => (await api.repositories.list(page)).data,
    );
  } catch {
    repositoriesError.value = true;
  } finally {
    repositoriesLoading.value = false;
  }
}

/** Saves the runner and reports a new one, which still needs a token. */
async function save(): Promise<void> {
  saving.value = true;
  error.value = undefined;
  const input = { name: form.name.trim(), repositoryIds: form.repositoryIds };
  try {
    if (props.runner) await api.runners.update(props.runner.id, input);
    else emit('created', (await api.runners.create(input)).data);
    open.value = false;
    emit('saved');
  } catch (reason) {
    error.value = isAxiosError(reason) && reason.response?.status === 409 ? 'runners.conflict' : 'runners.saveError';
  } finally {
    saving.value = false;
  }
}
</script>
