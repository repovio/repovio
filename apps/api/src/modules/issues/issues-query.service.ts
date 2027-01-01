import { accessibleBy } from '@casl/prisma';
import { Injectable } from '@nestjs/common';
import { type BaseDelegateTypeMap, type QueryOptionsMap } from '@querry-kit/nest/core';
import { resolveRepositoryAccess } from '../../casl/repository-access.js';

import { CaslAbilityFactory } from '../../casl/casl-ability.factory.js';
import { CaslAction } from '../../casl/casl-action.js';
import { readableWhere } from '../../casl/casl-prisma.js';
import { CaslSubject } from '../../casl/casl-subject.js';
import { ReadableCursorQueryService } from '../../casl/readable-cursor-query.service.js';
import type { AppAbility } from '../../casl/types.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  nullableField,
  repositoryField,
  repositoryProviderTypeField,
  scalarField,
  type GroupFields,
} from '../../util/grouping/group-fields.js';
import { queryGroups, type GroupResult } from '../../util/grouping/group-query.js';
import type { AuthenticatedUser } from '../auth/types.js';
import type { IssueGroupQueryDto, IssueQueryDto } from './dto/issue-query.dto.js';

/** Defines the issue type map contract shared by its consumers. */ export interface IssueTypeMap extends BaseDelegateTypeMap {
  select: Prisma.IssueSelect;
  include: Prisma.IssueInclude;
  whereInput: Prisma.IssueWhereInput;
  orderByWithRelationInput: Prisma.IssueOrderByWithRelationInput;
  whereUniqueInput: Prisma.IssueWhereUniqueInput;
  scalarFieldEnum: Prisma.IssueScalarFieldEnum;
  createInput: Prisma.IssueCreateInput;
  uncheckedCreateInput: Prisma.IssueUncheckedCreateInput;
  updateManyMutationInput: Prisma.IssueUpdateManyMutationInput;
  uncheckedUpdateManyInput: Prisma.IssueUncheckedUpdateManyInput;
  updateInput: Prisma.IssueUpdateInput;
  uncheckedUpdateInput: Prisma.IssueUncheckedUpdateInput;
  aggregateInputType: Prisma.IssueAggregateArgs;
}

const groupFields: GroupFields<'issues'> = {
  authorId: { kind: 'foreignKey', label: 'providerActor' },
  milestone: nullableField,
  providerType: repositoryProviderTypeField,
  repositoryId: repositoryField,
  state: scalarField,
};

/** Query Kit issue service that always applies repository-scoped CASL access. */
@Injectable()
export class IssuesQueryService extends ReadableCursorQueryService<
  typeof PrismaService.prototype.issue,
  IssueTypeMap,
  CaslSubject.Issue
> {
  /**
   * Initialize IssuesQueryService with its required dependencies.
   *
   * @param prisma - Database client used for persisted application state.
   * @param abilityFactory - Factory for role- and membership-aware CASL abilities.
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly abilityFactory: CaslAbilityFactory,
  ) {
    super(prisma.issue, {
      preserveJsonWhereTypes: true,
      subject: CaslSubject.Issue,
      accessibleWhere: readableWhere,
    });
  }

  /**
   * Resolve the resource read ability for the authenticated user.
   *
   * @param user - Authenticated user whose identity and permissions apply to the operation.
   * @returns The CASL ability used for resource queries and DTO projection.
   */
  async getReadAbility(user: AuthenticatedUser): Promise<AppAbility> {
    const memberships = user.role === 'SYSTEM_ADMIN' ? [] : await resolveRepositoryAccess(this.prisma, user.id);
    return this.abilityFactory.createForUser(user, memberships);
  }

  /**
   * Convert resource filters and sorting into Query Kit options with stable default ordering.
   *
   * @param query - Validated filters, sorting, pagination, or time-range options.
   * @returns Query Kit options with explicit relation loading and stable default sorting.
   */
  toQueryOptions(query: IssueQueryDto): QueryOptionsMap<IssueTypeMap>['query'] {
    return {
      ...query,
      orderBy: query.orderBy ?? [{ providerUpdatedAt: 'desc' }, { id: 'desc' }],
      where: this.toWhere(query),
    } as QueryOptionsMap<IssueTypeMap>['query'];
  }

  /**
   * Combine the filter of a list request with its search.
   *
   * @param query - Validated list or group request.
   * @returns The condition for the requested records.
   */
  private toWhere(query: Pick<IssueQueryDto, 'labels' | 'search' | 'where'>): Prisma.IssueWhereInput {
    const { labels, search, where } = query;
    const constraints: Prisma.IssueWhereInput[] = [where ?? {}];
    if (search)
      constraints.push({
        OR: [{ number: { contains: search } }, { title: { contains: search, mode: 'insensitive' } }],
      });
    for (const label of labels ?? [])
      constraints.push({ labels: { some: { label: { normalizedName: label.trim().toLocaleLowerCase('en-US') } } } });
    return { AND: constraints };
  }

  /**
   * Count the readable issues for every value of one field.
   *
   * @param query - Validated grouping field, filters, order, and range.
   * @param ability - CASL ability that restricts the counted records.
   * @returns One page of groups with the names of related records.
   */
  async queryGroups(query: IssueGroupQueryDto, ability: AppAbility): Promise<GroupResult> {
    return queryGroups(this.prisma, { ability, fields: groupFields, query, service: this, where: this.toWhere(query) });
  }

  /**
   * Build the database restriction for resources readable through the supplied ability.
   *
   * @param ability - CASL ability used to restrict resource access or exposed fields.
   * @returns A Prisma predicate limiting results to readable resources.
   */
  visibleWhere(ability: AppAbility): Prisma.IssueWhereInput {
    return accessibleBy(ability, CaslAction.Read).ofType(CaslSubject.Issue as never) as Prisma.IssueWhereInput;
  }
}
