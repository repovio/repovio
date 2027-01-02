<template>
  <section id="features" class="border-t border-default py-20 sm:py-28">
    <div class="page-width grid gap-x-12 gap-y-12 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
      <h2 class="section-title lg:sticky lg:top-28 lg:self-start">
        {{ t('featuresTitle') }}
      </h2>
      <FeatureList heading="h3" :features="features" />
    </div>
  </section>
</template>

<script setup lang="ts">
import { productFeatures } from '#shared/product';
import FeatureList from '~/components/modules/product/feature-list.vue';
const { t } = useI18n();
/** The dashboard already has its own section above, so the landing page lists the remaining capabilities. */
const features = productFeatures.filter(
  /** Keep every capability except the dashboard. */ (feature) => feature.slug !== 'dashboard',
);
</script>
