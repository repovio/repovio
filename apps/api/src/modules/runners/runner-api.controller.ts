import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodSerializerDto } from 'nestjs-zod';

import { ApiErrorResponses } from '../../util/resource-contract.js';
import { AcceptsApiToken } from '../api-tokens/accepts-api-token.decorator.js';
import { RunnerAuthGuard, type RunnerRequest } from './runner-auth.guard.js';
import { RunnerRepositoryDto } from './runner.dto.js';
import { RunnersService } from './runners.service.js';

/** Serves external runners, which always start the connection. */
@ApiTags('runner')
@ApiBearerAuth()
@UseGuards(RunnerAuthGuard)
@Controller('runner')
export class RunnerApiController {
  /**
   * Initialize RunnerApiController with its required dependencies.
   *
   * @param runners - Service managing runners and their assignments.
   */
  constructor(private readonly runners: RunnersService) {}

  /**
   * List the repositories that the runner may work on.
   *
   * @param request - Request carrying the authenticated runner.
   * @returns Repository identities without credentials.
   */
  @ZodSerializerDto([RunnerRepositoryDto])
  @Get('repositories')
  @AcceptsApiToken('runner:packages', 'runner:labels', 'runner:merge', 'runner:agent')
  @ApiOperation({ summary: 'List repositories of the runner' })
  @ApiOkResponse({ isArray: true, type: RunnerRepositoryDto })
  @ApiErrorResponses()
  repositories(@Req() request: RunnerRequest): Promise<RunnerRepositoryDto[]> {
    return this.runners.listRepositories(request.runner);
  }
}
