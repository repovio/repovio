<template>
  <div class="overflow-hidden rounded-lg border border-accented bg-muted">
    <div class="flex items-center justify-between border-b border-default py-1.5 ps-5 pe-2">
      <span class="text-xs text-muted">{{ label || t('terminal') }}</span>
      <UButton
        color="neutral"
        variant="ghost"
        size="xs"
        :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
        :aria-label="t(copied ? 'copied' : 'copy')"
        @click="copy(code)"
      />
    </div>
    <CodeBlock class="p-5 font-mono text-sm leading-7" :code="code" :language="language" />
  </div>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ code: string; label?: string; language?: string }>(), {
  language: 'bash',
  label: undefined,
});
const { t } = useI18n();
const copied = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;
/** Define copy behavior. */
async function copy(code: string) {
  try {
    await navigator.clipboard.writeText(code);
    copied.value = true;
    clearTimeout(timer);
    timer = setTimeout(/** Return `(copied.value = false)` when invoked. */ () => (copied.value = false), 1800);
  } catch {
    useToast().add({ title: t('copyFailed'), color: 'error' });
  }
}
onBeforeUnmount(/** Return `clearTimeout(timer)` when invoked. */ () => clearTimeout(timer));
</script>
