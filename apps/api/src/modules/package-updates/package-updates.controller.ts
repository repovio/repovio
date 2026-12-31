import { Controller, Get, Query, Req } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ResourceQuery } from '@querry-kit/nest/core';
import { tableGroups } from '@repovio/schemas';
import { ZodSerializerDto } from 'nestjs-zod';
import type { z } from 'zod';

import {
  ApiErrorResponses,
  ApiPaginatedResponse,
  ApiResourceQuery,
  resourceFields,
  SchemaResponse,
} from '../../util/resource-contract.js';
import { createZodDto } from '../../util/schema-dto.js';
import { AcceptsApiToken } from '../api-tokens/accepts-api-token.decorator.js';
import { Authenticated } from '../auth/authenticated.decorator.js';
import type { AuthenticatedUser } from '../auth/types.js';
import {
  PackageUpdateDto,
  packageUpdateInclude,
  PackageUpdateOverviewDto,
  PackageUpdateQueryDto,
  type PackageUpdateResourceModel,
} from './package-update.dto.js';
import { PackageUpdatesQueryService } from './package-updates-query.service.js';

/** Validated grouping request for package updates. */
class PackageUpdateGroupQueryDto extends createZodDto(tableGroups.PackageUpdate.query) {}

/** Provides the permission-aware overview of available package updates. */
@ApiTags('package-updates')
@Authenticated()
@Controller('package-updates')
export class PackageUpdatesController {
  /**
   * Initialize PackageUpdatesController with its required dependencies.
   *
   * @param updates - Permission-aware package-update query service.
   */
  constructor(private readonly updates: PackageUpdatesQueryService) {}

  /**
   * Query available updates; visible security updates come first by default.
   *
   * @param request - Authenticated request.
   * @param query - Validated pagination, filtering, and sorting options.
   * @returns Permission-scoped page of package updates.
   * @throws BadRequestException - The query filters or sorts by an unsupported field.
   */
  @Get()
  @AcceptsApiToken('packages:read')
  @ApiOperation({ summary: 'Query available package updates' })
  @ApiResourceQuery()
  @ApiPaginatedResponse({ description: 'Visible package updates.', model: PackageUpdateDto })
  @ApiErrorResponses({ badRequestDescription: 'Invalid package-update query.' })
  async query(@Req() request: { user: AuthenticatedUser }, @Query() query: PackageUpdateQueryDto) {
    const ability = await this.updates.getReadAbility(request.user);
    return ResourceQuery.query({
      ability,
      include: packageUpdateInclude,
      /** Maps one update for the caller. */
      map: (update: PackageUpdateResourceModel) => PackageUpdateDto.fromModel(update, ability),
      query: this.updates.toQueryOptions(query, ability),
      schema: resourceFields(PackageUpdateDto),
      service: this.updates,
    });
  }

  /**
   * Count the visible package updates by their type.
   *
   * @param request - Authenticated request.
   * @param query - Validated group dimension, filters, order, and range.
   * @returns Update types with their number of package updates.
   * @throws BadRequestException - A filter is not supported.
   */
  @Get('group-by')
  @ApiOperation({ summary: 'Count visible package updates by type' })
  @SchemaResponse(tableGroups.PackageUpdate.result)
  @ApiErrorResponses({ badRequestDescription: 'Invalid grouping query.' })
  async groupBy(
    @Req() request: { user: AuthenticatedUser },
    @Query() query: PackageUpdateGroupQueryDto,
  ): Promise<z.infer<typeof tableGroups.PackageUpdate.result>> {
    const ability = await this.updates.getReadAbility(request.user);
    return this.updates.groupBy({ ...query, where: this.updates.toWhere(query.where, ability) }, ability);
  }

  /**
   * Summarize available updates and the age of their inventories.
   *
   * @param request - Authenticated request.
   * @returns Permission-scoped counters, package managers, and inventory ages.
   */
  @ZodSerializerDto(PackageUpdateOverviewDto)
  @Get('overview')
  @AcceptsApiToken('packages:read')
  @ApiOperation({ summary: 'Summarize available package updates' })
  @ApiOkResponse({ type: PackageUpdateOverviewDto })
  @ApiErrorResponses()
  async overview(@Req() request: { user: AuthenticatedUser }): Promise<PackageUpdateOverviewDto> {
    return this.updates.overview(await this.updates.getReadAbility(request.user));
  }
}
