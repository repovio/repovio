<template>
  <UCard data-guide="mcp-tokens" :ui="{ body: 'space-y-4' }">
    <template #header>
      <div class="flex items-start justify-between gap-4">
        <div>
          <h2 class="font-semibold">
            {{ $t('mcp.title') }}
          </h2>
          <p class="text-sm text-muted">
            {{ $t('mcp.description') }}
          </p>
        </div>
        <div class="flex shrink-0 items-center gap-2">
          <CommonDocsLink area="mcpTokens" />
          <UButton
            data-guide="mcp-token-create"
            icon="i-lucide-plus"
            :label="$t('mcp.create')"
            @click="createDialogOpen = true"
          />
        </div>
      </div>
    </template>

    <p v-if="loadError" class="text-sm text-muted">
      {{ $t('pageErrors.unavailable') }}
    </p>
    <div v-else-if="loading" class="space-y-3">
      <USkeleton v-for="index in 2" :key="index" class="h-16 w-full" />
    </div>
    <p v-else-if="tokens.length === 0" class="text-sm text-muted">
      {{ $t('mcp.empty') }}
    </p>
    <ul v-else class="divide-y divide-default" :aria-label="$t('mcp.title')">
      <li v-for="token in tokens" :key="token.id" class="flex flex-wrap items-center justify-between gap-4 py-3">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <span class="font-medium">{{ token.name }}</span>
            <UBadge variant="subtle" :color="statusColor(token.status)">
              {{ $t(`mcp.status.${token.status}`) }}
            </UBadge>
          </div>
          <!-- eslint-disable-next-line vue/singleline-html-element-content-newline -- Preserve inline text spacing. -->
          <p class="mt-1 font-mono text-xs text-muted">{{ token.tokenPrefix }}…</p>
          <p class="mt-1 text-xs text-muted">
            {{ $t('mcp.createdAt', { date: formatTimestamp(token.createdAt) }) }} ·
            {{
              token.lastUsedAt ? $t('mcp.lastUsedAt', { date: formatTimestamp(token.lastUsedAt) }) : $t('mcp.neverUsed')
            }}
            ·
            {{
              token.expiresAt ? $t('mcp.expiresAt', { date: formatTimestamp(token.expiresAt) }) : $t('mcp.neverExpires')
            }}
          </p>
        </div>
        <UButton
          color="error"
          icon="i-lucide-ban"
          size="sm"
          variant="soft"
          :disabled="token.status === 'REVOKED'"
          :label="$t('mcp.revoke')"
          :loading="revokingId === token.id"
          @click="revoke(token)"
        />
      </li>
    </ul>
  </UCard>

  <UModal
    v-model:open="createDialogOpen"
    :description="$t('mcp.createDescription')"
    :dismissible="!creating"
    :title="$t('mcp.createTitle')"
  >
    <template #body>
      <UAlert
        v-if="createError"
        class="mb-4"
        color="error"
        icon="i-lucide-circle-alert"
        variant="subtle"
        :title="$t('mcp.createError')"
      />
      <UAlert
        v-if="createdToken"
        class="mb-4"
        color="warning"
        icon="i-lucide-key-round"
        variant="subtle"
        :description="$t('mcp.secretDescription')"
        :title="$t('mcp.secretTitle')"
      />
      <div v-if="createdToken" class="space-y-4">
        <UFormField :label="$t('mcp.token')">
          <UInput class="w-full font-mono" readonly :model-value="createdToken">
            <template #trailing>
              <UButton
                color="neutral"
                size="xs"
                variant="ghost"
                :aria-label="$t('mcp.copy')"
                :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
                @click="copyToken"
              />
            </template>
          </UInput>
        </UFormField>
        <div class="flex justify-end">
          <UButton color="neutral" variant="soft" :label="$t('mcp.done')" @click="closeCreateDialog" />
        </div>
      </div>
      <UForm
        v-else
        class="space-y-4"
        :schema="localizeFormSchema(mcpTokenFormSchema, $t('forms.invalidValue'))"
        :state="form"
        @submit="createToken"
      >
        <UFormField name="name" :label="$t('mcp.name')" required>
          <UInput v-model="form.name" class="w-full" maxlength="100" :placeholder="$t('mcp.namePlaceholder')" />
        </UFormField>
        <UFormField name="expiresAt" :help="$t('mcp.expirationHelp')" :label="$t('mcp.expiration')">
          <UInput v-model="form.expiresAt" class="w-full" type="datetime-local" />
        </UFormField>
        <div class="flex justify-end border-t border-default pt-4">
          <UButton type="submit" :disabled="!form.name.trim()" :label="$t('mcp.create')" :loading="creating" />
        </div>
      </UForm>
    </template>
  </UModal>
