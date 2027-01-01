<template>
  <UModal
    v-model:open="open"
    :close="{ disabled: busy }"
    :content="createDialogTarget('provider-dialog')"
    :description="description"
    :dismissible="!busy"
    :title="$t('providers.addDialogTitle')"
    :ui="{ header: 'shrink-0' }"
  >
    <template #body>
      <ModulesProvidersSetupChooser v-if="!setup" @select="setup = $event" />
      <div v-else class="space-y-6">
        <div class="flex items-center gap-3">
          <UButton
            color="neutral"
            icon="i-lucide-arrow-left"
            size="sm"
            variant="soft"
            :disabled="busy"
            :label="$t('providers.back')"
            :ui="{ leadingIcon: 'rtl:rotate-180' }"
            @click="setup = undefined"
          />
          <h3 class="flex min-w-0 items-center gap-2 font-semibold">
            <UIcon v-if="setupIcon" class="size-5 shrink-0" :name="setupIcon" />
            {{ getLabel(setup) }}
          </h3>
        </div>
        <ModulesProvidersGithubAppSetup
          v-if="setup === 'GITHUB_APP'"
          v-model:busy="busy"
          :refresh-accounts="refreshAccounts"
        />
        <ModulesProvidersAccountForm
          v-else
          v-model:busy="busy"
          :oauth-only="setup === 'GITLAB_OAUTH_APP'"
          :provider-type="getSetupProviderType(setup)"
          @created="finish"
        />
      </div>
    </template>
  </UModal>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';

import { getSetupProviderType, type ProviderSetup, useProviderSetup } from '~/composables/enums/provider-setup';
import { createDialogTarget } from '~/util/guide-targets';

const open = defineModel<boolean>('open', { required: true });
const props = defineProps<{
  /** Loads the accounts of the page again after a new connection. */
  refreshAccounts?: () => Promise<void>;
}>();

const { t } = useI18n();
const { getIcon, getLabel } = useProviderSetup();
const setup = ref<ProviderSetup>();
const busy = ref(false);
const setupIcon = computed(/** Finds the logo of the chosen setup. */ () => setup.value && getIcon(setup.value));
const description = computed(
  /** Explains the current step. */ () => {
    if (!setup.value) return t('providers.chooseDescription');
    if (setup.value === 'GITHUB_APP') return t('githubApp.description');
    return t(setup.value === 'GITLAB_OAUTH_APP' ? 'providers.oauthDescription' : 'providers.connectDescription');
  },
);

watch(
  open,
  /** Starts every visit with the choice of a setup. */ (isOpen) => {
    if (!isOpen) return;
    setup.value = undefined;
    busy.value = false;
  },
);

/** Close the dialog and show the new account. */
async function finish(): Promise<void> {
  open.value = false;
  await props.refreshAccounts?.();
}
</script>
