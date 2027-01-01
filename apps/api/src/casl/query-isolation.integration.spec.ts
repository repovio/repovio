import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { groupFields, queryEnums, queryFields } from '@repovio/schemas';
import { ZodSerializerInterceptor, ZodValidationPipe } from 'nestjs-zod';
import { randomUUID } from 'node:crypto';

import { HttpExceptionFilter } from '../filters/http-exception.filter.js';
import { ApiTokenGuard } from '../modules/api-tokens/api-token.guard.js';
import { AuthModule } from '../modules/auth/auth.module.js';
import type { AuthenticatedUser } from '../modules/auth/types.js';
import { IssuesModule } from '../modules/issues/issues.module.js';
import { NotificationsModule } from '../modules/notifications/notifications.module.js';
import { PackageUpdatesModule } from '../modules/package-updates/package-updates.module.js';
import { ProvidersModule } from '../modules/providers/providers.module.js';
import { PullRequestsModule } from '../modules/pull-requests/pull-requests.module.js';
import { RepositoriesModule } from '../modules/repositories/repositories.module.js';
import { SecurityAlertsModule } from '../modules/security-alerts/security-alerts.module.js';
import { UpdateRequestsModule } from '../modules/update-requests/update-requests.module.js';
import { UserGroupsModule } from '../modules/user-groups/user-groups.module.js';
import { WorkflowRunsModule } from '../modules/workflow-runs/workflow-runs.module.js';
import { configureApiRoutes } from '../openapi/document.js';
import { PrismaExceptionFilter } from '../prisma/prisma-exception.filter.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { TestDatabaseService } from '../prisma/test-database.service.js';
import { PublicQueryPipe } from '../util/resource-contract.js';
import { WireInterceptor } from '../util/wire.interceptor.js';

type Query = Record<string, unknown>;
type Fields = Record<string, { type: string; list: boolean }>;
type Role = 'VIEWER' | 'MANAGER';
const models = queryFields as Record<string, Fields>;
const enums = queryEnums as Record<string, readonly string[]>;
const date = new Date('2026-11-01T00:00:00.000Z');
/** Text values that occur only in seeded data that neither viewers nor managers can read. */
const secrets = ['secret', 'https://example.com/secret', 'GITHUB_APP', 'ACTIVE'];

/** Provider account settings that only system administrators can read, in two variants that sort differently. */
const plainAccount = {
  authenticationMethod: 'TOKEN',
  baseUrl: 'https://a.example.com',
  enabled: true,
  githubInstallationId: null,
  githubInstallationState: null,
  lastSyncAt: date,
  oauthStatus: 'NONE',
};
const secretAccount = {
  authenticationMethod: 'GITHUB_APP',
  baseUrl: 'secret',
  enabled: false,
  githubInstallationId: '1',
  githubInstallationState: 'ACTIVE',
  lastSyncAt: new Date('2099-01-01T00:00:00.000Z'),
  oauthStatus: 'secret',
};

/** List routes with the model whose public query contract they accept. */
const lists = {
  issues: 'Issue',
  'jobs/repository-sync': 'Repository',
  'notification-channels/query': 'NotificationChannel',
  'package-updates': 'PackageUpdate',
  'pull-requests': 'PullRequest',
  repositories: 'Repository',
  'security-alerts': 'SecurityAlert',
  'update-requests': 'UpdateRequest',
  'workflow-runs': 'WorkflowRun',
  'workflow-runs/awaiting-approval': 'WorkflowRun',
  'workflow-runs/needs-attention': 'WorkflowRun',
} as const;
/** Lists with a group route. */
const groupedLists = (Object.keys(lists) as (keyof typeof lists)[]).filter(
  /** Keeps lists that support groups. */ (list) => list in groupFields,
);
/** Routes whose resources only system administrators may query. */
const adminRoutes = ['provider-accounts', 'user-groups', 'users'];

/** Relation filters sent by the tables of the web application, with the number of matching readable records. */
const tableFilters: [string, Query, number][] = [
  ...['issues', 'pull-requests', 'security-alerts', 'workflow-runs', 'workflow-runs/needs-attention'].flatMap(
    /** Applies the shared provider filter. */ (route): [string, Query, number][] => [
      [route, { repository: { providerAccount: { providerType: 'GITHUB' } } }, 2],
      [route, { repository: { providerAccount: { providerType: 'GITLAB' } } }, 0],
    ],
  ),
  ...['issues', 'pull-requests'].flatMap(
    /** Applies the filters shared by work items. */ (route): [string, Query, number][] => [
      [route, { author: { username: 'octocat' } }, 2],
      [route, { assignees: { some: { actor: { username: 'octocat' } } } }, 2],
      [route, { labels: { some: { label: { normalizedName: 'first' } } } }, 1],
    ],
  ),
  ['workflow-runs', { repository: { name: { contains: 'FIRST', mode: 'insensitive' } } }, 1],
];

