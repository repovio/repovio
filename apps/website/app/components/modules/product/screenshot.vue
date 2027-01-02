<template>
  <figure>
    <div class="overflow-hidden rounded-xl border border-accented bg-muted">
      <img
        v-for="mode in ['light', 'dark']"
        :key="mode"
        width="1440"
        height="1000"
        :class="mode === 'light' ? 'preview-light w-full' : 'preview-dark w-full'"
        :src="`/images/product/${name}-${screenshotLocale}-${mode}.png`"
        :alt="alt"
        :loading="eager ? 'eager' : 'lazy'"
      />
    </div>
    <figcaption class="mt-3 text-sm leading-6 text-muted">
      {{ t('screenshotNote') }}
      <span v-if="locale !== screenshotLocale" class="block" data-testid="screenshot-language-note">
        {{ t('screenshotLanguageNote') }}
      </span>
    </figcaption>
  </figure>
</template>

<script setup lang="ts">
/** `eager` is for screenshots visible without scrolling; the hidden color mode would otherwise load late too. */
defineProps<{ name: string; alt: string; eager?: boolean }>();
const { t, locale } = useI18n();
const screenshotLocale = computed(
  /** Return `(locale.value === 'de' ? 'de' : 'en')` when invoked. */ () => (locale.value === 'de' ? 'de' : 'en'),
);
</script>
