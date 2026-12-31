<template>
  <UCard v-if="!forbidden" :ui="{ body: 'space-y-4' }">
    <template #header>
      <div class="flex items-start justify-between gap-3">
        <div>
          <h2 class="font-semibold">
            {{ $t('prompts.title') }}
          </h2>
          <p class="text-sm text-muted">
            {{ $t(repositoryId ? 'prompts.repositoryDescription' : 'prompts.globalDescription') }}
          </p>
        </div>
        <CommonDocsLink area="prompts" />
      </div>
    </template>

    <p v-if="loadError" class="text-sm text-muted">
      {{ $t('pageErrors.unavailable') }}
    </p>
    <div v-else-if="!template" aria-busy="true" class="space-y-4">
      <USkeleton class="h-14 w-full sm:max-w-xs" />
      <USkeleton class="h-72 w-full" />
    </div>
    <form v-else class="space-y-4" @submit.prevent="save">
      <UFormField data-guide="prompt-kind" name="promptKind" :help="sourceText" :label="$t('prompts.kind')">
        <USelect v-model="kind" class="w-full sm:max-w-xs" :disabled="busy !== null" :items="kindOptions" />
      </UFormField>

      <UFormField name="promptBody" :error="problem" :label="$t('prompts.body')">
        <UTextarea
          ref="editor"
          v-model="drafts[kind]"
          dir="auto"
          autoresize
          class="w-full font-mono"
          spellcheck="false"
          :disabled="busy !== null"
          :maxlength="20_000"
          :maxrows="24"
          :rows="10"
        />
      </UFormField>

      <div class="space-y-2" data-guide="prompt-placeholders">
        <p class="text-sm font-medium">
          {{ $t('prompts.insert') }}
        </p>
        <div class="flex flex-wrap gap-2">
          <UButton
            v-for="name in template.placeholders"
            :key="name"
            class="font-mono"
            color="neutral"
            size="sm"
            variant="soft"
            :disabled="busy !== null"
            :label="formatPlaceholder(name)"
            @click="insert(name)"
          />
        </div>
      </div>

      <UAlert
        v-if="actionError"
        color="error"
        icon="i-lucide-circle-alert"
        variant="subtle"
        :title="$t(`prompts.${actionError}`)"
      />

      <div class="flex flex-wrap justify-end gap-2 border-t border-default pt-4">
        <UButton
          v-if="isChanged"
          class="mr-auto"
          color="neutral"
          icon="i-lucide-rotate-ccw"
          variant="ghost"
          :disabled="busy !== null"
          :label="$t('prompts.reset')"
          @click="reset"
        />
        <UButton
          color="neutral"
          icon="i-lucide-eye"
          variant="soft"
          :disabled="busy !== null || !!problem"
          :label="$t('prompts.preview')"
          :loading="busy === 'preview'"
          @click="showPreview"
        />
        <UButton
          type="submit"
          :disabled="busy !== null || !!problem || drafts[kind] === template.body"
          :label="$t('prompts.save')"
          :loading="busy === 'save'"
        />
      </div>

      <section v-if="preview" class="space-y-2" :aria-label="$t('prompts.previewTitle')">
        <h3 class="text-sm font-medium">
          {{ $t('prompts.previewTitle') }}
        </h3>
        <pre class="rounded-md bg-elevated p-4 font-mono text-sm wrap-anywhere whitespace-pre-wrap">{{ preview }}</pre>
      </section>
    </form>
  </UCard>
</template>

<script setup lang="ts">
import axios from 'axios';

import { useRepovioApi } from '~/composables/api/repovio-api';
import { usePageErrors } from '~/composables/app/page-errors';
import { useDestructiveAction } from '~/composables/app/destructive-action';
import { useDateTime } from '~/composables/use-date-time';
import { useUnsavedChangesGuard } from '~/composables/use-unsaved-changes-guard';
import { type PromptTemplate, type PromptKind, promptKinds } from '~/types/api/resources';
import { findPlaceholderProblems, formatPlaceholder } from '~/util/prompt-placeholders';

const props = defineProps<{
  /** Repository with its own prompts. Without it, the card changes the prompts for all repositories. */
  repositoryId?: string;
}>();

const { t } = useI18n();
const api = useRepovioApi();
const toast = useToast();
const { confirmDestructiveAction } = useDestructiveAction();
const { formatDateTime } = useDateTime();
const templates = ref<PromptTemplate[]>([]);
const drafts = reactive<Record<PromptKind, string>>({ IMPLEMENT: '', PLAN: '', REQUEST_CHANGES: '' });
const { reset: resetDirtyState } = useUnsavedChangesGuard(drafts);
const editor = useTemplateRef<{ textareaRef: HTMLTextAreaElement | null }>('editor');
const kind = ref<PromptKind>('PLAN');
const busy = ref<'preview' | 'save' | null>(null);
const preview = ref('');
const loading = ref(false);
const loadError = ref(false);
// Whether a manager also manages this repository is known only to the API.
const forbidden = ref(false);
const actionError = ref<'previewError' | 'saveError' | null>(null);

