import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import {
  ApiCreateWorkflowFilterSchema,
  ApiRepositoryMembershipSchema,
  ApiRepositorySchema,
  ApiSetRepositoryWebhookSecretSchema,
  ApiUpdateRepositorySchema,
  ApiUpsertRepositoryMembershipSchema,
  ApiWorkflowFilterSchema,
  GroupResultSchema,
} from '@repovio/schemas';
import { ZodSerializerDto } from 'nestjs-zod';
import { z } from 'zod';
import type { GroupResult } from '../../util/grouping/group-query.js';
import { SchemaResponse } from '../../util/resource-contract.js';
import { createZodDto } from '../../util/schema-dto.js';

import { ResourceQuery } from '@querry-kit/nest/core';
import { ApiErrorResponses, ApiPaginatedResponse, ApiResourceQuery } from '../../util/resource-contract.js';

import { ENV } from '../../config/env.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AcceptsApiToken } from '../api-tokens/accepts-api-token.decorator.js';
import { Authenticated } from '../auth/authenticated.decorator.js';
import type { AuthenticatedUser } from '../auth/types.js';
import { RepositoryGroupQueryDto, RepositoryQueryDto } from './dto/repository-query.dto.js';
import { RepositoryWebhookConfigurationDto } from './dto/repository-webhook-configuration.dto.js';
import {
  RepositoryDetailDto,
  RepositoryDto,
  RepositoryMembershipDto,
  WorkflowFilterDto,
  type RepositoryResourceModel,
} from './dto/resource.dto.js';
import { RepositoriesQueryService } from './repositories-query.service.js';
import { RepositoryConfigurationService } from './repository-configuration.service.js';

/** Defines the update repository dto class contract. */ export class UpdateRepositoryDto extends createZodDto(
  ApiUpdateRepositorySchema,
) {}

class CreateWorkflowFilterDto extends createZodDto(ApiCreateWorkflowFilterSchema) {}

class UpsertRepositoryMembershipDto extends createZodDto(ApiUpsertRepositoryMembershipSchema) {}

class SetRepositoryWebhookSecretDto extends createZodDto(ApiSetRepositoryWebhookSecretSchema) {}

const repositoryFieldSchema = {
  aiTimeLimitMinutes: true,
  agentTasksEnabledAt: true,
  agentTimeLimitMinutes: true,
  codingAgent: true,
  codingProjectKey: true,
  enabled: true,
  id: true,
  issueRetentionDays: true,
  lastSyncAt: true,
  members: true,
  name: true,
  owner: true,
  providerAccountId: true,
  providerRepositoryId: true,
  pullRequestRetentionDays: true,
  updatesEnabled: true,
  labelsEnabledAt: true,
  mergesEnabledAt: true,
  url: true,
  workflowRunCount: true,
  workflowRunRetentionDays: true,
} as const;

/**
 * Decide how a switch changes the activation time of an automation.
 *
 * @param enabledAt - Current start of the automation, or null while it is disabled.
 * @param enabled - Requested state, if the request contains one.
 * @returns The new value, or undefined when the automation already has the requested state.
 */
function resolveActivation(enabledAt: Date | null, enabled?: boolean): Date | null | undefined {
  if (enabled === undefined || enabled === Boolean(enabledAt)) return undefined;
  return enabled ? new Date() : null;
}

/** Members of a repository, which only sessions may read. */
const memberInclude = {
  orderBy: { user: { username: 'asc' } },
  select: {
    userId: true,
    user: {
      select: {
        avatar: { select: { updatedAt: true } },
        oidcAvatar: { select: { updatedAt: true } },
        firstName: true,
        lastName: true,
        username: true,
      },
    },
  },
} satisfies Prisma.Repository$membershipsArgs;

