import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';

import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { type RunnerAccess, whereRunnerRepository } from './runner-access.js';
import {
  type CreateRunnerDto,
  RunnerDto,
  type RunnerRepositoryDto,
  runnerSelect,
  type UpdateRunnerDto,
} from './runner.dto.js';

/** Registers external runners and assigns their repositories. */
@Injectable()
export class RunnersService {
  /**
   * Initialize RunnersService with its required dependencies.
   *
   * @param prisma - Database client used for persisted application state.
   */
  constructor(private readonly prisma: PrismaService) {}

  /**
   * List all runners, including revoked ones.
   *
   * @returns Safe runner metadata, newest first.
   */
  async list(): Promise<RunnerDto[]> {
    const runners = await this.prisma.runner.findMany({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: runnerSelect,
    });
    return runners.map(/** Maps safe metadata. */ (runner) => RunnerDto.fromModel(runner));
  }

  /**
   * Register a runner. It authenticates with API tokens that administrators create for it.
   *
   * @param input - Name and assigned repositories.
   * @returns The runner metadata.
   * @throws BadRequestException - One or more repositories do not exist.
   * @throws ConflictException - A repository is already assigned to another runner.
   */
  async create(input: CreateRunnerDto): Promise<RunnerDto> {
    const runner = await this.prisma.$transaction(
      /** Checks and assigns the repositories together. */ async (transaction) => {
        await this.assertAssignable(transaction, input.repositoryIds);
        return transaction.runner.create({
          data: {
            name: input.name,
            repositories: {
              create: input.repositoryIds.map(
                /** Assigns one repository. */ (repositoryId) => ({ repairRules: [], repositoryId }),
              ),
            },
          },
          select: runnerSelect,
        });
      },
    );
    return RunnerDto.fromModel(runner);
  }

  /**
   * Rename an active runner or replace its assigned repositories.
   *
   * @param id - Local identifier of the runner.
   * @param input - Fields to replace. Omitted fields stay unchanged.
   * @returns The updated runner metadata.
   * @throws NotFoundException - The runner does not exist or is revoked.
   * @throws BadRequestException - One or more repositories do not exist.
   * @throws ConflictException - A repository is already assigned to another runner.
   */
  async update(id: string, input: UpdateRunnerDto): Promise<RunnerDto> {
    const runner = await this.prisma.$transaction(
      /** Replaces the assignments of a runner that cannot be revoked meanwhile. */ async (transaction) => {
        await this.lockActive(transaction, id, input.name);
        if (input.repositoryIds) {
          await this.assertAssignable(transaction, input.repositoryIds, id);
          await transaction.runnerRepository.deleteMany({
            where: { repositoryId: { notIn: input.repositoryIds }, runnerId: id },
          });
          const kept = await transaction.runnerRepository.findMany({
            select: { repositoryId: true },
            where: { runnerId: id },
          });
          const assigned = new Set(kept.map(/** Projects the identifier. */ ({ repositoryId }) => repositoryId));
          await transaction.runnerRepository.createMany({
            data: input.repositoryIds
              .filter(/** Keeps new assignments. */ (repositoryId) => !assigned.has(repositoryId))
              .map(/** Assigns one repository. */ (repositoryId) => ({ repairRules: [], repositoryId, runnerId: id })),
          });
        }
        return transaction.runner.findUniqueOrThrow({ select: runnerSelect, where: { id } });
      },
    );
    return RunnerDto.fromModel(runner);
  }

  /**
   * Assign an active runner to a repository in place of its current one, or clear the assignment. The previous runner
   * loses access with its next request. Repeating the same assignment changes nothing.
   *
   * @param repositoryId - Local identifier of the repository.
   * @param runnerId - Runner that gets the repository, or null for none.
   * @returns A promise that resolves when the assignment is stored.
   * @throws NotFoundException - The repository does not exist, or the runner does not exist or is revoked.
   */
  async assign(repositoryId: string, runnerId: string | null): Promise<void> {
    await this.prisma.$transaction(
      /** Replaces the assignment without a moment in which the repository has no runner. */ async (transaction) => {
        const repository = await transaction.repository.findUnique({
          select: { runnerAssignment: { select: { runnerId: true } } },
          where: { id: repositoryId },
        });
        if (!repository) throw new NotFoundException('Repository not found.');
        if (!runnerId) {
          await transaction.runnerRepository.deleteMany({ where: { repositoryId } });
          return;
        }
        await this.lockActive(transaction, runnerId);
        if (repository.runnerAssignment?.runnerId === runnerId) return;
        // The repair rules belong to the previous runner. The next inventory reports those of the new one.
        await transaction.runnerRepository.upsert({
          create: { repairRules: [], repositoryId, runnerId },
          update: { repairRules: [], runnerId },
          where: { repositoryId },
        });
      },
    );
  }

