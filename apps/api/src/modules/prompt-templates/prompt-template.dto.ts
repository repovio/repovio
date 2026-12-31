import {
  ApiPreviewPromptSchema,
  ApiPromptKindSchema,
  ApiPromptPreviewSchema,
  ApiPromptScopeSchema,
  ApiPromptTemplateSchema,
  ApiUpdatePromptTemplateSchema,
} from '@repovio/schemas';

import { createZodDto } from '../../util/schema-dto.js';

/** Repository whose prompts are requested. */
export class PromptScopeDto extends createZodDto(ApiPromptScopeSchema) {}

/** Kind of agent task in the path of a request. */
export class PromptKindDto extends createZodDto(ApiPromptKindSchema) {}

/** Changed text of a prompt. */
export class UpdatePromptTemplateDto extends createZodDto(ApiUpdatePromptTemplateSchema) {}

/** Text that is shown with the values of an example issue. */
export class PreviewPromptDto extends createZodDto(ApiPreviewPromptSchema) {}

/** Complete prompt for an example issue. */
export class PromptPreviewDto extends createZodDto(ApiPromptPreviewSchema) {}

/** Prompt of one kind of agent task in one scope. */
export class PromptTemplateDto extends createZodDto(ApiPromptTemplateSchema) {}
