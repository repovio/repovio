<template>
  <section class="page-width pb-20 sm:pb-28">
    <ProductScreenshot name="dashboard" eager :alt="t('screenshotAlt')" />
    <div class="mt-12 grid gap-x-12 gap-y-4 lg:grid-cols-2">
      <h2 class="section-title">
        <NuxtLink class="hover:text-primary" :to="localePath('/features/dashboard')">
          {{ t('previewTitle') }}
        </NuxtLink>
      </h2>
      <p class="max-w-xl leading-7 text-toned">
        {{ t('previewDescription') }}
      </p>
    </div>
  </section>
</template>

<script setup lang="ts">
import ProductScreenshot from '~/components/modules/product/screenshot.vue';
const { t } = useI18n();
const localePath = useLocalePath();
</script>
