import { describe, expect, it, vi } from 'vitest';
import { effectScope, nextTick, ref } from 'vue';
import type { RepositoryDetail } from '~/types/api/resources';
import { createRepositoryDetailContext } from './repository-detail';

vi.mock(
  './repovio-api',
  /** Keep tests independent of Nuxt runtime configuration. */ () => ({ useRepovioApi: vi.fn() }),
);

/** Create a controllable response without wall-clock delays. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>(
    /** Capture response controls. */ (yes, no) => {
      resolve = yes;
      reject = no;
    },
  );
  return { promise, resolve, reject };
}

/** Supply just the existing Repository data used by this state boundary. */
function repository(id: string): RepositoryDetail {
  return { id, owner: 'team', name: id, syncState: { status: 'IDLE' } } as RepositoryDetail;
}

describe(
  'Repository detail lifetime',
  /** Verify route-local asynchronous ownership. */ () => {
    it(
      'rejects old A responses after A to B to A and after disposal',
      /** Exercises generation ownership. */ async () => {
        const id = ref('a');
        const a = deferred<{ data: RepositoryDetail }>();
        const b = deferred<{ data: RepositoryDetail }>();
        const latest = deferred<{ data: RepositoryDetail }>();
        const get = vi
          .fn()
          .mockReturnValueOnce(a.promise)
          .mockReturnValueOnce(b.promise)
          .mockReturnValueOnce(latest.promise);
        const scope = effectScope();
        const context = scope.run(
          /** Build the state inside its lifetime. */ () =>
            createRepositoryDetailContext(id, { get, refresh: vi.fn(), sync: vi.fn() }, vi.fn()),
        )!;
        id.value = 'b';
        await nextTick();
        id.value = 'a';
        await nextTick();
        a.resolve({ data: repository('old-a') });
        await nextTick();
        expect(context.repository.value).toBeUndefined();
        latest.resolve({ data: repository('latest-a') });
        await nextTick();
        expect(context.repository.value?.id).toBe('latest-a');
        scope.stop();
        b.resolve({ data: repository('b') });
        await nextTick();
        expect(context.repository.value?.id).toBe('latest-a');
      },
    );

    it(
      'keeps actions pending and ignores an action from a previous identity',
      /** Exercises action pending and response boundaries. */ async () => {
        const id = ref('a');
        const refresh = deferred<{ data: RepositoryDetail }>();
        const scope = effectScope();
        const notify = vi.fn();
        const context = scope.run(
          /** Build state with typed fake transport operations. */ () =>
            createRepositoryDetailContext(
              id,
              {
                get: vi.fn(
                  /** Return the requested identity. */ async (value: string) => ({ data: repository(value) }),
                ),
                refresh: vi.fn(/** Delay refresh completion. */ () => refresh.promise),
                sync: vi.fn(),
              },
              notify,
            ),
        )!;
        await nextTick();
        const pending = context.refreshRepository();
        expect(context.refreshing.value).toBe(true);
        id.value = 'b';
        await nextTick();
        await nextTick();
        refresh.resolve({ data: repository('old-a') });
        await pending;
        expect(context.repository.value?.id).toBe('b');
        expect(notify).not.toHaveBeenCalled();
        scope.stop();
      },
    );

    it(
      'clears denied data and retains synchronization metadata after updates',
      /** Checks load failure and update behavior. */ async () => {
        const id = ref('a');
        const get = vi
          .fn()
          .mockResolvedValueOnce({ data: repository('a') })
          .mockRejectedValueOnce({ isAxiosError: true, response: { status: 404 } });
        const scope = effectScope();
        const context = scope.run(
          /** Provide the mocked Repository transport. */ () =>
            createRepositoryDetailContext(id, { get, refresh: vi.fn(), sync: vi.fn() }, vi.fn()),
        )!;
        await nextTick();
        context.handleRepositoryUpdated({ ...repository('a'), name: 'updated' });
        expect(context.repository.value?.syncState.status).toBe('IDLE');
        id.value = 'missing';
        await nextTick();
        await nextTick();
        expect(context.repository.value).toBeUndefined();
        expect(context.forbidden.value).toBe(true);
        expect(context.loadError.value).toBe(true);
        scope.stop();
      },
    );
  },
);

