import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query, Req } from '@nestjs/common';
import { ApiNoContentResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ResourceQuery } from '@querry-kit/nest/core';
import { GroupResultSchema } from '@repovio/schemas';
import { ZodSerializerDto } from 'nestjs-zod';
import type { GroupResult } from '../../util/grouping/group-query.js';
import {
  ApiErrorResponses,
  ApiPaginatedResponse,
  ApiResourceQuery,
  SchemaResponse,
} from '../../util/resource-contract.js';

import { CaslAction } from '../../casl/casl-action.js';
import { CaslSubject } from '../../casl/casl-subject.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { Authenticated } from '../auth/authenticated.decorator.js';
import type { AuthenticatedUser } from '../auth/types.js';
import {
  CreateNotificationChannelDto,
  NotificationChannelDto,
  NotificationRulePreviewDto,
  NotificationRulePreviewInputDto,
  UpdateNotificationChannelDto,
} from './dto/notification-channel.dto.js';
import { NotificationDeliveryDto } from './dto/notification-delivery.dto.js';
import { NotificationChannelGroupQueryDto, NotificationChannelQueryDto } from './dto/notification-query.dto.js';
import { NotificationChannelsQueryService } from './notification-query.service.js';
import { NotificationsService } from './notifications.service.js';

interface AuthenticatedRequest {
  user: AuthenticatedUser;
}

/** Provides configuration endpoints for global notification channels. */
@ApiTags('notifications')
@Authenticated()
@Controller('notification-channels')
export class NotificationsController {
  /**
   * Initialize NotificationsController with its required dependencies.
   *
   * @param notifications - Service managing channels and idempotent notification events.
   * @param channelQueries - Ability-aware notification channel query service.
   */
  constructor(
    private readonly notifications: NotificationsService,
    private readonly channelQueries: NotificationChannelsQueryService,
  ) {}

  /**
   * List repositories available as optional event filters.
   *
   * @param request - Incoming request with the authentication or webhook context required by this endpoint.
   * @returns Repository choices available for notification filter configuration.
   * @throws ForbiddenException - System administrator access is required.
   */
  @Get('manageable-repositories')
  @ApiOkResponse({ isArray: true })
  async manageableRepositories(@Req() request: AuthenticatedRequest) {
    return this.notifications.listFilterRepositories(request.user);
  }

  /**
   * Preview workflow subscriptions against existing synchronized runs without sending a notification.
   *
   * @param request - Incoming request with the authenticated administrator.
   * @param input - Draft event subscriptions to evaluate.
   * @returns Matching workflow runs and the completeness of the available data.
   * @throws ForbiddenException - System administrator access is required.
   */
  @ZodSerializerDto(NotificationRulePreviewDto)
  @Post('preview')
  @ApiOperation({ summary: 'Preview workflow notification subscriptions' })
  @ApiOkResponse({ type: NotificationRulePreviewDto })
  async preview(
    @Req() request: AuthenticatedRequest,
    @Body() input: NotificationRulePreviewInputDto,
  ): Promise<NotificationRulePreviewDto> {
    return this.notifications.previewRules(request.user, input.eventSubscriptions);
  }

  /**
   * Query channels with server-side filtering, sorting and pagination.
   *
   * @param request - Incoming request with the authentication or webhook context required by this endpoint.
   * @param query - Validated filters, sorting, pagination, or time-range options.
   * @returns The visible resource page and its query metadata.
   */
  @Get('query')
  @ApiResourceQuery()
  @ApiPaginatedResponse({ description: 'Visible notification channels.', model: NotificationChannelDto })
  async query(@Req() request: AuthenticatedRequest, @Query() query: NotificationChannelQueryDto) {
    const ability = await this.channelQueries.getReadAbility(request.user);
    return ResourceQuery.query({
      ability,
      include: {
        eventSubscriptions: {
          include: { repositories: { select: { repositoryId: true } } },
          orderBy: { eventType: 'asc' },
        },
        recipients: { include: { user: { select: { id: true, username: true, firstName: true, lastName: true } } } },
      },
      /** Maps map. */
      map: (
        channel: Prisma.NotificationChannelGetPayload<{
          include: {
            eventSubscriptions: {
              include: { repositories: { select: { repositoryId: true } } };
            };
            recipients: {
              include: { user: { select: { id: true; username: true; firstName: true; lastName: true } } };
            };
          };
        }>,
      ) => NotificationChannelDto.fromModel(channel, ability.can(CaslAction.Manage, CaslSubject.NotificationChannel)),
      query: this.channelQueries.toQueryOptions(query),
      schema: {
        browserRecipients: true,
        canManage: true,
        createdAt: true,
        deliveryMode: true,
        enabled: true,
        id: true,
        name: true,
        eventSubscriptions: true,
        requiresReconfiguration: true,
        type: true,
        updatedAt: true,
        urgentSeverity: true,
        urlScheme: true,
      },
      service: this.channelQueries,
    });
  }

