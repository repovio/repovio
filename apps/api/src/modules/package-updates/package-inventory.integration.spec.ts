import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { TestDatabaseService } from '../../prisma/test-database.service.js';
import type { RunnerAccess } from '../runners/runner-access.js';
import { PackageInventoryService } from './package-inventory.service.js';
import { PackageInventoryDto } from './package-update.dto.js';
import { SecurityUpdateService } from './security-update.service.js';

type InventoryUpdateDto = PackageInventoryDto['updates'][number];

const commitSha = 'b5ab70aeb9274603c505be0f7f0f8813ca90a7ab';

/** Build one valid reported update. */
function update(packageName: string, overrides: Partial<InventoryUpdateDto> = {}): InventoryUpdateDto {
  return {
    currentVersion: '1.0.0',
    engineBranch: `renovate/${packageName}-1.x`,
    manager: 'npm',
    manifest: 'package.json',
    newVersion: '1.0.1',
    packageName,
    updateType: 'patch',
    ...overrides,
  };
}

/** Build one inventory captured at the supplied minute. */
function inventory(minute: number, updates: InventoryUpdateDto[]): PackageInventoryDto {
  const capturedAt = `2026-12-27T01:${String(minute).padStart(2, '0')}:00Z`;
  return { capturedAt, commitSha, repairRules: ['add-changeset'], updates };
}

