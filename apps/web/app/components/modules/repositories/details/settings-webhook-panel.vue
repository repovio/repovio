<template>
  <ModulesRepositoriesDetailsWebhookCard
    v-if="repository"
    data-guide="repository-webhook"
    :configuration="webhookConfiguration"
    :loading="webhookConfigurationLoading"
    :repository-id="repository.id"
    :repository-url="repository.url"
    @updated="handleUpdated"
  />
</template>

<script setup lang="ts">
import { onMounted, onScopeDispose, ref } from 'vue';
import { useRepositoryDetail } from '~/composables/api/repository-detail';
import { useRepovioApi } from '~/composables/api/repovio-api';
import { useGuidePlayer } from '~/composables/app/guides';
import { usePageErrors } from '~/composables/app/page-errors';
import type { RepositoryWebhookConfiguration } from '~/types/api/resources';
const { t } = useI18n();
const { repositoryId, repository } = useRepositoryDetail();
const api = useRepovioApi();
const { checkProgress } = useGuidePlayer();
const webhookConfiguration = ref<RepositoryWebhookConfiguration>();
const webhookConfigurationLoading = ref(true);
const webhookConfigurationError = ref(false);
let active = true;
onScopeDispose(
  /** Ignore metadata that completes after leaving Settings. */ () => {
    active = false;
  },
);
/** Load safe webhook status separately so failures do not hide repository activity. */
async function loadWebhookConfiguration(): Promise<void> {
  try {
    const { data } = await api.repositories.webhookConfigurations();
    if (!active) return;
    webhookConfigurationError.value = false;
    webhookConfiguration.value = data.find(
      /** Select only this Repository's safe metadata. */ (configuration) =>
        configuration.repositoryId === repositoryId.value,
    );
  } catch {
    if (active) webhookConfigurationError.value = true;
  } finally {
    if (active) webhookConfigurationLoading.value = false;
  }
}
usePageErrors([
  {
    failed: webhookConfigurationError,
    label: /** Names the part. */ () => t('repositories.webhook.title'),
    retry: loadWebhookConfiguration,
  },
]);
/** Show the new webhook state, and let a guide continue that waits for it. */
function handleUpdated(configuration: RepositoryWebhookConfiguration): void {
  webhookConfiguration.value = configuration;
  void checkProgress();
}
onMounted(loadWebhookConfiguration);
</script>
