<template>
  <UModal
    v-model:open="open"
    :description="$t('runners.createDescription')"
    :dismissible="!saving"
    :title="$t(runner ? 'runners.editTitle' : 'runners.create')"
  >
    <template #body>
      <UForm class="space-y-5" :state="form" @submit="save">
        <UAlert
          v-if="error"
          color="error"
          icon="i-lucide-circle-alert"
          variant="subtle"
          :title="$t('runners.saveError')"
        />
        <UFormField name="name" :label="$t('runners.name')" required>
          <UInput v-model="form.name" class="w-full" maxlength="100" />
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
import { useRepovioApi } from '~/composables/api/repovio-api';
import type { Runner } from '~/types/api/resources';

const props = defineProps<{ runner?: Runner }>();
const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ created: [runner: Runner]; saved: [] }>();
const api = useRepovioApi();
const form = reactive({ name: '' });
const saving = ref(false);
const error = ref(false);

watch(
  open,
  /** Starts each opening with the current name of the runner. */ (isOpen) => {
    if (!isOpen) return;
    form.name = props.runner?.name ?? '';
    error.value = false;
  },
);

/** Saves the runner and reports a new one, which still needs a token. */
async function save(): Promise<void> {
  saving.value = true;
  error.value = false;
  const input = { name: form.name.trim() };
  try {
    if (props.runner) await api.runners.update(props.runner.id, input);
    else emit('created', (await api.runners.create(input)).data);
    open.value = false;
    emit('saved');
  } catch {
    error.value = true;
  } finally {
    saving.value = false;
  }
}
</script>
