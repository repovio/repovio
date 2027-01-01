<template>
  <ul class="grid grid-cols-2 gap-3 sm:grid-cols-3">
    <li v-for="setup in providerSetups" :key="setup">
      <UButton
        class="h-full min-h-28 flex-col justify-center gap-3 p-4 text-center"
        color="neutral"
        size="lg"
        variant="outline"
        block
        :icon="getIcon(setup)"
        :label="getLabel(setup)"
        :ui="{ label: 'whitespace-normal', leadingIcon: 'size-9' }"
        @click="emit('select', setup)"
      />
    </li>
  </ul>
</template>

<script setup lang="ts">
import { providerSetups, type ProviderSetup, useProviderSetup } from '~/composables/enums/provider-setup';

const emit = defineEmits<{
  /** Reports how the user wants to add the account. */
  select: [setup: ProviderSetup];
}>();
const { getIcon, getLabel } = useProviderSetup();
</script>
