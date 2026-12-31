import { Module } from '@nestjs/common';

import { CaslModule } from '../../casl/casl.module.js';
import { ApiTokensController } from './api-tokens.controller.js';

/** Registers API token management. The service belongs to CaslModule, because every protected route needs it. */
@Module({
  controllers: [ApiTokensController],
  imports: [CaslModule],
})
export class ApiTokensModule {}
