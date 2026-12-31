<template>
  <CommonTablePageFrame
    :breadcrumbs="[
      { icon: 'i-lucide-layout-dashboard', label: $t('layout.dashboard'), to: '/' },
      { icon: 'i-lucide-users-round', label: $t('userGroups.title') },
    ]"
    :padded="false"
    :title="$t('userGroups.title')"
  >
    <template #actions>
      <CommonDocsLink area="userGroups" />
      <CommonTableSearch
        v-model="search"
        :label="$t('querrykit.table.search.placeholder')"
        :placeholder="$t('querrykit.table.search.placeholder')"
      />
      <QTableSorting v-model:sorting="sorting" :fields="sortableFields" shortcuts>
        <template #trigger="{ active, open, toggle }">
          <CommonTablePopoverTrigger kind="sorting" :active="active" :open="open" :toggle="toggle" />
        </template>
      </QTableSorting>
      <UButton
        data-guide="user-group-create"
        icon="i-lucide-plus"
        :label="$t('userGroups.create')"
        @click="edit(null)"
      />
    </template>
    <template v-if="actionError" #before-table>
      <div class="p-4 sm:px-6">
        <UAlert color="error" icon="i-lucide-circle-alert" variant="subtle" :title="$t('userGroups.saveError')" />
      </div>
    </template>
    <UTable
      class="min-h-0 flex-1"
      data-guide="table"
      :aria-busy="loading"
      :columns="columns"
      :data="items"
      :loading="loading"
      :empty="$t(error ? 'pageErrors.unavailable' : 'userGroups.empty')"
    >
      <template #createdAt-cell="{ row }">
        {{ formatDateTime(row.original.createdAt) }}
      </template>
      <template #actions-cell="{ row }">
        <div class="flex justify-end gap-1">
          <UButton
            color="neutral"
            icon="i-lucide-users"
            variant="ghost"
            :aria-label="$t('userGroups.members')"
            :disabled="!!pending"
            @click="showMembers(row.original)"
          />
          <UButton
            color="neutral"
            icon="i-lucide-pencil"
            variant="ghost"
            :aria-label="$t('userGroups.rename')"
            :disabled="!!pending"
            @click="edit(row.original)"
          />
          <UButton
            color="error"
            icon="i-lucide-trash-2"
            variant="ghost"
            :aria-label="$t('users.delete')"
            :disabled="!!pending"
            :loading="pending === row.original.id"
            @click="remove(row.original)"
          />
        </div>
      </template>
      <template #body-bottom>
        <CommonTableLoadSentinel
          v-if="loadingMode === 'infinite' && hasMore && !loading && !error"
          :key="items.length"
          @load-more="loadMore"
        />
      </template>
    </UTable>
    <CommonTablePagination
      v-model:items-per-page="itemsPerPage"
      v-model:page="page"
      v-model:loading-mode="loadingMode"
      class="border-t border-default"
      :loaded-items="items.length"
      :has-more="hasMore"
      :loading="loading"
      :error="error"
      :total-items="totalItems"
      @load-more="loadMore"
    />
    <ModulesUserGroupsEditDialog v-model:open="editOpen" :group="selectedGroup" :refresh="table.refresh" />
    <ModulesUserGroupsMembersDialog v-model:open="membersOpen" :group="selectedGroup" />
  </CommonTablePageFrame>
</template>

<script setup lang="ts">
import { type SortingField } from '@querry-kit/nuxt-ui/types';
import { computed, onMounted, ref } from 'vue';
import { useRepovioApi } from '~/composables/api/repovio-api';
import { usePageErrors } from '~/composables/app/page-errors';
import { useTable } from '~/composables/api/table';
import { useDestructiveAction } from '~/composables/app/destructive-action';
import { useDateTime } from '~/composables/use-date-time';
import type { UserGroup } from '~/types/api/resources';
import type { ColumnDefinition } from '~/types/table';
const { confirmDestructiveAction } = useDestructiveAction();
const { t } = useI18n();
const { formatDateTime } = useDateTime();
const api = useRepovioApi();
const columnDefinition = computed<ColumnDefinition<UserGroup & Record<string, unknown>>[]>(
  /** Localizes the group table columns. */ () => [
    { accessorKey: 'name', id: 'name', header: t('userGroups.name') },
    { accessorKey: 'createdAt', id: 'createdAt', header: t('users.columns.createdAt') },
    { id: 'actions', header: t('users.columns.actions'), enableHiding: false },
  ],
);
const sortableFields = computed<SortingField[]>(
  /** Provides sortable public group fields. */ () => [
    { value: 'name', label: t('userGroups.name') },
    { value: 'createdAt', label: t('users.columns.createdAt') },
  ],
);
const search = ref('');
const staticFilter = computed<Record<string, unknown> | undefined>(
  /** Restricts the server query to matching group names. */ () =>
    search.value ? { name: { contains: search.value, mode: 'insensitive' } } : undefined,
);
const table = useTable({
  staticFilter,
  endpoint: 'user-groups',
  name: 'user-groups',
  columnDefinition,
  staticFields: ['id', 'name', 'createdAt', 'updatedAt'],
});
const { columns, items, loading, error, sorting, page, itemsPerPage, totalItems, loadingMode, hasMore, loadMore } =
  table;
const selectedGroup = ref<UserGroup | null>(null);
const editOpen = ref(false);
const membersOpen = ref(false);
const pending = ref('');
const actionError = ref(false);
usePageErrors([
  {
    failed: /** Checks the table. */ () => Boolean(error.value),
    label: /** Names the part. */ () => t('userGroups.title'),
    retry: table.refresh,
  },
]);
onMounted(/** Initializes persisted Query Kit state and the first group page. */ () => void table.initialize());

/** Opens a new-group or rename dialog. */
function edit(group: UserGroup | null): void {
  selectedGroup.value = group;
  editOpen.value = true;
}
/** Opens paginated membership management for one group. */
function showMembers(group: UserGroup): void {
  selectedGroup.value = group;
  membersOpen.value = true;
}
/** Deletes one confirmed group and awaits the dependent table refresh. */
async function remove(group: UserGroup): Promise<void> {
  await confirmDestructiveAction(
    group.name,
    /** Perform the confirmed action and await its dependent UI updates. */ async () => {
      if (pending.value) return;
      pending.value = group.id;
      actionError.value = false;
      try {
        await api.userGroups.delete(group.id);
        await table.refresh();
      } catch (cause) {
        actionError.value = true;
        throw cause;
      } finally {
        pending.value = '';
      }
    },
  );
}
</script>
