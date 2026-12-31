import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query, Req } from '@nestjs/common';
import { ApiNoContentResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { ApiErrorResponses } from '../../util/resource-contract.js';
import { Authenticated } from '../auth/authenticated.decorator.js';
import type { AuthenticatedUser } from '../auth/types.js';
import {
  PreviewPromptDto,
  PromptKindDto,
  PromptPreviewDto,
  PromptScopeDto,
  PromptTemplateDto,
  UpdatePromptTemplateDto,
} from './prompt-template.dto.js';
import { PromptTemplatesService } from './prompt-templates.service.js';

/** Provides the texts for agents. Administrators change the global ones, managers those of their repositories. */
@ApiTags('prompt-templates')
@Authenticated()
@Controller('prompt-templates')
export class PromptTemplatesController {
  /**
   * Initialize PromptTemplatesController with its required dependencies.
   *
   * @param prompts - Service managing the texts.
   */
  constructor(private readonly prompts: PromptTemplatesService) {}

  /**
   * Describe the prompts of one scope.
   *
   * @param request - HTTP request carrying the authenticated application user.
   * @param scope - Repository, or nothing for the global prompts.
   * @returns One prompt per kind of agent task.
   */
  @Get()
  @ApiOperation({ summary: 'List the prompts for agents.' })
  @ApiOkResponse({ isArray: true, type: PromptTemplateDto })
  @ApiErrorResponses()
  list(@Req() request: { user: AuthenticatedUser }, @Query() scope: PromptScopeDto): Promise<PromptTemplateDto[]> {
    return this.prompts.list(request.user, scope.repositoryId);
  }

  /**
   * Show a text with the values of an example issue. Nothing is stored.
   *
   * @param body - Kind and text of the prompt.
   * @returns The complete prompt.
   * @throws BadRequestException - A placeholder is unknown or missing.
   */
  @Post('preview')
  @HttpCode(200)
  @ApiOperation({ summary: 'Preview a prompt with an example issue.' })
  @ApiOkResponse({ type: PromptPreviewDto })
  @ApiErrorResponses()
  preview(@Body() body: PreviewPromptDto): PromptPreviewDto {
    return { prompt: this.prompts.preview(body.kind, body.body) };
  }

  /**
   * Store the text of one prompt.
   *
   * @param request - HTTP request carrying the authenticated application user.
   * @param path - Kind of agent task.
   * @param scope - Repository, or nothing for the global prompt.
   * @param body - New text.
   * @returns A promise that resolves when the text is stored.
   */
  @Put(':kind')
  @HttpCode(204)
  @ApiOperation({ summary: 'Change a prompt.' })
  @ApiNoContentResponse()
  @ApiErrorResponses()
  update(
    @Req() request: { user: AuthenticatedUser },
    @Param() path: PromptKindDto,
    @Query() scope: PromptScopeDto,
    @Body() body: UpdatePromptTemplateDto,
  ): Promise<void> {
    return this.prompts.update(request.user, path.kind, body.body, scope.repositoryId);
  }

  /**
   * Remove the changed text of one prompt.
   *
   * @param request - HTTP request carrying the authenticated application user.
   * @param path - Kind of agent task.
   * @param scope - Repository, or nothing for the global prompt.
   * @returns A promise that resolves when the inherited text applies.
   */
  @Delete(':kind')
  @HttpCode(204)
  @ApiOperation({ summary: 'Reset a prompt.' })
  @ApiNoContentResponse()
  @ApiErrorResponses()
  reset(
    @Req() request: { user: AuthenticatedUser },
    @Param() path: PromptKindDto,
    @Query() scope: PromptScopeDto,
  ): Promise<void> {
    return this.prompts.reset(request.user, path.kind, scope.repositoryId);
  }
}
