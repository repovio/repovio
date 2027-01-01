<template>
  <details class="rounded-lg border border-default p-4" :open="open">
    <summary class="cursor-pointer font-semibold">
      {{ $t('githubApp.setup') }}
    </summary>
    <ol class="mt-3 list-decimal space-y-2 ps-5 text-sm text-muted">
      <li v-for="step in steps" :key="step">
        {{ $t(`githubApp.guide.${step}`) }}
      </li>
    </ol>
    <UButton
      class="mt-4"
      color="neutral"
      icon="i-tabler-brand-github"
      rel="noopener noreferrer"
      target="_blank"
      to="https://github.com/settings/apps/new"
      variant="outline"
      :label="$t('githubApp.register')"
    />
  </details>
</template>

<script setup lang="ts">
defineProps<{
  /** Shows the steps at first. Users can always open and close them. */
  open: boolean;
}>();

const steps = ['register', 'permissions', 'webhook', 'privateKey', 'install'] as const;
</script>
