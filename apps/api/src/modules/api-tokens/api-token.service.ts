import { createHash, randomBytes } from 'node:crypto';

import { subject } from '@casl/ability';
import { accessibleBy } from '@casl/prisma';
import { BadRequestException, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { isRunnerPermission } from '@repovio/schemas';

import { CaslAbilityFactory } from '../../casl/casl-ability.factory.js';
import { CaslAction } from '../../casl/casl-action.js';
import { CaslSubject } from '../../casl/casl-subject.js';
import { resolveRepositoryAccess } from '../../casl/repository-access.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { ApiTokenAccess, AuthenticatedUser } from '../auth/types.js';
import { ApiTokenDto, apiTokenSelect, type CreateApiTokenDto, type CreatedApiTokenDto } from './api-token.dto.js';

/** Marks bearer values that this service issues. */
export const apiTokenPrefix = 'repovio_api_';

const tokenPattern = new RegExp(`^${apiTokenPrefix}[A-Za-z0-9_-]{43}$`);

/** Repositories that both a token and its owner permit. */
interface ApiTokenScope {
  managedRepositoryIds: string[];
  repositoryIds: string[];
}

/** Issues API tokens and resolves their current access on every use. */
@Injectable()
export class ApiTokenService {
  /**
   * Initialize ApiTokenService with its required dependencies.
   *
   * @param prisma - Database client for tokens and the current access of their owners.
   * @param abilities - Factory for the abilities of owners and tokens.
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly abilities: CaslAbilityFactory,
  ) {}

  /**
   * List the tokens that the caller may manage.
   *
   * @param user - Signed-in owner or system administrator.
   * @returns Safe metadata, newest first.
   */
  async list(user: AuthenticatedUser): Promise<ApiTokenDto[]> {
    const tokens = await this.prisma.apiToken.findMany({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: apiTokenSelect,
      where: this.manageableBy(user),
    });
    return tokens.map(/** Maps safe metadata. */ (token) => ApiTokenDto.fromModel(token));
  }

  /**
   * Create a token and disclose its secret once.
   *
   * @param user - Signed-in owner.
   * @param input - Validated grants.
   * @returns Safe metadata with the secret.
   * @throws BadRequestException - The expiry is not in the future.
   * @throws ForbiddenException - The grant exceeds the current rights of the owner.
   */
  async create(user: AuthenticatedUser, input: CreateApiTokenDto): Promise<CreatedApiTokenDto> {
    const expiresAt = input.expiresAt ? new Date(input.expiresAt) : null;
    if (expiresAt && expiresAt <= new Date()) throw new BadRequestException('Token expiration must be in the future.');

    const { allRepositories, permissions, repositoryIds } = input;
    const runnerId = input.runnerId ?? null;
    if (runnerId) {
      const runner = await this.prisma.runner.count({ where: { id: runnerId, revokedAt: null } });
      if (user.role !== 'SYSTEM_ADMIN' || runner === 0) throw new ForbiddenException('The runner is not available.');
    }
    const scope = await this.resolveScope(user, allRepositories, repositoryIds, runnerId);
    if (!allRepositories && scope.repositoryIds.length !== repositoryIds.length)
      throw new ForbiddenException('A selected repository is not available.');
    if (
      permissions.includes('security-alerts:read') &&
      user.role !== 'SYSTEM_ADMIN' &&
      scope.managedRepositoryIds.length === 0
    )
      throw new ForbiddenException('Security alerts require a managed repository.');

    const token = `${apiTokenPrefix}${randomBytes(32).toString('base64url')}`;
    const created = await this.prisma.apiToken.create({
      data: {
        allRepositories,
        expiresAt,
        name: input.name,
        permissions,
        runnerId,
        repositories: {
          create: repositoryIds.map(/** Selects one repository. */ (repositoryId) => ({ repositoryId })),
        },
        tokenHash: this.hash(token),
        tokenPrefix: token.slice(0, 20),
        userId: user.id,
      },
      select: apiTokenSelect,
    });
    return { ...ApiTokenDto.fromModel(created), token };
  }

  /**
   * Revoke a token without revealing whether a token of another user exists.
   *
   * @param user - Signed-in owner or system administrator.
   * @param id - Local identifier of the token.
   * @returns A promise that resolves when a manageable token is revoked.
   */
  async revoke(user: AuthenticatedUser, id: string): Promise<void> {
    await this.prisma.apiToken.updateMany({
      data: { revokedAt: new Date() },
      where: { ...this.manageableBy(user), id, revokedAt: null },
    });
  }

  /**
   * Resolve a bearer value to a request identity limited by the token and the current rights of its owner.
   *
   * @param token - Bearer secret, which must never be logged.
   * @returns Identity of the owner with the reduced role Viewer and the access of the token.
   * @throws UnauthorizedException - The token is unknown, expired, or revoked, or its runner is not available.
   */
  async authenticate(token: string): Promise<AuthenticatedUser & { apiToken: ApiTokenAccess }> {
    if (!tokenPattern.test(token)) throw new UnauthorizedException();
    const record = await this.prisma.apiToken.findUnique({
      select: {
        ...apiTokenSelect,
        runner: { select: { name: true, revokedAt: true } },
        user: { select: { authProvider: true, id: true, role: true, username: true } },
      },
      where: { tokenHash: this.hash(token) },
    });
    if (!record) throw new UnauthorizedException();
    const { permissions, repositoryIds: selected, runnerId, status } = ApiTokenDto.fromModel(record);
    const { runner, user } = record;
    if (status !== 'ACTIVE') throw new UnauthorizedException();
    // A runner token needs an active runner and an owner who is still an administrator.
    if (runnerId ? runner?.revokedAt !== null || user.role !== 'SYSTEM_ADMIN' : permissions.some(isRunnerPermission))
      throw new UnauthorizedException();

    const scope = await this.resolveScope(user, record.allRepositories, selected, runnerId);
    // Repeating the conditions refuses a token that was revoked while its access was resolved.
    const now = new Date();
    const used = await this.prisma.apiToken.updateMany({
      data: { lastUsedAt: now },
      where: { id: record.id, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }], revokedAt: null },
    });
    if (used.count === 0) throw new UnauthorizedException();

    return {
      apiToken: {
        ...scope,
        ability: this.abilities.createForApiToken(permissions, scope.repositoryIds, scope.managedRepositoryIds),
        permissions,
        runnerId,
      },
      authProvider: user.authProvider,
      id: user.id,
      // The lowest role keeps every check that does not use the ability from granting more than the token.
      role: 'VIEWER',
      username: user.username,
    };
  }

  /**
   * Intersect the grant of a token with the current direct and group access of its owner.
   *
   * @param user - Owner with the current role.
   * @param allRepositories - Whether the token follows the access of its owner.
   * @param selected - Repositories selected for the token. An empty selection permits nothing.
   * @param runnerId - Runner whose assignments also limit the token, if it belongs to one.
   * @returns Permitted repositories and those that the owner manages.
   */
  private async resolveScope(
    user: AuthenticatedUser,
    allRepositories: boolean,
    selected: string[],
    runnerId: string | null,
  ): Promise<ApiTokenScope> {
    const owner = this.abilities.createForUser(user, await resolveRepositoryAccess(this.prisma, user.id));
    const visible = accessibleBy(owner, CaslAction.Read).ofType(
      CaslSubject.Repository as never,
    ) as Prisma.RepositoryWhereInput;
    const repositories = await this.prisma.repository.findMany({
      select: { id: true },
      where: {
        AND: [
          visible,
          allRepositories ? {} : { id: { in: selected } },
          runnerId ? { runnerAssignment: { runnerId } } : {},
        ],
      },
    });
    const repositoryIds = repositories.map(/** Projects the identifier. */ ({ id }) => id);
    return {
      managedRepositoryIds: repositoryIds.filter(
        /** Keeps repositories whose alerts the owner may read. */ (repositoryId) =>
          owner.can(CaslAction.Read, subject(CaslSubject.SecurityAlert, { repositoryId })),
      ),
      repositoryIds,
    };
  }

  /**
   * Limit management to own tokens, except for system administrators.
   *
   * @param user - Signed-in caller.
   * @returns A Prisma predicate for manageable tokens.
   */
  private manageableBy(user: AuthenticatedUser): Prisma.ApiTokenWhereInput {
    return user.role === 'SYSTEM_ADMIN' ? {} : { userId: user.id };
  }

  /**
   * Hash a random 256-bit secret for storage and lookup.
   *
   * @param token - Bearer secret.
   * @returns The hexadecimal SHA-256 digest.
   */
  private hash(token: string): string {
    return createHash('sha256').update(token, 'utf8').digest('hex');
  }
}
