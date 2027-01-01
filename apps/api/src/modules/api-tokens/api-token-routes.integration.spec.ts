import { apiTokenPermissions, isRunnerPermission, type ApiTokenPermission } from '@repovio/schemas';

import type { User } from '../../generated/prisma/client.js';
import { AuthService } from '../auth/auth.service.js';
import { ApiFixture } from './api-token.fixture.js';
import { ApiTokenService } from './api-token.service.js';

/** Every route that accepts API tokens, with the permissions of which one is sufficient. */
const openRoutes: Record<string, readonly ApiTokenPermission[]> = {
  'GET /issues': ['work-items:read'],
  'GET /issues/:id': ['work-items:read'],
  'GET /issues/filter-options': ['work-items:read'],
  'GET /issues/summary': ['work-items:read'],
  'GET /package-updates': ['packages:read'],
  'GET /package-updates/overview': ['packages:read'],
  'GET /pull-requests': ['work-items:read'],
  'GET /pull-requests/:id': ['work-items:read'],
  'GET /pull-requests/filter-options': ['work-items:read'],
  'GET /pull-requests/summary': ['work-items:read'],
  'GET /repositories': ['repositories:read'],
  'GET /repositories/:id': ['repositories:read'],
  'GET /runner/repositories': ['runner:packages', 'runner:labels', 'runner:merge', 'runner:agent'],
  'GET /security-alerts': ['security-alerts:read'],
  'GET /security-alerts/:id': ['security-alerts:read'],
  'GET /security-alerts/filter-options': ['security-alerts:read'],
  'GET /security-alerts/summary': ['security-alerts:read'],
  'GET /update-requests': ['packages:read'],
  'GET /update-requests/:id': ['packages:read'],
  'GET /workflow-runs': ['workflow-runs:read'],
  'GET /workflow-runs/awaiting-approval': ['workflow-runs:read'],
  'GET /workflow-runs/needs-attention': ['workflow-runs:read'],
  'GET /work-items': ['work-items:read'],
  'GET /work-items/:id': ['work-items:read'],
  'GET /work-items/:id/comments': ['work-items:read'],
  'GET /work-items/summary': ['work-items:read'],
  'POST /runner/jobs/:id/heartbeat': ['runner:packages'],
  'POST /runner/jobs/:id/result': ['runner:packages'],
  'POST /runner/jobs/claim': ['runner:packages'],
  'POST /runner/work-item-tasks/:id/heartbeat': ['runner:labels', 'runner:merge', 'runner:agent'],
  'POST /runner/work-item-tasks/:id/result': ['runner:labels', 'runner:merge', 'runner:agent'],
  'POST /runner/work-item-tasks/claim': ['runner:labels', 'runner:merge', 'runner:agent'],
  'PUT /runner/repositories/:id/inventory': ['runner:packages'],
};

/** Answers of permitted writes to an empty body. Reads answer 200, or 404 for an unknown record. */
const writeStatus: Record<string, number> = {
  'POST /runner/jobs/:id/heartbeat': 400,
  'POST /runner/jobs/:id/result': 400,
  'POST /runner/jobs/claim': 204,
  'POST /runner/work-item-tasks/:id/heartbeat': 400,
  'POST /runner/work-item-tasks/:id/result': 400,
  'POST /runner/work-item-tasks/claim': 400,
  'PUT /runner/repositories/:id/inventory': 400,
};

/** Routes without authentication or with their own. They ignore API tokens. */
const publicRoutes = [
  'GET /api/health',
  'GET /auth/oidc/callback',
  'GET /auth/oidc/start',
  'GET /auth/oidc/status',
  'GET /auth/setup-status',
  'GET /provider-accounts/oauth/callback',
  'POST /api/webhooks/github-app',
  'POST /auth/oidc/exchange',
  'POST /auth/setup',
  'POST /auth/signin',
  'POST /webhooks/github-app',
];

