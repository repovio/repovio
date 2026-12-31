import { Controller, ForbiddenException, Get, Req } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { ApiErrorResponses } from '../../util/resource-contract.js';
import { Authenticated } from '../auth/authenticated.decorator.js';
import type { AuthenticatedUser } from '../auth/types.js';
import { SetupProgressDto } from './guides.dto.js';
import { SetupProgressService } from './setup-progress.service.js';

/** Exposes the progress of the first setup to system administrators. */
@ApiTags('guides')
@Authenticated()
@Controller('setup-progress')
export class SetupProgressController {
  /**
   * Initialize SetupProgressController with its required dependencies.
   *
   * @param progress - Service deriving the progress from existing records.
   */
  constructor(private readonly progress: SetupProgressService) {}

  /**
   * Return the finished steps of the first setup.
   *
   * @param request - HTTP request carrying the authenticated application user.
   * @returns The progress without any secret.
   * @throws ForbiddenException - System administrator access is required.
   */
  @Get()
  @ApiOperation({ summary: 'Get the progress of the first setup' })
  @ApiOkResponse({ type: SetupProgressDto })
  @ApiErrorResponses()
  get(@Req() request: { user: AuthenticatedUser }): Promise<SetupProgressDto> {
    if (request.user.role !== 'SYSTEM_ADMIN') {
      throw new ForbiddenException('System administrator access is required.');
    }
    return this.progress.get();
  }
}
