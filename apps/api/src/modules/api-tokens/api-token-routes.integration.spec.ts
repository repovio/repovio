import { apiTokenPermissions, isRunnerPermission, type ApiTokenPermission } from '@repovio/schemas';

import type { User } from '../../generated/prisma/client.js';
import { AuthService } from '../auth/auth.service.js';
import { ApiFixture } from './api-token.fixture.js';
import { ApiTokenService } from './api-token.service.js';

const readPermissions = apiTokenPermissions.filter(
  /** Excludes permissions that need a runner. */ (permission) => !isRunnerPermission(permission),
);

/** Every route that accepts API tokens, with the permissions of which one is sufficient. */
const openRoutes: Record<string, readonly ApiTokenPermission[]> = {};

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
describe('routes for API tokens', /** Shares one application with isolated records per scenario. */ () => {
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

  /** Create a token of the administrator. */
  async function issue(permissions: ApiTokenPermission[], repositoryIds: string[] = []): Promise<string> {
    const created = await fixture.app.get(ApiTokenService).create(admin, {
      allRepositories: repositoryIds.length === 0,
      name: 'Test',
      permissions,
      repositoryIds,
    });
    return created.token;
  }

  it('opens only the declared routes for a token with every permission of an administrator', /** Calls every registered route. */ async () => {
    const token = await issue([...readPermissions]);
    expect(fixture.routes.length).toBeGreaterThan(80);
    expect(fixture.routes).toEqual(expect.arrayContaining([...publicRoutes, ...Object.keys(openRoutes)]));

    const accepted: string[] = [];
    for (const route of fixture.routes) {
      if (publicRoutes.includes(route)) continue;
      const { statusCode } = await fixture.call(route, token);
      if (statusCode !== 401) accepted.push(route);
    }
    expect(accepted.sort()).toEqual(Object.keys(openRoutes).sort());
  });

  it('keeps sessions on protected routes and refuses unknown tokens', /** Verifies that the shared guard changes nothing for sessions. */ async () => {
    const { accessToken } = await fixture.app.get(AuthService).createSession(admin.id);
    expect((await fixture.call('GET /repositories', accessToken)).statusCode).toBe(200);
    expect((await fixture.call('GET /repositories', '')).statusCode).toBe(401);
    expect((await fixture.call('GET /repositories', `repovio_api_${'a'.repeat(43)}`)).statusCode).toBe(401);
  });
});
