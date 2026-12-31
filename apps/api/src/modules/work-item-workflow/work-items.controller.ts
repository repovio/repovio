import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query, Req } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ResourceQuery } from '@querry-kit/nest/core';
import { ZodSerializerDto } from 'nestjs-zod';

import { ApiErrorResponses, ApiPaginatedResponse, resourceFields } from '../../util/resource-contract.js';
import { AcceptsApiToken } from '../api-tokens/accepts-api-token.decorator.js';
import { Authenticated } from '../auth/authenticated.decorator.js';
import type { AuthenticatedUser } from '../auth/types.js';
import { WorkItemCommentsService } from './work-item-comments.service.js';
import { WorkItemDecisionsService } from './work-item-decisions.service.js';
import {
  DecideWorkItemDto,
  RejectedWorkItemsDto,
  RejectWorkItemsDto,
  WorkItemCommentsDto,
  WorkItemDetailDto,
  WorkItemDto,
  workItemListInclude,
  type WorkItemListModel,
  WorkItemQueryDto,
  WorkItemSummaryDto,
} from './work-item.dto.js';
import { WorkItemsQueryService } from './work-items-query.service.js';

/** Provides the inbox of issues and pull requests and the decisions about them. */
@ApiTags('work-items')
@Authenticated()
@Controller('work-items')
export class WorkItemsController {
  /**
   * Initialize WorkItemsController with its required dependencies.
   *
   * @param queries - Permission-aware work-item query service.
   * @param decisions - Service recording the decisions of users.
   * @param comments - Service reading comments from the provider.
   */
  constructor(
    private readonly queries: WorkItemsQueryService,
    private readonly decisions: WorkItemDecisionsService,
    private readonly comments: WorkItemCommentsService,
  ) {}

  /**
   * Query visible items by repository, newest change first.
   *
   * @param request - Authenticated request.
   * @param query - Validated view, filters, and pagination.
   * @returns Permission-scoped page of work items.
   * @throws BadRequestException - The query contains unknown or invalid parameters.
   */
  @Get()
  @AcceptsApiToken('work-items:read')
  @ApiOperation({ summary: 'Query the inbox' })
  @ApiPaginatedResponse({ description: 'Visible work items.', model: WorkItemDto })
  @ApiErrorResponses({ badRequestDescription: 'Invalid work-item query.' })
  async query(@Req() request: { user: AuthenticatedUser }, @Query() query: WorkItemQueryDto) {
    const ability = await this.queries.getAbility(request.user);
    return ResourceQuery.query({
      ability,
      include: workItemListInclude,
      /** Adds the decisions that the caller can make. */ map: (model: WorkItemListModel) =>
        WorkItemDto.fromModel(model, this.queries.findAvailableDecisions(model, ability)),
      query: this.queries.toQueryOptions(query),
      schema: resourceFields(WorkItemDto),
      service: this.queries,
    });
  }

  /**
   * Count the visible items of every view.
   *
   * @param request - Authenticated request.
   * @returns Number of items per view.
   */
  @Get('summary')
  @AcceptsApiToken('work-items:read')
  @ApiOperation({ summary: 'Count the items of the inbox' })
  @ApiOkResponse({ type: WorkItemSummaryDto })
  @ApiErrorResponses()
  @ZodSerializerDto(WorkItemSummaryDto)
  async summary(@Req() request: { user: AuthenticatedUser }): Promise<WorkItemSummaryDto> {
    return this.queries.summarize(await this.queries.getAbility(request.user));
  }

  /**
   * Get one visible item with its content and history.
   *
   * @param request - Authenticated request.
   * @param id - Local identifier of the work item.
   * @returns The item and the decisions that the caller can make.
   * @throws NotFoundException - The item does not exist or is not visible.
   */
  @Get(':id')
  @AcceptsApiToken('work-items:read')
  @ApiOperation({ summary: 'Get a work item with its history' })
  @ApiOkResponse({ type: WorkItemDetailDto })
  @ApiErrorResponses()
  @ZodSerializerDto(WorkItemDetailDto)
  async findById(
    @Req() request: { user: AuthenticatedUser },
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<WorkItemDetailDto> {
    return this.queries.findDetail(id, await this.queries.getAbility(request.user));
  }

  /**
   * Read the comments of one visible item from its provider.
   *
   * @param request - Authenticated request.
   * @param id - Local identifier of the work item.
   * @returns The comments, or the reason why they cannot be shown.
   * @throws NotFoundException - The item does not exist or is not visible.
   */
  @Get(':id/comments')
  @AcceptsApiToken('work-items:read')
  @ApiOperation({ summary: 'Read the comments of a work item' })
  @ApiOkResponse({ type: WorkItemCommentsDto })
  @ApiErrorResponses()
  @ZodSerializerDto(WorkItemCommentsDto)
  async findComments(
    @Req() request: { user: AuthenticatedUser },
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<WorkItemCommentsDto> {
    return this.comments.read(id, await this.queries.getAbility(request.user));
  }

  /**
   * Reject several items at once.
   *
   * @param request - Authenticated request.
   * @param body - Items to reject.
   * @returns The rejected items.
   */
  @Post('reject')
  @HttpCode(200)
  @ApiOperation({ summary: 'Reject several work items' })
  @ApiOkResponse({ type: RejectedWorkItemsDto })
  @ApiErrorResponses()
  @ZodSerializerDto(RejectedWorkItemsDto)
  async reject(
    @Req() request: { user: AuthenticatedUser },
    @Body() body: RejectWorkItemsDto,
  ): Promise<RejectedWorkItemsDto> {
    const ability = await this.queries.getAbility(request.user);
    return { rejectedIds: await this.decisions.reject(request.user, ability, body.ids) };
  }

  /**
   * Decide about the displayed content of one item.
   *
   * @param request - Authenticated request.
   * @param id - Local identifier of the work item.
   * @param body - Decision and fingerprint of the displayed content.
   * @returns The changed item.
   * @throws BadRequestException - The comment is missing or does not belong to the decision.
   * @throws NotFoundException - The item does not exist or is not visible.
   * @throws ForbiddenException - The user does not manage the repository.
   * @throws ConflictException - The content or status changed, or the item is not decided in the inbox.
   */
  @Post(':id/decisions')
  @HttpCode(200)
  @ApiOperation({ summary: 'Decide about a work item' })
  @ApiOkResponse({ type: WorkItemDetailDto })
  @ApiErrorResponses()
  @ZodSerializerDto(WorkItemDetailDto)
  async decide(
    @Req() request: { user: AuthenticatedUser },
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: DecideWorkItemDto,
  ): Promise<WorkItemDetailDto> {
    const ability = await this.queries.getAbility(request.user);
    await this.decisions.decide(request.user, ability, id, body.kind, body.fingerprint, body.comment);
    return this.queries.findDetail(id, ability);
  }
}
