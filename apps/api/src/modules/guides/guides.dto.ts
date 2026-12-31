import {
  ApiGuidesSchema,
  ApiGuideStateSchema,
  ApiSaveGuideStateSchema,
  ApiSetupProgressSchema,
  ApiUpdateGuidesSchema,
} from '@repovio/schemas';

import { createZodDto } from '../../util/schema-dto.js';

/** Result of a guide that the current user finished or skipped. */
export class GuideStateDto extends createZodDto(ApiGuideStateSchema) {}

/** Guides of the current user. */
export class GuidesDto extends createZodDto(ApiGuidesSchema) {}

/** Result of playing a guide. */
export class SaveGuideStateDto extends createZodDto(ApiSaveGuideStateSchema) {}

/** Preference of the current user for the automatic start. */
export class UpdateGuidesDto extends createZodDto(ApiUpdateGuidesSchema) {}

/** Finished steps of the first setup. */
export class SetupProgressDto extends createZodDto(ApiSetupProgressSchema) {}
