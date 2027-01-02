<template>
  <div>
    <LandingHero />
    <LandingPreview />
    <LandingFeatures />
    <section class="bg-brand-navy py-20 text-white sm:py-24 dark:bg-ink-950">
      <div class="page-width grid gap-x-12 gap-y-5 lg:grid-cols-2">
        <h2 class="section-title text-white">
          {{ t('readOnlyTitle') }}
        </h2>
        <p class="max-w-xl text-lg leading-8 text-ink-200">
          {{ t('readOnlyText') }}
        </p>
      </div>
    </section>
    <section class="page-width grid gap-x-12 gap-y-10 py-20 sm:py-28 lg:grid-cols-2">
      <div>
        <h2 class="section-title">
          {{ t('installTitle') }}
        </h2>
        <p class="mt-5 max-w-xl leading-7 text-toned">
          {{ t('installDescription') }}
        </p>
        <UButton class="mt-7" size="lg" :to="installation">
          {{ t('installAction') }}
        </UButton>
      </div>
      <div>
        <CommandBlock
          code="docker compose pull
docker compose up -d"
        />
        <p class="mt-4 text-sm leading-6 text-muted">
          {{ t('installNote') }}
        </p>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { docPath, stableDocVersion } from '#shared/docs';
import LandingFeatures from '~/components/modules/landing/features.vue';
import LandingHero from '~/components/modules/landing/hero.vue';
import LandingPreview from '~/components/modules/landing/preview.vue';
const { t } = useI18n();
const localePath = useLocalePath();
const installation = computed(
  /** Return `localePath(docPath(stableDocVersion, 'installation'))` when invoked. */ () =>
    localePath(docPath(stableDocVersion, 'installation')),
);
useSeoMeta({
  title: 'Repovio',
  description: /** Resolve the description in the active locale. */ () => t('metaDescription'),
});
</script>
