<template>
  <section
    class="page-width grid items-end gap-x-12 gap-y-10 pt-14 sm:pt-20 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]"
  >
    <div class="lg:pb-16">
      <h1 class="hero-title">
        <span>{{ t('heroA') }}</span>
        <br />
        <span>{{ t('heroB') }}</span>
      </h1>
      <p class="mt-6 max-w-xl text-lg leading-8 text-toned">
        {{ t('heroDescription') }}
      </p>
      <div class="mt-8 flex flex-wrap gap-3">
        <UButton size="xl" :to="localePath(docPath(stableDocVersion, 'installation'))">
          {{ t('getStarted') }}
        </UButton>
        <UButton size="xl" color="neutral" variant="outline" :to="localePath(docPath(stableDocVersion))">
          {{ t('docs') }}
        </UButton>
      </div>
      <p class="mt-6 max-w-xl text-sm leading-6 text-muted">
        <span class="font-semibold text-highlighted">{{ t('badge') }}</span>
        <br />
        <span>{{ t('heroNote') }}</span>
      </p>
    </div>
    <BranchGraph class="mx-auto w-full max-w-md lg:max-w-none" />
  </section>
</template>

<script setup lang="ts">
import { docPath, stableDocVersion } from '#shared/docs';
import BranchGraph from './branch-graph.vue';
const { t } = useI18n();
const localePath = useLocalePath();
</script>
