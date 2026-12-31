import { Injectable } from '@nestjs/common';
import { QueryService, type BaseDelegateTypeMap, type QueryOptionsMap } from '@querry-kit/nest/core';
import { resolveRepositoryAccess } from '../../casl/repository-access.js';

import { CaslAbilityFactory } from '../../casl/casl-ability.factory.js';
import { readableWhere } from '../../casl/casl-prisma.js';
import { CaslSubject } from '../../casl/casl-subject.js';
import type { AppAbility } from '../../casl/types.js';
import type { Prisma, WorkflowRun } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { workflowRunGroupFields } from '../../util/grouping/group-fields.js';
import { queryGroups, type GroupResult } from '../../util/grouping/group-query.js';
import type { AuthenticatedUser } from '../auth/types.js';
import type {
  AwaitingApprovalGroupQueryDto,
  WorkflowRunGroupQueryDto,
  WorkflowRunQueryDto,
} from './dto/workflow-run-query.dto.js';
import { actionableWorkflowRunWhere } from './workflow-lifecycle.js';

const terminalWorkflowRunStatuses = ['SUCCESS', 'FAILED', 'CANCELLED', 'SKIPPED', 'UNKNOWN'] as const;

const needsAttentionCandidateWhere = {
  awaitingApproval: false,
  completedAt: { not: null },
  status: { in: [...terminalWorkflowRunStatuses] },
  workflow: { kind: 'STANDARD', ...actionableWorkflowRunWhere.workflow },
} satisfies Prisma.WorkflowRunWhereInput;

const actionableChangeRequestWhere = {
  changeRequestState: { notIn: ['CLOSED', 'MERGED'] },
} satisfies Prisma.WorkflowRunWhereInput;

const awaitingApprovalWhere = {
  AND: [{ awaitingApproval: true }, actionableChangeRequestWhere],
} satisfies Prisma.WorkflowRunWhereInput;

const activeWorkflowRunWhere = {
  AND: [{ status: { in: ['QUEUED', 'RUNNING'] } }, actionableChangeRequestWhere],
} satisfies Prisma.WorkflowRunWhereInput;

type LatestTerminalWorkflowRun = Pick<WorkflowRun, 'changeRequestState' | 'id' | 'status'>;

/** Prisma delegate type map used by Query Kit for workflow-run resources. */
export interface WorkflowRunTypeMap extends BaseDelegateTypeMap {
  select: Prisma.WorkflowRunSelect;
  include: Prisma.WorkflowRunInclude;
  whereInput: Prisma.WorkflowRunWhereInput;
  orderByWithRelationInput: Prisma.WorkflowRunOrderByWithRelationInput;
  whereUniqueInput: Prisma.WorkflowRunWhereUniqueInput;
  scalarFieldEnum: Prisma.WorkflowRunScalarFieldEnum;
  createInput: Prisma.WorkflowRunCreateInput;
  uncheckedCreateInput: Prisma.WorkflowRunUncheckedCreateInput;
  updateManyMutationInput: Prisma.WorkflowRunUpdateManyMutationInput;
  uncheckedUpdateManyInput: Prisma.WorkflowRunUncheckedUpdateManyInput;
  updateInput: Prisma.WorkflowRunUpdateInput;
  uncheckedUpdateInput: Prisma.WorkflowRunUncheckedUpdateInput;
  aggregateInputType: Prisma.WorkflowRunAggregateArgs;
}

/** Query Kit service that restricts every workflow-run query to visible repositories. */
@Injectable()
export class WorkflowRunsQueryService extends QueryService<
  typeof PrismaService.prototype.workflowRun,
  WorkflowRunTypeMap,
  typeof PrismaService.prototype.workflowRun,
  QueryOptionsMap<WorkflowRunTypeMap>,
  AppAbility,
  CaslSubject.WorkflowRun
