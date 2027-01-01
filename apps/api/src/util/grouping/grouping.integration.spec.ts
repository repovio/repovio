import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { groupFields, groupValueWhere, type GroupedList, type GroupFieldName } from '@repovio/schemas';

import { ApiFixture } from '../../modules/api-tokens/api-token.fixture.js';
import { AuthService } from '../../modules/auth/auth.service.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { GroupResult } from './group-query.js';
import { GroupingFixture } from './grouping.fixture.js';

/** Lists that refuse users who are not system administrators. */
const refusedLists = ['provider-accounts', 'users'];
const cases = Object.entries(groupFields).flatMap(
  /** Test every field of every list. */ ([list, names]) =>
    names.map(/** Combine the list with one field. */ (name) => [list as GroupedList, name] as const),
);

interface Answer<T> {
  body: T;
  status: number;
}

describe(
  'grouping',
  /** Groups scenarios for grouped lists. */ () => {
    let api: ApiFixture;
    let app: NestFastifyApplication;
    let prisma: PrismaService;
    let baseUrl: string;
    let fixture: GroupingFixture;
    let admin: string;
    let manager: string;
    let viewer: string;

    /** Send one authenticated request. */
    async function get<T>(token: string, path: string): Promise<Answer<T>> {
      const response = await fetch(`${baseUrl}/api/v1/${path}`, { headers: { authorization: `Bearer ${token}` } });
      return { body: (await response.json()) as T, status: response.status };
    }

    /** Encode parameters and send objects as JSON, like the web application does. */
    function encode(options: Record<string, unknown>): string {
      return new URLSearchParams(
        Object.entries(options).map(
          /** Encode one parameter. */ ([name, value]): [string, string] => [
            name,
            typeof value === 'object' ? JSON.stringify(value) : String(value),
          ],
        ),
      ).toString();
    }

    /** Request the groups of one level. */
    function group(
      token: string,
      list: string,
      field: string,
      options: Record<string, unknown> = {},
    ): Promise<Answer<GroupResult>> {
      return get(token, `${list}/group-by?${encode({ by: [field], ...options })}`);
    }

    /** Read the number of records in a list. */
    async function total(token: string, list: string, options: Record<string, unknown> = {}): Promise<number> {
      const { body, status } = await get<{ meta: { itemCount: number } }>(
        token,
        `${list}?${encode({ perPage: 1, ...options })}`,
      );
      if (status !== 200) throw new Error(`The list ${list} answered with status ${status}: ${JSON.stringify(body)}`);
      return body.meta.itemCount;
    }

    /** Create a user and return a session token. A user group grants the access to the repositories. */
    async function signIn(role: 'MANAGER' | 'SYSTEM_ADMIN' | 'VIEWER', repositoryIds: string[] = []): Promise<string> {
      const user = await prisma.user.create({ data: { passwordHash: 'hash', role, username: role.toLowerCase() } });
      const group = await prisma.userGroup.create({ data: { members: { create: { userId: user.id } }, name: role } });
      await prisma.repositoryGroupGrant.createMany({
        data: repositoryIds.map(
          /** Grant one repository. */ (repositoryId) => ({
            groupId: group.id,
            repositoryId,
            role: role === 'MANAGER' ? ('MANAGER' as const) : ('VIEWER' as const),
          }),
        ),
      });
      return (await app.get(AuthService).createSession(user.id)).accessToken;
    }

    beforeAll(
      /** Prepares records that no test changes. */ async () => {
        api = await ApiFixture.start();
        app = api.app;
        prisma = api.db;
        await app.listen(0, '127.0.0.1');
        baseUrl = await app.getUrl();
        await api.reset();
        fixture = new GroupingFixture(prisma);
        await fixture.create();
        const { alpha, beta, numeric } = fixture.ids.repositories;
        admin = await signIn('SYSTEM_ADMIN');
        manager = await signIn('MANAGER', [beta, numeric]);
        viewer = await signIn('VIEWER', [alpha]);
      },
    );
    afterAll(
      /** Releases the shared state. */ async () => {
        await api.stop();
      },
    );

    describe.each(cases)(
      '%s by %s',
      /** Groups scenarios for one field. */ (list, field) => {
        it.each(['admin', 'manager'])(
          'counts and selects the same records as the list for %s',
          /** Verifies that groups and list agree. */ async (user) => {
            const token = user === 'admin' ? admin : manager;
            const { body, status } = await group(token, list, field);
            if (user === 'manager' && refusedLists.includes(list)) {
              expect(status).toBe(403);
              return;
            }
            expect(status).toBe(200);
            const records = await total(token, list);
            expect(
              body.items.reduce(/** Add the records of one group. */ (sum, item) => sum + item._count._all, 0),
            ).toBe(records);
            // Only system administrators may see the delivery history.
            expect(records > 0).toBe(user === 'admin' || list !== 'notification-deliveries/query');

            for (const item of body.items) {
              const where = groupValueWhere(
                list,
                field as GroupFieldName<typeof list>,
                item[field] as boolean | string | null,
              );
              expect(await total(token, list, { where })).toBe(item._count._all);
            }
          },
        );

        it(
          'names related records and nothing else',
          /** Verifies the labels. */ async () => {
            const { body } = await group(admin, list, field);
            const values = body.items.flatMap(
              /** Skip the group without a value. */ (item) => (item[field] === null ? [] : [String(item[field])]),
            );
            if (!field.endsWith('Id') || field === 'ruleId') expect(body).not.toHaveProperty('labels');
            else expect(Object.keys(body.labels ?? {}).sort()).toEqual([...values].sort());
          },
        );
      },
    );

    it(
      'answers with the documented shape and sorts names instead of identifiers',
      /** Verifies the response. */ async () => {
        const { github, forgejo } = fixture.ids.accounts;
        const { body } = await get(
          admin,
          'repositories/group-by?by[0]=providerAccountId&orderBy[providerAccountId]=asc&_count[_all]=true&take=2&skip=0',
        );
        expect(body).toEqual({
          items: [
            { _count: { _all: 1 }, providerAccountId: forgejo },
            { _count: { _all: 2 }, providerAccountId: github },
          ],
          labels: { [forgejo]: 'Home Forgejo', [github]: 'Zeta GitHub' },
        });
      },
    );

    it.each([
      ['owner', { owner: 'asc' }, ['2026', 'acme']],
      ['owner', { owner: 'desc' }, ['acme', '2026']],
      ['owner', { _count: { _all: 'desc' } }, ['acme', '2026']],
      ['providerType', { providerType: 'asc' }, ['GITHUB', 'FORGEJO']],
      ['providerType', { providerType: 'desc' }, ['FORGEJO', 'GITHUB']],
      ['providerType', { _count: { _all: 'asc' } }, ['FORGEJO', 'GITHUB']],
    ])(
      'orders the groups of %s by %j',
      /** Verifies one order. */ async (field, orderBy, expected) => {
        const { body } = await group(admin, 'repositories', field, { orderBy });
        expect(body.items.map(/** Read the value. */ (item) => item[field])).toEqual(expected);
      },
    );

    it.each(['owner', 'providerAccountId', 'providerType'])(
      'pages the groups of %s without repeats',
      /** Verifies the range. */ async (field) => {
        const { body: all } = await group(admin, 'repositories', field);
        const pages = await Promise.all(
          all.items.map(
            /** Read one group per page. */ async (_, skip) =>
              (await group(admin, 'repositories', field, { skip, take: 1 })).body.items,
          ),
        );
        expect(pages.flat()).toEqual(all.items);
      },
    );

    it(
      'applies the filter, the search, and the labels of the list',
      /** Verifies the condition. */ async () => {
        const where = { enabled: true, providerAccount: { providerType: 'GITHUB' } };
        expect((await group(admin, 'repositories', 'owner', { where })).body.items).toEqual([
          { _count: { _all: 1 }, owner: 'acme' },
        ]);
        expect((await group(admin, 'repositories', 'owner', { search: '2026' })).body.items).toEqual([
          { _count: { _all: 1 }, owner: '2026' },
        ]);
        expect((await group(admin, 'issues', 'state', { labels: 'missing' })).body).toEqual({ items: [] });
      },
    );

    it(
      'keeps values that look like numbers or booleans and lists records without a value last',
      /** Verifies types and order. */ async () => {
        const { body } = await group(admin, 'issues', 'milestone', { orderBy: { milestone: 'desc' } });
        expect(body.items.map(/** Read the value. */ ({ milestone }) => milestone)).toEqual(['true', '2026', null]);
      },
    );

    it(
      'counts only the latest run of a workflow as a run that needs attention',
      /** Verifies the needs-attention view. */ async () => {
        const { body } = await group(viewer, 'workflow-runs/needs-attention', 'status');
        expect(body.items).toEqual([{ _count: { _all: 2 }, status: 'FAILED' }]);
      },
    );

    it(
      'lists the approvals of the dashboard and refuses groups by status',
      /** Verifies the approval queue. */ async () => {
        const queue = await get<{ items: { id: string }[] }>(viewer, 'workflow-runs/awaiting-approval?fields=id');
        const dashboard = await get<{ id: string }[]>(viewer, 'dashboard/awaiting-approval');
        expect(queue.body.items).toHaveLength(1);
        expect(queue.body.items).toEqual(dashboard.body.map(/** Keep the identifier. */ ({ id }) => ({ id })));
        expect(await total(viewer, 'workflow-runs/awaiting-approval', { search: 'missing' })).toBe(0);
        expect((await group(viewer, 'workflow-runs/awaiting-approval', 'status')).status).toBe(400);
      },
    );

    it(
      'separates repositories without a job and leaves out disabled repositories',
      /** Verifies job groups. */ async () => {
        const { body } = await group(admin, 'jobs/repository-sync', 'status');
        expect(body.items).toEqual([
          { _count: { _all: 1 }, status: 'RUNNING' },
          { _count: { _all: 1 }, status: null },
        ]);
      },
    );

    it(
      'counts the groups of a second level within the first',
      /** Verifies nested groups. */ async () => {
        const where = {
          AND: [
            groupValueWhere('issues', 'repositoryId', fixture.ids.repositories.alpha),
            groupValueWhere('issues', 'state', 'CLOSED'),
          ],
        };
        const { body } = await group(admin, 'issues', 'milestone', { where });
        expect(body.items).toEqual([
          { _count: { _all: 1 }, milestone: 'true' },
          { _count: { _all: 1 }, milestone: null },
        ]);
      },
    );

    it(
      'offers the security value of updates only to users with access to alerts',
      /** Verifies alert access. */ async () => {
        const denied = await group(viewer, 'package-updates', 'fixesSecurityAlert');
        expect(denied.status).toBe(400);
        expect((await group(viewer, 'security-alerts', 'severity')).status).toBe(403);

        const { id } = await prisma.user.findUniqueOrThrow({ where: { username: 'manager' } });
        const membership = await prisma.repositoryMembership.create({
          data: { repositoryId: fixture.ids.repositories.alpha, role: 'VIEWER', userId: id },
        });
        const { body } = await group(manager, 'package-updates', 'fixesSecurityAlert');
        await prisma.repositoryMembership.delete({ where: { id: membership.id } });
        expect(body.items).toContainEqual({ _count: { _all: 3 }, fixesSecurityAlert: null });
      },
    );

    it.each([
      ['notification-channels/query', ['encryptedUrl', 'urlScheme']],
      ['provider-accounts', ['encryptedAccessToken', 'baseUrl', 'displayName']],
      ['users', ['passwordHash', 'oidcSubject', 'username']],
    ])(
      'refuses to group %s by addresses and credentials',
      /** Verifies one list. */ async (list, hidden) => {
        for (const field of hidden) expect((await group(admin, list, field)).status).toBe(400);
      },
    );

    it(
      'does not reveal groups of repositories without access',
      /** Verifies the repository scope. */ async () => {
        const { body } = await group(viewer, 'repositories', 'providerAccountId');
        expect(body.items).toEqual([{ _count: { _all: 1 }, providerAccountId: fixture.ids.accounts.github }]);
        expect(JSON.stringify(body)).not.toContain('Forgejo');
      },
    );

    it.each([
      'by=["url"]',
      'by=["constructor"]',
      'by=["owner","enabled"]',
      'by=["owner"]&orderBy={"name":"asc"}',
      'by=["owner"]&orderBy={"owner":"up"}',
      'by=["owner"]&orderBy={"_count":"asc"}',
      'by=["owner"]&take=0',
      'by=["owner"]&take=1002',
      'by=["owner"]&having={"owner":"a"}',
      'by=["owner"]&where={"members":"a"}',
      '',
    ])(
      'refuses the request %j',
      /** Verifies one invalid request. */ async (query) => {
        expect((await get(admin, `repositories/group-by?${query}`)).status).toBe(400);
      },
    );
  },
);
