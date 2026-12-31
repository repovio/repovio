import type { StatusLabels } from '@repovio/schemas';

import type { Prisma } from '../../generated/prisma/client.js';

/** Label names for installations without own settings. New items keep their labels unchanged. */
const defaultStatusLabels: StatusLabels = {
  APPROVED: 'repovio-approved',
  DONE: 'repovio-done',
  FAILED: 'repovio-failed',
  IN_PROGRESS: 'repovio-in-progress',
  IN_REVIEW: 'repovio-in-review',
  NEW: '',
  PLANNED: 'repovio-planned',
  REJECTED: 'repovio-rejected',
};

/**
 * Complete the stored label names with their defaults.
 *
 * @param stored - Validated names from the application settings, if there are any.
 * @returns One name for each status. An empty name disables the label.
 */
export function resolveStatusLabels(stored: Prisma.JsonValue | undefined): StatusLabels {
  return { ...defaultStatusLabels, ...(stored as Partial<StatusLabels> | undefined) };
}
