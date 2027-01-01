<template>
  <UCard>
    <UCollapsible v-model:open="open" :disabled="!collapsible">
      <h3 class="font-semibold">
        <UButton
          v-if="collapsible"
          class="-mx-2 min-h-11 px-2 font-semibold"
          color="neutral"
          variant="ghost"
          :label="$t('workItems.description')"
          :trailing-icon="open ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'"
        />
        <template v-else>
          {{ $t('workItems.description') }}
        </template>
      </h3>
      <template #content>
        <div class="pt-4">
          <CommonSafeMarkdown v-if="body" :source="body" />
          <p v-else class="text-sm text-muted">
            {{ $t('workItems.noDescription') }}
          </p>
        </div>
      </template>
    </UCollapsible>
  </UCard>
</template>

<script setup lang="ts">
const props = defineProps<{
  body: string | null | undefined;
  /** Starts closed, because a plan is more important. */
  collapsible: boolean;
}>();
const open = ref(!props.collapsible);

watch(
  /** Reacts to a change. */ () => props.collapsible,
  /** Reacts to a change. */ (collapsible) => (open.value = !collapsible),
);
</script>
