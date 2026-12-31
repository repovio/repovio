<template>
  <UModal
    v-model:open="open"
    :description="$t(runner ? 'apiTokens.createRunnerDescription' : 'apiTokens.createDescription')"
    :dismissible="!creating && !createdToken"
    :title="runner ? $t('apiTokens.createRunnerTitle', { name: runner.name }) : $t('apiTokens.createTitle')"
  >
    <template #body>
      <div v-if="createdToken" class="space-y-4">
        <UAlert
          color="warning"
          icon="i-lucide-key-round"
          variant="subtle"
          :description="$t('apiTokens.secretDescription')"
          :title="$t('apiTokens.secretTitle')"
        />
        <UFormField :label="$t('apiTokens.token')">
          <UInput class="w-full font-mono" dir="ltr" readonly :model-value="createdToken">
            <template #trailing>
              <UButton
                color="neutral"
                size="xs"
                variant="ghost"
                :aria-label="$t('apiTokens.copy')"
                :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
                @click="copyToken"
              />
            </template>
          </UInput>
        </UFormField>
        <div class="flex justify-end">
          <UButton color="neutral" variant="soft" :label="$t('apiTokens.done')" @click="open = false" />
        </div>
      </div>
      <UForm
        v-else
        class="space-y-5"
        :schema="localizeFormSchema(formSchema, $t('forms.invalidValue'))"
        :state="form"
        @submit="create"
      >
        <UAlert
          v-if="createError"
          color="error"
          icon="i-lucide-circle-alert"
          variant="subtle"
          :title="$t('apiTokens.createError')"
        />
        <UAlert
          v-if="runner"
          color="neutral"
          icon="i-lucide-info"
          variant="subtle"
          :title="$t('apiTokens.ownerWarning')"
        />
        <UFormField name="name" :label="$t('apiTokens.name')" required>
          <UInput v-model="form.name" class="w-full" maxlength="100" :placeholder="$t('apiTokens.namePlaceholder')" />
        </UFormField>
        <UFormField name="permissions">
          <UCheckboxGroup
            v-model="form.permissions"
            required
            :items="permissionOptions"
            :legend="$t('apiTokens.permissions')"
            :ui="{ fieldset: 'gap-y-2' }"
          />
        </UFormField>
        <UCheckbox
          v-model="form.allRepositories"
          :description="$t(runner ? 'apiTokens.allRunnerRepositoriesHelp' : 'apiTokens.allRepositoriesHelp')"
          :label="$t('apiTokens.allRepositories')"
        />
        <UFormField
          v-if="!form.allRepositories"
          name="repositoryIds"
          :error="repositoriesError ? $t('apiTokens.repositoriesError') : undefined"
          :label="$t('apiTokens.repositories')"
          required
        >
          <USelectMenu
            v-model="form.repositoryIds"
            class="w-full"
            multiple
            value-key="value"
            :items="repositories"
            :loading="repositoriesLoading"
          />
        </UFormField>
        <UFormField name="expiresAt" :help="$t('apiTokens.expirationHelp')" :label="$t('apiTokens.expiration')">
          <UInput v-model="form.expiresAt" class="w-full" type="datetime-local" />
        </UFormField>
        <div class="flex justify-end border-t border-default pt-4">
          <UButton type="submit" :disabled="!isComplete" :label="$t('apiTokens.create')" :loading="creating" />
        </div>
      </UForm>
    </template>
  </UModal>
</template>

<script setup lang="ts">
import type { FormSubmitEvent } from '@nuxt/ui';
import { ApiCreateApiTokenSchema, localizeFormSchema, type CreateApiToken } from '@repovio/schemas';
import { z } from 'zod';

import { useRepovioApi } from '~/composables/api/repovio-api';
import { useAuthStore } from '~/store/auth';
import type { ApiTokenPermission, Runner } from '~/types/api/resources';
import { readPermissions, runnerPermissions } from '~/util/api-token';
import { loadWorkflowRunRepositoryFilterOptions } from '~/utils/workflow-run-filtering';

