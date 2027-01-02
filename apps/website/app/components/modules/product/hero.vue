<template>
  <section class="page-width pt-12 pb-14 sm:pt-16 sm:pb-16">
    <NuxtLink
      v-if="parent"
      class="mb-5 inline-flex items-center gap-2 text-sm font-medium text-muted hover:text-primary"
      :to="localePath('/features')"
    >
      <UIcon name="i-lucide-arrow-left" class="size-4 rtl:rotate-180" />
      <span>{{ t('product_allFeatures') }}</span>
    </NuxtLink>
    <h1 class="page-title max-w-4xl">
      {{ title }}
    </h1>
    <p class="mt-5 max-w-2xl text-lg leading-8 text-toned">
      {{ description }}
    </p>
    <div class="mt-8 flex flex-wrap gap-3">
      <UButton size="lg" :to="localePath(docPath(stableDocVersion, 'installation'))">
        {{ t('getStarted') }}
      </UButton>
      <slot />
    </div>
  </section>
</template>

<script setup lang="ts">
import { docPath, stableDocVersion } from '#shared/docs';

/** `parent` adds the way back to the feature overview on feature detail pages. */
defineProps<{ title: string; description: string; parent?: boolean }>();
const { t } = useI18n();
const localePath = useLocalePath();
</script>
