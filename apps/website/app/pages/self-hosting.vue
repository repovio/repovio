<template>
  <div>
    <ProductHero :title="t('product_selfHosting')" :description="t('installDescription')" />
    <section class="border-t border-default py-16 sm:py-20">
      <div class="page-width grid gap-12 lg:grid-cols-2">
        <article>
          <h2 class="section-title">
            {{ t('product_prerequisites') }}
          </h2>
          <p class="mt-4 max-w-xl leading-7 text-toned">
            {{ t('product_requirements') }}
          </p>
          <p class="mt-4 max-w-xl leading-7 text-toned">
            {{ t('installNote') }}
          </p>
          <UButton
            class="mt-6"
            color="neutral"
            variant="outline"
            :to="localePath(docPath(stableDocVersion, 'deployment'))"
          >
            {{ t('deployment') }}
          </UButton>
        </article>
        <article>
          <h2 class="section-title">
            {{ t('readOnlyTitle') }}
          </h2>
          <p class="mt-4 max-w-xl leading-7 text-toned">
            {{ t('readOnlyText') }}
          </p>
          <p class="mt-4 max-w-xl leading-7 text-toned">
            {{ t('featurePermissionsText') }}
          </p>
          <UButton class="mt-6" color="neutral" variant="outline" :to="localePath('/features/access-control')">
            {{ t('featurePermissionsTitle') }}
          </UButton>
        </article>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { docPath, stableDocVersion } from '#shared/docs';
import ProductHero from '~/components/modules/product/hero.vue';
import { useProductSeo } from '~/composables/app/product-seo';
const { t } = useI18n();
const localePath = useLocalePath();
useProductSeo(
  /** Return `t('product_selfHosting')` when invoked. */ () => t('product_selfHosting'),
  /** Return `t('installDescription')` when invoked. */ () => t('installDescription'),
);
</script>
