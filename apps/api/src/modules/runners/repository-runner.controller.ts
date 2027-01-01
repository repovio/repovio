import { Body, Controller, HttpCode, Param, ParseUUIDPipe, Put } from '@nestjs/common';
import { ApiNoContentResponse, ApiNotFoundResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CaslAction } from '../../casl/casl-action.js';
import { CaslSubject } from '../../casl/casl-subject.js';
import { CheckPolicies } from '../../casl/check-policies.decorator.js';
import { ApiErrorResponses } from '../../util/resource-contract.js';
import { Authenticated } from '../auth/authenticated.decorator.js';
import { AssignRunnerDto } from './runner.dto.js';
import { RunnersService } from './runners.service.js';

/** Manages the runner of a single repository for system administrators. */
@ApiTags('runners')
@Authenticated()
@CheckPolicies(
  /** Limits assignments to system administrators. */ (ability) => ability.can(CaslAction.Manage, CaslSubject.Runner),
)
@Controller('repositories')
export class RepositoryRunnerController {
  /**
   * Initialize RepositoryRunnerController with its required dependencies.
   *
   * @param runners - Service managing runners and their assignments.
   */
  constructor(private readonly runners: RunnersService) {}

  /**
   * Assign an active runner in place of the current one, or clear the assignment with null.
   *
   * @param id - Local identifier of the repository.
   * @param body - Validated runner or null.
   * @returns A promise that resolves when the operation completes.
   * @throws NotFoundException - The repository does not exist, or the runner does not exist or is revoked.
   */
  @Put(':id/runner')
  @HttpCode(204)
  @ApiOperation({ summary: 'Assign the runner of a repository' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse({ description: 'The repository does not exist, or the runner does not exist or is revoked.' })
  @ApiErrorResponses()
  async assign(@Param('id', ParseUUIDPipe) id: string, @Body() body: AssignRunnerDto): Promise<void> {
    await this.runners.assign(id, body.runnerId);
  }
}
