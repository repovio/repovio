<template>
  <UCard data-guide="api-tokens" :ui="{ body: 'space-y-4' }">
    <template #header>
      <div class="flex flex-col items-start justify-between gap-4 sm:flex-row">
        <div>
          <h2 class="font-semibold">
            {{ $t('apiTokens.title') }}
          </h2>
          <p class="text-sm text-muted">
            {{ $t('apiTokens.description') }}
          </p>
        </div>
        <div class="flex shrink-0 items-center gap-2">
          <CommonDocsLink area="apiTokens" />
          <UButton
            class="shrink-0"
            data-guide="api-token-create"
            icon="i-lucide-plus"
            :label="$t('apiTokens.create')"
            @click="dialogOpen = true"
          />
        </div>
      </div>
    </template>

    <p v-if="loadError" class="text-sm text-muted">
      {{ $t('pageErrors.unavailable') }}
    </p>
    <div v-else-if="loading && tokens.length === 0" class="space-y-3">
      <USkeleton v-for="index in 2" :key="index" class="h-16 w-full" />
    </div>
    <template v-else>
      <p v-if="ownTokens.length === 0" class="text-sm text-muted">
        {{ $t('apiTokens.empty') }}
      </p>
      <ModulesApiTokensTokenList
        v-else
        :aria-label="$t('apiTokens.title')"
        :revoking-id="revokingId"
        :tokens="ownTokens"
        @revoke="revoke"
      />
      <section v-if="otherTokens.length > 0" class="border-t border-default pt-4" aria-labelledby="other-api-tokens">
        <h3 id="other-api-tokens" class="text-sm font-semibold">
          {{ $t('apiTokens.othersTitle') }}
        </h3>
        <ModulesApiTokensTokenList
          show-owner
          :aria-label="$t('apiTokens.othersTitle')"
          :revoking-id="revokingId"
          :tokens="otherTokens"
          @revoke="revoke"
        />
      </section>
    </template>
  </UCard>

  <ModulesApiTokensCreateDialog v-model:open="dialogOpen" @created="load" />
</template>

<script setup lang="ts">
import { useRepovioApi } from '~/composables/api/repovio-api';
import { usePageErrors } from '~/composables/app/page-errors';
import { useDestructiveAction } from '~/composables/app/destructive-action';
import { useAuthStore } from '~/store/auth';
import type { ApiToken } from '~/types/api/resources';

const { t } = useI18n();
const api = useRepovioApi();
const auth = useAuthStore();
const { confirmDestructiveAction } = useDestructiveAction();
const tokens = ref<ApiToken[]>([]);
const loading = ref(true);
const loadError = ref(false);
const revokingId = ref<string>();
const dialogOpen = ref(false);
const ownTokens = computed(
  /** Selects the tokens of the signed-in user. */ () =>
    tokens.value.filter(/** Compares the owner. */ ({ userId }) => userId === auth.user?.id),
);
const otherTokens = computed(
  /** Selects the tokens that an administrator sees of other users. */ () =>
    tokens.value.filter(/** Compares the owner. */ ({ userId }) => userId !== auth.user?.id),
);

/** Loads own tokens and, for administrators, the tokens of all users. */
async function load(): Promise<void> {
  loading.value = true;
  try {
    tokens.value = (await api.apiTokens.list()).data;
    loadError.value = false;
  } catch {
    loadError.value = true;
  } finally {
    loading.value = false;
  }
}

/** Revokes a token after a confirmation and reloads the list. */
async function revoke(token: ApiToken): Promise<void> {
  await confirmDestructiveAction(
    token.name,
    /** Performs the confirmed revocation and waits for the current list. */ async () => {
      revokingId.value = token.id;
      try {
        await api.apiTokens.revoke(token.id);
        await load();
      } finally {
        revokingId.value = undefined;
      }
    },
    { description: t('apiTokens.revokeDescription', { name: token.name }) },
  );
}

usePageErrors([{ failed: loadError, label: /** Names the part. */ () => t('apiTokens.title'), retry: load }]);
onMounted(/** Loads the tokens after mounting. */ () => void load());
</script>