</template>

<script setup lang="ts">
import type { FormSubmitEvent } from '@nuxt/ui';
import { ApiCreateMcpAccessTokenSchema, localizeFormSchema } from '@repovio/schemas';
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { z } from 'zod';
import { useDestructiveAction } from '~/composables/app/destructive-action';

import { useRepovioApi } from '~/composables/api/repovio-api';
import { usePageErrors } from '~/composables/app/page-errors';
import { useDateTime } from '~/composables/use-date-time';
import type { McpAccessToken, McpAccessTokenStatus } from '~/types/api/resources';

const { confirmDestructiveAction } = useDestructiveAction();
const { t } = useI18n();
const api = useRepovioApi();
const { formatDateTime } = useDateTime();
const tokens = ref<McpAccessToken[]>([]);
const loading = ref(false);
const loadError = ref(false);
const createDialogOpen = ref(false);
const creating = ref(false);
const createError = ref(false);
const createdToken = ref('');
const copied = ref(false);
const revokingId = ref<string>();
const form = reactive({ expiresAt: '', name: '' });
const mcpTokenFormSchema = computed(
  /** Derives mcp token form schema from the current reactive dependencies. */ () =>
    z.object({ expiresAt: z.string(), name: z.string() }).transform(
      /** Normalizes input using the mcpTokenFormSchema mapping. */ (data, context) => {
        const expiration = data.expiresAt ? new Date(data.expiresAt) : null;
        const parsed = ApiCreateMcpAccessTokenSchema.safeParse({
          expiresAt:
            expiration && Number.isFinite(expiration.getTime()) ? expiration.toISOString() : data.expiresAt || null,
          name: data.name,
        });
        if (!parsed.success) {
          for (const issue of parsed.error.issues) {
            context.addIssue({ code: 'custom', message: t('forms.invalidValue'), path: issue.path });
          }
          return z.NEVER;
        }
        return parsed.data;
      },
    ),
);

watch(
  createDialogOpen,
  /** Synchronizes token management card when the observed state changes. */ (open) => {
    if (!open) return;
    Object.assign(form, { expiresAt: '', name: '' });
    createdToken.value = '';
    createError.value = false;
    copied.value = false;
  },
);

/** Formats timestamp. */
function formatTimestamp(timestamp: string): string {
  return formatDateTime(timestamp);
}

/** Maps the current delivery or token state to its UI color. */
function statusColor(status: McpAccessTokenStatus): 'error' | 'neutral' | 'success' {
  if (status === 'ACTIVE') return 'success';
  if (status === 'REVOKED') return 'error';
  return 'neutral';
}

/** Loads token management card. */
async function load(): Promise<void> {
  loading.value = true;
  loadError.value = false;
  try {
    tokens.value = (await api.mcpTokens.list()).data;
  } catch {
    loadError.value = true;
  } finally {
    loading.value = false;
  }
}

/** Creates token. */
async function createToken(event: FormSubmitEvent<z.output<typeof ApiCreateMcpAccessTokenSchema>>): Promise<void> {
  creating.value = true;
  createError.value = false;
  try {
    const { data } = await api.mcpTokens.create(event.data);
    createdToken.value = data.token;
    await load();
  } catch {
    createError.value = true;
  } finally {
    creating.value = false;
  }
}

/** Copies the newly created token to the clipboard before it is dismissed. */
async function copyToken(): Promise<void> {
  await navigator.clipboard.writeText(createdToken.value);
  copied.value = true;
}

/** Closes create dialog. */
function closeCreateDialog(): void {
  createDialogOpen.value = false;
}

/** Revokes the selected MCP access token and updates the displayed list. */
async function revoke(token: McpAccessToken): Promise<void> {
  await confirmDestructiveAction(
    token.name,
    /** Perform the confirmed action and await its dependent UI updates. */ async () => {
      revokingId.value = token.id;
      try {
        await api.mcpTokens.revoke(token.id);
        await load();
      } finally {
        revokingId.value = undefined;
      }
    },
  );
}

usePageErrors([{ failed: loadError, label: /** Names the part. */ () => t('mcp.title'), retry: load }]);
onMounted(/** Initializes component subscriptions and data after mounting. */ () => void load());
</script>
