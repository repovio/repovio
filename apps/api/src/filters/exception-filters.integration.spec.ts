import { randomUUID } from 'node:crypto';

import { Body, Controller, Get, Logger, Post, VersioningType } from '@nestjs/common';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';

import { PoliciesGuard } from '../casl/policies.guard.js';
import { ApiTokenGuard } from '../modules/api-tokens/api-token.guard.js';
import { RunnerAuthGuard } from '../modules/runners/runner-auth.guard.js';
import { PrismaExceptionFilter } from '../prisma/prisma-exception.filter.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { HttpExceptionFilter } from './http-exception.filter.js';

const storedValue = 'confidential-name';

/** Endpoints that fail with real database errors. Every transaction is rolled back by its error. */
@Controller()
class FailingController {
  /**
   * Initialize FailingController with its required dependencies.
   *
   * @param prisma - Client of the test database.
   */
  constructor(private readonly prisma: PrismaService) {}

  /** Store the same username twice. */
  @Get('duplicate')
  async duplicate(): Promise<void> {
    const data = { passwordHash: 'hash', role: 'VIEWER' as const, username: storedValue };
    await this.prisma.$transaction(
      /** Runs the changes in one transaction. */ async ({ user }) => {
        await user.create({ data });
        await user.create({ data });
      },
    );
  }

  /** Delete a record that does not exist. */
  @Get('missing')
  async missing(): Promise<void> {
    await this.prisma.user.delete({ where: { id: randomUUID() } });
  }

  /** Read a column that the database does not have. */
  @Get('outdated')
  async outdated(): Promise<void> {
    await this.prisma.$transaction(
      /** Runs the changes in one transaction. */ async (transaction) => {
        await transaction.$executeRawUnsafe('ALTER TABLE users DROP COLUMN "lastName"');
        await transaction.user.findMany({ where: { username: storedValue } });
      },
    );
  }

  /** Pass a value of the wrong type to the database client, as a server bug would do. */
  @Get('unvalidated')
  async unvalidated(): Promise<void> {
    await this.prisma.user.delete({ where: { id: storedValue } });
  }

  /** Accept a JSON body. */
  @Post('body')
  body(@Body() body: unknown): unknown {
    return body;
  }

  /** Fail outside the database client with a message that spans several lines. */
  @Get('unexpected')
  unexpected(): void {
    throw Object.assign(new TypeError(`Cannot use ${storedValue}\n    at ${storedValue}:1:1`), { code: 'EXAMPLE' });
  }
}

describe(
  'exception filters integration',
  /** Groups scenarios for exception filters integration. */ () => {
    let app: NestFastifyApplication;
    let logged: jest.SpyInstance;

    beforeAll(
      /** Prepares the shared state. */ async () => {
        const module = await Test.createTestingModule({
          controllers: [FailingController],
          providers: [PrismaService],
        }).compile();
        app = module.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), { rawBody: true });
        app.useGlobalFilters(new HttpExceptionFilter(), new PrismaExceptionFilter());
        await app.listen(0, '127.0.0.1');
      },
    );
    beforeEach(
      /** Prepares the state of one test. */ () => {
        logged = jest.spyOn(Logger.prototype, 'error').mockImplementation();
      },
    );
    afterEach(/** Restores the state after one test. */ () => logged.mockRestore());
    afterAll(/** Releases the shared state. */ async () => app.close());

    /** Request a path and return the complete response body. */
    async function request(path: string, init?: RequestInit): Promise<unknown> {
      const response = await fetch(`${await app.getUrl()}${path}`, init);
      const body = (await response.json()) as { statusCode: number };
      expect(response.status).toBe(body.statusCode);
      return body;
    }

    it(
      'answers a duplicate value with a conflict',
      /** Verifies that it answers a duplicate value with a conflict. */ async () => {
        await expect(request('/duplicate')).resolves.toEqual({
          error: 'Conflict',
          message: 'A record with this value already exists.',
          statusCode: 409,
        });
        expect(logged).not.toHaveBeenCalled();
      },
    );

    it(
      'answers a missing record with not found',
      /** Verifies that it answers a missing record with not found. */ async () => {
        await expect(request('/missing')).resolves.toEqual({
          error: 'Not found',
          message: 'The requested resource does not exist.',
          statusCode: 404,
        });
        expect(logged).not.toHaveBeenCalled();
      },
    );

    it(
      'logs another database error and hides its details from the client',
      /** Verifies that it logs another database error and hides its details from the client. */ async () => {
        await expect(request('/outdated')).resolves.toEqual({
          error: 'Database error',
          message: 'The database request could not be completed.',
          statusCode: 500,
        });
        expect(logged).toHaveBeenCalledTimes(1);
        expect(logged).toHaveBeenCalledWith(expect.stringMatching(/P2022.*lastName/));
        expect(JSON.stringify(logged.mock.calls)).not.toContain(storedValue);
      },
    );

    it(
      'keeps an invalid value that was not validated a server error',
      /** Verifies that it keeps an invalid value that was not validated a server error. */ async () => {
        await expect(request('/unvalidated')).resolves.toMatchObject({ error: 'Database error', statusCode: 500 });
        expect(logged).toHaveBeenCalledWith(expect.stringContaining('P2007'));
        expect(JSON.stringify(logged.mock.calls)).not.toContain(storedValue);
      },
    );

    it(
      'answers a body above the limit with a fitting message',
      /** Verifies that it answers a body above the limit with a fitting message. */ async () => {
        const init = { headers: { 'content-type': 'application/json' }, method: 'POST' };
        await expect(
          request('/body', { ...init, body: JSON.stringify({ value: 'a'.repeat(1024 * 1024) }) }),
        ).resolves.toEqual({ error: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large', statusCode: 413 });
        expect(logged).not.toHaveBeenCalled();
      },
    );

    it(
      'logs the type and location of an unexpected error without its message',
      /** Verifies that it logs the type and location of an unexpected error without its message. */ async () => {
        await expect(request('/unexpected')).resolves.toEqual({
          error: 'INTERNAL_SERVER_ERROR',
          message: 'Internal server error',
          statusCode: 500,
        });
        expect(logged).toHaveBeenCalledTimes(1);
        expect(logged).toHaveBeenCalledWith(
          expect.stringMatching(/^Request failed with TypeError \(EXAMPLE\)\.\n\s+at FailingController\.unexpected /),
        );
        expect(JSON.stringify(logged.mock.calls)).not.toContain(storedValue);
      },
    );

    it(
      'keeps the response for an unknown route and does not log it',
      /** Verifies that it keeps the response for an unknown route and does not log it. */ async () => {
        await expect(request('/unknown')).resolves.toMatchObject({ error: 'NOT_FOUND', statusCode: 404 });
        expect(logged).not.toHaveBeenCalled();
      },
    );
  },
);