describe(
  'package inventory integration',
  /** Groups scenarios for package inventory integration. */ () => {
    const prisma = new PrismaService();
    const database = new TestDatabaseService(prisma);
    const service = new PackageInventoryService(prisma, new SecurityUpdateService(prisma));
    let repositoryId: string;
    let runner: RunnerAccess;

    beforeAll(/** Prepares the shared state. */ async () => prisma.onModuleInit());
    beforeEach(
      /** Prepares the state of one test. */ async () => {
        await database.cleanup();
        const account = await prisma.providerAccount.create({
          data: { displayName: 'GitHub', encryptedAccessToken: 'encrypted-token', providerType: 'GITHUB' },
        });
        const repository = await prisma.repository.create({
          data: {
            name: 'first',
            owner: 'repovio',
            providerAccountId: account.id,
            providerRepositoryId: 'first',
            url: 'https://github.test/repovio/first',
          },
        });
        repositoryId = repository.id;
        runner = await createRunner('n8n', [repositoryId]);
      },
    );
    afterAll(
      /** Releases the shared state. */ async () => {
        await database.cleanup();
        await prisma.$disconnect();
      },
    );

    /** Create a runner with assigned repositories and the access of its token. */
    async function createRunner(name: string, repositoryIds: string[]): Promise<RunnerAccess> {
      const { id } = await prisma.runner.create({
        data: {
          name,
          repositories: { create: repositoryIds.map(/** Projects each entry. */ (id) => ({ repositoryId: id })) },
        },
      });
      return { id, permissions: ['runner:packages'], repositoryIds };
    }

    /** Read the package names and states of all persisted updates. */
    async function states(): Promise<Record<string, string>> {
      const updates = await prisma.packageUpdate.findMany({ orderBy: { packageName: 'asc' } });
      return Object.fromEntries(
        updates.map(/** Projects each entry. */ ({ packageName, state }) => [packageName, state]),
      );
    }

    it(
      'stores the first inventory as a silent baseline without duplicates',
      /** Verifies that it stores the first inventory as a silent baseline without duplicates. */ async () => {
        await service.import(runner, repositoryId, inventory(1, [update('a'), update('a'), update('b')]));

        expect(await states()).toEqual({ a: 'AVAILABLE', b: 'AVAILABLE' });
        expect(await prisma.packageUpdate.count({ where: { announcedAt: null } })).toBe(0);
        await expect(prisma.packageInventory.findUnique({ where: { repositoryId } })).resolves.toMatchObject({
          commitSha,
        });
        await expect(prisma.runnerRepository.findUnique({ where: { repositoryId } })).resolves.toMatchObject({
          repairRules: ['add-changeset'],
        });
      },
    );

    it(
      'changes nothing when an inventory is repeated',
      /** Verifies that it changes nothing when an inventory is repeated. */ async () => {
        await service.import(runner, repositoryId, inventory(1, [update('a')]));
        const before = await prisma.packageUpdate.findMany();

        await service.import(runner, repositoryId, inventory(1, [update('a')]));

        expect(await prisma.packageUpdate.findMany()).toEqual(before);
      },
    );

    it(
      'adds unannounced updates, marks missing ones as gone, and restores them',
      /** Verifies that it adds unannounced updates, marks missing ones as gone, and restores them. */ async () => {
        await service.import(runner, repositoryId, inventory(1, [update('a')]));
        await service.import(runner, repositoryId, inventory(2, [update('b')]));

        expect(await states()).toEqual({ a: 'GONE', b: 'AVAILABLE' });
        await expect(prisma.packageUpdate.findMany({ where: { announcedAt: null } })).resolves.toMatchObject([
          { packageName: 'b' },
        ]);

        await service.import(runner, repositoryId, inventory(3, [update('a'), update('b')]));
        expect(await states()).toEqual({ a: 'AVAILABLE', b: 'AVAILABLE' });
      },
    );

    it(
      'rejects older and future inventories without changes',
      /** Verifies that it rejects older and future inventories without changes. */ async () => {
        await service.import(runner, repositoryId, inventory(2, [update('a')]));

        await expect(service.import(runner, repositoryId, inventory(1, []))).rejects.toBeInstanceOf(ConflictException);
        const future = { ...inventory(3, []), capturedAt: new Date(Date.now() + 3_600_000).toISOString() };
        await expect(service.import(runner, repositoryId, future)).rejects.toBeInstanceOf(BadRequestException);
        expect(await states()).toEqual({ a: 'AVAILABLE' });
      },
    );

    it(
      'accepts inventories only from the assigned runner',
      /** Verifies that it accepts inventories only from the assigned runner. */ async () => {
        const other = { ...(await createRunner('other', [])), repositoryIds: [repositoryId] };
        const limited = { ...runner, repositoryIds: [] };

        for (const caller of [other, limited])
          await expect(service.import(caller, repositoryId, inventory(1, []))).rejects.toBeInstanceOf(
            NotFoundException,
          );
      },
    );

    it(
      'serializes concurrent imports',
      /** Verifies that it serializes concurrent imports. */ async () => {
        await Promise.allSettled(
          [1, 2, 3].map(
            /** Projects each entry. */ (minute) =>
              service.import(runner, repositoryId, inventory(minute, [update(`p${minute}`)])),
          ),
        );

        const available = await prisma.packageUpdate.findMany({ where: { state: 'AVAILABLE' } });
        expect(available.map(/** Projects each entry. */ ({ packageName }) => packageName)).toEqual(['p3']);
      },
    );

    it(
      'imports 1,000 updates within 10 seconds',
      /** Verifies that it imports 1,000 updates within 10 seconds. */ async () => {
        const updates = Array.from(
          { length: 1_000 },
          /** Creates each entry. */ (_, index) => update(`package-${index}`),
        );
        const startedAt = Date.now();

        await service.import(runner, repositoryId, inventory(1, updates));
        await service.import(
          runner,
          repositoryId,
          inventory(
            2,
            updates.map(/** Projects each entry. */ (item) => ({ ...item, engineBranch: `${item.engineBranch}-new` })),
          ),
        );

        expect(Date.now() - startedAt).toBeLessThan(10_000);
        expect(await prisma.packageUpdate.count()).toBe(1_000);
      },
      20_000,
    );

    it.each([
      ['an unknown update type', { updates: [{ ...update('a'), updateType: 'digest' }] }],
      ['a missing manifest', { updates: [{ ...update('a'), manifest: undefined }] }],
      ['an extra field', { updates: [{ ...update('a'), log: 'secret' }] }],
      ['an invalid commit', { commitSha: 'main' }],
      ['an invalid rule name', { repairRules: ['rm -rf /'] }],
    ])(
      'rejects %s',
      /** Verifies that it rejects %s. */ (_, overrides) => {
        expect(PackageInventoryDto.schema.safeParse({ ...inventory(1, []), ...overrides }).success).toBe(false);
      },
    );
  },
);
