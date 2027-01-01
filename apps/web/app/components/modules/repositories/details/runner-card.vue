<template>
  <UCard :ui="{ body: 'space-y-4' }">
    <template #header>
      <div class="flex items-start justify-between gap-3">
        <div>
          <h3 class="font-semibold">
            {{ $t('repositoryDetails.runner.title') }}
          </h3>
          <p class="text-sm text-muted">
            {{ $t('repositoryDetails.runner.description') }}
          </p>
        </div>
        <CommonDocsLink area="runners" />
      </div>
    </template>
    <p v-if="loadError" class="text-sm text-muted">
      {{ $t('pageErrors.unavailable') }}
    </p>
    <USkeleton v-else-if="!loaded" class="h-16 w-full" />
    <template v-else-if="runners.length === 0">
      <p class="text-sm text-muted">
        {{ $t('repositoryDetails.runner.empty') }}
      </p>
      <UButton
        color="neutral"
        icon="i-lucide-plus"
        to="/admin/settings/runners"
        variant="soft"
        :label="$t('runners.create')"
      />
    </template>
    <form v-else class="space-y-4" @submit.prevent="save">
      <UAlert
        v-if="saveError"
        color="error"
        icon="i-lucide-circle-alert"
        variant="subtle"
        :title="$t('repositoryDetails.runner.error')"
      />
      <UFormField name="runnerId" :help="lastContact" :label="$t('repositoryDetails.runner.title')">
        <USelect v-model="selectedId" class="w-full sm:max-w-sm" :disabled="saving" :items="options" />
      </UFormField>
      <p v-if="assigned && changed" class="text-sm text-warning wrap-anywhere">
        {{ $t('repositoryDetails.runner.revokes', { name: assigned.name }) }}
      </p>
      <UButton
        icon="i-lucide-save"
        type="submit"
        :disabled="!changed"
        :label="$t('repositoryDetails.runner.save')"
        :loading="saving"
      />
    </form>
  </UCard>
</template>

<script setup lang="ts">
import { useRepovioApi } from '~/composables/api/repovio-api';
import { usePageErrors } from '~/composables/app/page-errors';
import { useDateTime } from '~/composables/use-date-time';
import type { Runner } from '~/types/api/resources';

const props = defineProps<{ repositoryId: string }>();
const emit = defineEmits<{
  /** Reports the stored runner, or null without one. */
  assigned: [runnerId: string | null];
}>();

/** Value of the option without a runner, because the select needs a text. */
const none = 'NONE';

const { t } = useI18n();
const api = useRepovioApi();
const { formatDateTime } = useDateTime();
const runners = ref<Runner[]>([]);
const loaded = ref(false);
const loadError = ref(false);
const selectedId = ref(none);
const saving = ref(false);
const saveError = ref(false);
const assigned = computed(
  /** Finds the runner that currently has the repository. */ () =>
    runners.value.find(
      /** Checks the assignments of one runner. */ ({ repositories }) =>
        repositories.some(/** Compares the identifier. */ ({ id }) => id === props.repositoryId),
    ),
);
const changed = computed(
  /** Compares the selection with the stored assignment. */ () => selectedId.value !== (assigned.value?.id ?? none),
);
const options = computed(
  /** Offers every active runner and none. */ () => [
    { label: t('repositoryDetails.runner.none'), value: none },
    ...runners.value.map(/** Projects one runner. */ ({ id, name }) => ({ label: name, value: id })),
  ],
);
const lastContact = computed(
  /** Describes whether the selected runner works. */ () => {
    const selected = runners.value.find(/** Finds the selection. */ ({ id }) => id === selectedId.value);
    if (!selected) return undefined;
    return selected.lastSeenAt
      ? t('runners.lastSeen', { date: formatDateTime(selected.lastSeenAt) })
      : t('runners.neverSeen');
  },
);

/** Loads the active runners and selects the one that has the repository. */
async function load(): Promise<void> {
  try {
    runners.value = (await api.runners.list()).data.filter(/** Keeps active runners. */ ({ revokedAt }) => !revokedAt);
    selectedId.value = assigned.value?.id ?? none;
    loadError.value = false;
    loaded.value = true;
  } catch {
    loadError.value = true;
  }
}

/** Stores the selection and waits for the current assignment. */
async function save(): Promise<void> {
  const runnerId = selectedId.value === none ? null : selectedId.value;
  saving.value = true;
  saveError.value = false;
  try {
    await api.repositories.assignRunner(props.repositoryId, { runnerId });
    emit('assigned', runnerId);
    await load();
  } catch {
    saveError.value = true;
  } finally {
    saving.value = false;
  }
}

usePageErrors([
  { failed: loadError, label: /** Names the part. */ () => t('repositoryDetails.runner.title'), retry: load },
]);
onMounted(/** Loads the runners after mounting. */ () => void load());
</script>
