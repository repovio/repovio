import { Body, Controller, HttpCode, Param, ParseUUIDPipe, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiNoContentResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { FastifyReply } from 'fastify';

import { ApiErrorResponses } from '../../util/resource-contract.js';
import { AcceptsApiToken } from '../api-tokens/accepts-api-token.decorator.js';
import { RunnerAuthGuard, type RunnerRequest } from './runner-auth.guard.js';
import { RunnerJobClaimDto, RunnerJobDto, RunnerJobHeartbeatDto, RunnerJobResultDto } from './runner-job.dto.js';
import { RunnerJobsService } from './runner-jobs.service.js';

/** Lets external runners fetch approved update steps and report their results. */
@ApiTags('runner')
@ApiBearerAuth()
@UseGuards(RunnerAuthGuard)
@Controller('runner/jobs')
export class RunnerJobsController {
  /**
   * Initialize RunnerJobsController with its required dependencies.
   *
   * @param jobs - Service leasing jobs and applying their results.
   */
  constructor(private readonly jobs: RunnerJobsService) {}

  /**
   * Lease the oldest available job for 10 minutes.
   *
   * @param request - Request carrying the authenticated runner.
   * @param body - Kinds of jobs that the caller can perform.
   * @param response - HTTP response whose status becomes 204 without a job.
   * @returns The leased job, or no content.
   */
  @Post('claim')
  @AcceptsApiToken('runner:packages')
  @HttpCode(200)
  @ApiOperation({ summary: 'Lease the oldest available job' })
  @ApiOkResponse({ type: RunnerJobDto })
  @ApiErrorResponses()
  @ApiNoContentResponse({ description: 'No job is available.' })
  async claim(
    @Req() request: RunnerRequest,
    @Body() body: RunnerJobClaimDto,
    @Res({ passthrough: true }) response: Pick<FastifyReply, 'status'>,
  ): Promise<RunnerJobDto | undefined> {
    const job = await this.jobs.claim(request.runner, body.kinds);
    if (!job) response.status(204);
    return job ?? undefined;
  }

  /**
   * Extend the lease of a running job.
   *
   * @param request - Request carrying the authenticated runner.
   * @param id - Local identifier of the job.
   * @param body - Current lease.
   * @returns A promise that resolves when the lease is extended.
   * @throws ConflictException - The lease is wrong or expired.
   */
  @Post(':id/heartbeat')
  @AcceptsApiToken('runner:packages')
  @HttpCode(204)
  @ApiOperation({ summary: 'Extend the lease of a job' })
  @ApiErrorResponses()
  @ApiNoContentResponse()
  async heartbeat(
    @Req() request: RunnerRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: RunnerJobHeartbeatDto,
  ): Promise<void> {
    await this.jobs.heartbeat(request.runner, id, body.leaseId);
  }

  /**
   * Finish a job. Repeating the same result has no effect.
   *
   * @param request - Request carrying the authenticated runner.
   * @param id - Local identifier of the job.
   * @param body - Outcome without free-form logs.
   * @returns A promise that resolves when the result is stored.
   * @throws NotFoundException - The job does not exist or belongs to another runner.
   * @throws ConflictException - The lease is wrong or expired, or the job was cancelled.
   * @throws BadRequestException - The result does not fit the job.
   */
  @Post(':id/result')
  @AcceptsApiToken('runner:packages')
  @HttpCode(204)
  @ApiOperation({ summary: 'Report the result of a job' })
  @ApiErrorResponses()
  @ApiNoContentResponse()
  async finish(
    @Req() request: RunnerRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: RunnerJobResultDto,
  ): Promise<void> {
    await this.jobs.finish(request.runner, id, body);
  }
}
