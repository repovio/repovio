<template>
  <div>
    <ProductHero :title="t('features')" :description="t('featuresTitle')" />
    <section class="page-width border-t border-default py-16 sm:py-20">
      <FeatureList heading="h2" :features="productFeatures" />
    </section>
  </div>
</template>

<script setup lang="ts">
import { productFeatures } from '#shared/product';
import FeatureList from '~/components/modules/product/feature-list.vue';
import ProductHero from '~/components/modules/product/hero.vue';
import { useProductSeo } from '~/composables/app/product-seo';
const { t } = useI18n();
useProductSeo(
  /** Return `t('features')` when invoked. */ () => t('features'),
  /** Return `t('metaDescription')` when invoked. */ () => t('metaDescription'),
);
</script>
