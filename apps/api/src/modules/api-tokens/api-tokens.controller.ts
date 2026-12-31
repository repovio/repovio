import { Body, Controller, Delete, Get, Header, HttpCode, Param, ParseUUIDPipe, Post, Req } from '@nestjs/common';
import { ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodSerializerDto } from 'nestjs-zod';

import { ApiErrorResponses } from '../../util/resource-contract.js';
import { Authenticated } from '../auth/authenticated.decorator.js';
import type { AuthenticatedUser } from '../auth/types.js';
import { ApiTokenDto, CreateApiTokenDto, CreatedApiTokenDto } from './api-token.dto.js';
import { ApiTokenService } from './api-token.service.js';

/** Manages API tokens for signed-in users. API tokens cannot manage tokens themselves. */
@ApiTags('api-tokens')
@Authenticated()
@Controller('api-tokens')
export class ApiTokensController {
  /**
   * Initialize ApiTokensController with its required dependencies.
   *
   * @param tokens - Service managing API tokens.
   */
  constructor(private readonly tokens: ApiTokenService) {}

  /**
   * List own tokens, or all tokens for system administrators.
   *
   * @param request - HTTP request carrying the authenticated application user.
   * @returns Safe metadata without secrets or hashes.
   */
  @ZodSerializerDto([ApiTokenDto])
  @Get()
  @ApiOperation({ summary: 'List safe API token metadata' })
  @ApiOkResponse({ isArray: true, type: ApiTokenDto })
  @ApiErrorResponses()
  list(@Req() request: { user: AuthenticatedUser }): Promise<ApiTokenDto[]> {
    return this.tokens.list(request.user);
  }

  /**
   * Create a token owned by the caller.
   *
   * @param request - HTTP request carrying the authenticated application user.
   * @param body - Validated grants.
   * @returns The only response that contains the secret.
   * @throws BadRequestException - The expiry is not in the future.
   * @throws ForbiddenException - The grant exceeds the current rights of the caller.
   */
  @ZodSerializerDto(CreatedApiTokenDto)
  @Post()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Create an API token' })
  @ApiCreatedResponse({ type: CreatedApiTokenDto })
  @ApiErrorResponses()
  create(@Req() request: { user: AuthenticatedUser }, @Body() body: CreateApiTokenDto): Promise<CreatedApiTokenDto> {
    return this.tokens.create(request.user, body);
  }

  /**
   * Revoke an own token, or any token as a system administrator.
   *
   * @param request - HTTP request carrying the authenticated application user.
   * @param id - Local identifier of the token.
   * @returns A promise that resolves when the operation completes.
   */
  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Revoke an API token' })
  @ApiNoContentResponse()
  @ApiErrorResponses()
  async revoke(@Req() request: { user: AuthenticatedUser }, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.tokens.revoke(request.user, id);
  }
}
