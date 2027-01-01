import { randomUUID } from 'node:crypto';
import { readdir } from 'node:fs/promises';

import { Controller, Get, Logger, Module, Post } from '@nestjs/common';
import { APP_GUARD, NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { PrismaPg } from '@prisma/adapter-pg';

import { ENV } from '../../config/env.js';
import { HttpExceptionFilter } from '../../filters/http-exception.filter.js';
import { PrismaClient } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthController } from '../auth/auth.controller.js';
import { OidcController } from '../auth/oidc/oidc.controller.js';
import { VersionController } from '../version/version.controller.js';
import { HealthController } from './health.controller.js';
import { HealthService } from './health.service.js';
import { SchemaStateGuard } from './schema-state.guard.js';
import { schemaRecheckSeconds, SchemaStateService } from './schema-state.service.js';

/** Endpoints that need the current schema. */
@Controller()
class DataController {
  /** Stand in for a list of the application. */
  @Get('issues')
  list(): string[] {
    return [];
  }

  /** Stand in for a delivery of a provider. */
  @Post('webhooks/github/repository-1')
  receive(): void {}
}

describe(
  'schema state integration',
  /** Groups scenarios for schema state integration. */ () => {
    const schemaName = `schema_state_${randomUUID().replaceAll('-', '')}`;
    // A separate schema keeps the migration table of the shared test database untouched.
    const client = new PrismaClient({
      adapter: new PrismaPg({
        connectionString: withoutSchema(ENV.DATABASE_URL),
        options: `-c search_path=${schemaName}`,
      }),
    });
    const prisma = client as unknown as PrismaService;
    let bundled: string[];
    let latest: string;

    beforeAll(
      /** Prepares the shared state. */ async () => {
        jest.spyOn(Logger.prototype, 'error').mockImplementation();
        jest.spyOn(Logger.prototype, 'log').mockImplementation();
        const entries = await readdir('prisma/migrations', { withFileTypes: true });
        bundled = entries
          .filter(/** Keeps matching entries. */ (entry) => entry.isDirectory())
          .map(/** Projects each entry. */ ({ name }) => name)
          .sort();
        latest = bundled.at(-1)!;
        await client.$executeRawUnsafe(`CREATE SCHEMA ${schemaName}`);
      },
    );

    beforeEach(
      /** Prepares the state of one test. */ async () => {
        await client.$executeRawUnsafe('DROP TABLE IF EXISTS _prisma_migrations');
        await client.$executeRawUnsafe(
          'CREATE TABLE _prisma_migrations (migration_name text, finished_at timestamptz, rolled_back_at timestamptz)',
        );
        for (const name of bundled) await addMigration(name);
      },
    );

    afterAll(
      /** Releases the shared state. */ async () => {
        await client.$executeRawUnsafe(`DROP SCHEMA ${schemaName} CASCADE`);
        await client.$disconnect();
        jest.restoreAllMocks();
      },
    );

    /** Record one migration like Prisma does. */
    async function addMigration(name: string, finished = true, rolledBack = false): Promise<void> {
      await client.$executeRaw`
      INSERT INTO _prisma_migrations
      VALUES (${name}, ${finished ? new Date() : null}::timestamptz, ${rolledBack ? new Date() : null}::timestamptz)
    `;
    }

    /** Forget that the latest migration was applied. */
    async function removeLatest(): Promise<void> {
      await client.$executeRaw`DELETE FROM _prisma_migrations WHERE migration_name = ${latest}`;
    }

    it(
      'is ok when every bundled migration is finished',
      /** Verifies that it is ok when every bundled migration is finished. */ async () => {
        await expect(new SchemaStateService(prisma).getState()).resolves.toBe('ok');
      },
    );

    it(
      'is ok when the database has additional migrations of a newer release',
      /** Verifies that it is ok when the database has additional migrations of a newer release. */ async () => {
        await addMigration('99991231000000_newer_release');

        await expect(new SchemaStateService(prisma).getState()).resolves.toBe('ok');
      },
    );

    it(
      'is outdated and names the migration when one is missing',
      /** Verifies that it is outdated and names the migration when one is missing. */ async () => {
        await removeLatest();

        await expect(new SchemaStateService(prisma).getState()).resolves.toBe('outdated');
        expect(Logger.prototype.error).toHaveBeenLastCalledWith(expect.stringContaining(latest));
      },
    );

    it(
      'is outdated when a migration did not finish',
      /** Verifies that it is outdated when a migration did not finish. */ async () => {
        await removeLatest();
        await addMigration(latest, false);

        await expect(new SchemaStateService(prisma).getState()).resolves.toBe('outdated');
      },
    );

    it(
      'is outdated when a migration was rolled back, and ok after it was applied again',
      /** Verifies that it is outdated when a migration was rolled back, and ok after it was applied again. */ async () => {
        await removeLatest();
        await addMigration(latest, true, true);
        await expect(new SchemaStateService(prisma).getState()).resolves.toBe('outdated');

        await addMigration(latest);
        await expect(new SchemaStateService(prisma).getState()).resolves.toBe('ok');
      },
    );

    it(
      'is unknown without a migration table',
      /** Verifies that it is unknown without a migration table. */ async () => {
        await client.$executeRawUnsafe('DROP TABLE _prisma_migrations');

        await expect(new SchemaStateService(prisma).getState()).resolves.toBe('unknown');
      },
    );

    it(
      'recovers without a restart and reads the table at most once per interval',
      /** Verifies that it recovers without a restart and reads the table at most once per interval. */ async () => {
        const start = Date.now();
        const now = jest.spyOn(Date, 'now').mockReturnValue(start);
        const query = jest.spyOn(client, '$queryRaw');
        try {
          await removeLatest();
          const service = new SchemaStateService(prisma);
          await expect(Promise.all([service.getState(), service.getState()])).resolves.toEqual([
            'outdated',
            'outdated',
          ]);
          await addMigration(latest);

          now.mockReturnValue(start + schemaRecheckSeconds * 1000 - 1);
          await expect(service.getState()).resolves.toBe('outdated');
          expect(query).toHaveBeenCalledTimes(1);

          now.mockReturnValue(start + schemaRecheckSeconds * 1000);
          await expect(service.getState()).resolves.toBe('ok');
          await service.getState();
          expect(query).toHaveBeenCalledTimes(2);
        } finally {
          now.mockRestore();
          query.mockRestore();
        }
      },
    );

    describe(
      'requests',
      /** Groups scenarios for requests. */ () => {
        let app: NestFastifyApplication;
        let url: string;

        @Module({
          controllers: [DataController, HealthController],
          providers: [
            HealthService,
            SchemaStateService,
            { provide: APP_GUARD, useClass: SchemaStateGuard },
            { provide: PrismaService, useValue: prisma },
          ],
        })
        class TestModule {}

        beforeEach(
          /** Prepares the state of one test. */ async () => {
            await removeLatest();
            app = await NestFactory.create<NestFastifyApplication>(TestModule, new FastifyAdapter(), { logger: false });
            app.useGlobalFilters(new HttpExceptionFilter());
            await app.listen(0, '127.0.0.1');
            url = await app.getUrl();
          },
        );

        afterEach(/** Restores the state after one test. */ async () => app.close());

        it.each([
          ['GET', '/issues'],
          ['POST', '/webhooks/github/repository-1'],
        ])(
          'refuses %s %s with a response that can be repeated',
          /** Verifies that it refuses %s %s with a response that can be repeated. */ async (method, path) => {
            const response = await fetch(`${url}${path}`, { method });

            expect(response.status).toBe(503);
            expect(response.headers.get('Retry-After')).toBe('15');
            await expect(response.json()).resolves.toEqual({
              code: 'DATABASE_SCHEMA_OUTDATED',
              error: 'SERVICE_UNAVAILABLE',
              message: 'The database schema is outdated. An administrator must apply the pending migrations.',
              statusCode: 503,
            });
          },
        );

        it(
          'reports the state in the health endpoint',
          /** Verifies that it reports the state in the health endpoint. */ async () => {
            const response = await fetch(`${url}/health`);

            expect(response.status).toBe(200);
            await expect(response.json()).resolves.toMatchObject({
              database: 'ok',
              schema: 'outdated',
              status: 'degraded',
            });
          },
        );
      },
    );

    it(
      'keeps health, version, and the session endpoints reachable',
      /** Verifies that it keeps health, version, and the session endpoints reachable. */ () => {
        /** Check whether a target stays reachable. */
        const isAllowed = (target: object) => Reflect.getMetadata('allowOutdatedSchema', target) === true;

        expect([HealthController, VersionController].every(isAllowed)).toBe(true);
        const allowedHandlers = [AuthController, OidcController].flatMap(
          /** Projects and flattens each entry. */ ({ prototype }) =>
            Object.getOwnPropertyNames(prototype).filter(
              /** Keeps matching entries. */ (name) => isAllowed(Reflect.get(prototype, name) as object),
            ),
        );
        expect(allowedHandlers).toEqual([
          'signIn',
          'setupStatus',
          'me',
          'signOut',
          'status',
          'start',
          'callback',
          'exchange',
        ]);
      },
    );
  },
);

/** Remove the Prisma parameter that the PostgreSQL driver does not know. */
function withoutSchema(databaseUrl: string): string {
  const url = new URL(databaseUrl);
  url.searchParams.delete('schema');
  return url.toString();
}
