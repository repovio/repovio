<template>
  <div class="space-y-4">
    <UAlert
      v-if="oauthUnavailable"
      color="warning"
      icon="i-lucide-triangle-alert"
      role="alert"
      variant="subtle"
      :title="$t('providers.oauthUnavailable')"
    />
    <UAlert
      v-else-if="connectionError"
      color="error"
      icon="i-lucide-circle-alert"
      variant="subtle"
      :title="$t(usePat ? 'providers.credentialsError' : 'providers.oauthError')"
    />
    <UForm
      class="space-y-6"
      :schema="localizeFormSchema(providerFormSchema, $t('forms.invalidValue'))"
      :state="form"
      @submit="addProvider"
    >
      <UFormField name="displayName" :label="$t('providers.name')">
        <UInput v-model="form.displayName" class="w-full" :placeholder="$t('providers.namePlaceholder')" />
      </UFormField>

      <div class="grid gap-4" :class="{ 'sm:grid-cols-2': !oauthOnly }">
        <UFormField v-if="oauthAvailable && !oauthOnly" :label="$t('providers.authentication')">
          <USelect v-model="authenticationMethod" class="w-full" :items="authenticationOptions" />
        </UFormField>
        <UFormField v-if="usePat" name="accessToken" :label="$t('providers.accessToken')">
          <UInput
            v-model="form.accessToken"
            autocomplete="off"
            class="w-full"
            type="password"
            :placeholder="$t('providers.accessTokenPlaceholder')"
          />
        </UFormField>
        <UFormField name="baseUrl" :label="$t('providers.baseUrl')" :required="requiresBaseUrl">
          <UInput
            v-model="form.baseUrl"
            autocomplete="url"
            class="w-full"
            inputmode="url"
            type="url"
            :placeholder="$t('providers.baseUrlPlaceholder')"
          />
        </UFormField>
      </div>

      <div class="flex items-center justify-between gap-2 border-t border-default pt-4">
        <CommonDocsLink area="providerOauth" />
        <UButton
          type="submit"
          :disabled="busy || oauthUnavailable"
          :label="usePat ? $t('providers.addAndVerify') : $t('providers.connect')"
          :loading="busy"
        />
      </div>
    </UForm>
  </div>
</template>

<script setup lang="ts">
import type { FormSubmitEvent } from '@nuxt/ui';
import { ApiCreateProviderAccountSchema, ApiStartProviderOAuthSchema, localizeFormSchema } from '@repovio/schemas';
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { z } from 'zod';

import { useRepovioApi } from '~/composables/api/repovio-api';
import { useUnsavedChangesGuard } from '~/composables/use-unsaved-changes-guard';
import { providerOAuthFormSchema, providerPatFormSchema, type ProviderType } from '~/types/api/resources';

type AuthenticationMethod = 'OAUTH' | 'PAT';

const props = defineProps<{
  /** Offers only the authorization through OAuth. */
  oauthOnly?: boolean;
  providerType: ProviderType;
}>();
const emit = defineEmits<{
  /** Reports an account that was stored with a personal access token. */
  created: [];
}>();
const isBusy = defineModel<boolean>('busy', { default: false });

const { t } = useI18n();
const api = useRepovioApi();
const submitting = ref(false);
const loadingAuthenticationOptions = ref(true);
const connectionError = ref(false);
const optionsError = ref(false);
const oauthProviderTypes = ref<ProviderType[]>([]);
const authenticationMethod = ref<AuthenticationMethod>('PAT');
const form = reactive({ accessToken: '', baseUrl: '', displayName: '', providerType: props.providerType });
const { reset: resetDirtyState } = useUnsavedChangesGuard(form);
const oauthAvailable = computed(
  /** Derives oauth available from the current reactive dependencies. */ () =>
    oauthProviderTypes.value.includes(form.providerType),
);
const usePat = computed(
  /** Derives use pat from the current reactive dependencies. */ () =>
    !props.oauthOnly && (!oauthAvailable.value || authenticationMethod.value === 'PAT'),
);
const oauthUnavailable = computed(
  /** Tells whether the required OAuth client is missing. A failed request shows its own error. */ () =>
    props.oauthOnly && !loadingAuthenticationOptions.value && !optionsError.value && !oauthAvailable.value,
);
const requiresBaseUrl = computed(
  /** Derives requires base url from the current reactive dependencies. */ () => form.providerType === 'GITEA',
);
const providerFormSchema = computed(
  /** Derives provider form schema from the current reactive dependencies. */ () =>
    usePat.value ? providerPatFormSchema : providerOAuthFormSchema,
);
const busy = computed(
  /** Derives busy from the current reactive dependencies. */ () =>
    submitting.value || loadingAuthenticationOptions.value,
);
const authenticationOptions = computed(
  /** Derives authentication options from the current reactive dependencies. */ () => [
    { icon: 'i-tabler-key', label: t('providers.authenticationOAuth'), value: 'OAUTH' },
    { icon: 'i-tabler-password', label: t('providers.authenticationPat'), value: 'PAT' },
  ],
);

watch(busy, /** Reports requests to the dialog. */ (value) => (isBusy.value = value), { immediate: true });
onMounted(
  /** Loads the authentication methods that this installation offers. */ async () => {
    try {
      const { data } = await api.providerAccounts.authenticationOptions();
      oauthProviderTypes.value = data.oauthProviderTypes;
      // GitLab OAuth has its own entry in the dialog, so the entry for GitLab starts with a token.
      if (oauthAvailable.value && props.providerType !== 'GITLAB') authenticationMethod.value = 'OAUTH';
    } catch {
      optionsError.value = true;
      // Other setups continue with a personal access token.
      connectionError.value = props.oauthOnly;
    } finally {
      loadingAuthenticationOptions.value = false;
    }
  },
);

/** Validate and persist a PAT account, or begin the provider-controlled OAuth flow. */
async function addProvider(
  event: FormSubmitEvent<z.output<typeof providerPatFormSchema> | z.output<typeof providerOAuthFormSchema>>,
): Promise<void> {
  submitting.value = true;
  connectionError.value = false;
  try {
    if (usePat.value) {
      await api.providerAccounts.create({
        ...ApiCreateProviderAccountSchema.parse({ ...event.data, baseUrl: event.data.baseUrl?.trim() || undefined }),
      });
      resetDirtyState();
      emit('created');
      return;
    }

    const { data } = await api.providerAccounts.authorize(
      ApiStartProviderOAuthSchema.parse({
        baseUrl: event.data.baseUrl?.trim() || undefined,
        displayName: event.data.displayName,
        providerType: event.data.providerType,
      }),
    );
    resetDirtyState();
    window.location.assign(data.authorizationUrl);
  } catch {
    connectionError.value = true;
  } finally {
    submitting.value = false;
  }
}
</script>
