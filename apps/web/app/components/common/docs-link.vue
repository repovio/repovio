<template>
  <UTooltip v-if="address" :disabled="nativeTitle" :text="label">
    <UButton
      class="shrink-0"
      color="neutral"
      icon="i-tabler-book-2"
      rel="noopener"
      target="_blank"
      variant="ghost"
      :aria-label="label"
      :title="nativeTitle ? label : undefined"
      :to="address"
    />
  </UTooltip>
</template>

<script setup lang="ts">
import { computed } from 'vue';

import { useBranding } from '~/composables/app/branding';
import { type DocsArea, docsUrl } from '~/util/docs-links';

const props = defineProps<{
  /** Area whose section in the handbook opens in a new tab. */
  area: Exclude<DocsArea, 'databaseUpdate'>;
  /** Uses the title of the browser in popovers, where an open tooltip would take the first Escape. */
  nativeTitle?: boolean;
}>();

const { locale, t } = useI18n();
const branding = useBranding();
const address = computed(
  /** Finds the section in the language of the user. */ () =>
    docsUrl(props.area, branding.value.brandDocsUrl, locale.value),
);
const label = computed(
  /** Names the area for screen readers. */ () => t('docs.open', { area: t(`docs.areas.${props.area}`) }),
);
</script>
