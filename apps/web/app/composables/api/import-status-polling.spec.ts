import { beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope, nextTick, ref, toValue, type MaybeRefOrGetter } from 'vue';
import type { RepositoryDetail } from '~/types/api/resources';
import { activeImportIntervalMs, idleImportIntervalMs, useImportStatusPolling } from './import-status-polling';

const refresh = vi.fn();
const useAutoRefresh = vi.hoisted(/** Create the mock before the module import. */ () => vi.fn());
vi.mock(
  '../app/auto-refresh',
  /** The shared scheduler has its own tests for overlap and pauses. */ () => ({ useAutoRefresh }),
);

/** Supply a repository with the given job state. */
function repository(status: string): RepositoryDetail {
  return { syncState: { status } } as RepositoryDetail;
}

describe(
  'import status polling',
  /** Verify the cadence and the triggers of status requests. */ () => {
    beforeEach(
      /** Isolate the recorded scheduler registration. */ () => {
        refresh.mockClear();
        useAutoRefresh.mockReset().mockReturnValue({ refresh });
      },
    );

    it(
      'follows active jobs closely and waits without a repository',
      /** Checks every job state. */ () => {
        const detail = {
          loading: ref(false),
          refreshSyncState: vi.fn(),
          repository: ref<RepositoryDetail>(),
          syncing: ref(false),
        };
        const scope = effectScope();
        scope.run(/** Register inside a disposable scope. */ () => useImportStatusPolling(detail));
        const interval = useAutoRefresh.mock.calls[0]![2] as MaybeRefOrGetter<number>;

        expect(useAutoRefresh.mock.calls[0]![0]).toBe(detail.refreshSyncState);
        expect(toValue(interval)).toBe(0);
        for (const status of ['PENDING', 'RUNNING']) {
          detail.repository.value = repository(status);
          expect(toValue(interval)).toBe(activeImportIntervalMs);
        }
        for (const status of ['IDLE', 'FAILED', 'WARNING']) {
          detail.repository.value = repository(status);
          expect(toValue(interval)).toBe(idleImportIntervalMs);
        }
        scope.stop();
      },
    );

    it(
      'waits for other requests and reads the stored state after a manual start',
      /** Checks busy states and the immediate request. */ async () => {
        const detail = {
          loading: ref(true),
          refreshSyncState: vi.fn(),
          repository: ref<RepositoryDetail | undefined>(repository('IDLE')),
          syncing: ref(false),
        };
        const scope = effectScope();
        scope.run(/** Register inside a disposable scope. */ () => useImportStatusPolling(detail));
        const busy = useAutoRefresh.mock.calls[0]![1] as MaybeRefOrGetter<boolean>;

        expect(toValue(busy)).toBe(true);
        detail.loading.value = false;
        expect(toValue(busy)).toBe(false);
        detail.syncing.value = true;
        await nextTick();
        expect(toValue(busy)).toBe(true);
        expect(refresh).not.toHaveBeenCalled();
        detail.syncing.value = false;
        await nextTick();
        expect(refresh).toHaveBeenCalledOnce();
        scope.stop();
      },
    );
  },
);
