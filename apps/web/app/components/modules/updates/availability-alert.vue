<template>
  <UAlert
    v-if="repositories.length > 0"
    color="neutral"
    icon="i-lucide-info"
    variant="subtle"
    :title="$t('updateRequests.unavailableTitle')"
  >
    <template #description>
      <ul>
        <li v-for="repository in repositories" :key="repository.repositoryId" class="flex flex-wrap gap-x-2">
          <NuxtLink class="font-medium underline" :to="`/repositories/${repository.repositoryId}`">
            {{ repository.repositoryOwner }}/{{ repository.repositoryName }}
          </NuxtLink>
          <span>{{ $t(`updateRequests.blockers.${repository.blocker}`) }}</span>
        </li>
      </ul>
    </template>
  </UAlert>
</template>

<script setup lang="ts">
import type { UpdateRepositoryStatus } from '~/types/api/resources';

defineProps<{
  /** Managed repositories in which updates cannot be approved, with the reason. */
  repositories: UpdateRepositoryStatus[];
}>();
</script>
