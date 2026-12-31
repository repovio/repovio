import { Module } from '@nestjs/common';

import { CaslModule } from '../../casl/casl.module.js';
import { PromptTemplatesController } from './prompt-templates.controller.js';
import { PromptTemplatesService } from './prompt-templates.service.js';

/** Registers the management of the texts for agents. */
@Module({
  imports: [CaslModule],
  controllers: [PromptTemplatesController],
  exports: [PromptTemplatesService],
  providers: [PromptTemplatesService],
})
export class PromptTemplatesModule {}
