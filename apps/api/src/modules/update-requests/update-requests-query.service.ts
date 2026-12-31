import { subject } from '@casl/ability';
import { accessibleBy } from '@casl/prisma';
import { Injectable, NotFoundException } from '@nestjs/common';
import { type BaseDelegateTypeMap, type QueryOptionsMap, QueryService } from '@querry-kit/nest/core';

import { createCaslAccessibleWhere } from '@querry-kit/nest/casl';
import { CaslAbilityFactory } from '../../casl/casl-ability.factory.js';
import { CaslAction } from '../../casl/casl-action.js';
import { CaslSubject } from '../../casl/casl-subject.js';
import { resolveRepositoryAccess } from '../../casl/repository-access.js';
import type { AppAbility } from '../../casl/types.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { AuthenticatedUser } from '../auth/types.js';
import { findAiRepairBlocker } from './update-eligibility.service.js';
import {
  UpdateRequestDetailDto,
  updateRequestDetailInclude,
  type UpdateRequestQueryDto,
} from './update-request.dto.js';

/** Prisma types used by the update-request query service. */
export interface UpdateRequestTypeMap extends BaseDelegateTypeMap {
  select: Prisma.UpdateRequestSelect;
  include: Prisma.UpdateRequestInclude;
  whereInput: Prisma.UpdateRequestWhereInput;
  orderByWithRelationInput: Prisma.UpdateRequestOrderByWithRelationInput;
  whereUniqueInput: Prisma.UpdateRequestWhereUniqueInput;
  scalarFieldEnum: Prisma.UpdateRequestScalarFieldEnum;
  createInput: Prisma.UpdateRequestCreateInput;
  uncheckedCreateInput: Prisma.UpdateRequestUncheckedCreateInput;
  updateManyMutationInput: Prisma.UpdateRequestUpdateManyMutationInput;
  uncheckedUpdateManyInput: Prisma.UpdateRequestUncheckedUpdateManyInput;
  updateInput: Prisma.UpdateRequestUpdateInput;
  uncheckedUpdateInput: Prisma.UpdateRequestUncheckedUpdateInput;
  aggregateInputType: Prisma.UpdateRequestAggregateArgs;
}

type QueryOptions = QueryOptionsMap<UpdateRequestTypeMap>['query'];

/** Permission-aware queries of update requests and their history. */
@Injectable()
export class UpdateRequestsQueryService extends QueryService<
  typeof PrismaService.prototype.updateRequest,
  UpdateRequestTypeMap,
  typeof PrismaService.prototype.updateRequest,
  QueryOptionsMap<UpdateRequestTypeMap>,
  AppAbility,
  CaslSubject.UpdateRequest
> {
  /**
   * Initialize UpdateRequestsQueryService with its required dependencies.
   *
   * @param prisma - Database client used for persisted application state.
   * @param abilityFactory - Factory for role- and membership-aware CASL abilities.
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly abilityFactory: CaslAbilityFactory,
  ) {
    super(prisma.updateRequest, {
      subject: CaslSubject.UpdateRequest,
      accessibleWhere: createCaslAccessibleWhere<AppAbility, CaslSubject.UpdateRequest, CaslAction>({
        action: CaslAction.Read,
      }),
    });
  }

  /**
   * Resolve the caller's ability from current direct and group access.
   *
   * @param user - Authenticated user whose identity and permissions apply to the operation.
   * @returns The CASL ability used for queries and decisions.
   */
  async getAbility(user: AuthenticatedUser): Promise<AppAbility> {
    if (user.apiToken) return user.apiToken.ability;
    const memberships = user.role === 'SYSTEM_ADMIN' ? [] : await resolveRepositoryAccess(this.prisma, user.id);
    return this.abilityFactory.createForUser(user, memberships);
  }

  /**
   * Convert caller filters into safe query options, newest requests first by default.
   *
   * @param query - Validated pagination, filters, sorting, and field selection.
   * @returns Query Kit options with a stable final order.
   */
  toQueryOptions(query: UpdateRequestQueryDto): QueryOptions {
    const orders = query.orderBy ? [query.orderBy].flat() : [{ createdAt: 'desc' as const }];
    return {
      fields: query.fields,
      orderBy: [...orders, { id: 'asc' }],
      page: query.page,
      perPage: query.perPage,
      where: query.where,
    } as QueryOptions;
  }

  /**
   * Load one visible request with its complete history.
   *
   * @param id - Local identifier of the update request.
   * @param ability - Caller ability that restricts the result.
   * @returns The request, its history, and the management right of the caller.
   * @throws NotFoundException - The request does not exist or is not visible.
   */
  async findDetail(id: string, ability: AppAbility): Promise<UpdateRequestDetailDto> {
    const request = await this.prisma.updateRequest.findFirst({
      include: updateRequestDetailInclude,
      where: {
        AND: [
          { id },
          accessibleBy(ability, CaslAction.Read).ofType(
            CaslSubject.UpdateRequest as never,
          ) as Prisma.UpdateRequestWhereInput,
        ],
      },
    });
    if (!request) throw new NotFoundException('Update request not found.');
    const pullRequest = request.pullRequestNumber
      ? await this.prisma.pullRequest.findFirst({
          select: { url: true },
          where: { number: request.pullRequestNumber, repositoryId: request.repositoryId },
        })
      : null;
    return UpdateRequestDetailDto.fromModel(request, {
      aiRepairBlocker: findAiRepairBlocker(request),
      canManage: ability.can(
        CaslAction.Update,
        subject(CaslSubject.UpdateRequest, { repositoryId: request.repositoryId }),
      ),
      pullRequestUrl: pullRequest?.url ?? null,
    });
  }
}