it(
  'keeps synchronization pending until completion and reports the queued state',
  /** Verify the full initiating-control lifetime. */ async () => {
    const sync = deferred<void>();
    const scope = effectScope();
    const notify = vi.fn();
    const context = scope.run(
      /** Supply a delayed existing synchronization transport. */ () =>
        createRepositoryDetailContext(
          ref('a'),
          {
            get: vi.fn(
              /** Return authorized detail before the action begins. */ async () => ({ data: repository('a') }),
            ),
            refresh: vi.fn(),
            sync: vi.fn(/** Hold the action request open. */ () => sync.promise),
          },
          notify,
        ),
    )!;
    await nextTick();
    const pending = context.syncRepository();
    expect(context.syncing.value).toBe(true);
    expect(context.repository.value?.syncState.status).toBe('IDLE');
    sync.resolve();
    await pending;
    expect(context.syncing.value).toBe(false);
    expect(context.repository.value?.syncState.status).toBe('PENDING');
    expect(notify).toHaveBeenCalledWith('syncWorkflowRunsQueued', 'success');
    scope.stop();
  },
);

describe(
  'synchronization status refresh',
  /** Verify that only current responses change the displayed status. */ () => {
    /** Create a loaded context whose later reads are controlled by the test. */
    async function loadedContext(get: (id: string) => Promise<{ data: RepositoryDetail }>, id = ref('a')) {
      const scope = effectScope();
      const context = scope.run(
        /** Use the mocked reads. */ () =>
          createRepositoryDetailContext(id, { get, refresh: vi.fn(), sync: vi.fn() }, vi.fn()),
      )!;
      await nextTick();
      return { context, scope };
    }

    it(
      'replaces only synchronization data and keeps it after a failed request',
      /** Checks the partial update and the error boundary. */ async () => {
        const running = {
          ...repository('a'),
          lastSyncAt: '2027-01-01T12:00:00.000Z',
          name: 'changed elsewhere',
          syncState: { status: 'RUNNING' },
        } as RepositoryDetail;
        const get = vi
          .fn()
          .mockResolvedValueOnce({ data: repository('a') })
          .mockResolvedValueOnce({ data: running })
          .mockRejectedValueOnce(new Error('unavailable'));
        const { context, scope } = await loadedContext(get);

        await context.refreshSyncState();
        expect(context.loading.value).toBe(false);
        expect(context.repository.value).toMatchObject({
          lastSyncAt: running.lastSyncAt,
          name: 'a',
          syncState: { status: 'RUNNING' },
        });
        await expect(context.refreshSyncState()).rejects.toThrow('unavailable');
        expect(context.repository.value?.syncState.status).toBe('RUNNING');
        expect(context.loadError.value).toBe(false);
        scope.stop();
      },
    );

    it(
      'ignores a response that started before a manual start',
      /** Checks that an outdated idle state cannot hide the queued job. */ async () => {
        const outdated = deferred<{ data: RepositoryDetail }>();
        const get = vi
          .fn()
          .mockResolvedValueOnce({ data: repository('a') })
          .mockReturnValueOnce(outdated.promise);
        const { context, scope } = await loadedContext(get);

        const pending = context.refreshSyncState();
        await context.syncRepository();
        outdated.resolve({ data: repository('a') });
        await pending;
        expect(context.repository.value?.syncState).toMatchObject({ lastError: null, status: 'PENDING' });
        scope.stop();
      },
    );

    it(
      'ignores a response of the previous repository',
      /** Checks the route identity. */ async () => {
        const id = ref('a');
        const outdated = deferred<{ data: RepositoryDetail }>();
        const get = vi
          .fn()
          .mockResolvedValueOnce({ data: repository('a') })
          .mockReturnValueOnce(outdated.promise)
          .mockResolvedValueOnce({ data: repository('b') });
        const { context, scope } = await loadedContext(get, id);

        const pending = context.refreshSyncState();
        id.value = 'b';
        await nextTick();
        outdated.resolve({ data: { ...repository('a'), syncState: { status: 'RUNNING' } } as RepositoryDetail });
        await pending;
        expect(context.repository.value).toMatchObject({ id: 'b', syncState: { status: 'IDLE' } });
        scope.stop();
      },
    );
  },
);
