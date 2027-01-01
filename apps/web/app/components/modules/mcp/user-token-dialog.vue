<template>
  <UModal
    v-model:open="open"
    :description="$t('mcp.adminDescription', { username: user ? getUserIdentityLabel(user) : '' })"
    :title="$t('mcp.adminTitle')"
  >
    <template #body>
      <UAlert
        v-if="loadError"
        color="error"
        icon="i-lucide-circle-alert"
        variant="subtle"
        :title="$t('mcp.loadError')"
      />
      <div v-else-if="loading" class="space-y-3">
        <USkeleton v-for="index in 2" :key="index" class="h-14 w-full" />
      </div>
      <p v-else-if="tokens.length === 0" class="text-sm text-muted">
        {{ $t('mcp.empty') }}
      </p>
      <ul v-else class="divide-y divide-default">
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
                token.lastUsedAt
                  ? $t('mcp.lastUsedAt', { date: formatTimestamp(token.lastUsedAt) })
                  : $t('mcp.neverUsed')
              }}
              ·
              {{
                token.expiresAt
                  ? $t('mcp.expiresAt', { date: formatTimestamp(token.expiresAt) })
                  : $t('mcp.neverExpires')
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
    </template>
    <template #footer>
      <CommonDocsLink area="mcpAdministration" />
    </template>
  </UModal>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { useDestructiveAction } from '~/composables/app/destructive-action';
import { getUserIdentityLabel } from '~/utils/user-identity';

import { defineModel, defineProps } from 'vue';
import { useRepovioApi } from '~/composables/api/repovio-api';
import { useDateTime } from '~/composables/use-date-time';
import type { McpAccessToken, McpAccessTokenStatus, User } from '~/types/api/resources';

const { confirmDestructiveAction } = useDestructiveAction();
const open = defineModel<boolean>('open', { required: true });
const props = defineProps<{ user: User | null }>();
const api = useRepovioApi();
const { formatDateTime } = useDateTime();
const tokens = ref<McpAccessToken[]>([]);
const loading = ref(false);
const loadError = ref(false);
const revokingId = ref<string>();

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

watch(
  open,
  /** Synchronizes user token dialog when the observed state changes. */ (isOpen) => {
    if (isOpen) void load();
  },
);

/** Loads user token dialog. */
async function load(): Promise<void> {
  if (!props.user) return;
  loading.value = true;
  loadError.value = false;
  try {
    tokens.value = (await api.mcpTokens.list(props.user.id)).data;
  } catch {
    loadError.value = true;
  } finally {
    loading.value = false;
  }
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
</script>