  /**
   * Revoke a runner with all its tokens and release its repositories for another runner.
   *
   * @param id - Local identifier of the runner.
   * @returns A promise that resolves when no token of the runner authenticates.
   */
  async revoke(id: string): Promise<void> {
    const revokedAt = new Date();
    await this.prisma.$transaction([
      this.prisma.runner.updateMany({ data: { revokedAt }, where: { id, revokedAt: null } }),
      this.prisma.apiToken.updateMany({ data: { revokedAt }, where: { revokedAt: null, runnerId: id } }),
      this.prisma.runnerRepository.deleteMany({ where: { runnerId: id } }),
    ]);
  }

  /**
   * Store when an active runner connected last.
   *
   * @param id - Local identifier of the runner.
   * @returns A promise that resolves when the contact is stored.
   */
  async recordContact(id: string): Promise<void> {
    await this.prisma.runner.updateMany({ data: { lastSeenAt: new Date() }, where: { id, revokedAt: null } });
  }

  /**
   * List the repositories that a runner may work on with its token.
   *
   * @param runner - Authenticated runner.
   * @returns Identities of enabled repositories without credentials.
   */
  async listRepositories(runner: RunnerAccess): Promise<RunnerRepositoryDto[]> {
    const repositories = await this.prisma.repository.findMany({
      orderBy: [{ owner: 'asc' }, { name: 'asc' }, { id: 'asc' }],
      select: {
        codingAgent: true,
        codingProjectKey: true,
        id: true,
        name: true,
        owner: true,
        providerAccount: { select: { baseUrl: true, providerType: true } },
      },
      where: whereRunnerRepository(runner),
    });
    return repositories.map(
      /** Joins the repository with its provider. */ ({ providerAccount, ...repository }) => ({
        ...repository,
        ...providerAccount,
      }),
    );
  }

  /**
   * Lock an active runner until the transaction ends, so that a parallel revocation cannot leave new assignments behind.
   *
   * @param transaction - Transaction that changes the assignments of the runner.
   * @param id - Local identifier of the runner.
   * @param name - New name. An omitted name stays unchanged.
   * @returns A promise that resolves when the row is locked.
   * @throws NotFoundException - The runner does not exist or is revoked.
   */
  private async lockActive(transaction: Prisma.TransactionClient, id: string, name?: string): Promise<void> {
    // Without a value to write, Prisma would only count the rows and not lock them.
    const active = await transaction.runner.updateMany({
      data: { name, updatedAt: new Date() },
      where: { id, revokedAt: null },
    });
    if (active.count === 0) throw new NotFoundException('Runner not found.');
  }

  /**
   * Require existing repositories that no other runner uses. The unique assignment settles parallel requests.
   *
   * @param transaction - Transaction in which the repositories are assigned.
   * @param repositoryIds - Local identifiers of the requested repositories.
   * @param runnerId - Runner that keeps its current assignments, if it already exists.
   * @returns A promise that resolves when every repository can be assigned.
   * @throws BadRequestException - One or more repositories do not exist.
   * @throws ConflictException - A repository is already assigned to another runner.
   */
  private async assertAssignable(
    transaction: Prisma.TransactionClient,
    repositoryIds: string[],
    runnerId?: string,
  ): Promise<void> {
    const repositories = await transaction.repository.findMany({
      select: { runnerAssignment: { select: { runnerId: true } } },
      where: { id: { in: repositoryIds } },
    });
    if (repositories.length !== repositoryIds.length)
      throw new BadRequestException('One or more repositories do not exist.');
    if (
      repositories.some(
        /** Finds an assignment to another runner. */ ({ runnerAssignment }) =>
          runnerAssignment && runnerAssignment.runnerId !== runnerId,
      )
    )
      throw new ConflictException('A repository is already assigned to another runner.');
  }
}
