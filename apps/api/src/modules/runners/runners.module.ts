import { Module } from '@nestjs/common';

import { CaslModule } from '../../casl/casl.module.js';
import { RunnerApiController } from './runner-api.controller.js';
import { RunnersController } from './runners.controller.js';
import { RunnersService } from './runners.service.js';

/** Registers the administration and the interface of external runners. */
@Module({
  controllers: [RunnersController, RunnerApiController],
  imports: [CaslModule],
  providers: [RunnersService],
})
export class RunnersModule {}
