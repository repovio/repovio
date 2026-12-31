import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ZodSerializerDto } from 'nestjs-zod';

import { CaslAction } from '../../casl/casl-action.js';
import { CaslSubject } from '../../casl/casl-subject.js';
import { CheckPolicies } from '../../casl/check-policies.decorator.js';
import { ApiErrorResponses } from '../../util/resource-contract.js';
import { Authenticated } from '../auth/authenticated.decorator.js';
import { CreateRunnerDto, RunnerDto, UpdateRunnerDto } from './runner.dto.js';
import { RunnersService } from './runners.service.js';

/** Manages external runners for system administrators. */
@ApiTags('runners')
@Authenticated()
@CheckPolicies(
  /** Limits administration to system administrators. */ (ability) =>
    ability.can(CaslAction.Manage, CaslSubject.Runner),
)
@Controller('runners')
export class RunnersController {
  /**
   * Initialize RunnersController with its required dependencies.
   *
   * @param runners - Service managing runners and their assignments.
   */
  constructor(private readonly runners: RunnersService) {}

  /**
   * List all runners, including revoked ones.
   *
   * @returns Runners with assigned repositories and last contact.
   */
  @ZodSerializerDto([RunnerDto])
  @Get()
  @ApiOperation({ summary: 'List runners' })
  @ApiOkResponse({ isArray: true, type: RunnerDto })
  @ApiErrorResponses()
  list(): Promise<RunnerDto[]> {
    return this.runners.list();
  }

  /**
   * Register a runner and assign its repositories.
   *
   * @param body - Validated name and repositories.
   * @returns The runner without any credential.
   * @throws BadRequestException - One or more repositories do not exist.
   * @throws ConflictException - A repository is already assigned to another runner.
   */
  @ZodSerializerDto(RunnerDto)
  @Post()
  @ApiOperation({ summary: 'Register a runner' })
  @ApiCreatedResponse({ type: RunnerDto })
  @ApiConflictResponse({ description: 'A repository is already assigned to another runner.' })
  @ApiErrorResponses()
  create(@Body() body: CreateRunnerDto): Promise<RunnerDto> {
    return this.runners.create(body);
  }

  /**
   * Rename an active runner or replace its assigned repositories.
   *
   * @param id - Local identifier of the runner.
   * @param body - Validated changes.
   * @returns The updated runner.
   * @throws NotFoundException - The runner does not exist or is revoked.
   * @throws BadRequestException - One or more repositories do not exist.
   * @throws ConflictException - A repository is already assigned to another runner.
   */
  @ZodSerializerDto(RunnerDto)
  @Patch(':id')
  @ApiOperation({ summary: 'Change a runner' })
  @ApiOkResponse({ type: RunnerDto })
  @ApiNotFoundResponse({ description: 'The runner does not exist or is revoked.' })
  @ApiConflictResponse({ description: 'A repository is already assigned to another runner.' })
  @ApiErrorResponses()
  update(@Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateRunnerDto): Promise<RunnerDto> {
    return this.runners.update(id, body);
  }

  /**
   * Revoke a runner with its tokens and release its repositories.
   *
   * @param id - Local identifier of the runner.
   * @returns A promise that resolves when the operation completes.
   */
  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Revoke a runner' })
  @ApiNoContentResponse()
  @ApiErrorResponses()
  async revoke(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.runners.revoke(id);
  }
}