/** Queries that disclosed unreadable data although the affected values never appeared in a response. */
const refused: [string, Query][] = [
  ['repositories', { where: { providerAccount: { repositories: { some: { name: 'secret' } } } } }],
  ['repositories', { where: { providerAccount: { baseUrl: { startsWith: 's' } } } }],
  ['repositories', { where: { memberships: { some: { user: { role: 'SYSTEM_ADMIN' } } } } }],
  ['repositories', { where: { memberships: { some: { role: 'MANAGER' } } } }],
  ['repositories', { include: { memberships: { where: { user: { role: 'SYSTEM_ADMIN' } } } } }],
  ['repositories', { select: { providerAccount: { select: { repositories: true } } } }],
  ['repositories', { orderBy: { providerAccount: { repositories: { _count: 'asc' } } } }],
  ['issues', { where: { author: { providerAccount: { repositories: { some: { name: 'secret' } } } } } }],
  ['notification-channels/query', { where: { recipients: { some: { user: { role: 'SYSTEM_ADMIN' } } } } }],
  [
    'notification-channels/query',
    { where: { eventSubscriptions: { some: { repositories: { some: { repository: { name: 'secret' } } } } } } },
  ],
];

/**
 * Derive one discriminating filter per public scalar and one existence filter per relation list.
 *
 * Following each model at most twice reaches a sibling record of the queried resource through a shared parent.
 */
function filtersFor(model: string, changedSince: string, visited: string[] = []): Query[] {
  const path = [...visited, model];
  return Object.entries(models[model]).flatMap(
    /** Builds the probes of one field. */ ([name, { type, list }]): Query[] => {
      if (type in models) {
        if (path.length > 4 || path.filter(/** Counts visits of the target. */ (item) => item === type).length > 1)
          return [];
        const nested = filtersFor(type, changedSince, path);
        return list
          ? [{}, ...nested].map(/** Asks for any matching related record. */ (some) => ({ [name]: { some } }))
          : nested.map(/** Descends into the single related record. */ (is) => ({ [name]: is }));
      }
      if (type in enums) return enums[type].map(/** Compares every enum value. */ (value) => ({ [name]: value }));
      if (type === 'Boolean') return [{ [name]: true }];
      if (type === 'DateTime') return [{ [name]: { gte: changedSince } }];
      if (type === 'String' && !/^id$|Id$/.test(name)) return [{ [name]: { in: secrets } }];
      return [];
    },
  );
}

/** Derive one sort per scalar reachable through single relations, and one count sort per relation list. */
function sortsFor(model: string, visited: string[] = []): Query[] {
  const path = [...visited, model];
  return Object.entries(models[model]).flatMap(
    /** Builds the sorts of one field. */ ([name, { type, list }]): Query[] => {
      if (!(type in models)) return [{ [name]: 'asc' }];
      if (list) return [{ [name]: { _count: 'asc' } }];
      if (path.length > 3 || path.includes(type)) return [];
      return sortsFor(type, path).map(/** Descends into the related record. */ (sort) => ({ [name]: sort }));
    },
  );
}