  /**
   * Count the visible notification channels for every value of one field.
   *
   * @param request - Authenticated request.
   * @param query - Validated grouping field, filters, order, and range.
   * @returns One page of groups with the names of related records.
   */
  @Get('query/group-by')
  @ApiOperation({ summary: 'Count visible notification channels by the values of one field' })
  @SchemaResponse(GroupResultSchema)
  @ApiErrorResponses({ badRequestDescription: 'Invalid grouping query.' })
  async groupBy(
    @Req() request: { user: AuthenticatedUser },
    @Query() query: NotificationChannelGroupQueryDto,
  ): Promise<GroupResult> {
    return this.channelQueries.queryGroups(query, await this.channelQueries.getReadAbility(request.user));
  }

  /**
   * List global channels visible to every authenticated caller.
   *
   * @param request - Incoming request with the authentication or webhook context required by this endpoint.
   * @returns Safe global notification channel DTOs.
   */
  @ZodSerializerDto([NotificationChannelDto])
  @Get()
  @ApiOperation({ summary: 'List visible notification channels' })
  @ApiOkResponse({ type: NotificationChannelDto, isArray: true })
  async list(@Req() request: AuthenticatedRequest): Promise<NotificationChannelDto[]> {
    return (await this.notifications.listChannels()).map(
      /** Projects each entry using `NotificationChannelDto.fromModel(channel, request.user.role === 'SYSTEM_ADMIN')`. */ (
        channel,
      ) => NotificationChannelDto.fromModel(channel, request.user.role === 'SYSTEM_ADMIN'),
    );
  }

  /**
   * Create a global channel as a system administrator.
   *
   * @param request - Incoming request with the authentication or webhook context required by this endpoint.
   * @param input - Channel name, transport settings, event subscriptions, and browser recipients.
   * @returns The created channel with safe transport and subscription metadata.
   * @throws ServiceUnavailableException - Browser push is not configured.
   * @throws ForbiddenException - System administrator access is required.
   * @throws BadRequestException - Notification events must not be repeated. One or more repository filters are invalid.
   * Workflow patterns are only supported for workflow events.
   */
  @ZodSerializerDto(NotificationChannelDto)
  @Post()
  @ApiOperation({ summary: 'Create a notification channel' })
  @ApiOkResponse({ type: NotificationChannelDto })
  async create(
    @Req() request: AuthenticatedRequest,
    @Body() input: CreateNotificationChannelDto,
  ): Promise<NotificationChannelDto> {
    return NotificationChannelDto.fromModel(await this.notifications.createChannel(request.user, input), true);
  }

  /**
   * Send one immediate, non-retrying test notification and return its history record.
   *
   * @param request - Incoming request with the authentication or webhook context required by this endpoint.
   * @param id - Local identifier of the target record.
   * @returns The test delivery and its recorded attempt results.
   * @throws ForbiddenException - System administrator access is required.
   * @throws NotFoundException - Notification channel not found.
   * @throws Error - When an event delivery lacks its repository, event type, or source work item.
   */
  @ZodSerializerDto(NotificationDeliveryDto)
  @Post(':id/test')
  @ApiOperation({ summary: 'Test one notification channel' })
  @ApiOkResponse({ type: NotificationDeliveryDto })
  async test(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<NotificationDeliveryDto> {
    return NotificationDeliveryDto.fromModel(await this.notifications.testChannel(request.user, id));
  }

  /**
   * Update a global channel as a system administrator.
   *
   * @param request - Incoming request with the authentication or webhook context required by this endpoint.
   * @param id - Local identifier of the target record.
   * @param input - Channel fields to replace; omitted values and write-only credentials are retained.
   * @returns The updated channel with safe transport and subscription metadata.
   * @throws ForbiddenException - Browser push channels do not accept destination configuration. Configure a replacement
   * Apprise URL before enabling this channel.
   * @throws NotFoundException - Notification channel not found.
   * @throws BadRequestException - Notification events must not be repeated. One or more repository filters are invalid.
   * Workflow patterns are only supported for workflow events.
   */
  @ZodSerializerDto(NotificationChannelDto)
  @Patch(':id')
  @ApiOperation({ summary: 'Update a notification channel' })
  @ApiOkResponse({ type: NotificationChannelDto })
  async update(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdateNotificationChannelDto,
  ): Promise<NotificationChannelDto> {
    return NotificationChannelDto.fromModel(await this.notifications.updateChannel(request.user, id, input), true);
  }

  /**
   * Delete a global channel as a system administrator.
   *
   * @param request - Incoming request with the authentication or webhook context required by this endpoint.
   * @param id - Local identifier of the target record.
   * @returns A promise that resolves when the operation completes.
   * @throws ForbiddenException - System administrator access is required.
   * @throws NotFoundException - Notification channel not found.
   */
  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a notification channel' })
  @ApiNoContentResponse()
  async remove(@Req() request: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.notifications.deleteChannel(request.user, id);
  }
}