/** Provides permission-scoped repository reads and administrator-only configuration. */
@Authenticated()
@Controller('repositories')
export class RepositoriesController {
  /**
   * Initialize RepositoriesController with its required dependencies.
   *
   * @param prisma - Database client used for persisted application state.
   * @param configuration - Service managing repository membership, filters, and webhook settings.
   * @param repositories - Ability-aware repository query service.
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly configuration: RepositoryConfigurationService,
    private readonly repositories: RepositoriesQueryService,
  ) {}

  /**
   * Delete local repository tracking and its owned data after administrator authorization.
   *
   * @param request - Authenticated request carrying the administrator identity.
   * @param repositoryId - UUID of the tracked repository to permanently remove.
   * @returns Resolves without a response body once deletion commits.
   * @throws ForbiddenException - System administrator access is required.
   * @throws NotFoundException - The repository does not exist.
   * @throws ConflictException - Repository synchronization is running.
   */
  @Delete(':repositoryId')
  @HttpCode(204)
  @ApiNoContentResponse({ description: 'Local repository tracking and owned history deleted; provider unchanged.' })
  @ApiErrorResponses()
  @ApiNotFoundResponse({ description: 'Repository not found.' })
  @ApiConflictResponse({ description: 'Repository synchronization is running. Retry after it finishes.' })
  async deleteRepository(
    @Req() request: { user: AuthenticatedUser },
    @Param('repositoryId', new ParseUUIDPipe()) repositoryId: string,
  ): Promise<void> {
    await this.configuration.deleteRepository(request.user, repositoryId);
  }

  /**
   * Query repositories with server-side filtering, sorting, field selection, and pagination.
   *
   * @param request - HTTP request carrying the authenticated application user.
   * @param query - Validated filters, sorting, pagination, or time-range options.
   * @returns The visible resource page and its query metadata.
   */
  @Get()
  @AcceptsApiToken('repositories:read')
  @ApiResourceQuery()
  @ApiPaginatedResponse({ description: 'Tracked repositories.', model: RepositoryDto })
  @ApiErrorResponses({ badRequestDescription: 'Invalid repository query.' })
  async query(@Req() request: { user: AuthenticatedUser }, @Query() query: RepositoryQueryDto) {
    const ability = await this.repositories.getReadAbility(request.user);
    return ResourceQuery.query({
      ability,
      include: {
        _count: { select: { workflowRuns: true } },
        memberships: request.user.apiToken ? false : memberInclude,
      },
      /** Maps map. */
      map: (repository: RepositoryResourceModel, currentAbility) => RepositoryDto.fromModel(repository, currentAbility),
      query: this.repositories.toQueryOptions(query),
      schema: repositoryFieldSchema,
      service: this.repositories,
    });
  }

  /**
   * Count the visible repositories for every value of one field.
   *
   * @param request - Authenticated request.
   * @param query - Validated grouping field, filters, order, and range.
   * @returns One page of groups with the names of related records.
   */
  @Get('group-by')
  @ApiOperation({ summary: 'Count visible repositories by the values of one field' })
  @SchemaResponse(GroupResultSchema)
  @ApiErrorResponses({ badRequestDescription: 'Invalid grouping query.' })
  async groupBy(
    @Req() request: { user: AuthenticatedUser },
    @Query() query: RepositoryGroupQueryDto,
  ): Promise<GroupResult> {
    return this.repositories.queryGroups(query, await this.repositories.getReadAbility(request.user));
  }

  /**
   * Return safe webhook setup metadata for all tracked repositories.
   *
   * @param request - HTTP request carrying the authenticated application user.
   * @returns Webhook setup metadata without signing secrets.
   * @throws ForbiddenException - System administrator access is required.
   */
  @ZodSerializerDto([RepositoryWebhookConfigurationDto])
  @Get('webhook-configurations')
  @ApiOkResponse({ type: RepositoryWebhookConfigurationDto, isArray: true })
  async webhookConfigurations(
    @Req() request: { user: AuthenticatedUser },
  ): Promise<RepositoryWebhookConfigurationDto[]> {
    return this.configuration.listWebhookConfigurations(request.user);
  }

