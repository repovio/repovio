import { subject } from '@casl/ability';
import { Reflector } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { SchedulerRegistry } from '@nestjs/schedule';
import { Test } from '@nestjs/testing';
import type { ApiToken, CreateApiToken, CreatedApiToken } from '@repovio/schemas';
import { ZodSerializerInterceptor, ZodValidationPipe } from 'nestjs-zod';

import { CaslAction } from '../../casl/casl-action.js';
import { CaslSubject } from '../../casl/casl-subject.js';
import { featureModules } from '../../feature-modules.js';
import type { User } from '../../generated/prisma/client.js';
import { configureApiRoutes } from '../../openapi/document.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { TestDatabaseService } from '../../prisma/test-database.service.js';
import { AuthService } from '../auth/auth.service.js';
import { ApiTokenService } from './api-token.service.js';

/** Exercises token management and the current access of tokens through HTTP and PostgreSQL. */
describe('API tokens', /** Shares one application with isolated records per scenario. */ () => {
  let app: NestFastifyApplication;
  let db: PrismaService;
  let service: ApiTokenService;
  let admin: User;
  let manager: User;
  let viewer: User;
  let first: string;
  let second: string;
  const input: CreateApiToken = {
    allRepositories: true,
    name: 'Script',
    permissions: ['work-items:read'],
    repositoryIds: [],
  };

  beforeAll(
    /** Starts the complete API without a network listener. */ async () => {
      const module = await Test.createTestingModule({ imports: featureModules }).compile();
      app = module.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), { logger: false });
      configureApiRoutes(app);
      app.useGlobalPipes(new ZodValidationPipe());
      app.useGlobalInterceptors(new ZodSerializerInterceptor(app.get(Reflector)));
      await app.init();
      await app.getHttpAdapter().getInstance().ready();
      for (const job of app.get(SchedulerRegistry).getCronJobs().values()) void job.stop();
      db = app.get(PrismaService);
      service = app.get(ApiTokenService);
    },
  );
  beforeEach(
    /** Creates two repositories and one owner per role. */ async () => {
      await new TestDatabaseService(db).cleanup();
      const account = await db.providerAccount.create({
        data: { displayName: 'fixture', encryptedAccessToken: 'synthetic', providerType: 'GITHUB' },
      });
      [first, second] = (await Promise.all(
        ['first', 'second'].map(
          /** Creates one repository. */ async (name) =>
            (
              await db.repository.create({
                data: {
                  name,
                  owner: 'fixture',
                  providerAccountId: account.id,
                  providerRepositoryId: name,
                  url: `https://example.com/${name}`,
                },
              })
            ).id,
        ),
      )) as [string, string];
      admin = await db.user.create({ data: { passwordHash: 'synthetic', role: 'SYSTEM_ADMIN', username: 'admin' } });
      manager = await db.user.create({
        data: {
          passwordHash: 'synthetic',
          repositoryMemberships: { create: [first, second].map(managedRepository) },
          role: 'MANAGER',
          username: 'manager',
        },
      });
      viewer = await db.user.create({
        data: {
          passwordHash: 'synthetic',
          repositoryMemberships: { create: { repositoryId: first } },
          role: 'VIEWER',
          username: 'viewer',
        },
      });
    },
  );
  afterAll(
    /** Removes the records and closes the application. */ async () => {
      await new TestDatabaseService(db).cleanup();
      await app.close();
    },
  );

  /** Describe a direct manager membership. */
  function managedRepository(repositoryId: string) {
    return { repositoryId, role: 'MANAGER' as const };
  }

  /** Send a management request with a session of a user or a given bearer value. */
  async function send(caller: User | string, method: 'DELETE' | 'GET' | 'POST', payload?: object, id = '') {
    const bearer =
      typeof caller === 'string' ? caller : (await app.get(AuthService).createSession(caller.id)).accessToken;
    return app.inject({
      headers: { authorization: `Bearer ${bearer}` },
      method,
      payload,
      url: `/api/v1/api-tokens${id && `/${id}`}`,
    });
  }

  it('discloses the secret once and stores only its hash', /** Verifies creation, listing, and stored data. */ async () => {
    const response = await send(viewer, 'POST', input);
    expect(response.statusCode).toBe(201);
    expect(response.headers['cache-control']).toBe('no-store');
    const created = response.json<CreatedApiToken>();
    expect(created.token).toMatch(/^repovio_api_[\w-]{43}$/);
    expect(created).toMatchObject({ lastUsedAt: null, status: 'ACTIVE', userId: viewer.id, username: 'viewer' });

    const stored = await db.apiToken.findUniqueOrThrow({ where: { id: created.id } });
    expect(JSON.stringify(stored)).not.toContain(created.token);
    for (const owner of [viewer, admin]) {
      const list = await send(owner, 'GET');
      expect(list.json<ApiToken[]>()).toHaveLength(1);
      expect(list.body).not.toContain(created.token);
      expect(list.body).not.toContain(stored.tokenHash);
    }
    expect((await send(manager, 'GET')).json()).toEqual([]);
  });

  it('limits revocation to owners and administrators', /** Verifies ownership without disclosing foreign tokens. */ async () => {
    const created = await service.create(viewer, input);
    expect((await send(manager, 'DELETE', undefined, created.id)).statusCode).toBe(204);
    await service.authenticate(created.token);
    expect((await send(viewer, 'DELETE', undefined, 'invalid')).statusCode).toBe(400);
    expect((await send(admin, 'DELETE', undefined, created.id)).statusCode).toBe(204);
    await expect(service.authenticate(created.token)).rejects.toMatchObject({ status: 401 });

    const { revokedAt } = await db.apiToken.findUniqueOrThrow({ where: { id: created.id } });
    expect((await send(viewer, 'DELETE', undefined, created.id)).statusCode).toBe(204);
    expect((await db.apiToken.findUniqueOrThrow({ where: { id: created.id } })).revokedAt).toEqual(revokedAt);
  });

  it('refuses invalid grants and grants beyond the rights of the owner', /** Verifies that nothing is stored after a refusal. */ async () => {
    for (const invalid of [
      { permissions: ['users:read'] },
      { repositoryIds: [first] },
      { allRepositories: false },
      { userId: admin.id },
      { expiresAt: '2020-01-01T12:00:00Z' },
    ])
      expect((await send(viewer, 'POST', { ...input, ...invalid })).statusCode).toBe(400);
    for (const excessive of [
      { permissions: ['security-alerts:read'] },
      { allRepositories: false, repositoryIds: [first, second] },
    ])
      expect((await send(viewer, 'POST', { ...input, ...excessive })).statusCode).toBe(403);
    expect(await db.apiToken.count()).toBe(0);
  });

  it('refuses API tokens for token management', /** Verifies that a token cannot create, list, or revoke tokens. */ async () => {
    const { id, token } = await service.create(admin, input);
    expect((await send(token, 'GET')).statusCode).toBe(401);
    expect((await send(token, 'POST', input)).statusCode).toBe(401);
    expect((await send(token, 'DELETE', undefined, id)).statusCode).toBe(401);
  });

  it('reduces an administrator to the grant of the token', /** Verifies role, repositories, and use tracking. */ async () => {
    const { id, token } = await service.create(admin, { ...input, allRepositories: false, repositoryIds: [first] });
    const user = await service.authenticate(token);
    expect(user).toMatchObject({ apiToken: { repositoryIds: [first], runnerId: null }, id: admin.id, role: 'VIEWER' });
    expect(user.apiToken.ability.can(CaslAction.Read, subject(CaslSubject.Issue, { repositoryId: first }))).toBe(true);
    expect(user.apiToken.ability.can(CaslAction.Read, subject(CaslSubject.Issue, { repositoryId: second }))).toBe(
      false,
    );
    expect((await db.apiToken.findUniqueOrThrow({ where: { id } })).lastUsedAt).not.toBeNull();
  });

  it('follows role, membership, and repository changes', /** Verifies that no access is cached in the token. */ async () => {
    const { token } = await service.create(manager, {
      ...input,
      allRepositories: false,
      permissions: ['security-alerts:read'],
      repositoryIds: [first],
    });
    expect((await service.authenticate(token)).apiToken.managedRepositoryIds).toEqual([first]);
    await db.user.update({ data: { role: 'VIEWER' }, where: { id: manager.id } });
    expect((await service.authenticate(token)).apiToken).toMatchObject({
      managedRepositoryIds: [],
      repositoryIds: [first],
    });
    await db.repositoryMembership.deleteMany({ where: { repositoryId: first, userId: manager.id } });
    expect((await service.authenticate(token)).apiToken.repositoryIds).toEqual([]);

    const selected = await service.create(admin, { ...input, allRepositories: false, repositoryIds: [first] });
    await db.repository.delete({ where: { id: first } });
    expect((await service.authenticate(selected.token)).apiToken.repositoryIds).toEqual([]);

    await db.user.delete({ where: { id: manager.id } });
    await expect(service.authenticate(token)).rejects.toMatchObject({ status: 401 });
  });

  it('counts groups as access of the owner without extending a selection', /** Verifies additive and revoked group grants. */ async () => {
    const selected = await service.create(viewer, { ...input, allRepositories: false, repositoryIds: [first] });
    const all = await service.create(viewer, input);
    const group = await db.userGroup.create({
      data: {
        members: { create: { userId: viewer.id } },
        name: 'Maintainers',
        repositories: { create: { repositoryId: second, role: 'MANAGER' } },
      },
    });
    expect((await service.authenticate(selected.token)).apiToken.repositoryIds).toEqual([first]);
    expect((await service.authenticate(all.token)).apiToken.repositoryIds.sort()).toEqual([first, second].sort());
    // A manager grant has no effect for the global role Viewer.
    expect((await service.authenticate(all.token)).apiToken.managedRepositoryIds).toEqual([]);
    await db.user.update({ data: { role: 'MANAGER' }, where: { id: viewer.id } });
    expect((await service.authenticate(all.token)).apiToken.managedRepositoryIds).toEqual([second]);

    const inherited = await service.create(viewer, { ...input, allRepositories: false, repositoryIds: [second] });
    await db.userGroup.delete({ where: { id: group.id } });
    expect((await service.authenticate(all.token)).apiToken.repositoryIds).toEqual([first]);
    expect((await service.authenticate(inherited.token)).apiToken.repositoryIds).toEqual([]);
  });

  it('refuses expired, malformed, and foreign bearer values', /** Verifies uniform refusals. */ async () => {
    const { id, token } = await service.create(viewer, {
      ...input,
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
    });
    await service.authenticate(token);
    await db.apiToken.update({ data: { expiresAt: new Date(0) }, where: { id } });
    expect((await service.list(viewer))[0]?.status).toBe('EXPIRED');
    for (const value of [token, `${token}x`, token.replace('repovio_api_', 'repovio_mcp_'), 'repovio_api_', ''])
      await expect(service.authenticate(value)).rejects.toMatchObject({ status: 401 });
  });
});