const props = defineProps<{ runner?: Runner }>();
const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ created: [] }>();
const { t } = useI18n();
const api = useRepovioApi();
const auth = useAuthStore();
const form = reactive({
  allRepositories: true,
  expiresAt: '',
  name: '',
  permissions: [] as ApiTokenPermission[],
  repositoryIds: [] as string[],
});
const repositories = ref<Array<{ label: string; value: string }>>([]);
const repositoriesLoading = ref(false);
const repositoriesError = ref(false);
const creating = ref(false);
const createError = ref(false);
const createdToken = ref('');
const copied = ref(false);
const permissionOptions = computed(
  /** Offers the permissions of a runner or those within the rights of the user. */ () =>
    (props.runner ? runnerPermissions : readPermissions(auth.user?.role)).map(
      /** Translates one permission. */ (permission) => ({
        label: t(`apiTokens.permission.${permission}`),
        value: permission,
      }),
    ),
);
const isComplete = computed(
  /** Checks whether every required value is present. */ () =>
    Boolean(form.name.trim()) && form.permissions.length > 0 && (form.allRepositories || form.repositoryIds.length > 0),
);

const formSchema = z
  .object({
    allRepositories: z.boolean(),
    expiresAt: z.string(),
    name: z.string(),
    permissions: z.array(z.string()),
    repositoryIds: z.array(z.string()),
  })
  .transform(
    /** Converts the form to the request contract and keeps its validation. */ (data, context): CreateApiToken => {
      const expiration = new Date(data.expiresAt);
      const parsed = ApiCreateApiTokenSchema.safeParse({
        ...data,
        expiresAt: Number.isFinite(expiration.getTime()) ? expiration.toISOString() : data.expiresAt || null,
        repositoryIds: data.allRepositories ? [] : data.repositoryIds,
        runnerId: props.runner?.id ?? null,
      });
      if (parsed.success) return parsed.data;
      for (const issue of parsed.error.issues)
        context.addIssue({ code: 'custom', message: t('forms.invalidValue'), path: issue.path });
      return z.NEVER;
    },
  );

watch(
  open,
  /** Discards the secret and starts each opening with an empty form. */ (isOpen) => {
    createdToken.value = '';
    if (!isOpen) return;
    Object.assign(form, {
      allRepositories: true,
      expiresAt: '',
      name: props.runner?.name ?? '',
      permissions: [],
      repositoryIds: [],
    });
    createError.value = false;
    copied.value = false;
    void loadRepositories();
  },
);

/** Loads the repositories that the token can cover. */
async function loadRepositories(): Promise<void> {
  if (props.runner) {
    repositories.value = props.runner.repositories.map(
      /** Offers one assigned repository. */ ({ id, name, owner }) => ({ label: `${owner}/${name}`, value: id }),
    );
    return;
  }
  repositoriesLoading.value = true;
  repositoriesError.value = false;
  try {
    repositories.value = await loadWorkflowRunRepositoryFilterOptions(
      /** Loads one page of visible repositories. */ async (page) => (await api.repositories.list(page)).data,
    );
  } catch {
    repositoriesError.value = true;
  } finally {
    repositoriesLoading.value = false;
  }
}

/** Creates the token and shows its secret once. */
async function create(event: FormSubmitEvent<CreateApiToken>): Promise<void> {
  creating.value = true;
  createError.value = false;
  try {
    const { data } = await api.apiTokens.create(event.data);
    createdToken.value = data.token;
    emit('created');
  } catch {
    createError.value = true;
  } finally {
    creating.value = false;
  }
}

/** Copies the secret to the clipboard. */
async function copyToken(): Promise<void> {
  await navigator.clipboard.writeText(createdToken.value);
  copied.value = true;
}
</script>
