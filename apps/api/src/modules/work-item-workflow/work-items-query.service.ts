import { subject } from '@casl/ability';
import { accessibleBy } from '@casl/prisma';
import { Injectable, NotFoundException } from '@nestjs/common';
import { createCaslAccessibleWhere } from '@querry-kit/nest/casl';
import { type BaseDelegateTypeMap, type QueryOptionsMap, QueryService } from '@querry-kit/nest/core';
import { type AvailableWorkItemDecision, availableWorkItemDecisions } from '@repovio/schemas';

import { CaslAbilityFactory } from '../../casl/casl-ability.factory.js';
import { CaslAction } from '../../casl/casl-action.js';
import { CaslSubject } from '../../casl/casl-subject.js';
import { resolveRepositoryAccess } from '../../casl/repository-access.js';
import type { AppAbility } from '../../casl/types.js';
import type { Prisma, WorkItemTransition } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { AuthenticatedUser } from '../auth/types.js';
import { findApprovalBlocker, startsWork } from './work-item-approval.js';
import { nextWorkItemState, toDecisionEvent } from './work-item-state.js';
import { whereWorkItemView } from './work-item-view.js';
import {
  WorkItemDetailDto,
  workItemDetailInclude,
  type WorkItemListModel,
  type WorkItemQueryDto,
  type WorkItemSummaryDto,
} from './work-item.dto.js';

/** Prisma types used by the inbox query service. */
export interface WorkItemTypeMap extends BaseDelegateTypeMap {
  select: Prisma.WorkItemSelect;
  include: Prisma.WorkItemInclude;
  whereInput: Prisma.WorkItemWhereInput;
  orderByWithRelationInput: Prisma.WorkItemOrderByWithRelationInput;
  whereUniqueInput: Prisma.WorkItemWhereUniqueInput;
  scalarFieldEnum: Prisma.WorkItemScalarFieldEnum;
  createInput: Prisma.WorkItemCreateInput;
  uncheckedCreateInput: Prisma.WorkItemUncheckedCreateInput;
  updateManyMutationInput: Prisma.WorkItemUpdateManyMutationInput;
  uncheckedUpdateManyInput: Prisma.WorkItemUncheckedUpdateManyInput;
  updateInput: Prisma.WorkItemUpdateInput;
  uncheckedUpdateInput: Prisma.WorkItemUncheckedUpdateInput;
  aggregateInputType: Prisma.WorkItemAggregateArgs;
}

/** Permission-aware queries of the inbox. */
@Injectable()
export class WorkItemsQueryService extends QueryService<
  typeof PrismaService.prototype.workItem,
  WorkItemTypeMap,
  typeof PrismaService.prototype.workItem,
  QueryOptionsMap<WorkItemTypeMap>,
  AppAbility,
  CaslSubject.WorkItem
> {
  /**
   * Initialize WorkItemsQueryService with its required dependencies.
   *
   * @param prisma - Database client used for persisted application state.
   * @param abilityFactory - Factory for role- and membership-aware CASL abilities.
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly abilityFactory: CaslAbilityFactory,
  ) {
    super(prisma.workItem, {
      subject: CaslSubject.WorkItem,
      accessibleWhere: createCaslAccessibleWhere<AppAbility, CaslSubject.WorkItem, CaslAction>({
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
   * Convert inbox filters into query options, grouped by repository with the newest change first.
   *
   * @param query - Validated view, filters, pagination, and field selection.
   * @returns Query Kit options with the fixed order of the inbox.
   */
  toQueryOptions(query: WorkItemQueryDto): QueryOptionsMap<WorkItemTypeMap>['query'] {
    return {
      fields: query.fields,
      orderBy: [
        { repository: { owner: 'asc' } },
        { repository: { name: 'asc' } },
        { repositoryId: 'asc' },
        { stateChangedAt: 'desc' },
        { id: 'asc' },
      ],
      page: query.page,
      perPage: query.perPage,
      where: {
        AND: [
          query.view ? whereWorkItemView(query.view) : { repository: { enabled: true } },
          { kind: query.kind, repositoryId: query.repositoryId },
        ],
      },
    } as QueryOptionsMap<WorkItemTypeMap>['query'];
  }

  /**
   * Count the visible items of every view.
   *
   * @param ability - Caller ability that restricts the result.
   * @returns Number of items per view.
   */
  async summarize(ability: AppAbility): Promise<WorkItemSummaryDto> {
    const [needsDecision, inProgress, finished] = await Promise.all(
      (['NEEDS_DECISION', 'IN_PROGRESS', 'FINISHED'] as const).map(
        /** Projects each entry. */ (view) =>
          this.prisma.workItem.count({ where: { AND: [this.visibleWhere(ability), whereWorkItemView(view)] } }),
      ),
    );
    return { finished, inProgress, needsDecision };
  }

  /**
   * Load one visible item with its content and history.
   *
   * @param id - Local identifier of the work item.
   * @param ability - Caller ability that restricts the result.
   * @returns The item and the decisions that the caller can make now.
   * @throws NotFoundException - The item does not exist or is not visible.
   */
  async findDetail(id: string, ability: AppAbility): Promise<WorkItemDetailDto> {
    const item = await this.prisma.workItem.findFirst({
      include: workItemDetailInclude,
      where: { AND: [{ id }, this.visibleWhere(ability)] },
    });
    if (!item) throw new NotFoundException('Work item not found.');
    const blocker = item.updateRequestId ? null : await findApprovalBlocker(this.prisma, item);
    const decisions = this.findAvailableDecisions(item, ability).filter(
      /** Keeps matching entries. */ (kind) => !blocker || !startsWork(kind),
    );
    return WorkItemDetailDto.fromModel(item, decisions, blocker);
  }

  /**
   * List the decisions that the caller can make about an item now.
   *
   * @param item - Persisted item with its repository.
   * @param ability - Current ability of the user.
   * @returns Permitted decisions, empty without management access and for package updates.
   */
  findAvailableDecisions(
    item: Pick<WorkItemListModel, 'kind' | 'repository' | 'repositoryId' | 'state' | 'updateRequestId'> & {
      transitions: Pick<WorkItemTransition, 'fromState' | 'toState'>[];
    },
    ability: AppAbility,
  ): AvailableWorkItemDecision[] {
    const canDecide =
      item.repository.enabled &&
      !item.updateRequestId &&
      ability.can(CaslAction.Update, subject(CaslSubject.WorkItem, { repositoryId: item.repositoryId }));
    if (!canDecide) return [];
    const failedState =
      item.transitions.findLast(/** Provides the callback of findLast. */ ({ toState }) => toState === 'FAILED')
        ?.fromState ?? null;
    return availableWorkItemDecisions.filter(
      /** Keeps matching entries. */ (kind) => {
        if (kind === 'REQUEST_CHANGES' && !item.repository.agentTasksEnabledAt) return false;
        const event = toDecisionEvent(kind, failedState);
        return event && nextWorkItemState(item.kind, item.state, event);
      },
    );
  }

  /**
   * Build the database restriction for items readable through the supplied ability.
   *
   * @param ability - CASL ability used to restrict resource access.
   * @returns A Prisma predicate limiting results to readable items.
   */
  visibleWhere(ability: AppAbility): Prisma.WorkItemWhereInput {
    return accessibleBy(ability, CaslAction.Read).ofType(CaslSubject.WorkItem as never) as Prisma.WorkItemWhereInput;
  }
}
