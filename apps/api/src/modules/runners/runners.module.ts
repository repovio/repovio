import { Module } from '@nestjs/common';

import { CaslModule } from '../../casl/casl.module.js';
import { UpdateRequestsModule } from '../update-requests/update-requests.module.js';
import { RunnerApiController } from './runner-api.controller.js';
import { RunnerAuthGuard } from './runner-auth.guard.js';
import { RunnerJobsController } from './runner-jobs.controller.js';
import { RunnerJobsService } from './runner-jobs.service.js';
import { RunnersController } from './runners.controller.js';
import { RunnersService } from './runners.service.js';

/** Registers the administration and the interface of external runners. */
@Module({
  controllers: [RunnersController, RunnerApiController, RunnerJobsController],
  imports: [CaslModule, UpdateRequestsModule],
  providers: [RunnersService, RunnerJobsService, RunnerAuthGuard],
  exports: [RunnersService],
})
export class RunnersModule {}
