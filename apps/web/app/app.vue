<template>
  <UApp :locale="getUiLocale(locale)">
    <NuxtLayout v-if="router.currentRoute.value.meta.unavailable" name="auth">
      <LayoutUnavailable />
    </NuxtLayout>
    <NuxtLayout v-else>
      <NuxtPage />
    </NuxtLayout>
    <CommonPwaUpdatePrompt />
  </UApp>
</template>

<script setup lang="ts">
import { getAppLocale } from '../shared/locales';
import { getUiLocale } from './utils/locales';

const { locale } = useI18n();
// `useRoute()` only changes after a page was rendered, which does not happen while the message is shown.
const router = useRouter();

useHead(
  /** Keep language and direction reactive through locale changes, including teleported overlays. */
  () => ({
    htmlAttrs: { lang: getAppLocale(locale.value).language, dir: getAppLocale(locale.value).dir },
  }),
);
</script>
