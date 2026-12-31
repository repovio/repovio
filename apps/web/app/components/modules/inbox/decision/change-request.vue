<template>
  <UModal
    v-model:open="open"
    :description="$t('inbox.changeRequest.description')"
    :title="$t('inbox.actions.REQUEST_CHANGES')"
  >
    <template #body>
      <form id="change-request" class="space-y-4" @submit.prevent="submit">
        <UFormField name="changeRequest" :label="$t('inbox.changeRequest.label')" required>
          <UTextarea
            v-model="comment"
            autofocus
            autoresize
            class="w-full"
            :disabled="saving"
            :maxlength="10_000"
            :maxrows="16"
            :rows="6"
          />
        </UFormField>
      </form>
    </template>
    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton
          class="min-h-11"
          color="neutral"
          size="lg"
          variant="outline"
          :disabled="saving"
          :label="$t('destructiveAction.cancel')"
          @click="open = false"
        />
        <UButton
          class="min-h-11"
          form="change-request"
          size="lg"
          type="submit"
          :disabled="!comment.trim()"
          :label="$t('inbox.changeRequest.submit')"
          :loading="saving"
        />
      </div>
    </template>
  </UModal>
</template>

<script setup lang="ts">
defineProps<{ saving: boolean }>();
const emit = defineEmits<{ submit: [comment: string] }>();
const open = defineModel<boolean>('open', { required: true });
/** The text survives closing the dialog, for example after the content changed. */
const comment = defineModel<string>('comment', { required: true });

/** Send the comment without surrounding spaces. */
function submit(): void {
  if (comment.value.trim()) emit('submit', comment.value.trim());
}
</script>
