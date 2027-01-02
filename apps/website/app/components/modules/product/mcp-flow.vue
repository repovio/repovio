<template>
  <figure>
    <ol class="grid gap-10 md:grid-cols-3 md:gap-0">
      <li v-for="step in steps" :key="step.icon" class="flow-step flex items-center gap-5 md:block">
        <span class="lane-node">
          <UIcon class="size-5" :name="step.icon" />
        </span>
        <p class="font-semibold text-highlighted md:mt-5 md:pe-8">
          {{ t(step.key) }}
        </p>
      </li>
    </ol>
    <figcaption class="mt-10 max-w-2xl text-sm leading-7 text-muted">
      {{ t('product_mcpFlowNote') }}
    </figcaption>
  </figure>
</template>

<script setup lang="ts">
const { t } = useI18n();
const steps = [
  { icon: 'i-lucide-terminal', key: 'product_mcpClient' },
  { icon: 'i-lucide-key-round', key: 'product_mcpAuth' },
  { icon: 'i-lucide-database', key: 'product_mcpData' },
];
</script>

<style scoped>
.flow-step {
  position: relative;
}

.flow-step:not(:last-child)::before {
  content: '';
  position: absolute;
  inset-block: 3rem -2.5rem;
  inset-inline-start: 1.375rem;
  width: 0.25rem;
  background: var(--lane);
}

@media (min-width: 48rem) {
  .flow-step:not(:last-child)::before {
    inset-block: 1.375rem auto;
    inset-inline: 3rem 0;
    width: auto;
    height: 0.25rem;
  }
}
</style>
