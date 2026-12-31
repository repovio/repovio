import { Reflector } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { SchedulerRegistry } from '@nestjs/schedule';
import { Test } from '@nestjs/testing';
import { ZodSerializerInterceptor, ZodValidationPipe } from 'nestjs-zod';

import { featureModules } from '../../feature-modules.js';
import { HttpExceptionFilter } from '../../filters/http-exception.filter.js';
import type { User, UserRole } from '../../generated/prisma/client.js';
import { configureApiRoutes } from '../../openapi/document.js';
import { PrismaExceptionFilter } from '../../prisma/prisma-exception.filter.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { TestDatabaseService } from '../../prisma/test-database.service.js';
import { PublicQueryPipe } from '../../util/resource-contract.js';
import { WireInterceptor } from '../../util/wire.interceptor.js';

/** Response of an injected request. */
type ApiResponse = Awaited<ReturnType<NestFastifyApplication['inject']>>;

/** Complete API for integration tests, without rate limiting and scheduled jobs. */
export class ApiFixture {
  /** Registered routes as method and path below the versioned prefix, for example `GET /issues/:id`. */
  readonly routes: string[] = [];

  /**
   * Hold a started application.
   *
   * @param app - Application that serves injected requests.
   * @param db - Client of the dedicated test database.
   */
  private constructor(
    readonly app: NestFastifyApplication,
    readonly db: PrismaService,
  ) {}

  /**
   * Start the API with the pipes, filters, and interceptors of the server.
   *
   * @returns The started fixture.
   */
  static async start(): Promise<ApiFixture> {
    const module = await Test.createTestingModule({ imports: featureModules }).compile();
    const app = module.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), {
      logger: false,
      rawBody: true,
    });
    const fixture = new ApiFixture(app, app.get(PrismaService));
    app
      .getHttpAdapter()
      .getInstance()
      .addHook(
        'onRoute',
        /** Records each route except the automatic HEAD variants. */ ({ method, url }) => {
          for (const name of [method].flat())
            if (name !== 'HEAD') fixture.routes.push(`${name} ${url.replace(/^\/api\/v1/, '')}`);
        },
      );
    configureApiRoutes(app);
    app.useGlobalPipes(new PublicQueryPipe(), new ZodValidationPipe());
    app.useGlobalInterceptors(new ZodSerializerInterceptor(app.get(Reflector)), new WireInterceptor());
    // Nest asks the last filter first, so the general filter must come before the specific one.
    app.useGlobalFilters(new HttpExceptionFilter(), new PrismaExceptionFilter());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    for (const job of app.get(SchedulerRegistry).getCronJobs().values()) void job.stop();
    return fixture;
  }

  /**
   * Remove all records of the test database.
   *
   * @returns A promise that resolves when the database is empty.
   */
  async reset(): Promise<void> {
    await new TestDatabaseService(this.db).cleanup();
  }

  /**
   * Remove all records and stop the application.
   *
   * @returns A promise that resolves when the application is closed.
   */
  async stop(): Promise<void> {
    await this.reset();
    await this.app.close();
  }

  /**
   * Create a tracked repository.
   *
   * @param name - Unique repository name.
   * @returns The local identifier.
   */
  async createRepository(name: string): Promise<string> {
    const account =
      (await this.db.providerAccount.findFirst()) ??
      (await this.db.providerAccount.create({
        data: { displayName: 'fixture', encryptedAccessToken: 'synthetic', providerType: 'GITHUB' },
      }));
    const { id } = await this.db.repository.create({
      data: {
        name,
        owner: 'fixture',
        providerAccountId: account.id,
        providerRepositoryId: name,
        url: `https://example.com/${name}`,
      },
    });
    return id;
  }

  /**
   * Create a user whose repository assignments match the global role.
   *
   * @param username - Unique username.
   * @param role - Global role.
   * @param repositoryIds - Assigned repositories.
   * @returns The stored user.
   */
  createUser(username: string, role: UserRole, repositoryIds: string[] = []): Promise<User> {
    return this.db.user.create({
      data: {
        passwordHash: 'synthetic',
        repositoryMemberships: {
          create: repositoryIds.map(
            /** Assigns one repository. */ (repositoryId) => ({
              repositoryId,
              role: role === 'MANAGER' ? ('MANAGER' as const) : ('VIEWER' as const),
            }),
          ),
        },
        role,
        username,
      },
    });
  }

  /**
   * Call a route of the API.
   *
   * @param route - Method and path as in `routes`.
   * @param bearer - Session or token sent as bearer value.
   * @param options - Replacement for path parameters, request body, and query string.
   * @returns The injected response.
   */
  async call(
    route: string,
    bearer: string,
    options: { id?: string; payload?: object; query?: string } = {},
  ): Promise<ApiResponse> {
    const [method, path] = route.split(' ') as ['DELETE' | 'GET' | 'PATCH' | 'POST' | 'PUT', string];
    const { id = '00000000-0000-4000-8000-000000000000', payload, query = '' } = options;
    const prefix = /^\/(?:api|mcp)(?:\/|$)/.test(path) ? '' : '/api/v1';
    return this.app.inject({
      headers: { authorization: `Bearer ${bearer}` },
      method,
      payload: method === 'GET' ? undefined : (payload ?? {}),
      url: `${prefix}${path.replaceAll(/:\w+/g, id)}${query}`,
    });
  }
}