> {
  /**
   * Initialize WorkflowRunsQueryService with its required dependencies.
   *
   * @param prisma - Database client used for persisted application state.
   * @param abilityFactory - Factory for role- and membership-aware CASL abilities.
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly abilityFactory: CaslAbilityFactory,
  ) {
    super(prisma.workflowRun, {
      preserveJsonWhereTypes: true,
      subject: CaslSubject.WorkflowRun,
      accessibleWhere: readableWhere,
    });
  }

  /**
   * Resolve the current user's repository-scoped workflow-run read ability.
   *
   * @param user - Authenticated API user.
   * @returns Ability used to constrain database queries.
   */
  async getReadAbility(user: AuthenticatedUser): Promise<AppAbility> {
    const memberships = await resolveRepositoryAccess(this.prisma, user.id);
    return this.abilityFactory.createForUser(user, memberships);
  }

  /**
   * Convert the public query DTO into safe Query Kit options.
   *
   * @param query - Parsed run query request.
   * @returns Query Kit options with a case-insensitive workflow-name search.
   */
  toQueryOptions(query: WorkflowRunQueryDto): QueryOptionsMap<WorkflowRunTypeMap>['query'] {
    return {
      ...query,
      where: this.toWhere(query),
      orderBy: query.orderBy ?? [{ providerCreatedAt: 'desc' }, { id: 'desc' }],
    } as QueryOptionsMap<WorkflowRunTypeMap>['query'];
  }

  /**
   * Combine the filter of a list request with its search.
   *
   * @param query - Validated list or group request.
   * @returns The condition for the requested records.
   */
  private toWhere(query: Pick<WorkflowRunQueryDto, 'search' | 'where'>): Prisma.WorkflowRunWhereInput | undefined {
    const { search, where } = query;
    const searchWhere: Prisma.WorkflowRunWhereInput | undefined = search
      ? {
          OR: [
            { displayTitle: { contains: search, mode: 'insensitive' } },
            { providerRunId: { contains: search, mode: 'insensitive' } },
            { repository: { name: { contains: search, mode: 'insensitive' } } },
            { repository: { owner: { contains: search, mode: 'insensitive' } } },
            { workflowName: { contains: search, mode: 'insensitive' } },
          ],
        }
      : undefined;
    return searchWhere ? { AND: [where ?? {}, searchWhere] } : (where as Prisma.WorkflowRunWhereInput | undefined);
  }

  /**
   * Count the readable workflow runs for every value of one field.
   *
   * @param query - Validated grouping field, filters, order, and range.
   * @param ability - CASL ability that restricts the counted records.
   * @param view - Optional view that contains only some of the current runs.
   * @returns One page of groups with the names of related records.
   */
  async queryGroups(
    query: AwaitingApprovalGroupQueryDto | WorkflowRunGroupQueryDto,
    ability: AppAbility,
    view?: 'awaitingApproval' | 'needsAttention',
  ): Promise<GroupResult> {
    const requested = this.toWhere(query);
    const where =
      view === 'awaitingApproval'
        ? this.combineWhere(await this.getAwaitingApprovalWhere(ability), requested)
        : view === 'needsAttention'
          ? this.combineWhere(await this.getNeedsAttentionWhere(ability), requested)
          : requested;
    return queryGroups(this.prisma, { ability, fields: workflowRunGroupFields, query, service: this, where });
  }

  /**
   * Build a Query Kit query for the latest failed terminal run of every visible workflow execution context.
   *
   * @param query - Parsed public Query Kit request.
   * @param ability - Repository-scoped read ability.
   * @returns Query options constrained to the canonical needs-attention result set.
   */
  async toNeedsAttentionQueryOptions(
    query: WorkflowRunQueryDto,
    ability: AppAbility,
  ): Promise<QueryOptionsMap<WorkflowRunTypeMap>['query']> {
    const options = this.toQueryOptions(query);
    return {
      ...options,
      where: this.combineWhere(await this.getNeedsAttentionWhere(ability), options.where),
    };
  }

  /**
   * Build a Query Kit query for the current runs that wait for an approval.
   *
   * @param query - Parsed public Query Kit request.
   * @param ability - Repository-scoped read ability.
   * @returns Query options constrained to the approval queue.
   */
  async toAwaitingApprovalQueryOptions(
    query: WorkflowRunQueryDto,
    ability: AppAbility,
  ): Promise<QueryOptionsMap<WorkflowRunTypeMap>['query']> {
    const options = this.toQueryOptions(query);
    return { ...options, where: this.combineWhere(await this.getAwaitingApprovalWhere(ability), options.where) };
  }

  /**
   * Read current needs-attention runs while preserving repository authorization and deterministic ordering.
   *
   * @param options - Prisma-compatible selection, relations, ordering, and limit.
   * @param ability - Repository-scoped read ability.
   * @returns Visible latest terminal failures.
   * @typeParam T - Result type preserved by this operation.
   */
  async findNeedsAttention<T = unknown>(
    options: QueryOptionsMap<WorkflowRunTypeMap>['findMany'],
    ability: AppAbility,
  ): Promise<T[]> {
    return this.findMany<T>(
      {
        ...options,
        orderBy: options.orderBy ?? [{ providerCreatedAt: 'desc' }, { id: 'desc' }],
        where: this.combineWhere(await this.getNeedsAttentionWhere(ability), options.where),
      },
      ability,
    );
  }

  /**
   * Read the newest visible run for every workflow execution context.
   *
   * The latest IDs are resolved before caller predicates are applied so superseded active states cannot leak into
   * approval queues or dashboard counts.
   *
   * @param options - Prisma-compatible selection, relations, ordering, and filters for the current runs.
   * @param ability - Repository-scoped read ability.
   * @returns Visible current workflow runs matching the requested filters.
   * @typeParam T - Result type preserved by this operation.
   */
  async findCurrent<T = unknown>(
    options: QueryOptionsMap<WorkflowRunTypeMap>['findMany'],
    ability: AppAbility,
  ): Promise<T[]> {
    return this.findMany<T>(
      {
        ...options,
        orderBy: options.orderBy ?? [{ providerCreatedAt: 'desc' }, { id: 'desc' }],
        where: this.combineWhere(await this.getCurrentWhere(ability), options.where),
      },
      ability,
    );
  }

  /**
   * Read current approval-gated runs whose change request can still be acted upon.
   *
   * @param options - Prisma-compatible selection, relations, ordering, and caller filters.
   * @param ability - Repository-scoped read ability.
   * @returns Visible current workflow runs with an actionable provider approval.
   * @typeParam T - Result type preserved by this operation.
   */
  async findAwaitingApproval<T = unknown>(
    options: QueryOptionsMap<WorkflowRunTypeMap>['findMany'],
    ability: AppAbility,
  ): Promise<T[]> {
    return this.findCurrent<T>(
      {
        ...options,
        where: this.combineWhere(awaitingApprovalWhere, options.where),
      },
      ability,
    );
  }

  /**
   * Read current queued and running workflows whose change request can still be acted upon.
   *
   * @param options - Prisma-compatible selection, relations, ordering, and caller filters.
   * @param ability - Repository-scoped read ability.
   * @returns Visible current active runs outside terminal change-request contexts.
   * @typeParam T - Result type preserved by this operation.
   */
  async findActive<T = unknown>(
    options: QueryOptionsMap<WorkflowRunTypeMap>['findMany'],
    ability: AppAbility,
  ): Promise<T[]> {
    return this.findCurrent<T>(
      {
        ...options,
        where: this.combineWhere(activeWorkflowRunWhere, options.where),
      },
      ability,
    );
  }

  /**
   * Resolve authorized, actionable failures without exposing inaccessible workflow contexts.
   *
   * @param ability - CASL ability used to restrict resource access or exposed fields.
   * @returns An authorized predicate selecting actionable current terminal failures.
   */
  private async getNeedsAttentionWhere(ability: AppAbility): Promise<Prisma.WorkflowRunWhereInput> {
    const latestTerminalRuns = await this.findMany<LatestTerminalWorkflowRun>(
      {
        distinct: ['workflowId', 'scopeKey'],
        orderBy: [{ providerCreatedAt: 'desc' }, { id: 'desc' }],
        select: {
          changeRequestState: true,
          id: true,
          status: true,
        },
        where: needsAttentionCandidateWhere,
      },
      ability,
    );
    return {
      id: {
        in: latestTerminalRuns
          .filter(
            /** Keeps entries matching `run.status === 'FAILED' && run.changeRequestState !== 'CLOSED' && run.changeRequestState !== 'MERGED'`. */
            (run) =>
              run.status === 'FAILED' && run.changeRequestState !== 'CLOSED' && run.changeRequestState !== 'MERGED',
          )
          .map(/** Projects each entry using `run.id`. */ (run) => run.id),
      },
    };
  }

  /**
   * Resolve the current runs that wait for an approval and can still be acted upon.
   *
   * @param ability - CASL ability used to restrict resource access or exposed fields.
   * @returns An authorized predicate selecting the approval queue.
   */
  private async getAwaitingApprovalWhere(ability: AppAbility): Promise<Prisma.WorkflowRunWhereInput> {
    return this.combineWhere(await this.getCurrentWhere(ability), awaitingApprovalWhere);
  }

  /**
   * Resolve authorized IDs for the newest run of every workflow and PR, branch, or repository context.
   *
   * @param ability - CASL ability used to restrict resource access or exposed fields.
   * @returns An authorized predicate selecting the newest run for each workflow execution context.
   */
  private async getCurrentWhere(ability: AppAbility): Promise<Prisma.WorkflowRunWhereInput> {
    const currentRuns = await this.findMany<Pick<WorkflowRun, 'id'>>(
      {
        distinct: ['workflowId', 'scopeKey'],
        orderBy: [{ providerCreatedAt: 'desc' }, { id: 'desc' }],
        select: { id: true },
        where: actionableWorkflowRunWhere,
      },
      ability,
    );

    return { id: { in: currentRuns.map(/** Projects each entry using `run.id`. */ (run) => run.id) } };
  }

  /**
   * Combine an invariant resource predicate with an optional public Query Kit predicate.
   *
   * @param invariant - Mandatory visibility or current-state predicate that must remain enforced.
   * @param requested - Optional caller predicate to combine with the mandatory restriction.
   * @returns The mandatory predicate combined with any caller predicate using logical AND.
   */
  private combineWhere(
    invariant: Prisma.WorkflowRunWhereInput,
    requested?: Prisma.WorkflowRunWhereInput,
  ): Prisma.WorkflowRunWhereInput {
    return requested ? { AND: [invariant, requested] } : invariant;
  }
}
