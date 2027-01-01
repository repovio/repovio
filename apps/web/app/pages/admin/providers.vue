<template>
  <LayoutPage
    :breadcrumbs="[
      { icon: 'i-lucide-layout-dashboard', label: $t('layout.dashboard'), to: '/' },
      { icon: 'i-lucide-plug-zap', label: $t('layout.providers') },
    ]"
    :description="$t('providers.description')"
    :padded="false"
    :title="$t('providers.title')"
  >
    <template #table-actions>
      <CommonDocsLink area="providerAccounts" />
      <CommonTableSearch v-model="search" />
      <CommonTableGrouping :groups="groups" />
      <QTableSorting v-model:sorting="sorting" :fields="sortableFields" shortcuts>
        <template #trigger="{ active, open, toggle }">
          <CommonTablePopoverTrigger kind="sorting" :active="active" :open="open" :toggle="toggle" />
        </template>
      </QTableSorting>
      <QTableFiltering v-model:filtering="filtering" :fields="filterFields" shortcuts>
        <template #trigger="{ active, open, toggle }">
          <CommonTablePopoverTrigger kind="filtering" :active="active" :open="open" :toggle="toggle" />
        </template>
      </QTableFiltering>
      <QTableOptions
        v-model:column-order="columnOrder"
        v-model:column-pinning="columnPinning"
        v-model:invisible-columns="columnVisibility"
        :columns="columnDefinition"
        shortcuts
      >
        <template #trigger="{ open, toggle }">
          <CommonTablePopoverTrigger kind="options" :open="open" :toggle="toggle" />
        </template>
      </QTableOptions>
      <UButton
        color="neutral"
        icon="i-simple-icons-github"
        variant="outline"
        :aria-label="$t('githubApp.title')"
        @click="githubAppOpen = true"
      >
        <span class="hidden sm:inline">{{ $t('githubApp.title') }}</span>
      </UButton>
      <UButton data-guide="provider-add" icon="i-lucide-plus" :aria-label="$t('providers.add')" @click="openAddDialog">
        <span class="hidden sm:inline">{{ $t('providers.add') }}</span>
      </UButton>
    </template>

    <template v-if="hasNotice" #before-table>
      <div class="p-4 sm:px-6">
        <UAlert
          v-if="oauthStatus === 'connected' && !oauthActionError"
          color="success"
          variant="subtle"
          :title="$t('providers.oauthConnected')"
        />
        <UAlert
          v-else-if="oauthStatus === 'cancelled' && !oauthActionError"
          color="neutral"
          variant="subtle"
          :title="$t('providers.oauthCancelled')"
        />
        <UAlert
          v-else
          color="error"
          icon="i-lucide-circle-alert"
          role="alert"
          variant="subtle"
          :title="$t('providers.oauthError')"
        />
      </div>
    </template>
    <CommonTableGroups :groups="groups">
      <UTable
        sticky
        v-model:column-pinning="columnPinning"
        class="min-h-0 flex-1"
        data-guide="table"
        :aria-busy="loading"
        :columns="columns"
        :data="items"
        :empty="$t(tableError ? 'pageErrors.unavailable' : 'providers.empty')"
        :loading="loading"
        :ui="{
          th: 'first:pl-8 bg-neutral-100 dark:bg-neutral-950/20',
          td: 'first:pl-8',
        }"
      >
        <template #providerType-cell="{ row }">
          <EnumsProviderTypeBadge variant="subtle" :value="row.original.providerType" />
        </template>
        <template #authenticationMethod-cell="{ row }">
          <ModulesProvidersAuthenticationStatus :provider="row.original" />
        </template>
        <template #baseUrl-cell="{ row }">
          <span class="break-all text-sm text-muted">{{ row.original.baseUrl ?? $t('providers.defaultUrl') }}</span>
        </template>
        <template #enabled-cell="{ row }">
          <UBadge variant="subtle" :color="row.original.enabled ? 'success' : 'neutral'">
            {{ row.original.enabled ? $t('providers.enabled') : $t('providers.disabled') }}
          </UBadge>
        </template>
        <template #lastSyncAt-cell="{ row }">
          <span class="whitespace-nowrap text-sm text-muted">{{ formatLastSync(row.original.lastSyncAt) }}</span>
        </template>
        <template #actions-header="{ column }">
          <span class="flex justify-end">{{ column.columnDef.header }}</span>
        </template>
        <template #actions-cell="{ row }">
          <ModulesProvidersAccountActions
            :provider="row.original"
            :pending="isProviderPending(row.original.id)"
            :oauth-available="gitlabOAuthAvailable"
            :oauth-pending="isPending(providerActionKey('oauth', row.original.id))"
            :toggle-pending="isPending(providerActionKey('toggle', row.original.id))"
            :delete-pending="isPending(providerActionKey('delete', row.original.id))"
            @oauth="startOAuth(row.original)"
            @organization-webhooks="openOrganizationWebhooks(row.original)"
            @toggle="toggle(row.original)"
            @delete="remove(row.original.id)"
          />
        </template>
        <template #body-bottom>
          <CommonTableLoadSentinel
            v-if="loadingMode === 'infinite' && hasMore && !loading && !tableError"
            :key="items.length"
            @load-more="loadMore"
          />
        </template>
      </UTable>
    </CommonTableGroups>
    <CommonTablePagination
      v-if="groups.showsRecords"
      v-model:items-per-page="itemsPerPage"
      v-model:page="page"
      v-model:loading-mode="loadingMode"
      class="border-t border-default"
      :loaded-items="items.length"
      :has-more="hasMore"
      :loading="loading"
      :error="tableError"
      :total-items="totalItems"
      @load-more="loadMore"
    />
    <ModulesProvidersGithubAppDialog v-model:open="githubAppOpen" :refresh-accounts="handleProviderCreated" />
    <ModulesProvidersAddDialog v-model:open="dialogOpen" @created="handleProviderCreated" />
    <ModulesProvidersOrganizationWebhooksDialog
      v-if="organizationProvider"
      :key="organizationProvider.id"
      v-model:open="organizationWebhooksOpen"
      :provider="organizationProvider"
    />
  </LayoutPage>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { useDestructiveAction } from '~/composables/app/destructive-action';

