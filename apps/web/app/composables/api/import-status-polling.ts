import { computed, watch } from 'vue';

import type { RepositoryDetailContext } from '~/types/repository-detail';
import { isSyncActive } from '../../util/sync-status';
import { useAutoRefresh } from '../app/auto-refresh';

export const activeImportIntervalMs = 5_000;
export const idleImportIntervalMs = 30_000;

/**
 * Keep the synchronization status current while the calling view is open.
 *
 * The cadence ignores the refresh preference of the user, because a frozen status would be wrong. Hidden, offline, and
 * signed-out views pause.
 *
 * @param detail - Repository whose status is displayed.
 */
export function useImportStatusPolling(
  detail: Pick<RepositoryDetailContext, 'loading' | 'refreshSyncState' | 'repository' | 'syncing'>,
): void {
  const interval = computed(
    /** Follow queued and running jobs closely, and notice new ones without constant requests. */ () => {
      if (!detail.repository.value) return 0;
      return isSyncActive(detail.repository.value.syncState.status) ? activeImportIntervalMs : idleImportIntervalMs;
    },
  );
  const { refresh } = useAutoRefresh(
    detail.refreshSyncState,
    /** Wait for a complete load or a manual start. */ () => detail.loading.value || detail.syncing.value,
    interval,
  );
  watch(
    detail.syncing,
    /** Replace the assumed state of a manual start with the stored one, such as an active rate limit. */ (syncing) => {
      if (!syncing) void refresh();
    },
  );
}
