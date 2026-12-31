import { Controller, Get, Query, Req } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ResourceQuery } from '@querry-kit/nest/core';
import { GroupResultSchema } from '@repovio/schemas';
import type { GroupResult } from '../../util/grouping/group-query.js';
import {
  ApiErrorResponses,
  ApiPaginatedResponse,
  ApiResourceQuery,
  resourceFields,
  SchemaResponse,
} from '../../util/resource-contract.js';

import type { Prisma } from '../../generated/prisma/client.js';
import { AcceptsApiToken } from '../api-tokens/accepts-api-token.decorator.js';
import { Authenticated } from '../auth/authenticated.decorator.js';
import type { AuthenticatedUser } from '../auth/types.js';
import { WorkflowRunDto, type WorkflowRunResourceModel } from '../repositories/dto/resource.dto.js';
import {
  AwaitingApprovalGroupQueryDto,
  WorkflowRunGroupQueryDto,
  WorkflowRunQueryDto,
} from './dto/workflow-run-query.dto.js';
import { WorkflowRunsQueryService } from './workflow-runs-query.service.js';

interface AuthenticatedRequest {
  user: AuthenticatedUser;
}

const workflowRunContextInclude = {
  workflow: { select: { lifecycleState: true, lifecycleCheckedAt: true } },
  repository: {
    select: {
      name: true,
      owner: true,
      providerAccount: { select: { providerType: true } },
    },
  },
} satisfies Prisma.WorkflowRunInclude;

/** Provides paginated workflow-run history and needs-attention views for repositories visible to the caller. */
@ApiTags('workflow-runs')
@Authenticated()
@Controller('workflow-runs')
export class WorkflowRunsController {
  /**
   * Initialize WorkflowRunsController with its required dependencies.
   *
   * @param workflowRuns - Ability-aware workflow-run query service.
   */
  constructor(private readonly workflowRuns: WorkflowRunsQueryService) {}

  /**
   * Query visible workflow runs with pagination, filtering, sorting, and workflow-name search.
   *
   * @param request - Authenticated request user.
   * @param query - Query Kit resource query parameters.
   * @returns A projected, paginated workflow-run response.
   */
  @Get()
  @AcceptsApiToken('workflow-runs:read')
  @ApiOperation({ summary: 'Query visible workflow runs' })
  @ApiResourceQuery()
  @ApiPaginatedResponse({ description: 'Visible workflow runs.', model: WorkflowRunDto })
  @ApiErrorResponses({ badRequestDescription: 'Invalid workflow-run query.' })
  async query(@Req() request: AuthenticatedRequest, @Query() query: WorkflowRunQueryDto) {
    const ability = await this.workflowRuns.getReadAbility(request.user);
    return ResourceQuery.query({
      ability,
      include: workflowRunContextInclude,
      /** Maps map. */
      map: (workflowRun: WorkflowRunResourceModel, currentAbility) =>
        WorkflowRunDto.fromModel(workflowRun, currentAbility),
      query: this.workflowRuns.toQueryOptions(query),
      schema: resourceFields(WorkflowRunDto),
      service: this.workflowRuns,
    });
  }

  /**
   * Count the visible workflow runs for every value of one field.
   *
   * @param request - Authenticated request.
   * @param query - Validated grouping field, filters, order, and range.
   * @returns One page of groups with the names of related records.
   */
  @Get('group-by')
  @ApiOperation({ summary: 'Count visible workflow runs by the values of one field' })
  @SchemaResponse(GroupResultSchema)
  @ApiErrorResponses({ badRequestDescription: 'Invalid grouping query.' })
  async groupBy(
    @Req() request: { user: AuthenticatedUser },
    @Query() query: WorkflowRunGroupQueryDto,
  ): Promise<GroupResult> {
    return this.workflowRuns.queryGroups(query, await this.workflowRuns.getReadAbility(request.user));
  }