const template = computed(
  /** Derives the current value. */ () =>
    templates.value.find(/** Finds the matching entry. */ (item) => item.kind === kind.value),
);
const isChanged = computed(
  /** Derives the current value. */ () => template.value?.source === (props.repositoryId ? 'REPOSITORY' : 'GLOBAL'),
);
const kindOptions = computed(
  /** Derives the current value. */ () =>
    promptKinds.map(/** Projects each entry. */ (value) => ({ label: t(`prompts.kinds.${value}`), value })),
);
const sourceText = computed(
  /** Derives the current value. */ () => {
    if (!template.value) return undefined;
    const { source, updatedAt, updatedByUsername } = template.value;
    const text = t(`prompts.sources.${source}`);
    if (!updatedAt || !updatedByUsername) return text;
    return `${text} · ${t('prompts.updated', { date: formatDateTime(updatedAt), user: updatedByUsername })}`;
  },
);
const problem = computed(
  /** Derives the current value. */ () => {
    if (!template.value) return undefined;
    const { placeholders, requiredPlaceholders } = template.value;
    const { missing, unknown } = findPlaceholderProblems(drafts[kind.value], placeholders, requiredPlaceholders);
    /** Write the placeholders as a list. */
    const names = (list: string[]) => list.map(formatPlaceholder).join(', ');
    if (unknown.length > 0) return t('prompts.unknown', { names: names(unknown) });
    return missing.length > 0 ? t('prompts.missing', { names: names(missing) }) : undefined;
  },
);

/** Load all prompts. Texts that the user is changing stay in the editor. */
async function load(): Promise<void> {
  loading.value = true;
  try {
    const { data } = await api.prompts.list(props.repositoryId);
    for (const { body, kind: loadedKind } of data) {
      const previous = templates.value.find(/** Finds the matching entry. */ (item) => item.kind === loadedKind);
      if (!previous || drafts[loadedKind] === previous.body) drafts[loadedKind] = body;
    }
    templates.value = data;
    loadError.value = false;
    if (data.every(/** Checks one entry. */ (item) => drafts[item.kind] === item.body)) resetDirtyState();
  } catch (error) {
    forbidden.value = axios.isAxiosError(error) && error.response?.status === 403;
    loadError.value = !forbidden.value;
  } finally {
    loading.value = false;
  }
}

/** Insert a placeholder at the cursor. */
async function insert(name: string): Promise<void> {
  const element = editor.value?.textareaRef;
  const text = drafts[kind.value];
  const start = element?.selectionStart ?? text.length;
  const placeholder = formatPlaceholder(name);
  drafts[kind.value] = text.slice(0, start) + placeholder + text.slice(element?.selectionEnd ?? start);
  await nextTick();
  element?.focus();
  element?.setSelectionRange(start + placeholder.length, start + placeholder.length);
}

/** Show the text with the values of an example issue. */
async function showPreview(): Promise<void> {
  busy.value = 'preview';
  actionError.value = null;
  try {
    preview.value = (await api.prompts.preview(kind.value, drafts[kind.value])).data.prompt;
  } catch {
    actionError.value = 'previewError';
  } finally {
    busy.value = null;
  }
}

/** Replace the draft of a changed prompt with the stored text. */
async function reload(changedKind: PromptKind): Promise<void> {
  templates.value = templates.value.filter(/** Keeps matching entries. */ (item) => item.kind !== changedKind);
  await load();
  toast.add({ color: 'success', title: t('prompts.saved') });
}

/** Save the changed text. */
async function save(): Promise<void> {
  if (problem.value || busy.value) return;
  busy.value = 'save';
  actionError.value = null;
  try {
    await api.prompts.update(kind.value, drafts[kind.value], props.repositoryId);
    await reload(kind.value);
  } catch {
    actionError.value = 'saveError';
  } finally {
    busy.value = null;
  }
}

/** Remove the changed text after a confirmation. */
async function reset(): Promise<void> {
  const { kind: resetKind } = template.value!;
  await confirmDestructiveAction(
    t(`prompts.kinds.${resetKind}`),
    /** Provides the callback of confirmDestructiveAction. */ async () => {
      await api.prompts.reset(resetKind, props.repositoryId);
      await reload(resetKind);
    },
    {
      confirmLabel: t('prompts.reset'),
      description: t('prompts.resetDescription'),
      errorMessage: /** Explains that the text is unchanged. */ () => t('prompts.saveError'),
      title: t('prompts.resetTitle'),
    },
  );
}

watch(
  [kind, /** Provides the callback. */ () => drafts[kind.value]],
  /** Reacts to a change. */ () => {
    preview.value = '';
    actionError.value = null;
  },
);
usePageErrors([{ failed: loadError, label: /** Names the part. */ () => t('prompts.title'), retry: load }]);
onMounted(/** Starts the browser-side behavior. */ () => void load());
</script>
