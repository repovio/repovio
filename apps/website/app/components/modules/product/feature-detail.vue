<template>
  <div>
    <ProductHero parent :title="t(feature.titleKey)" :description="t(feature.descriptionKey)">
      <UButton color="neutral" variant="outline" size="lg" :to="localePath(docPath(stableDocVersion, feature.docs[0]))">
        {{ t('docs') }}
      </UButton>
    </ProductHero>
    <section class="page-width pb-16 sm:pb-20">
      <ProductScreenshot v-if="feature.screenshot" eager :name="feature.screenshot" :alt="t(feature.titleKey)" />
      <ProductMcpFlow v-else />
    </section>
    <section class="border-t border-default py-16 sm:py-20">
      <div class="page-width grid gap-x-12 gap-y-12 lg:grid-cols-3">
        <div>
          <h2 class="text-xl font-semibold text-highlighted">
            {{ t('product_useCase') }}
          </h2>
          <p class="mt-4 leading-7 text-toned">
            {{ t(`product_details_${feature.slug}_useCase`) }}
          </p>
        </div>
        <div>
          <h2 class="text-xl font-semibold text-highlighted">
            {{ t('product_limitations') }}
          </h2>
          <p class="mt-4 leading-7 text-toned">
            {{ t(`product_details_${feature.slug}_limit`) }}
          </p>
        </div>
        <div>
          <h2 class="text-xl font-semibold text-highlighted">
            {{ t('product_learnMore') }}
          </h2>
          <ul class="mt-4 space-y-1">
            <li v-for="slug in feature.docs" :key="slug">
              <NuxtLink
                class="inline-flex items-center gap-2 py-1 font-medium text-primary hover:underline"
                :to="localePath(docPath(stableDocVersion, slug))"
              >
                <UIcon name="i-lucide-book-open" class="size-4 shrink-0" />
                <span>{{ t(slug) }}</span>
              </NuxtLink>
            </li>
          </ul>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { docPath, stableDocVersion } from '#shared/docs';
import type { productFeatures } from '#shared/product';
import ProductHero from './hero.vue';
import ProductMcpFlow from './mcp-flow.vue';
import ProductScreenshot from './screenshot.vue';
defineProps<{ feature: (typeof productFeatures)[number] }>();
const { t } = useI18n();
const localePath = useLocalePath();
</script>
