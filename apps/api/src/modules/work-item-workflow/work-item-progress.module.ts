import { Module } from '@nestjs/common';

import { PromptTemplatesModule } from '../prompt-templates/prompt-templates.module.js';
import { AgentTaskService } from './agent-task.service.js';
import { LabelMirrorService } from './label-mirror.service.js';
import { WorkItemProgressService } from './work-item-progress.service.js';
import { WorkItemTransitionService } from './work-item-transition.service.js';

/** Registers the status changes that the provider synchronization and user decisions share. */
@Module({
  imports: [PromptTemplatesModule],
  providers: [AgentTaskService, LabelMirrorService, WorkItemProgressService, WorkItemTransitionService],
  exports: [AgentTaskService, WorkItemProgressService, WorkItemTransitionService],
})
export class WorkItemProgressModule {}
