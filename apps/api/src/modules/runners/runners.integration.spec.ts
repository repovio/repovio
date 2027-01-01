import type { ApiToken, CreateApiToken, Runner } from '@repovio/schemas';

import type { User, UserRole } from '../../generated/prisma/client.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import { ApiFixture } from '../api-tokens/api-token.fixture.js';
import { ApiTokenService } from '../api-tokens/api-token.service.js';
import { AuthService } from '../auth/auth.service.js';

/** Exercises runner administration and the binding of tokens through HTTP and PostgreSQL. */
describe(
  'Runner administration',
  /** Shares one application with isolated records per scenario. */ () => {
    let fixture: ApiFixture;
    let db: PrismaService;
    let tokens: ApiTokenService;
    let admin: User;
    let session: string;
    let first: string;
    let second: string;

    beforeAll(
      /** Starts the complete API. */ async () => {
        fixture = await ApiFixture.start();
        db = fixture.db;
        tokens = fixture.app.get(ApiTokenService);
      },
    );
    beforeEach(
      /** Creates two repositories and an administrator. */ async () => {
        await fixture.reset();
        first = await fixture.createRepository('first');
        second = await fixture.createRepository('second');
        admin = await fixture.createUser('admin', 'SYSTEM_ADMIN');
        session = await signIn(admin);
      },
    );
    afterAll(/** Closes the application. */ async () => fixture.stop());

    /** Create a session of a user. */
    async function signIn(user: User): Promise<string> {
      return (await fixture.app.get(AuthService).createSession(user.id)).accessToken;
    }

    /** Register a runner for the given repositories. */
    async function createRunner(repositoryIds: string[], name = 'Builder'): Promise<Runner> {
      const response = await fixture.call('POST /runners', session, { payload: { name, repositoryIds } });
      expect(response.statusCode).toBe(201);
      return response.json<Runner>();
    }

    /** Build the input of a token for a runner. */
    function tokenInput(runnerId: string, overrides: Partial<CreateApiToken> = {}): CreateApiToken {
      return {
        allRepositories: true,
        name: 'Builder',
        permissions: ['runner:packages'],
        repositoryIds: [],
        runnerId,
        ...overrides,
      };
    }

    it(
      'registers and lists runners without any credential',
      /** Verifies the public contract. */ async () => {
        const runner = await createRunner([second, first], '  Builder ');
        expect(runner).toEqual({
          createdAt: expect.any(String) as string,
          id: expect.any(String) as string,
          lastSeenAt: null,
          name: 'Builder',
          repositories: [
            { id: first, name: 'first', owner: 'fixture' },
            { id: second, name: 'second', owner: 'fixture' },
          ],
          revokedAt: null,
        });
        const list = await fixture.call('GET /runners', session);
        expect(list.json()).toEqual([runner]);
        expect(list.body).not.toMatch(/token/i);
      },
    );

    it(
      'registers a runner with only a name and keeps its assignments when it is renamed',
      /** Verifies the requests of the web application. */ async () => {
        const created = await fixture.call('POST /runners', session, { payload: { name: 'Builder' } });
        expect(created.statusCode).toBe(201);
        const { id, repositories } = created.json<Runner>();
        expect(repositories).toEqual([]);
        await fixture.call('PUT /repositories/:id/runner', session, { id: first, payload: { runnerId: id } });
        const renamed = await fixture.call('PATCH /runners/:id', session, { id, payload: { name: 'New' } });
        expect(renamed.json()).toMatchObject({ name: 'New', repositories: [{ id: first }] });
      },
    );

    it.each<UserRole>(['MANAGER', 'VIEWER'])(
      'refuses administration to the role %s',
      /** Verifies that only system administrators manage runners. */ async (role) => {
        const { id } = await createRunner([]);
        const caller = await signIn(await fixture.createUser('other', role, [first]));
        for (const route of ['GET /runners', 'POST /runners', 'PATCH /runners/:id', 'DELETE /runners/:id'])
          expect(
            (await fixture.call(route, caller, { id, payload: { name: 'Other', repositoryIds: [] } })).statusCode,
          ).toBe(403);
        expect(await db.runner.findMany({ select: { name: true, revokedAt: true } })).toEqual([
          { name: 'Builder', revokedAt: null },
        ]);
      },
    );

    it(
      'replaces assignments but keeps a repository on one runner',
      /** Verifies changes, conflicts, and invalid input. */ async () => {
        const runner = await createRunner([first]);
        const other = await createRunner([]);
        const conflict = { payload: { name: 'Changed', repositoryIds: [first] } };
        expect((await fixture.call('POST /runners', session, conflict)).statusCode).toBe(409);
        expect((await fixture.call('PATCH /runners/:id', session, { id: other.id, ...conflict })).statusCode).toBe(409);
        expect((await db.runner.findUniqueOrThrow({ where: { id: other.id } })).name).toBe('Builder');

        const kept = await db.runnerRepository.findFirstOrThrow();
        const extended = await fixture.call('PATCH /runners/:id', session, {
          id: runner.id,
          payload: { repositoryIds: [first, second] },
        });
        expect(extended.json<Runner>().repositories).toHaveLength(2);
        expect((await db.runnerRepository.findUniqueOrThrow({ where: { repositoryId: first } })).id).toBe(kept.id);

        const renamed = await fixture.call('PATCH /runners/:id', session, { id: runner.id, payload: { name: 'New' } });
        expect(renamed.json()).toMatchObject({ name: 'New', repositories: [{ id: first }, { id: second }] });
        const reduced = await fixture.call('PATCH /runners/:id', session, {
          id: runner.id,
          payload: { repositoryIds: [second] },
        });
        expect(reduced.json()).toMatchObject({ name: 'New', repositories: [{ id: second }] });

        for (const payload of [
          { repositoryIds: [crypto.randomUUID()] },
          { repositoryIds: [first, first] },
          { name: ' ' },
        ])
          expect((await fixture.call('PATCH /runners/:id', session, { id: runner.id, payload })).statusCode).toBe(400);
        expect((await fixture.call('PATCH /runners/:id', session, { payload: { name: 'New' } })).statusCode).toBe(404);
      },
    );

    it(
      'assigns a repository once with parallel requests',
      /** Verifies that the database settles races. */ async () => {
        const responses = await Promise.all(
          Array.from(
            { length: 6 },
            /** Requests the same repository. */ (_, index) =>
              fixture.call('POST /runners', session, { payload: { name: `Runner ${index}`, repositoryIds: [first] } }),
          ),
        );
        const codes = responses.map(/** Projects the status. */ ({ statusCode }) => statusCode);
        expect(codes.toSorted()).toEqual([201, 409, 409, 409, 409, 409]);
        expect(await db.runner.count()).toBe(1);
        expect(await db.runnerRepository.count()).toBe(1);
      },
    );

    describe(
      'assignment from a repository',
      /** Groups scenarios of the route for one repository. */ () => {
        /** Assign a runner to a repository and return the status. */
        async function assign(id: string, runnerId: string | null, caller = session): Promise<number> {
          return (await fixture.call('PUT /repositories/:id/runner', caller, { id, payload: { runnerId } })).statusCode;
        }

        it(
          'moves the access to the new runner and ends it without one',
          /** Verifies each change with the next request of both runners. */ async () => {
            const [before, after] = [await createRunner([first, second]), await createRunner([])];
            const [old, current] = [
              (await tokens.create(admin, tokenInput(before.id))).token,
              (await tokens.create(admin, tokenInput(after.id))).token,
            ];

            /** Read the names of the repositories that both runners can access. */
            async function access(): Promise<string[][]> {
              return Promise.all(
                [old, current].map(
                  /** Reads the repositories of one runner. */ async (token) =>
                    (await fixture.call('GET /runner/repositories', token))
                      .json<Array<{ name: string }>>()
                      .map(/** Projects the name. */ ({ name }) => name),
                ),
              );
            }
            expect(await access()).toEqual([['first', 'second'], []]);
            expect(await assign(first, after.id)).toBe(204);
            expect(await access()).toEqual([['second'], ['first']]);
            expect(await assign(first, null)).toBe(204);
            expect(await assign(first, null)).toBe(204);
            expect(await access()).toEqual([['second'], []]);
            expect(await assign(first, after.id)).toBe(204);
            expect(await access()).toEqual([['second'], ['first']]);
          },
        );

        it(
          'keeps repair rules only for the same runner',
          /** Verifies repetition and a change. */ async () => {
            const [runner, other] = [await createRunner([first]), await createRunner([])];
            await db.runnerRepository.updateMany({ data: { repairRules: ['format'] } });
            const stored = await db.runnerRepository.findFirstOrThrow();
            expect(await assign(first, runner.id)).toBe(204);
            expect(await db.runnerRepository.findMany()).toEqual([stored]);
            expect(await assign(first, other.id)).toBe(204);
            expect(await db.runnerRepository.findMany()).toMatchObject([{ repairRules: [], runnerId: other.id }]);
          },
        );

        it(
          'refuses unknown targets, other roles, and API tokens',
          /** Verifies that a refused request keeps the assignment. */ async () => {
            const [runner, other, revoked] = [
              await createRunner([first]),
              await createRunner([]),
              await createRunner([]),
            ];
            await fixture.call('DELETE /runners/:id', session, { id: revoked.id });
            for (const runnerId of [revoked.id, crypto.randomUUID()]) expect(await assign(first, runnerId)).toBe(404);
            for (const runnerId of [other.id, null]) expect(await assign(crypto.randomUUID(), runnerId)).toBe(404);
            for (const payload of [{}, { runnerId: 'x' }, { runnerId: null, repositoryIds: [] }])
              expect(
                (await fixture.call('PUT /repositories/:id/runner', session, { id: first, payload })).statusCode,
              ).toBe(400);
            for (const role of ['MANAGER', 'VIEWER'] as const)
              expect(await assign(first, null, await signIn(await fixture.createUser(role, role, [first])))).toBe(403);
            expect(await assign(first, null, (await tokens.create(admin, tokenInput(runner.id))).token)).toBe(401);
            expect(await db.runnerRepository.findMany()).toMatchObject([{ repositoryId: first, runnerId: runner.id }]);
          },
        );

        it(
          'keeps one active runner with parallel requests',
          /** Verifies races between assignments and with a revocation. */ async () => {
            const runners = await Promise.all(
              Array.from({ length: 5 }, /** Registers one runner. */ (_, index) => createRunner([], `Runner ${index}`)),
            );
            const codes = await Promise.all(runners.map(/** Assigns one runner. */ ({ id }) => assign(first, id)));
            expect(codes).toEqual([204, 204, 204, 204, 204]);
            expect(await db.runnerRepository.count()).toBe(1);

            await assign(first, null);
            for (const { id } of runners) {
              await Promise.all([
                assign(second, id),
                fixture.call('DELETE /runners/:id', session, { id }),
                fixture.call('PATCH /runners/:id', session, { id, payload: { repositoryIds: [first] } }),
              ]);
              expect(await db.runnerRepository.count()).toBe(0);
            }
          },
        );
      },
    );

    it(
      'revokes the tokens and releases the repositories',
      /** Verifies revocation, repetition, and reuse. */ async () => {
        const runner = await createRunner([first]);
        const { id, token } = await tokens.create(admin, tokenInput(runner.id));
        await tokens.authenticate(token);

        expect((await fixture.call('DELETE /runners/:id', session, { id: runner.id })).statusCode).toBe(204);
        await expect(tokens.authenticate(token)).rejects.toMatchObject({ status: 401 });
        const { revokedAt } = await db.runner.findUniqueOrThrow({ where: { id: runner.id } });
        expect((await db.apiToken.findUniqueOrThrow({ where: { id } })).revokedAt).toEqual(revokedAt);
        expect((await fixture.call('DELETE /runners/:id', session, { id: runner.id })).statusCode).toBe(204);
        expect((await db.runner.findUniqueOrThrow({ where: { id: runner.id } })).revokedAt).toEqual(revokedAt);

        const payload = { repositoryIds: [first] };
        expect((await fixture.call('PATCH /runners/:id', session, { id: runner.id, payload })).statusCode).toBe(404);
        await expect(tokens.create(admin, tokenInput(runner.id))).rejects.toMatchObject({ status: 403 });
        await createRunner([first]);
      },
    );

    it(
      'refuses the token of a revoked runner even when the token is active',
      /** Verifies the check of the runner itself. */ async () => {
        const runner = await createRunner([first]);
        const { token } = await tokens.create(admin, tokenInput(runner.id));
        await db.runner.update({ data: { revokedAt: new Date() }, where: { id: runner.id } });
        await expect(tokens.authenticate(token)).rejects.toMatchObject({ status: 401 });
      },
    );

    it(
      'binds tokens to an administrator and to the assignments',
      /** Verifies creation rights and the current scope. */ async () => {
        const runner = await createRunner([first]);
        const manager = await fixture.createUser('manager', 'MANAGER', [first]);
        await expect(tokens.create(manager, tokenInput(runner.id))).rejects.toMatchObject({ status: 403 });
        const unassigned = tokenInput(runner.id, only(second));
        await expect(tokens.create(admin, unassigned)).rejects.toMatchObject({ status: 403 });

        const response = await fixture.call('POST /api-tokens', session, {
          payload: tokenInput(runner.id, { permissions: ['runner:packages', 'repositories:read'] }),
        });
        expect(response.json<ApiToken>()).toMatchObject({ runnerId: runner.id, runnerName: 'Builder' });
        const { token } = response.json<{ token: string }>();
        const selected = await tokens.create(admin, tokenInput(runner.id, only(first)));

        /** Read the repositories that a token currently permits. */
        async function scope(secret: string): Promise<string[]> {
          return (await tokens.authenticate(secret)).apiToken.repositoryIds.toSorted();
        }
        expect(await scope(token)).toEqual([first]);
        const list = await fixture.call('GET /repositories', token);
        expect(list.json<{ items: Array<{ id: string }> }>().items).toMatchObject([{ id: first }]);

        await fixture.call('PATCH /runners/:id', session, {
          id: runner.id,
          payload: { repositoryIds: [first, second] },
        });
        expect(await scope(token)).toEqual([first, second].toSorted());
        expect(await scope(selected.token)).toEqual([first]);
        await fixture.call('PATCH /runners/:id', session, { id: runner.id, payload: { repositoryIds: [second] } });
        expect(await scope(selected.token)).toEqual([]);

        await db.user.update({ data: { role: 'MANAGER' }, where: { id: admin.id } });
        await expect(tokens.authenticate(token)).rejects.toMatchObject({ status: 401 });
      },
    );

    /** Select one repository instead of all. */
    function only(repositoryId: string): Partial<CreateApiToken> {
      return { allRepositories: false, repositoryIds: [repositoryId] };
    }
  },
);
