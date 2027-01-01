<template>
  <LayoutPage
    full-width
    :breadcrumbs="[
      { icon: 'i-lucide-layout-dashboard', label: $t('layout.dashboard'), to: '/' },
      { icon: 'i-lucide-settings', label: $t('layout.settings') },
    ]"
    :description="$t('settings.description')"
    :title="$t('settings.title')"
  >
    <template #actions>
      <UButton
        color="neutral"
        icon="i-tabler-help-circle"
        variant="soft"
        :label="$t('guides.help.title')"
        @click="showHelp"
      />
    </template>
    <template #navigation>
      <UNavigationMenu
        highlight
        class="-mx-1 min-w-0 flex-1"
        data-guide="settings-tabs"
        :items="navigation"
        :ui="{ list: 'flex-wrap', link: 'whitespace-normal', linkLabel: 'whitespace-normal' }"
      />
    </template>

    <div class="mx-auto w-full max-w-3xl" data-settings-page>
      <NuxtPage />
    </div>
  </LayoutPage>
</template>

<script setup lang="ts">
import type { NavigationMenuItem } from '#ui/types';
import { computed } from 'vue';

import { useGuideHelp } from '~/composables/app/guide-help';
import { useAuthStore } from '~/store/auth';
import { canOpenPage } from '~/util/access';

definePageMeta({ fullWidth: true });

const { t } = useI18n();
const auth = useAuthStore();
const { show: showHelp } = useGuideHelp();
const tabs = computed(
  /** Lists all areas in the current language. */ () => [
    {
      exact: true,
      icon: 'i-lucide-user-round',
      label: t('settings.tabs.general'),
      to: '/admin/settings',
    },
    {
      icon: 'i-lucide-key-round',
      label: t('settings.tabs.mcp'),
      to: '/admin/settings/mcp',
    },
    {
      icon: 'i-lucide-braces',
      label: t('settings.tabs.apiTokens'),
      to: '/admin/settings/api-tokens',
    },
    {
      icon: 'i-lucide-server',
      label: t('settings.tabs.runners'),
      to: '/admin/settings/runners',
    },
    {
      icon: 'i-lucide-message-square-code',
      label: t('settings.tabs.prompts'),
      to: '/admin/settings/prompts',
    },
    {
      icon: 'i-lucide-shield-check',
      label: t('settings.tabs.authentication'),
      to: '/admin/settings/authentication',
    },
    {
      icon: 'i-lucide-settings-2',
      label: t('settings.tabs.system'),
      to: '/admin/settings/system',
    },
  ],
);
const navigation = computed<NavigationMenuItem[][]>(
  /** Keeps the areas that the current user can open. */ () => [
    tabs.value.filter(/** Checks the page of one area. */ ({ to }) => canOpenPage(auth.user?.role, to)),
  ],
);

useHead({ title: computed(/** Derives title from the current reactive dependencies. */ () => t('settings.title')) });
</script>
