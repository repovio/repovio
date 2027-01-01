<template>
  <UModal
    v-model:open="open"
    :content="{ onOpenAutoFocus: captureFocus, onCloseAutoFocus: restoreFocus }"
    :description="t('commandPalette.description')"
    :title="t('commandPalette.title')"
    :ui="{ body: 'p-0 sm:p-0', content: 'sm:max-w-2xl' }"
  >
    <template #body>
      <UCommandPalette
        v-if="open"
        v-model:search-term="query"
        close
        preserve-group-order
        :aria-label="t('commandPalette.title')"
        :fuse="{ resultLimit: 50 }"
        :groups="groups"
        :loading="isSearching"
        :placeholder="t('commandPalette.searchPlaceholder')"
        :ui="{ root: 'max-h-[min(70vh,36rem)]' }"
        @highlight="updateChoosing"
        @update:open="open = $event"
      >
        <template #empty>
          <p class="px-4 py-8 text-center text-sm text-muted">
            {{
              !canSearch
                ? t('layout.searchHint')
                : isSearching
                  ? t('layout.searchLoading')
                  : t('commandPalette.noResults')
            }}
          </p>
        </template>
      </UCommandPalette>
      <span class="sr-only" aria-live="polite">{{ resultAnnouncement }}</span>
    </template>
  </UModal>

  <ModulesProvidersAddDialog v-if="isAdmin" v-model:open="providerDialogOpen" />
  <ModulesRepositoriesAddDialog v-if="isAdmin" v-model:open="repositoryDialogOpen" />
</template>

<script setup lang="ts">
import type { CommandPaletteGroup, CommandPaletteItem } from '#ui/types';
import { computed, type Ref, ref, watch } from 'vue';

import { commandChoicePrefix, useCommandActions, useCommandPalette } from '~/composables/app/command-palette';
import { useGlobalSearch } from '~/composables/app/global-search';
import { rankSearchResults } from '~/composables/app/global-search-ranking';
import { useNavigationItems } from '~/composables/app/navigation-items';
import { useAuthStore } from '~/store/auth';
import { useProviderType } from '~/composables/enums/provider-type';
import type { Issue, PullRequest } from '~/types/api/resources';

const { t } = useI18n();
const { close: closePalette, open } = useCommandPalette();
const { navigationSearchItems } = useNavigationItems();
const { getLabel: getProviderTypeLabel } = useProviderType();
const query = ref('');
const choosing = ref(false);
const providerDialogOpen = ref(false);
const repositoryDialogOpen = ref(false);
const auth = useAuthStore();
const isAdmin = computed(/** Derives the current value. */ () => auth.user?.role === 'SYSTEM_ADMIN');
let previousFocus: HTMLElement | null = null;
const actions = useCommandActions({
  /** Opens the dialog for a provider account. */
  provider: () => {
    providerDialogOpen.value = true;
  },
  /** Opens the dialog for repositories. */
  repository: () => {
    repositoryDialogOpen.value = true;
  },
});
const { canSearch, isSearching, issues, providerAccounts, pullRequests, repositories, workflowRuns, ...search } =
  useGlobalSearch(computed(/** Derives the current value. */ () => (choosing.value ? '' : query.value)));
