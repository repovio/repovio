import { accessibleBy } from '@casl/prisma';
import { Injectable } from '@nestjs/common';
import { QueryService, type BaseDelegateTypeMap, type QueryOptionsMap } from '@querry-kit/nest/core';
import { resolveRepositoryAccess } from '../../casl/repository-access.js';

import { CaslAbilityFactory } from '../../casl/casl-ability.factory.js';
import { CaslAction } from '../../casl/casl-action.js';
import { readableWhere } from '../../casl/casl-prisma.js';
import { CaslSubject } from '../../casl/casl-subject.js';
import type { AppAbility } from '../../casl/types.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { providerTypeField, scalarField, type GroupFields } from '../../util/grouping/group-fields.js';
import { queryGroups, type GroupResult } from '../../util/grouping/group-query.js';
import type { AuthenticatedUser } from '../auth/types.js';
import type { RepositoryGroupQueryDto, RepositoryQueryDto } from './dto/repository-query.dto.js';

/** Prisma delegate type map used by Query Kit for tracked repositories. */
export interface RepositoryTypeMap extends BaseDelegateTypeMap {
  select: Prisma.RepositorySelect;
  include: Prisma.RepositoryInclude;
  whereInput: Prisma.RepositoryWhereInput;
  orderByWithRelationInput: Prisma.RepositoryOrderByWithRelationInput;
  whereUniqueInput: Prisma.RepositoryWhereUniqueInput;
  scalarFieldEnum: Prisma.RepositoryScalarFieldEnum;
  createInput: Prisma.RepositoryCreateInput;
  uncheckedCreateInput: Prisma.RepositoryUncheckedCreateInput;
  updateManyMutationInput: Prisma.RepositoryUpdateManyMutationInput;
  uncheckedUpdateManyInput: Prisma.RepositoryUncheckedUpdateManyInput;
  updateInput: Prisma.RepositoryUpdateInput;
  uncheckedUpdateInput: Prisma.RepositoryUncheckedUpdateInput;
  aggregateInputType: Prisma.RepositoryAggregateArgs;
}

const groupFields: GroupFields<'repositories'> = {
  enabled: scalarField,
  owner: scalarField,
  providerAccountId: { kind: 'foreignKey', label: 'providerAccount' },
  providerType: providerTypeField,
};

/** Query Kit service that always combines repository filters with CASL access. */
@Injectable()
export class RepositoriesQueryService extends QueryService<
  typeof PrismaService.prototype.repository,
  RepositoryTypeMap,
  typeof PrismaService.prototype.repository,
  QueryOptionsMap<RepositoryTypeMap>,
  AppAbility,
  CaslSubject.Repository
> {
  /**
   * Initialize RepositoriesQueryService with its required dependencies.
   *
   * @param prisma - Database client used for persisted application state.
   * @param abilityFactory - Factory for role- and membership-aware CASL abilities.
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly abilityFactory: CaslAbilityFactory,
  ) {
    super(prisma.repository, {
      preserveJsonWhereTypes: true,
      subject: CaslSubject.Repository,
      accessibleWhere: readableWhere,
    });
  }

  /**
   * Resolve a repository read ability from the current user's persisted memberships.
   *
   * @param user - Authenticated user whose identity and permissions apply to the operation.
   * @returns The CASL ability used for resource queries and DTO projection.
   */
  async getReadAbility(user: AuthenticatedUser): Promise<AppAbility> {
    const memberships = user.role === 'SYSTEM_ADMIN' ? [] : await resolveRepositoryAccess(this.prisma, user.id);
    return this.abilityFactory.createForUser(user, memberships);
  }

  /**
   * Apply a stable default order when the table has no selected sort.
   *
   * @param query - Validated filters, sorting, pagination, or time-range options.
   * @returns Query Kit options with explicit relation loading and stable default sorting.
   */
  toQueryOptions(query: RepositoryQueryDto): QueryOptionsMap<RepositoryTypeMap>['query'] {
    return {
      ...query,
      where: this.toWhere(query),
      orderBy: query.orderBy ?? [{ owner: 'asc' }, { name: 'asc' }, { id: 'asc' }],
    } as QueryOptionsMap<RepositoryTypeMap>['query'];
  }

  /**
   * Combine the filter of a list request with its search.
   *
   * @param query - Validated list or group request.
   * @returns The condition for the requested records.
   */
  private toWhere(query: Pick<RepositoryQueryDto, 'search' | 'where'>): Prisma.RepositoryWhereInput | undefined {
    const { search, where } = query;
    const searchWhere: Prisma.RepositoryWhereInput | undefined = search
      ? {
          OR: [
            { owner: { contains: search, mode: 'insensitive' } },
            { name: { contains: search, mode: 'insensitive' } },
            { url: { contains: search, mode: 'insensitive' } },
          ],
        }
      : undefined;
    return searchWhere ? { AND: [where ?? {}, searchWhere] } : (where as Prisma.RepositoryWhereInput | undefined);
  }

  /**
   * Count the readable repositories for every value of one field.
   *
   * @param query - Validated grouping field, filters, order, and range.
   * @param ability - CASL ability that restricts the counted records.
   * @returns One page of groups with the names of related records.
   */
  async queryGroups(query: RepositoryGroupQueryDto, ability: AppAbility): Promise<GroupResult> {
    return queryGroups(this.prisma, { ability, fields: groupFields, query, service: this, where: this.toWhere(query) });
  }

  /**
   * Return the Prisma restriction for repositories readable through the supplied ability.
   *
   * @param ability - CASL ability used to restrict resource access or exposed fields.
   * @returns A Prisma predicate limiting results to readable resources.
   */
  visibleWhere(ability: AppAbility): Prisma.RepositoryWhereInput {
    return accessibleBy(ability, CaslAction.Read).ofType(
      CaslSubject.Repository as never,
    ) as Prisma.RepositoryWhereInput;
  }
}
