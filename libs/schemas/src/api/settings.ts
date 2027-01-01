import { z } from 'zod';

import { ApiStatusLabelsSchema } from './work-item-tasks.js';

/** Shared ApplicationSettings boundary schema. */
export const ApiApplicationSettingsSchema = z.strictObject({
  dateTimeFormat: z.union([z.literal('LOCALE_SHORT'), z.literal('LOCALE_MEDIUM'), z.literal('ISO')]),
  issueRetentionDays: z.number(),
  pullRequestRetentionDays: z.number(),
  workflowRunRetentionDays: z.number(),
  statusLabels: ApiStatusLabelsSchema.meta({
    description: 'Label names that mirror the status of issues and pull requests.',
  }),
});

/** Shared UpdateApplicationSettings boundary schema. */
export const ApiUpdateApplicationSettingsSchema = z.strictObject({
  dateTimeFormat: z.union([z.literal('LOCALE_SHORT'), z.literal('LOCALE_MEDIUM'), z.literal('ISO')]),
  issueRetentionDays: z.number().int().min(1).max(3650),
  pullRequestRetentionDays: z.number().int().min(1).max(3650),
  workflowRunRetentionDays: z.number().int().min(1).max(3650),
  statusLabels: ApiStatusLabelsSchema.optional().meta({
    description: 'An empty name disables a label. Without this field, the stored names stay unchanged.',
  }),
});