import { FilterFieldType, type FilterField, type SortingField } from '@querry-kit/nuxt-ui/types';
import { useRepovioApi } from '~/composables/api/repovio-api';
import { useGroupedTable } from '~/composables/api/grouped-table';
import { usePageErrors } from '~/composables/app/page-errors';
import { useProviderType } from '~/composables/enums/provider-type';
import { useDateTime } from '~/composables/use-date-time';
import { usePendingActions } from '~/composables/use-pending-actions';
import { providerTypes, type ProviderAccount } from '~/types/api/resources';
import type { ColumnDefinition } from '~/types/table';

type ProviderAccountRow = ProviderAccount & Record<string, unknown>;
type ProviderTableColumn = ColumnDefinition<ProviderAccountRow> & { header: string; id: string };

definePageMeta({ fullWidth: true, middleware: ['admin'] });

const { confirmDestructiveAction } = useDestructiveAction();
const { t } = useI18n();
const { formatDateTime } = useDateTime();
const api = useRepovioApi();
const route = useRoute();
const dialogOpen = ref(false);
const githubAppOpen = ref(false);
const organizationProvider = ref<ProviderAccount>();
const organizationWebhooksOpen = ref(false);

/** Open organization configuration for exactly the selected provider connection. */
function openOrganizationWebhooks(provider: ProviderAccount): void {
  organizationProvider.value = provider;
  organizationWebhooksOpen.value = true;
}
const gitlabOAuthAvailable = ref(false);
const oauthActionError = ref(false);
const { isPending, run: runPendingAction } = usePendingActions();
const oauthStatus = computed(
  /** Derives oauth status from the current reactive dependencies. */ () => route.query.oauth,
);
const { getLabel: getProviderTypeLabel } = useProviderType();
const providerTypeOptions = computed(
  /** Derives provider type options from the current reactive dependencies. */ () =>
    providerTypes.map(
      /** Projects each entry using `({ label: getProviderTypeLabel(providerType), value: providerType })`. */ (
        providerType,
      ) => ({ label: getProviderTypeLabel(providerType), value: providerType }),
    ),
);
const columnDefinition = computed<ProviderTableColumn[]>(
  /** Derives column definition from the current reactive dependencies. */ () => [
    { accessorKey: 'displayName', header: t('providers.columns.name'), id: 'displayName' },
    { accessorKey: 'providerType', header: t('providers.columns.type'), id: 'providerType' },
    { accessorKey: 'authenticationMethod', header: t('providers.authentication'), id: 'authenticationMethod' },
    { accessorKey: 'baseUrl', header: t('providers.columns.baseUrl'), id: 'baseUrl' },
    { accessorKey: 'enabled', header: t('providers.columns.status'), id: 'enabled' },
    { accessorKey: 'lastSyncAt', header: t('providers.columns.lastSync'), id: 'lastSyncAt' },
    {
      enableHiding: false,
      header: t('providers.columns.actions'),
      id: 'actions',
      meta: { class: { th: 'bg-default dark:bg-default', td: 'bg-default' } },
    },
  ],
);
const sortableFields = computed<SortingField[]>(
  /** Derives sortable fields from the current reactive dependencies. */ () => [
    { label: t('providers.columns.name'), value: 'displayName' },
    { label: t('providers.columns.type'), value: 'providerType' },
    { label: t('providers.columns.status'), value: 'enabled' },
    { label: t('providers.columns.lastSync'), value: 'lastSyncAt' },
  ],
);
const filterFields = computed<FilterField[]>(
  /** Derives filter fields from the current reactive dependencies. */ () => [
    {
      label: t('providers.columns.type'),
      type: FilterFieldType.Enum,
      value: 'providerType',
      values: providerTypeOptions.value.map(
        /** Projects each entry using `({ label, value })`. */ ({ label, value }) => ({ label, value }),
      ),
    },
    { label: t('providers.columns.status'), type: FilterFieldType.Boolean, value: 'enabled' },
  ],
);
const providerTable = useGroupedTable({
  searchMode: 'parameter',
  columnDefinition,
  defaultItemsPerPage: 10,
  endpoint: 'provider-accounts',
  name: 'provider-accounts',
  staticFields: ['id', 'enabled', 'providerType', 'oauthStatus', 'githubInstallationState'],
});
const {
  columnOrder,
  columnVisibility,
  columns,
  search,
  loadingMode,
  hasMore,
  loadMore,
  error: tableError,
  filtering,
  items,
  itemsPerPage,
  loading,
  page,
  sorting,
  totalItems,
  groups,
} = providerTable;
const hasNotice = computed(
  /** Keep provider feedback above the table controls while visible. */ () =>
    Boolean(oauthActionError.value || ['connected', 'failed', 'cancelled'].includes(String(oauthStatus.value))),
);
const columnPinning = computed({
  /** Reads the column pinning binding. */
  get: () => ({ left: providerTable.columnPinning.value.left, right: providerTable.columnPinning.value.right }),
  /** Writes the column pinning binding. */
  set: (value: { left?: string[]; right?: string[] }) => {
    providerTable.columnPinning.value = value;
  },
});