const navigationCommands = computed<CommandPaletteItem[]>(
  /** Derives the current value. */ () =>
    filterCommands(
      navigationSearchItems.value.map(
        /** Projects each entry. */ (item) => ({
          id: `navigation:${item.to}`,
          icon: item.icon,
          label: item.label,
          onSelect: closePalette,
          to: item.to,
        }),
      ),
    ),
);
const groups = computed<CommandPaletteGroup[]>(
  /** Derives the current value. */ () => {
    const commands = [
      createGroup('navigation', t('layout.searchNavigation'), navigationCommands.value),
      createGroup('actions', t('commandPalette.actions'), filterCommands(actions.value)),
    ];
    const workItems = [
      createResourceGroup(
        'issues',
        t('layout.issues'),
        issues,
        /** Provides the callback of createResourceGroup. */ (issue) =>
          toWorkItemCommand('issues', 'i-tabler-circle-dot', issue),
      ),
      createResourceGroup(
        'pull-requests',
        t('layout.pullRequests'),
        pullRequests,
        /** Provides the callback of createResourceGroup. */ (pullRequest) =>
          toWorkItemCommand('pull-requests', 'i-tabler-git-pull-request', pullRequest),
      ),
    ];
    const repositoryGroup = createResourceGroup(
      'repositories',
      t('layout.searchRepositories'),
      repositories,
      /** Provides the callback of createResourceGroup. */ ({ id, name, owner, url }) => ({
        description: url,
        icon: 'i-lucide-git-fork',
        id: `repository:${id}`,
        label: `${owner}/${name}`,
        onSelect: closePalette,
        to: `/repositories/${id}`,
      }),
    );
    const others = [
      createResourceGroup(
        'workflow-runs',
        t('layout.searchWorkflowRuns'),
        workflowRuns,
        /** Provides the callback of createResourceGroup. */ (run) => ({
          description: `${run.repositoryOwner}/${run.repositoryName} · ${run.displayTitle}`,
          external: true,
          icon: 'i-tabler-activity',
          id: `workflow-run:${run.id}`,
          label: run.workflowName,
          onSelect: closePalette,
          suffix: t(`workflowStatus.${run.status}`),
          target: '_blank',
          to: run.url,
        }),
      ),
      createResourceGroup(
        'providers',
        t('layout.searchProviders'),
        providerAccounts,
        /** Provides the callback of createResourceGroup. */ (provider) => ({
          description: provider.baseUrl ?? undefined,
          icon: 'i-lucide-plug-zap',
          id: `provider:${provider.id}`,
          label: provider.displayName,
          onSelect: closePalette,
          suffix: getProviderTypeLabel(provider.providerType),
          to: '/admin/providers',
        }),
      ),
    ];
    return search.query.value.isNumber
      ? [...workItems, ...commands, repositoryGroup, ...others]
      : [...commands, repositoryGroup, ...workItems, ...others];
  },
);
const resultCount = computed(
  /** Derives the current value. */ () =>
    groups.value.reduce(
      /** Combines two entries. */ (count, group) =>
        count + (group.items ?? []).filter(/** Keeps matching entries. */ (item) => !item.isFailure).length,
      0,
    ),
);
const resultAnnouncement = computed(
  /** Derives the current value. */ () => {
    if (!canSearch.value) return '';
    return isSearching.value ? t('layout.searchLoading') : t('layout.searchResultCount', { count: resultCount.value });
  },
);

/** Select the commands whose name, description, or further names contain the input, best matches first. */
function filterCommands(commands: CommandPaletteItem[]): CommandPaletteItem[] {
  const term = query.value.trim().toLocaleLowerCase();
  if (!term) return commands;
  const matches = commands.filter(
    /** Keeps matching entries. */ ({ description, keywords, label }) =>
      [label, description, ...((keywords as string[] | undefined) ?? [])].some(
        /** Checks one entry. */ (text) => text?.toLocaleLowerCase().includes(term),
      ),
  );
  return rankSearchResults(
    matches,
    term,
    /** Provides the callback of rankSearchResults. */ ({ description, id, label }) => ({
      id: String(id),
      label: label ?? '',
      supportingText: description,
    }),
    matches.length,
  );
}

/** Describe a group whose entries are already filtered. */
function createGroup(id: string, label: string, items: CommandPaletteItem[]): CommandPaletteGroup {
  return { id, ignoreFilter: true, items, label };
}

/** Show the results of one resource, or one line with a retry when they could not be loaded. */
function createResourceGroup<T>(
  id: string,
  label: string,
  resource: { error: Ref<boolean>; items: Ref<T[]>; retry: () => Promise<void> },
  toCommand: (item: T) => CommandPaletteItem,
): CommandPaletteGroup {
  if (!resource.error.value) return createGroup(id, label, resource.items.value.map(toCommand));
  return createGroup(id, label, [
    {
      icon: 'i-lucide-circle-alert',
      id: `${id}:retry`,
      isFailure: true,
      label: t('commandPalette.groupFailed', { group: label }),
      /** Loads the results again. */
      onSelect: () => void resource.retry(),
      suffix: t('pageErrors.retry'),
    },
  ]);
}

/** Describe an issue or pull request that opens in Repovio. */
function toWorkItemCommand(path: string, icon: string, item: Issue | PullRequest): CommandPaletteItem {
  return {
    description: `${item.repositoryOwner}/${item.repositoryName}`,
    icon,
    id: `${path}:${item.id}`,
    label: `#${item.number} ${item.title}`,
    onSelect: closePalette,
    suffix: t(`workItems.states.${item.state}`),
    to: `/${path}/${item.id}`,
  };
}

/** Notice whether the list shows the values of one action, which replace all results. */
function updateChoosing(highlighted?: { value: unknown }): void {
  if (!highlighted) return;
  choosing.value = String((highlighted.value as CommandPaletteItem).id).startsWith(commandChoicePrefix);
}

/** Remember the search trigger or shortcut origin before focus enters the palette. */
function captureFocus(): void {
  previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
}

/** A controlled search dialog has no built-in trigger to restore focus to. */
function restoreFocus(event: Event): void {
  event.preventDefault();
  if (previousFocus?.isConnected) previousFocus.focus();
  previousFocus = null;
}

watch(
  open,
  /** Forgets the search and its running requests. */ (isOpen) => {
    if (isOpen) return;
    query.value = '';
    choosing.value = false;
    search.cancel();
  },
  { flush: 'sync' },
);
</script>