describe(
  'identifiers in API routes',
  /** Groups scenarios for identifiers in the path. */ () => {
    let app: NestFastifyApplication;
    const routes: Array<{ method: string; path: string }> = [];

    beforeAll(
      /** Starts all routes without their guards, because identifiers are validated behind them. */ async () => {
        // The test runner cannot load the CommonJS package while it still loads the framework.
        const { ThrottlerGuard } = await import('@nestjs/throttler');
        const { AppModule } = await import('../app.module.js');
        for (const guard of [ApiTokenGuard, PoliciesGuard, RunnerAuthGuard, ThrottlerGuard])
          jest.spyOn(guard.prototype, 'canActivate').mockResolvedValue(true);
        const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
        const adapter = new FastifyAdapter();
        adapter.getInstance().addHook(
          'onRoute',
          /** Records each route. */ ({ method, url }) => {
            for (const name of [method].flat()) if (name !== 'HEAD') routes.push({ method: name, path: url });
          },
        );
        app = module.createNestApplication<NestFastifyApplication>(adapter, { logger: false, rawBody: true });
        app.enableVersioning({ defaultVersion: '1', type: VersioningType.URI });
        app.setGlobalPrefix('api');
        app.useGlobalFilters(new HttpExceptionFilter(), new PrismaExceptionFilter());
        await app.listen(0, '127.0.0.1');
      },
    );
    afterAll(
      /** Releases the shared state. */ async () => {
        jest.restoreAllMocks();
        await app.close();
      },
    );

    it(
      'answers a malformed identifier with a bad request in every route',
      /** Verifies that no route passes a malformed identifier on to the database. */ async () => {
        // Each identifier is malformed in one request, while the other identifiers of the route are valid.
        const requests = routes.flatMap(
          /** Lists the requests for one route. */ ({ method, path }) =>
            (path.match(/:(?:id|\w+Id)\b/g) ?? []).map(
              /** Breaks one identifier. */ (parameter) => ({
                method,
                path: path
                  .replace(parameter, 'not-a-uuid')
                  .replaceAll(/:\w+/g, /** Creates a valid identifier. */ () => randomUUID()),
              }),
            ),
        );
        expect(requests).toContainEqual({ method: 'DELETE', path: '/api/v1/users/not-a-uuid' });
        expect(requests).toContainEqual({ method: 'POST', path: '/api/webhooks/github/not-a-uuid' });

        for (const { method, path } of requests) {
          const response = await fetch(`${await app.getUrl()}${path}`, { method });
          expect({ body: (await response.json()) as unknown, method, path, status: response.status }).toEqual({
            body: { error: 'BAD_REQUEST', message: 'Validation failed (uuid is expected)', statusCode: 400 },
            method,
            path,
            status: 400,
          });
        }
      },
    );
  },
);