  /**
   * Get one repository when it is visible to the authenticated user.
   *
   * @param request - HTTP request carrying the authenticated application user.
   * @param id - Local identifier of the target record.
   * @returns The safe detail DTO for the visible resource.
   * @throws NotFoundException - When the resource is missing or not visible to the authenticated user.
   */
  @ZodSerializerDto(RepositoryDetailDto)
  @Get(':id')
  @AcceptsApiToken('repositories:read')
  @ApiOkResponse({ type: RepositoryDetailDto })
  async findById(
    @Req() request: { user: AuthenticatedUser },
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<RepositoryDetailDto> {
    const ability = await this.repositories.getReadAbility(request.user);
    return RepositoryDetailDto.fromDetailModel(
      await this.repositories.findById<RepositoryResourceModel>(
        id,
        {
          include: {
            _count: { select: { workflowRuns: true } },
            memberships: request.user.apiToken ? false : memberInclude,
            providerAccount: { select: { rateLimitResetAt: true } },
            securityAlertSyncStates: { select: { availability: true, kind: true } },
            syncRequest: true,
          },
        },
        ability,
      ),
      ENV.SCHEDULER_SYNC_INTERVAL_SECONDS,
      ability,
    );
  }

  /**
   * List all workflow filters configured for one repository.
   *
   * @param request - HTTP request carrying the authenticated application user.
   * @param repositoryId - Local identifier of the tracked repository.
   * @returns The repository workflow filters in stable order.
   * @throws ForbiddenException - System administrator access is required.
   * @throws NotFoundException - Repository not found.
   */
  @SchemaResponse(z.array(ApiWorkflowFilterSchema))
  @Get(':id/workflow-filters')
  async listWorkflowFilters(
    @Req() request: { user: AuthenticatedUser },
    @Param('id', ParseUUIDPipe) repositoryId: string,
  ): Promise<WorkflowFilterDto[]> {
    return (await this.configuration.listWorkflowFilters(request.user, repositoryId)).map(
      /** Projects each entry using `WorkflowFilterDto.fromModel(filter)`. */ (filter) =>
        WorkflowFilterDto.fromModel(filter),
    );
  }

  /**
   * Add a validated workflow filter for one repository.
   *
   * @param request - HTTP request carrying the authenticated application user.
   * @param repositoryId - Local identifier of the tracked repository.
   * @param body - Validated request body for the operation.
   * @returns The validated workflow filter persisted for the repository.
   * @throws ForbiddenException - System administrator access is required.
   * @throws NotFoundException - Repository not found.
   * @throws BadRequestException - Workflow filter patterns must not be empty. Workflow filter pattern is invalid.
   */
  @SchemaResponse(ApiWorkflowFilterSchema)
  @Post(':id/workflow-filters')
  async createWorkflowFilter(
    @Req() request: { user: AuthenticatedUser },
    @Param('id', ParseUUIDPipe) repositoryId: string,
    @Body() body: CreateWorkflowFilterDto,
  ): Promise<WorkflowFilterDto> {
    return WorkflowFilterDto.fromModel(await this.configuration.createWorkflowFilter(request.user, repositoryId, body));
  }

  /**
   * Remove one workflow filter from the selected repository.
   *
   * @param request - HTTP request carrying the authenticated application user.
   * @param repositoryId - Local identifier of the tracked repository.
   * @param filterId - Identifier of the filter belonging to the selected repository.
   * @returns A promise that resolves when the operation completes.
   * @throws NotFoundException - Workflow filter not found.
   * @throws ForbiddenException - System administrator access is required.
   */
  @Delete(':id/workflow-filters/:filterId')
  @HttpCode(204)
  async deleteWorkflowFilter(
    @Req() request: { user: AuthenticatedUser },
    @Param('id', ParseUUIDPipe) repositoryId: string,
    @Param('filterId', ParseUUIDPipe) filterId: string,
  ): Promise<void> {
    await this.configuration.deleteWorkflowFilter(request.user, repositoryId, filterId);
  }

  /**
   * List every user assigned to one repository.
   *
   * @param request - HTTP request carrying the authenticated application user.
   * @param repositoryId - Local identifier of the tracked repository.
   * @returns Repository memberships with safe user profile metadata.
   * @throws ForbiddenException - System administrator access is required.
   * @throws NotFoundException - Repository not found.
   */
  @SchemaResponse(z.array(ApiRepositoryMembershipSchema))
  @Get(':id/memberships')
  async listMemberships(
    @Req() request: { user: AuthenticatedUser },
    @Param('id', ParseUUIDPipe) repositoryId: string,
  ): Promise<RepositoryMembershipDto[]> {
    return (await this.configuration.listMemberships(request.user, repositoryId)).map(
      /** Projects each entry using `RepositoryMembershipDto.fromModel(membership)`. */ (membership) =>
        RepositoryMembershipDto.fromModel(membership),
    );
  }

  /**
   * Add or update one repository member role.
   *
   * @param request - HTTP request carrying the authenticated application user.
   * @param repositoryId - Local identifier of the tracked repository.
   * @param userId - Local user identifier targeted by the operation.
   * @param body - Validated request body for the operation.
   * @returns The persisted membership with safe user profile metadata.
   * @throws NotFoundException - User not found.
   * @throws ForbiddenException - System administrator access is required.
   */
  @SchemaResponse(ApiRepositoryMembershipSchema)
  @Put(':id/memberships/:userId')
  async upsertMembership(
    @Req() request: { user: AuthenticatedUser },
    @Param('id', ParseUUIDPipe) repositoryId: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() body: UpsertRepositoryMembershipDto,
  ): Promise<RepositoryMembershipDto> {
    return RepositoryMembershipDto.fromModel(
      await this.configuration.upsertMembership(request.user, repositoryId, { ...body, userId }),
    );
  }

  /**
   * Remove one user's access to the selected repository.
   *
   * @param request - HTTP request carrying the authenticated application user.
   * @param repositoryId - Local identifier of the tracked repository.
   * @param userId - Local user identifier targeted by the operation.
   * @returns A promise that resolves when the operation completes.
   * @throws NotFoundException - Repository membership not found.
   * @throws ForbiddenException - System administrator access is required.
   */
  @Delete(':id/memberships/:userId')
  @HttpCode(204)
  async deleteMembership(
    @Req() request: { user: AuthenticatedUser },
    @Param('id', ParseUUIDPipe) repositoryId: string,
    @Param('userId', ParseUUIDPipe) userId: string,
  ): Promise<void> {
    await this.configuration.deleteMembership(request.user, repositoryId, userId);
  }

  /**
   * Store or rotate the selected repository's webhook signing secret.
   *
   * @param request - HTTP request carrying the authenticated application user.
   * @param repositoryId - Local identifier of the tracked repository.
   * @param body - Validated request body for the operation.
   * @returns Safe webhook setup metadata after the secret is persisted.
   * @throws ForbiddenException - System administrator access is required.
   * @throws NotFoundException - Repository not found.
   */
  @ZodSerializerDto(RepositoryWebhookConfigurationDto)
  @Put(':id/webhook-configuration')
  @ApiOkResponse({ type: RepositoryWebhookConfigurationDto })
  async setWebhookSecret(
    @Req() request: { user: AuthenticatedUser },
    @Param('id', ParseUUIDPipe) repositoryId: string,
    @Body() body: SetRepositoryWebhookSecretDto,
  ): Promise<RepositoryWebhookConfigurationDto> {
    return this.configuration.setWebhookSecret(request.user, repositoryId, body.webhookSecret);
  }

  /**
   * Remove the selected repository's webhook signing secret.
   *
   * @param request - HTTP request carrying the authenticated application user.
   * @param repositoryId - Local identifier of the tracked repository.
   * @returns A promise that resolves when the operation completes.
   * @throws ForbiddenException - System administrator access is required.
   * @throws NotFoundException - Repository not found.
   */
  @Delete(':id/webhook-configuration')
  @HttpCode(204)
  @ApiNoContentResponse()
  async clearWebhookSecret(
    @Req() request: { user: AuthenticatedUser },
    @Param('id', ParseUUIDPipe) repositoryId: string,
  ): Promise<void> {
    await this.configuration.clearWebhookSecret(request.user, repositoryId);
  }

  /**
   * Update the selected local resource after authorization and validation.
   *
   * @param request - HTTP request carrying the authenticated application user.
   * @param id - Local identifier of the target record.
   * @param body - Validated request body for the operation.
   * @returns The updated resource projected into its public representation.
   * @throws ForbiddenException - System administrator access is required.
   */
  @SchemaResponse(ApiRepositorySchema)
  @Patch(':id')
  async update(
    @Req() request: { user: AuthenticatedUser },
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateRepositoryDto,
  ): Promise<RepositoryDto> {
    this.assertAdmin(request.user);
    const { agentTasksEnabled, labelsEnabled, mergesEnabled, ...settings } = body;
    const repository = await this.prisma.repository.update({ where: { id }, data: settings });
    // Repeating the current choice keeps the time since which an automation is active.
    const activation = {
      agentTasksEnabledAt: resolveActivation(repository.agentTasksEnabledAt, agentTasksEnabled),
      labelsEnabledAt: resolveActivation(repository.labelsEnabledAt, labelsEnabled),
      mergesEnabledAt: resolveActivation(repository.mergesEnabledAt, mergesEnabled),
    };
    if (Object.values(activation).every(/** Checks one automation. */ (value) => value === undefined))
      return RepositoryDto.fromModel(repository);
    return RepositoryDto.fromModel(
      await this.prisma.repository.update({
        data: activation,
        where: { id },
      }),
    );
  }
  /**
   * Require the system administrator role before applying an administrative operation.
   *
   * @param user - Authenticated user whose identity and permissions apply to the operation.
   * @returns No return value.
   * @throws ForbiddenException - System administrator access is required.
   */
  private assertAdmin(user: AuthenticatedUser): void {
    if (user.role !== 'SYSTEM_ADMIN') throw new ForbiddenException('System administrator access is required.');
  }
}
