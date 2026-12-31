<template>
  <UAlert
    v-if="isDatabaseOutdated"
    color="error"
    data-database-update-banner
    icon="i-lucide-database-zap"
    role="alert"
    variant="subtle"
    :description="t(isAdmin ? 'databaseUpdate.administratorDescription' : 'databaseUpdate.description')"
    :title="t('databaseUpdate.title')"
  >
    <template #actions>
      <UButton
        color="error"
        size="xs"
        variant="soft"
        :label="t('databaseUpdate.retry')"
        :loading="checking"
        @click="check"
      />
    </template>
  </UAlert>
</template>

<script setup lang="ts">
import { useIntervalFn } from '@vueuse/core';

import { useRepovioApi } from '~/composables/api/repovio-api';
import { isDatabaseOutdated, setDatabaseOutdated } from '~/composables/app/database-schema';
import { useAuthStore } from '~/store/auth';

const recheckIntervalMs = 15_000;
const { t } = useI18n();
const api = useRepovioApi();
const auth = useAuthStore();
const checking = ref(false);
const isAdmin = computed(/** Checks who can apply the update. */ () => auth.user?.role === 'SYSTEM_ADMIN');

/** Read the state from the health endpoint and load the page again after the database was updated. */
async function check(): Promise<void> {
  if (checking.value) return;
  checking.value = true;
  try {
    const wasOutdated = isDatabaseOutdated.value;
    const { schema } = (await api.health()).data;
    if (schema === 'outdated') setDatabaseOutdated(true);
    // An unknown state means that the database did not answer, so the update is not confirmed.
    else if (schema === 'ok' && wasOutdated) window.location.reload();
  } catch {
    // Without an answer the last known state stays visible.
  } finally {
    checking.value = false;
  }
}

useIntervalFn(
  /** Notices an applied update without an action of the user. */ () => {
    if (isDatabaseOutdated.value) void check();
  },
  recheckIntervalMs,
);

onMounted(/** Reads the first state. */ () => void check());
</script>
