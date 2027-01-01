import type { ApiTokenPermission } from '@repovio/schemas';

import type { User } from '../../generated/prisma/client.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import { ApiFixture } from '../api-tokens/api-token.fixture.js';
import { ApiTokenService } from '../api-tokens/api-token.service.js';
import { AuthService } from '../auth/auth.service.js';
import { McpTokenService } from '../mcp/mcp-token.service.js';

const route = 'GET /runner/repositories';

/** Exercises the interface that external runners call. */
describe(
  'Runner interface',
  /** Shares one application with isolated records per scenario. */ () => {
    let fixture: ApiFixture;
    let db: PrismaService;
    let admin: User;
    let first: string;
    let second: string;
    let runnerId: string;

    beforeAll(
      /** Starts the complete API. */ async () => {
        fixture = await ApiFixture.start();
        db = fixture.db;
      },
    );
    beforeEach(
      /** Creates a runner for two of three repositories. */ async () => {
        await fixture.reset();
        second = await fixture.createRepository('second');
        first = await fixture.createRepository('first');
        await fixture.createRepository('unassigned');
        admin = await fixture.createUser('admin', 'SYSTEM_ADMIN');
        const { id } = await db.runner.create({
          data: { name: 'Builder', repositories: { create: [{ repositoryId: first }, { repositoryId: second }] } },
        });
        runnerId = id;
      },
    );
    afterAll(/** Closes the application. */ async () => fixture.stop());

    /** Create a token of the administrator for the runner or for reading only. */
    async function issue(permissions: ApiTokenPermission[], repositoryIds: string[] = []): Promise<string> {
      const { token } = await fixture.app.get(ApiTokenService).create(admin, {
        allRepositories: repositoryIds.length === 0,
        name: 'Test',
        permissions,
        repositoryIds,
        runnerId: permissions[0]?.startsWith('runner:') ? runnerId : null,
      });
      return token;
    }

    /** Read the names of the returned repositories. */
    async function names(token: string): Promise<string[]> {
      const response = await fixture.call(route, token);
      expect(response.statusCode).toBe(200);
      return response.json<Array<{ name: string }>>().map(/** Projects the name. */ ({ name }) => name);
    }

    it(
      'returns assigned repositories without credentials and stores the contact',
      /** Verifies the contract. */ async () => {
        const response = await fixture.call(route, await issue(['runner:packages']));
        expect(response.json()).toEqual([
          {
            baseUrl: null,
            codingAgent: 'OPENCODE',
            codingProjectKey: null,
            id: first,
            name: 'first',
            owner: 'fixture',
            providerType: 'GITHUB',
          },
          {
            baseUrl: null,
            codingAgent: 'OPENCODE',
            codingProjectKey: null,
            id: second,
            name: 'second',
            owner: 'fixture',
            providerType: 'GITHUB',
          },
        ]);
        const { lastSeenAt } = await db.runner.findUniqueOrThrow({ where: { id: runnerId } });
        expect(Math.abs(Date.now() - Number(lastSeenAt))).toBeLessThan(10_000);
      },
    );

    it(
      'applies the assignment, the selection of the token, and disabled repositories',
      /** Verifies every boundary. */ async () => {
        const all = await issue(['runner:labels']);
        const selected = await issue(['runner:labels'], [first]);
        expect(await names(all)).toEqual(['first', 'second']);
        expect(await names(selected)).toEqual(['first']);
        await db.repository.update({ data: { enabled: false }, where: { id: first } });
        expect(await names(all)).toEqual(['second']);
        expect(await names(selected)).toEqual([]);
        await db.runnerRepository.deleteMany();
        expect(await names(all)).toEqual([]);
      },
    );

    it(
      'refuses sessions, MCP tokens, and tokens without a runner',
      /** Verifies that no contact is stored. */ async () => {
        const { accessToken } = await fixture.app.get(AuthService).createSession(admin.id);
        const mcp = await fixture.app.get(McpTokenService).create(admin, { name: 'MCP' });
        for (const credential of [accessToken, mcp.token, 'invalid'])
          expect((await fixture.call(route, credential)).statusCode).toBe(401);
        expect((await fixture.call(route, await issue(['repositories:read']))).statusCode).toBe(403);
        expect((await db.runner.findUniqueOrThrow({ where: { id: runnerId } })).lastSeenAt).toBeNull();
      },
    );
  },
);
