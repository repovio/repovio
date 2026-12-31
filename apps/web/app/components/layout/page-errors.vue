<template>
  <UAlert
    v-if="labels.length > 0 && !isDatabaseOutdated"
    color="error"
    data-page-error
    icon="i-lucide-circle-alert"
    role="alert"
    variant="subtle"
    :title="message ?? t('pageErrors.title', { parts: labels.join(', ') })"
    :ui="{ title: 'wrap-anywhere' }"
  >
    <template v-if="canRetry" #actions>
      <UButton
        color="error"
        size="xs"
        variant="soft"
        :label="t('pageErrors.retry')"
        :loading="retrying"
        @click="retry"
      />
    </template>
  </UAlert>
</template>

<script setup lang="ts">
import { isDatabaseOutdated } from '~/composables/app/database-schema';
import { usePageErrorScope } from '~/composables/app/page-errors';

const { t } = useI18n();
const { canRetry, labels, message, retry, retrying } = usePageErrorScope();
</script>