/** Prove that queries by non-administrators never depend on data that those callers cannot read. */
describe(
  'resource query isolation',
  /** Groups scenarios for resource query isolation. */ () => {
    let app: NestFastifyApplication;
    let prisma: PrismaService;
    let database: TestDatabaseService;
    let users: Record<Role, AuthenticatedUser>;
    let changedSince: string;
    let ids: Awaited<ReturnType<typeof seedRepository>>[];

    /** Create one repository with one record of every monitored resource. */
    async function seedRepository(name: string, providerAccountId: string, actorId: string) {
      const url = `https://example.com/${name}`;
      const times = { providerCreatedAt: date, providerUpdatedAt: date };
      const repository = await prisma.repository.create({
        data: { name, owner: 'fixture', providerAccountId, providerRepositoryId: name, url },
      });
      const repositoryId = repository.id;
      const label = await prisma.workItemLabel.create({ data: { name, normalizedName: name, repositoryId } });
      const item = {
        ...times,
        assignees: { create: { actorId } },
        authorId: actorId,
        labels: { create: { labelId: label.id } },
        number: '1',
        repositoryId,
        state: 'OPEN' as const,
        title: name,
        url,
      };
      const workflow = await prisma.workflow.create({
        data: { lastSeenAt: date, name, providerWorkflowId: name, repositoryId },
      });
      const update = { repositoryId, updateType: 'MINOR' as const };
      await prisma.packageUpdate.create({
        data: {
          ...update,
          currentVersion: '1.0.0',
          engineBranch: name,
          fixesSecurityAlert: true,
          manager: 'npm',
          manifest: name,
          newVersion: '1.1.0',
          packageName: name,
        },
      });
      await prisma.updateRequest.create({ data: update });
      return {
        'security-alerts': (
          await prisma.securityAlert.create({
            data: {
              ...times,
              kind: 'CODE',
              providerAlertId: name,
              providerUrl: url,
              repositoryId,
              severity: 'HIGH',
              state: 'OPEN',
              title: name,
            },
          })
        ).id,
        'workflow-runs': (
          await prisma.workflowRun.create({
            data: {
              completedAt: date,
              displayTitle: name,
              providerCreatedAt: date,
              providerRunId: name,
              repositoryId,
              scopeKey: name,
              status: 'FAILED',
              url,
              workflowId: workflow.id,
              workflowName: name,
            },
          })
        ).id,
        issues: (await prisma.issue.create({ data: { ...item, providerIssueId: name } })).id,
        'pull-requests': (
          await prisma.pullRequest.create({
            data: { ...item, providerPullRequestId: name, sourceBranch: 'topic', targetBranch: 'main' },
          })
        ).id,
        repositories: repositoryId,
      };
    }

    /** Request one API route as a non-administrator and keep only what the caller can observe. */
    async function get(role: Role, route: string, query: Record<string, unknown> = {}) {
      const params = new URLSearchParams(
        Object.entries(query).map(
          /** Encodes structured options as JSON. */ ([key, value]) => [
            key,
            typeof value === 'string' ? value : JSON.stringify(value),
          ],
        ),
      );
      const response = await app.inject({
        headers: { authorization: role },
        method: 'GET',
        url: `/api/v1/${route}?${params}`,
      });
      return { body: response.json(), status: response.statusCode };
    }

    /** Change every seeded value that viewers and managers cannot read, without touching what they can read. */
    async function changeUnreadableData(): Promise<void> {
      await prisma.repository.delete({ where: { id: ids[3].repositories } });
      await prisma.repository.update({ data: { name: 'renamed' }, where: { id: ids[2].repositories } });
      for (const username of ['colleague', 'recipient'])
        await prisma.user.update({
          data: {
            authProvider: 'OIDC',
            oidcIssuer: 'https://example.com',
            oidcSubject: username,
            passwordHash: null,
            role: 'VIEWER',
          },
          where: { username },
        });
      await prisma.repositoryMembership.updateMany({
        data: { role: 'VIEWER' },
        where: { user: { username: 'colleague' } },
      });
      await prisma.providerAccount.updateMany({ data: plainAccount, where: { displayName: 'b' } });
      await prisma.providerAccount.updateMany({ data: secretAccount, where: { displayName: 'a' } });
      await prisma.providerActor.updateMany({ data: { providerActorId: '2' } });
      await prisma.securityAlertSyncState.deleteMany();
    }

    /** Move every seeded run to the approval queue, which excludes runs that need attention. */
    async function prepareList(list: string): Promise<void> {
      if (list === 'workflow-runs/awaiting-approval')
        await prisma.workflowRun.updateMany({ data: { awaitingApproval: true, changeRequestState: 'OPEN' } });
    }

    /** Return the probes whose response differs after a change of unreadable data, and the unfiltered response. */
    async function findLeaks(probes: Query[], request: (probe: Query) => ReturnType<typeof get>) {
      const before = await Promise.all(probes.map(request));
      // A refused probe would compare equal without testing anything.
      expect(new Set(before.map(/** Projects the status. */ ({ status }) => status)).size).toBe(1);
      await changeUnreadableData();
      const after = await Promise.all(probes.map(request));
      return {
        leaks: probes.filter(
          /** Keeps probes with a changed response. */ (_, index) =>
            JSON.stringify(after[index]) !== JSON.stringify(before[index]),
        ),
        unfiltered: before[0],
      };
    }

    beforeAll(
      /** Starts the real controllers, validation, and query services with a synthetic session. */ async () => {
        const moduleRef = await Test.createTestingModule({
          imports: [
            PrismaModule,
            AuthModule,
            IssuesModule,
            NotificationsModule,
            PackageUpdatesModule,
            ProvidersModule,
            PullRequestsModule,
            RepositoriesModule,
            SecurityAlertsModule,
            UpdateRequestsModule,
            UserGroupsModule,
            WorkflowRunsModule,
          ],
        })
          .overrideGuard(ApiTokenGuard)
          .useValue({
            /** Resolves the synthetic session named by the authorization header. */
            canActivate(context: ExecutionContext) {
              const request = context
                .switchToHttp()
                .getRequest<{ headers: { authorization: Role }; user: AuthenticatedUser }>();
              request.user = users[request.headers.authorization];
              return true;
            },
          })
          .compile();
        app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
        configureApiRoutes(app);
        app.useGlobalPipes(new PublicQueryPipe(), new ZodValidationPipe());
        app.useGlobalInterceptors(new ZodSerializerInterceptor(app.get(Reflector)), new WireInterceptor());
        app.useGlobalFilters(new PrismaExceptionFilter(), new HttpExceptionFilter());
        await app.init();
        await app.getHttpAdapter().getInstance().ready();
        prisma = app.get(PrismaService);
        database = app.get(TestDatabaseService);
      },
    );
    afterAll(/** Closes the application and its database connection. */ async () => app?.close());

    beforeEach(
      /** Seeds two readable and two unreadable repositories that share provider accounts and people. */ async () => {
        await database.cleanup();
        const account = { encryptedAccessToken: 'synthetic', providerType: 'GITHUB' as const };
        const accounts = [
          await prisma.providerAccount.create({ data: { ...account, ...plainAccount, displayName: 'a' } }),
          await prisma.providerAccount.create({ data: { ...account, ...secretAccount, displayName: 'b' } }),
        ];
        const actors = [];
        for (const { id } of accounts)
          actors.push(
            await prisma.providerActor.create({
              data: { providerAccountId: id, providerActorId: '1', username: 'octocat' },
            }),
          );
        ids = [];
        for (const [index, name] of ['first', 'second', 'secret', 'secret'].entries())
          ids.push(await seedRepository(name, accounts[index % 2].id, actors[index % 2].id));
        await prisma.securityAlertSyncState.create({
          data: { availability: 'AVAILABLE', kind: 'CODE', repositoryId: ids[0].repositories },
        });

        const [viewer, manager, colleague, recipient] = await Promise.all(
          (
            [
              ['viewer', 'VIEWER'],
              ['manager', 'MANAGER'],
              ['colleague', 'SYSTEM_ADMIN'],
              ['recipient', 'SYSTEM_ADMIN'],
            ] as const
          ).map(
            /** Creates one synthetic account. */ ([username, role]) =>
              prisma.user.create({ data: { passwordHash: 'synthetic', role, username } }),
          ),
        );
        for (const { repositories: repositoryId } of ids.slice(0, 2))
          await prisma.repositoryMembership.createMany({
            data: [
              { repositoryId, role: 'VIEWER', userId: viewer.id },
              { repositoryId, role: 'MANAGER', userId: manager.id },
              { repositoryId, role: 'MANAGER', userId: colleague.id },
            ],
          });
        await prisma.notificationChannel.create({
          data: {
            eventSubscriptions: {
              create: {
                eventType: 'ISSUE_OPENED',
                repositories: { create: { repositoryId: ids[2].repositories } },
                workflowPatterns: [],
              },
            },
            deliveries: { create: { deduplicationKey: 'delivery', repositoryId: ids[2].repositories } },
            name: 'channel',
            recipients: { create: { userId: recipient.id } },
          },
        });
        users = {
          MANAGER: { authProvider: 'LOCAL', id: manager.id, role: 'MANAGER', username: 'manager' },
          VIEWER: { authProvider: 'LOCAL', id: viewer.id, role: 'VIEWER', username: 'viewer' },
        };
        changedSince = new Date().toISOString();
      },
    );

    describe.each(['VIEWER', 'MANAGER'] as const)(
      'for a %s session',
      /** Groups the scenarios of one role. */ (role) => {
        it.each(Object.entries(lists))(
          'keeps every filter and sort of %s independent of unreadable data',
          /** Compares all public query paths before and after unreadable data changes. */ async (route, model) => {
            await prepareList(route);
            const probes = [
              {},
              ...(['package-updates', 'update-requests'].includes(route) ? [] : [{ search: 'secret' }]),
              ...filtersFor(model, changedSince).map(/** Uses the probe as filter. */ (where) => ({ where })),
              ...sortsFor(model)
                // The API refuses this order because it would disclose alerts.
                .filter(/** Keeps supported sorts. */ (orderBy) => !('fixesSecurityAlert' in orderBy))
                .map(/** Uses the probe as sort. */ (orderBy) => ({ orderBy: [orderBy, { id: 'asc' }] })),
            ];
            const { leaks, unfiltered } = await findLeaks(
              probes,
              /** Requests one page. */ (probe) => get(role, route, probe),
            );
            if (route === 'security-alerts' && role === 'VIEWER') expect(unfiltered.status).toBe(403);
            else expect(unfiltered.body.items.length).toBeGreaterThan(0);
            expect(leaks).toEqual([]);
          },
          30_000,
        );

        it.each(groupedLists)(
          'keeps every filter and group of %s independent of unreadable data',
          /** Compares all public group queries before and after unreadable data changes. */ async (list) => {
            await prepareList(list);
            const fields: readonly string[] = groupFields[list as keyof typeof groupFields];
            const probes = [
              ...fields
                // Viewers cannot read alerts, so the API refuses this group for them.
                .filter(/** Keeps supported groups. */ (by) => role === 'MANAGER' || by !== 'fixesSecurityAlert')
                .flatMap(
                  /** Requests the groups in both orders. */ (by) => [
                    { by: [by], orderBy: { [by]: 'asc' } },
                    { by: [by], orderBy: { _count: { _all: 'desc' } } },
                  ],
                ),
              ...filtersFor(lists[list], changedSince).map(
                /** Uses the probe as filter. */ (where) => ({ by: [fields[0]], where }),
              ),
            ];
            const { leaks, unfiltered } = await findLeaks(
              probes,
              /** Requests the group counts. */ (probe) => get(role, `${list}/group-by`, probe),
            );
            if (list === 'security-alerts' && role === 'VIEWER') expect(unfiltered.status).toBe(403);
            else expect(unfiltered.body.items[0]._count._all).toBeGreaterThan(0);
            expect(leaks).toEqual([]);
          },
          30_000,
        );

        it.each(['issues', 'pull-requests', 'repositories', 'security-alerts', 'workflow-runs'] as const)(
          'answers a cursor on an unreadable record of %s like a cursor on a missing record',
          /** Prevents positioning by unreadable records. */ async (route) => {
            for (const orderBy of [{ id: 'asc' }, { id: 'desc' }, { createdAt: 'desc' }]) {
              const missing = await get(role, route, { cursor: { id: randomUUID() }, orderBy });
              expect(await get(role, route, { cursor: { id: ids[2][route] }, orderBy })).toEqual(missing);
            }
            if (route === 'security-alerts' && role === 'VIEWER') return;
            const readable = await get(role, route, { cursor: { id: ids[0][route] }, orderBy: { createdAt: 'asc' } });
            expect(readable.body.items).toHaveLength(2);
            expect((await get(role, route, { cursor: { id: 'malformed' } })).status).toBe(400);
          },
        );

        it.each(tableFilters)(
          'still filters %s by %j',
          /** Verifies the relation filters of the web application. */ async (route, where, count) => {
            const { body, status } = await get(role, route, { where });
            if (route === 'security-alerts' && role === 'VIEWER') expect(status).toBe(403);
            else expect(body.meta?.itemCount).toBe(count);
          },
        );

        it.each(refused)(
          'refuses a query of %s by %j',
          /** Verifies that former disclosure paths are no part of the public contract. */ async (route, query) => {
            expect((await get(role, route, query)).status).toBe(400);
          },
        );

        it(
          'returns no notification deliveries',
          /** Verifies that only administrators read the delivery history. */ async () => {
            for (const query of [{}, { search: 'secret' }, { where: { kind: 'EVENT' } }]) {
              const { body, status } = await get(role, 'notification-deliveries/query', query);
              expect(status).toBe(200);
              expect(body).toMatchObject({ items: [], meta: { itemCount: 0 } });
            }
            const groups = await get(role, 'notification-deliveries/query/group-by', { by: ['repositoryId'] });
            expect(groups).toEqual({ body: { items: [], labels: {} }, status: 200 });
          },
        );

        it.each(adminRoutes)(
          'denies %s',
          /** Verifies that administrator resources stay unavailable. */ async (route) => {
            expect((await get(role, route)).status).toBe(403);
          },
        );
      },
    );
  },
);