/** Compares the registered routes with the contract, so that no route opens unnoticed. */
describe(
  'routes for API tokens',
  /** Shares one application with isolated records per scenario. */ () => {
    let fixture: ApiFixture;
    let admin: User;

    beforeAll(
      /** Starts the complete API. */ async () => {
        fixture = await ApiFixture.start();
      },
    );
    beforeEach(
      /** Creates the owner of the tokens. */ async () => {
        await fixture.reset();
        admin = await fixture.createUser('admin', 'SYSTEM_ADMIN');
      },
    );
    afterAll(/** Closes the application. */ async () => fixture.stop());

    /** Create a token of the administrator, for a new runner if a permission needs one. */
    async function issue(permissions: ApiTokenPermission[], repositoryIds: string[] = []): Promise<string> {
      const runner = permissions.some(isRunnerPermission)
        ? await fixture.db.runner.create({ data: { name: 'Test' } })
        : null;
      const created = await fixture.app.get(ApiTokenService).create(admin, {
        allRepositories: repositoryIds.length === 0,
        name: 'Test',
        permissions,
        repositoryIds,
        runnerId: runner?.id,
      });
      return created.token;
    }

    it(
      'opens only the declared routes for a token with every permission of an administrator',
      /** Calls every registered route. */ async () => {
        const token = await issue([...apiTokenPermissions]);
        expect(fixture.routes.length).toBeGreaterThan(80);
        expect(fixture.routes).toEqual(expect.arrayContaining([...publicRoutes, ...Object.keys(openRoutes)]));

        const accepted: string[] = [];
        for (const route of fixture.routes) {
          if (publicRoutes.includes(route)) continue;
          const { statusCode } = await fixture.call(route, token);
          if (statusCode !== 401) accepted.push(route);
        }
        expect(accepted.sort()).toEqual(Object.keys(openRoutes).sort());
      },
    );

    it(
      'answers each open route only with its permission',
      /** Verifies the answer with and 403 without the permission. */ async () => {
        for (const [route, permissions] of Object.entries(openRoutes)) {
          const others = apiTokenPermissions.filter(
            /** Keeps permissions of other routes. */ (permission) => !permissions.includes(permission),
          );
          expect([route, (await fixture.call(route, await issue(others))).statusCode]).toEqual([route, 403]);
          for (const permission of permissions) {
            const { statusCode } = await fixture.call(route, await issue([permission]));
            expect([route, statusCode]).toEqual([route, writeStatus[route] ?? (route.includes(':id') ? 404 : 200)]);
          }
        }
      },
    );

    describe(
      'with records in two repositories',
      /** Verifies the boundary of a selection and of managed repositories. */ () => {
        let first: string;
        let second: string;

        beforeEach(
          /** Creates the same records in both repositories. */ async () => {
            first = await fixture.createRepository('first');
            second = await fixture.createRepository('second');
            const now = new Date();
            for (const repositoryId of [first, second]) {
              const item = {
                number: '1',
                providerCreatedAt: now,
                providerUpdatedAt: now,
                repositoryId,
                url: 'https://x.test',
              };
              const title = `Record of ${repositoryId}`;
              await fixture.db.issue.create({ data: { ...item, providerIssueId: '1', state: 'OPEN', title } });
              await fixture.db.pullRequest.create({
                data: {
                  ...item,
                  providerPullRequestId: '1',
                  sourceBranch: 'a',
                  state: 'OPEN',
                  targetBranch: 'main',
                  title,
                },
              });
              await fixture.db.securityAlert.create({
                data: {
                  kind: 'CODE',
                  providerAlertId: '1',
                  providerCreatedAt: now,
                  providerUpdatedAt: now,
                  repositoryId,
                  severity: 'HIGH',
                  state: 'OPEN',
                  title,
                  providerUrl: 'https://x.test',
                },
              });
            }
            await fixture.createUser('member', 'VIEWER', [first]);
          },
        );

        /** Read the items of a list route. */
        async function list(route: string, token: string, where?: object) {
          const query = where && `?where=${encodeURIComponent(JSON.stringify(where))}`;
          const response = await fixture.call(route, token, { query });
          return { items: response.json<{ items?: Array<{ id: string; repositoryId?: string }> }>().items, response };
        }

        it(
          'returns records of the selected repository only',
          /** Verifies lists, details, and guessed filters. */ async () => {
            const token = await issue(['repositories:read', 'work-items:read', 'security-alerts:read'], [first]);
            const all = await issue(['work-items:read', 'security-alerts:read']);
            for (const route of ['GET /issues', 'GET /pull-requests', 'GET /security-alerts']) {
              const visible = (await list(route, token)).items;
              expect(visible).toEqual([expect.objectContaining({ repositoryId: first })]);
              const hidden = (await list(route, all)).items?.find(
                /** Finds the record outside the selection. */ ({ repositoryId }) => repositoryId === second,
              );
              expect((await list(route, token, { repositoryId: second })).items).toEqual([]);
              expect((await fixture.call(`${route}/:id`, token, { id: visible?.[0]?.id })).statusCode).toBe(200);
              expect((await fixture.call(`${route}/:id`, token, { id: hidden?.id })).statusCode).toBe(404);
            }
            expect((await list('GET /repositories', token)).items).toEqual([expect.objectContaining({ id: first })]);
            expect((await fixture.call('GET /repositories/:id', token, { id: second })).statusCode).toBe(404);
            expect((await fixture.call('GET /security-alerts/summary', token)).json()).toMatchObject({
              open: { CODE: 1 },
            });
          },
        );

        it(
          'never returns repository members',
          /** Verifies list and detail for a token and a session. */ async () => {
            const token = await issue(['repositories:read']);
            const { accessToken } = await fixture.app.get(AuthService).createSession(admin.id);
            for (const route of ['GET /repositories', 'GET /repositories/:id']) {
              expect((await fixture.call(route, token, { id: first })).body).not.toContain('member"');
              expect((await fixture.call(route, accessToken, { id: first })).body).toContain('"username":"member"');
            }
          },
        );

        it(
          'refuses filters that would disclose other data',
          /** Verifies JSON and dotted notation of refused relations. */ async () => {
            const token = await issue(['repositories:read', 'work-items:read'], [first]);
            const members = { memberships: { some: { user: { username: 'member' } } } };
            const siblings = { providerAccount: { repositories: { some: { name: 'second' } } } };
            for (const where of [members, siblings, { NOT: [members] }, { OR: [{ AND: siblings }] }]) {
              expect((await list('GET /repositories', token, where)).response.statusCode).toBe(400);
              expect((await list('GET /issues', token, { repository: where })).response.statusCode).toBe(400);
            }
            for (const query of [
              '?where.repository.memberships.some.role=MANAGER',
              '?where[repository][memberships][some][role]=MANAGER',
              `?orderBy=${encodeURIComponent('{"repository":{"memberships":{"_count":"asc"}}}')}`,
              `?include=${encodeURIComponent('{"repository":{"include":{"memberships":true}}}')}`,
            ])
              expect([query, (await fixture.call('GET /issues', token, { query })).statusCode]).toEqual([query, 400]);
            expect((await list('GET /issues', token, { repository: { name: 'first' } })).items).toHaveLength(1);
          },
        );

        it(
          'limits security alerts to managed repositories',
          /** Verifies the current role of the owner. */ async () => {
            admin = await fixture.createUser('manager', 'MANAGER', [first]);
            await fixture.db.repositoryMembership.create({
              data: { repositoryId: second, role: 'VIEWER', userId: admin.id },
            });
            const token = await issue(['security-alerts:read']);
            expect((await list('GET /security-alerts', token)).items).toEqual([
              expect.objectContaining({ repositoryId: first }),
            ]);
            const options = await fixture.call('GET /security-alerts/filter-options', token);
            expect(options.json()).toMatchObject({ repositories: [{ id: first }] });
            await fixture.db.user.update({ data: { role: 'VIEWER' }, where: { id: admin.id } });
            expect((await list('GET /security-alerts', token)).items).toEqual([]);
          },
        );
      },
    );

    it(
      'keeps sessions on protected routes and refuses unknown tokens',
      /** Verifies that the shared guard changes nothing for sessions. */ async () => {
        const { accessToken } = await fixture.app.get(AuthService).createSession(admin.id);
        expect((await fixture.call('GET /repositories', accessToken)).statusCode).toBe(200);
        expect((await fixture.call('GET /repositories', '')).statusCode).toBe(401);
        expect((await fixture.call('GET /repositories', `repovio_api_${'a'.repeat(43)}`)).statusCode).toBe(401);
      },
    );
  },
);
