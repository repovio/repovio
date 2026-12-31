import { Module } from '@nestjs/common';

import { CaslModule } from '../../casl/casl.module.js';
import { RunnersController } from './runners.controller.js';
import { RunnersService } from './runners.service.js';

/** Registers the administration of external runners. */
@Module({
  controllers: [RunnersController],
  imports: [CaslModule],
  providers: [RunnersService],
})
export class RunnersModule {}
