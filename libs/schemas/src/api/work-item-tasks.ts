import { z } from 'zod';

import { workItemStates } from './work-item-states.js';

/** Kinds of tasks that a runner can perform for issues and pull requests. */
export const workItemTaskKinds = ['LABEL'] as const;

/** Predefined failures. Free-form logs are rejected, so that credentials cannot reach Repovio. */
export const workItemTaskErrorCodes = [
  'HEAD_CHANGED',
  'TARGET_CHANGED',
  'CONFLICT',
  'CHECKS_NOT_PASSED',
  'NO_CHANGE',
  'NOT_ALLOWED',
  'SESSION_FAILED',
  'TIME_LIMIT',
  'INTERNAL',
] as const;

/** Label name of one status. An empty name disables the label. */
const statusLabelSchema = z
  .string()
  .trim()
  .regex(/^[^,\p{Cc}]{0,50}$/u, 'A label name must have at most 50 characters and no comma.');

/** One label name for each status of an issue or pull request. Providers ignore the case of label names. */
export const ApiStatusLabelsSchema = z
  .strictObject({
    NEW: statusLabelSchema,
    APPROVED: statusLabelSchema,
    PLANNED: statusLabelSchema,
    IN_PROGRESS: statusLabelSchema,
    IN_REVIEW: statusLabelSchema,
    DONE: statusLabelSchema,
    REJECTED: statusLabelSchema,
    FAILED: statusLabelSchema,
  })
  .superRefine(
    /** Refuses a name that two statuses share, because the label could then not show the status. */ (
      labels,
      context,
    ) => {
      for (const state of workItemStates) {
        const name = labels[state].toLowerCase();
        const shared = workItemStates.some(
          /** Finds another status with the same name. */ (other) =>
            other !== state && labels[other].toLowerCase() === name,
        );
        if (name && shared)
          context.addIssue({ code: 'custom', message: 'Every status must have its own label name.', path: [state] });
      }
    },
  );

/** Selection of the tasks that a runner can perform. */
export const ApiClaimWorkItemTaskSchema = z.strictObject({
  kinds: z
    .array(z.enum(workItemTaskKinds))
    .min(1)
    .refine(
      /** Checks that no kind is listed twice. */ (kinds) => new Set(kinds).size === kinds.length,
      'Every kind can be listed only once.',
    )
    .meta({ description: 'Each kind needs its permission.' }),
});

/** Leased task. It contains only data, never commands, URLs, or credentials. */
export const ApiWorkItemTaskSchema = z.strictObject({
  id: z.uuid(),
  leaseId: z.uuid(),
  leaseExpiresAt: z.iso.datetime({ offset: true }),
  kind: z.enum(workItemTaskKinds),
  repositoryId: z.uuid(),
  itemKind: z.enum(['ISSUE', 'PULL_REQUEST']),
  number: z.number().int().positive().meta({ description: 'Number of the issue or pull request.' }),
  addLabel: z.string().nullable().meta({ description: 'Label that shows the current status.' }),
  removeLabel: z.string().nullable().meta({ description: 'Label of the previous status.' }),
});

/** Outcome of a task. */
export const ApiWorkItemTaskResultSchema = z.strictObject({
  leaseId: z.uuid(),
  outcome: z.enum(['SUCCEEDED', 'FAILED']),
  errorCode: z.enum(workItemTaskErrorCodes).nullable().optional().meta({ description: 'Required exactly for FAILED.' }),
});

/** One label name for each status. */
export type StatusLabels = z.infer<typeof ApiStatusLabelsSchema>;
