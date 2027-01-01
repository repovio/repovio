import { NotFoundException } from '@nestjs/common';

import { CaslAbilityFactory } from '../../casl/casl-ability.factory.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { TestDatabaseService } from '../../prisma/test-database.service.js';
import type { AuthenticatedUser } from '../auth/types.js';
import { RepositoriesQueryService } from '../repositories/repositories-query.service.js';
import { RepositoriesController } from '../repositories/repositories.controller.js';
import { RepositorySyncJobsService } from './repository-sync-jobs.service.js';
import { ProviderSyncQueueService } from './sync-queue.service.js';

describe(
  'repository synchronization jobs integration',
  /** Groups scenarios for repository synchronization jobs integration. */ () => {
    const prisma = new PrismaService();
    const database = new TestDatabaseService(prisma);
    const repositories = new RepositoriesQueryService(prisma, new CaslAbilityFactory());
    const jobs = new RepositorySyncJobsService(prisma, repositories, {} as never);
    let users: Record<'admin' | 'viewer' | 'outsider', AuthenticatedUser>;

    beforeAll(/** Prepares shared test state for beforeAll. */ async () => prisma.onModuleInit());
    beforeEach(
      /** Prepares shared test state for beforeEach. */ async () => {
        await database.cleanup();
        const providerAccount = await prisma.providerAccount.create({
          data: {
            displayName: 'Integration provider',
            encryptedAccessToken: 'encrypted-token',
            providerType: 'GITHUB',
          },
        });
        const [idleRepository, failedRepository] = await Promise.all([
          prisma.repository.create({
            data: {
              name: 'idle',
              owner: 'repovio',
              providerAccountId: providerAccount.id,
              providerRepositoryId: 'idle',
              url: 'https://github.com/repovio/idle',
            },
          }),
          prisma.repository.create({
            data: {
              name: 'failed',
              owner: 'repovio',
              providerAccountId: providerAccount.id,
              providerRepositoryId: 'failed',
              url: 'https://github.com/repovio/failed',
            },
          }),
        ]);
        await prisma.repositorySyncRequest.create({
          data: {
            lastError: 'Provider request failed with status 500.',
            repositoryId: failedRepository.id,
            requestedAt: new Date('2026-09-13T00:00:00.000Z'),
            runAfter: new Date('2026-09-13T00:00:00.000Z'),
            status: 'FAILED',
          },
        });
        const [admin, viewer, outsider] = await Promise.all([
          prisma.user.create({ data: { passwordHash: 'hash', role: 'SYSTEM_ADMIN', username: 'admin' } }),
          prisma.user.create({ data: { passwordHash: 'hash', role: 'VIEWER', username: 'viewer' } }),
          prisma.user.create({ data: { passwordHash: 'hash', role: 'VIEWER', username: 'outsider' } }),
        ]);
        await prisma.repositoryMembership.create({
          data: { repositoryId: idleRepository.id, role: 'VIEWER', userId: viewer.id },
        });
        users = {
          admin: { authProvider: 'LOCAL' as const, id: admin.id, role: admin.role, username: admin.username },
          outsider: {
            authProvider: 'LOCAL' as const,
            id: outsider.id,
            role: outsider.role,
            username: outsider.username,
          },
          viewer: { authProvider: 'LOCAL' as const, id: viewer.id, role: viewer.role, username: viewer.username },
        };
      },
    );
    it(
      'explains a hold that another repository of the provider account caused',
      /** Verifies the hold after polling has queued the repository again without an error of its own. */ async () => {
        const rateLimitResetAt = new Date(Date.now() + 10 * 60_000);
        await prisma.providerAccount.updateMany({ data: { rateLimitResetAt } });
        const queue = new ProviderSyncQueueService(prisma, {} as never, {} as never);
        await queue.enqueueEnabledRepositories();

        const held = await jobs.query(users.viewer, { page: 1, perPage: 10 });
        expect(held.items).toMatchObject([
          { lastError: null, rateLimitedUntil: rateLimitResetAt.toISOString(), status: 'PENDING' },
        ]);
        const controller = new RepositoriesController(prisma, {} as never, repositories);
        const detail = await controller.findById({ user: users.viewer }, held.items[0]!.id);
        expect(detail.syncState).toMatchObject({
          lastError: null,
          rateLimitedUntil: rateLimitResetAt.toISOString(),
          runAfter: held.items[0]!.runAfter,
          status: 'PENDING',
        });
        expect(detail).not.toHaveProperty('providerAccount');
        await expect(controller.findById({ user: users.outsider }, held.items[0]!.id)).rejects.toBeInstanceOf(
          NotFoundException,
        );

        await prisma.providerAccount.updateMany({ data: { rateLimitResetAt: new Date(Date.now() - 1_000) } });
        await expect(jobs.query(users.viewer, { page: 1, perPage: 10 })).resolves.toMatchObject({
          items: [{ rateLimitedUntil: null, status: 'PENDING' }],
        });
      },
    );

    afterAll(/** Restores shared test state for afterAll. */ async () => prisma.onModuleDestroy());

    it.each([
      ['admin', 2, { failed: 1, idle: 1, pending: 0, running: 0, total: 2, warning: 0 }],
      ['viewer', 1, { failed: 0, idle: 1, pending: 0, running: 0, total: 1, warning: 0 }],
      ['outsider', 0, { failed: 0, idle: 0, pending: 0, running: 0, total: 0, warning: 0 }],
    ] as const)(
      'restricts the %s job list and summary to visible repositories',
      /** Verifies restricts the %s job list and summary to visible repositories. */ async (role, count, summary) => {
        const result = await jobs.query(users[role], { page: 1, perPage: 10 });

        expect(result.items).toHaveLength(count);
        await expect(jobs.summary(users[role])).resolves.toEqual(summary);
      },
    );

    it(
      'returns only the queue-safe failure message',
      /** Verifies returns only the queue-safe failure message. */ async () => {
        const result = await jobs.query(users.admin, { page: 1, perPage: 10 });

        expect(
          result.items.find(
            /** Finds the first entry matching `status === 'FAILED'`. */ ({ status }) => status === 'FAILED',
          )?.lastError,
        ).toBe('Provider request failed with status 500.');
      },
    );
  },
);
