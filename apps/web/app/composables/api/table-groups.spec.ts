import type { AxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { type EffectScope, effectScope, ref } from 'vue';

import { useTableGroups, useTableGroupSelection } from './table-groups';

const { get } = vi.hoisted(/** Shares the client with the module mock. */ () => ({ get: vi.fn() }));
vi.mock('./api', /** Replaces the authenticated client. */ () => ({ useApi: /** Returns it. */ () => ({ get }) }));
vi.mock(
  '@vueuse/core',
  /** Keeps the selection out of a browser. */ async (load) => ({
    ...(await load<object>()),
    useLocalStorage: /** Starts with the initial value. */ (_key: string, initial: unknown) => ref(initial),
  }),
);

let scope: EffectScope;

/** Return groups with one record each. */
function respond(field: string, values: unknown[], labels?: Record<string, string>) {
  return {
    data: { items: values.map(/** Creates one group. */ (value) => ({ [field]: value, _count: { _all: 1 } })), labels },
  };
}

/** Read the parameters of a request. */
function parameters(call: number): Record<string, unknown> {
  const { params } = get.mock.calls[call]![1] as AxiosRequestConfig<unknown> & { params: Record<string, unknown> };
  return {
    ...params,
    by: JSON.parse(params.by as string) as unknown,
    where: JSON.parse(params.where as string) as unknown,
  };
}

/** Create the groups of the list of issues. */
function createGroups(repositoryId?: string) {
  const where = ref<Record<string, unknown> | undefined>({ state: 'OPEN' });
  const selection = useTableGroupSelection({ list: 'issues', name: 'issues', repositoryId });
  return { groups: useTableGroups(selection, { where }), selection, where };
}

beforeEach(
  /** Provides the scope of a component. */ () => {
    scope = effectScope();
    get.mockReset();
  },
);
afterEach(/** Releases the watchers. */ () => scope.stop());

it(
  'loads the groups of an open group with its filter',
  /** Verifies both levels. */ async () => {
    const { groups, selection } = scope.run(/** Creates the state. */ () => createGroups())!;
    expect(get).not.toHaveBeenCalled();
    expect(groups.showsRecords).toBe(true);

    get.mockResolvedValueOnce(respond('repositoryId', ['r1'], { r1: 'team/app' }));
    groups.grouping = ['repositoryId', 'authorId'];
    await vi.waitFor(/** Awaits the first level. */ () => expect(groups.levels[0]!.groups).toHaveLength(1));
    expect(groups.levels[0]!.groups[0]).toEqual({ count: 1, name: 'team/app', value: 'r1' });
    expect(parameters(0)).toMatchObject({ by: ['repositoryId'], take: 26, where: { state: 'OPEN' } });
    expect(selection.recordWhere.value).toEqual({ id: { in: [] } });

    get.mockResolvedValueOnce(respond('authorId', [null]));
    groups.toggle(0, 'r1');
    await vi.waitFor(/** Awaits the second level. */ () => expect(groups.levels[1]!.groups).toHaveLength(1));
    expect(parameters(1)).toMatchObject({
      by: ['authorId'],
      where: { AND: [{ state: 'OPEN' }, { repositoryId: 'r1' }] },
    });
    expect(groups.showsRecords).toBe(false);

    groups.toggle(1, null);
    expect(groups.showsRecords).toBe(true);
    expect(selection.recordWhere.value).toEqual({ AND: [{ repositoryId: 'r1' }, { author: null }] });

    groups.toggle(0, 'r1');
    expect(groups.path).toEqual([]);
    expect(groups.levels[1]!.groups).toEqual([]);
  },
);

it(
  'keeps the open group on a refresh and closes it when it disappears',
  /** Verifies refreshed groups. */ async () => {
    const { groups, where } = scope.run(/** Creates the state. */ () => createGroups())!;
    get.mockResolvedValue(respond('state', ['OPEN', 'CLOSED']));
    groups.grouping = ['state'];
    await vi.waitFor(/** Awaits the groups. */ () => expect(groups.levels[0]!.groups).toHaveLength(2));
    groups.toggle(0, 'CLOSED');
    where.value = { state: 'OPEN' };
    await groups.refresh();
    expect(groups.path).toEqual(['CLOSED']);

    get.mockResolvedValue(respond('state', ['OPEN']));
    await groups.refresh();
    expect(groups.path).toEqual([]);

    groups.toggle(0, 'OPEN');
    where.value = { draft: true };
    expect(groups.path).toEqual([]);
    expect(groups.levels[0]).toMatchObject({ groups: [], loading: true });
  },
);

it(
  'ignores an answer for earlier criteria and reports a failure',
  /** Verifies late answers. */ async () => {
    const { groups, where } = scope.run(/** Creates the state. */ () => createGroups())!;
    let answer!: (value: unknown) => void;
    get.mockReturnValueOnce(
      new Promise(
        /** Holds the first answer. */ (resolve) => {
          answer = resolve;
        },
      ),
    );
    groups.grouping = ['state'];
    get.mockRejectedValueOnce(new Error('offline'));
    where.value = undefined;
    await vi.waitFor(/** Awaits the failure. */ () => expect(groups.failed).toBe(true));
    answer(respond('state', ['OPEN']));
    await Promise.resolve();
    expect(groups.levels[0]).toMatchObject({ failed: true, groups: [], loading: false });

    get.mockResolvedValueOnce(respond('state', ['OPEN']));
    await groups.refresh();
    expect(groups.failed).toBe(false);
  },
);

it(
  'offers more groups while the response exceeds the page',
  /** Verifies the additional group. */ async () => {
    const { groups } = scope.run(/** Creates the state. */ () => createGroups())!;
    const names = Array.from({ length: 30 }, /** Creates a milestone. */ (_, index) => `v${index}`);
    get.mockResolvedValueOnce(respond('milestone', names.slice(0, 26)));
    groups.grouping = ['milestone'];
    await vi.waitFor(/** Awaits the groups. */ () => expect(groups.levels[0]!.groups).toHaveLength(25));
    expect(groups.levels[0]!.hasMore).toBe(true);
    get.mockResolvedValueOnce(respond('milestone', names));
    await groups.loadMore(0);
    expect(parameters(1)).toMatchObject({ skip: 0, take: 51 });
    expect(groups.levels[0]).toMatchObject({ hasMore: false });
    expect(groups.levels[0]!.groups).toHaveLength(30);
  },
);

it(
  'limits the selection to two offered fields',
  /** Verifies stored selections. */ () => {
    get.mockResolvedValue(respond('state', []));
    const { groups } = scope.run(/** Creates the state of a repository. */ () => createGroups('r1'))!;
    expect(groups.fields).toEqual(['state', 'milestone', 'authorId']);
    groups.grouping = ['repositoryId', 'unknown'];
    expect(groups.grouping).toEqual([]);
    groups.grouping = ['state', 'milestone', 'authorId'];
    expect(groups.grouping).toEqual(['state', 'milestone']);
  },
);