  /**
   * Query the complete visible set of workflow contexts whose latest terminal run failed.
   *
   * @param request - Authenticated request user.
   * @param query - Query Kit resource query parameters.
   * @returns A projected, paginated needs-attention response.
   */
  @Get('needs-attention')
  @AcceptsApiToken('workflow-runs:read')
  @ApiOperation({ summary: 'Query visible workflow runs that need attention' })
  @ApiResourceQuery()
  @ApiPaginatedResponse({ description: 'Visible latest terminal workflow failures.', model: WorkflowRunDto })
  @ApiErrorResponses({ badRequestDescription: 'Invalid needs-attention workflow-run query.' })
  async queryNeedsAttention(@Req() request: AuthenticatedRequest, @Query() query: WorkflowRunQueryDto) {
    const ability = await this.workflowRuns.getReadAbility(request.user);
    return ResourceQuery.query({
      ability,
      include: workflowRunContextInclude,
      /** Maps map. */
      map: (workflowRun: WorkflowRunResourceModel, currentAbility) =>
        WorkflowRunDto.fromModel(workflowRun, currentAbility),
      query: await this.workflowRuns.toNeedsAttentionQueryOptions(query, ability),
      schema: resourceFields(WorkflowRunDto),
      service: this.workflowRuns,
    });
  }

  /**
   * Count the visible workflow runs that need attention for every value of one field.
   *
   * @param request - Authenticated request.
   * @param query - Validated grouping field, filters, order, and range.
   * @returns One page of groups with the names of related records.
   */
  @Get('needs-attention/group-by')
  @ApiOperation({ summary: 'Count visible workflow runs that need attention by the values of one field' })
  @SchemaResponse(GroupResultSchema)
  @ApiErrorResponses({ badRequestDescription: 'Invalid grouping query.' })
  async groupNeedsAttention(
    @Req() request: AuthenticatedRequest,
    @Query() query: WorkflowRunGroupQueryDto,
  ): Promise<GroupResult> {
    return this.workflowRuns.queryGroups(query, await this.workflowRuns.getReadAbility(request.user), 'needsAttention');
  }

  /**
   * Query the current visible workflow runs that wait for an approval.
   *
   * @param request - Authenticated request user.
   * @param query - Query Kit resource query parameters.
   * @returns A projected, paginated approval queue.
   */
  @Get('awaiting-approval')
  @AcceptsApiToken('workflow-runs:read')
  @ApiOperation({ summary: 'Query visible workflow runs that wait for an approval' })
  @ApiResourceQuery()
  @ApiPaginatedResponse({ description: 'Visible current runs that wait for an approval.', model: WorkflowRunDto })
  @ApiErrorResponses({ badRequestDescription: 'Invalid workflow-run query.' })
  async queryAwaitingApproval(@Req() request: AuthenticatedRequest, @Query() query: WorkflowRunQueryDto) {
    const ability = await this.workflowRuns.getReadAbility(request.user);
    return ResourceQuery.query({
      ability,
      include: workflowRunContextInclude,
      /** Maps map. */
      map: (workflowRun: WorkflowRunResourceModel, currentAbility) =>
        WorkflowRunDto.fromModel(workflowRun, currentAbility),
      query: await this.workflowRuns.toAwaitingApprovalQueryOptions(query, ability),
      schema: resourceFields(WorkflowRunDto),
      service: this.workflowRuns,
    });
  }

  /**
   * Count the visible workflow runs that wait for an approval for every value of one field.
   *
   * @param request - Authenticated request.
   * @param query - Validated grouping field, filters, order, and range.
   * @returns One page of groups with the names of related records.
   */
  @Get('awaiting-approval/group-by')
  @ApiOperation({ summary: 'Count visible workflow runs that wait for an approval by the values of one field' })
  @SchemaResponse(GroupResultSchema)
  @ApiErrorResponses({ badRequestDescription: 'Invalid grouping query.' })
  async groupAwaitingApproval(
    @Req() request: AuthenticatedRequest,
    @Query() query: AwaitingApprovalGroupQueryDto,
  ): Promise<GroupResult> {
    return this.workflowRuns.queryGroups(
      query,
      await this.workflowRuns.getReadAbility(request.user),
      'awaitingApproval',
    );
  }
}
