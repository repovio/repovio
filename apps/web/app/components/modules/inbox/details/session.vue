<template>
  <UCard>
    <template #header>
      <h3 class="font-semibold">
        {{ $t('inbox.session.title') }}
      </h3>
      <p class="text-sm text-muted">
        {{ $t('inbox.session.description') }}
      </p>
    </template>
    <dl class="space-y-2 text-sm">
      <div class="flex flex-wrap gap-x-2">
        <dt class="text-muted">
          {{ $t('codingAgent.agent') }}
        </dt>
        <dd>
          {{ $t(`codingAgent.agents.${session.agent}`) }}
        </dd>
      </div>
      <div class="flex flex-wrap items-center gap-x-2">
        <dt class="text-muted">
          {{ $t('inbox.session.chat') }}
        </dt>
        <dd class="flex min-w-0 items-center gap-1">
          <code class="wrap-anywhere">
            {{ session.id }}
          </code>
          <UButton
            class="min-h-11 min-w-11 justify-center"
            color="neutral"
            variant="ghost"
            :aria-label="$t('inbox.session.copy')"
            :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
            @click="copy(session.id)"
          />
        </dd>
      </div>
      <div class="flex flex-wrap gap-x-2">
        <dt class="text-muted">
          {{ $t('inbox.session.lastUsed') }}
        </dt>
        <dd>
          <ModulesInboxRelativeTime :value="session.lastUsedAt" />
        </dd>
      </div>
      <div v-if="branchName" class="flex flex-wrap gap-x-2">
        <dt class="text-muted">
          {{ $t('inbox.session.branch') }}
        </dt>
        <dd>
          <code class="wrap-anywhere">
            {{ branchName }}
          </code>
        </dd>
      </div>
    </dl>
  </UCard>
</template>

<script setup lang="ts">
import { useClipboard } from '@vueuse/core';

import type { AgentSession } from '~/types/api/resources';

defineProps<{ branchName: string | null; session: AgentSession }>();
const { copied, copy } = useClipboard();
</script>
