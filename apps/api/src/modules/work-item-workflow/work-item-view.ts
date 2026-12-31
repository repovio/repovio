import type { WorkItemView } from '@repovio/schemas';

import { type Prisma, WorkItemState } from '../../generated/prisma/client.js';

/** States in which a user has to decide. */
export const decisionStates: WorkItemState[] = [WorkItemState.NEW, WorkItemState.PLANNED, WorkItemState.FAILED];
/** States that need no further step. */
const finishedStates: WorkItemState[] = [WorkItemState.DONE, WorkItemState.REJECTED];

/** Items that wait for a decision of a user. Package updates are decided on their own page. */
const needsDecision = {
  repository: { enabled: true },
  state: { in: decisionStates },
  updateRequestId: null,
} satisfies Prisma.WorkItemWhereInput;

/**
 * Restrict work items of active repositories to one view. Every item belongs to exactly one view.
 *
 * @param view - View of the inbox.
 * @returns The database condition of the view.
 */
export function whereWorkItemView(view: WorkItemView): Prisma.WorkItemWhereInput {
  if (view === 'NEEDS_DECISION') return needsDecision;
  if (view === 'FINISHED') return { repository: { enabled: true }, state: { in: finishedStates } };
  return {
    OR: [{ state: { notIn: [...decisionStates, ...finishedStates] } }, { updateRequestId: { not: null } }],
    repository: { enabled: true },
    state: { notIn: finishedStates },
  };
}
