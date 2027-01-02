<template>
  <ul class="space-y-10">
    <li v-for="feature in features" :key="feature.slug" class="lane-entry">
      <NuxtLink
        class="group flex items-start gap-5 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary sm:gap-7"
        :to="localePath(`/features/${feature.slug}`)"
      >
        <span class="lane-node">
          <UIcon class="size-5" :name="feature.icon" />
        </span>
        <span class="min-w-0 pt-2.5">
          <component :is="heading" class="text-xl font-semibold text-highlighted group-hover:text-primary">
            {{ t(feature.titleKey) }}
          </component>
          <span class="mt-2 block max-w-2xl leading-7 text-toned">
            {{ t(feature.descriptionKey) }}
          </span>
        </span>
      </NuxtLink>
    </li>
  </ul>
</template>

<script setup lang="ts">
import type { ProductFeature } from '#shared/product';

/** `heading` keeps the outline correct: below a section title on the landing page, directly below H1 elsewhere. */
defineProps<{ features: readonly ProductFeature[]; heading: 'h2' | 'h3' }>();
const { t } = useI18n();
const localePath = useLocalePath();
</script>