useHead({ title: computed(/** Derives title from the current reactive dependencies. */ () => t('providers.title')) });

/** Format a provider's last successful synchronization in the active interface locale. */
function formatLastSync(lastSyncAt: string | null): string {
  if (!lastSyncAt) return t('providers.neverSynced');
  return formatDateTime(lastSyncAt);
}

/** Opens add dialog. */
function openAddDialog(): void {
  dialogOpen.value = true;
}

/** Build a unique pending-state key for one provider action. */
function providerActionKey(action: 'delete' | 'toggle' | 'oauth', providerId: string): string {
  return `${action}:${providerId}`;
}

/** Return whether any mutation is active for a provider row. */
function isProviderPending(providerId: string): boolean {
  return (
    isPending(providerActionKey('delete', providerId)) ||
    isPending(providerActionKey('toggle', providerId)) ||
    isPending(providerActionKey('oauth', providerId))
  );
}

defineShortcuts({
  /** Opens the create dialog when its keyboard shortcut is allowed. */
  shift_n: () => openAddDialog(),
});

/** Refresh the list from its first page after the dialog creates an account. */
async function handleProviderCreated(): Promise<void> {
  page.value = 1;
  await providerTable.refresh();
}

/** Remove a provider account and refresh the current Query Kit page. */
async function remove(id: string): Promise<void> {
  if (isProviderPending(id)) return;
  await runPendingAction(
    providerActionKey('delete', id),
    /** Protect the row throughout confirmation, deletion, and dependent refresh. */ async () => {
      await confirmDestructiveAction(
        items.value.find(/** Find the affected provider. */ (provider) => provider.id === id)?.displayName ?? id,
        /** Delete only after confirmation and keep dependent table updates pending. */ async () => {
          await api.providerAccounts.delete(id);
          await providerTable.refresh();
        },
      );
    },
  );
}

/** Enable or disable a provider account without changing its stored credentials. */
async function toggle(provider: ProviderAccount): Promise<void> {
  if (isProviderPending(provider.id)) return;
  await runPendingAction(
    providerActionKey('toggle', provider.id),
    /** Performs toggle while retaining the initiating action’s pending state. */ async () => {
      await api.providerAccounts.update(provider.id, { enabled: !provider.enabled });
      await providerTable.refresh();
    },
  );
}

/** Start an existing account's authorization while protecting its row against conflicting actions. */
async function startOAuth(provider: ProviderAccount): Promise<void> {
  if (isProviderPending(provider.id)) return;
  oauthActionError.value = false;
  try {
    await runPendingAction(
      providerActionKey('oauth', provider.id),
      /** Keep the initiating control pending until the start request and navigation assignment finish. */ async () => {
        const { data } = await api.providerAccounts.authorizeExisting(provider.id);
        window.location.assign(data.authorizationUrl);
      },
    );
  } catch {
    oauthActionError.value = true;
  }
}

usePageErrors([
  {
    failed: /** Checks the table. */ () => Boolean(tableError.value),
    label: /** Names the part. */ () => t('providers.title'),
    retry: providerTable.refresh,
  },
]);
onMounted(
  /** Initialize table state and OAuth availability without making either depend on the other. */ async () => {
    await Promise.all([
      providerTable.initialize(),
      api.providerAccounts.authenticationOptions().then(
        /** Enable configured GitLab authorization actions. */ ({ data }) => {
          gitlabOAuthAvailable.value = data.oauthProviderTypes.includes('GITLAB');
        },
        /** Leave unavailable OAuth controls disabled when configuration cannot be loaded. */ () => {
          gitlabOAuthAvailable.value = false;
        },
      ),
    ]);
  },
);
</script>
