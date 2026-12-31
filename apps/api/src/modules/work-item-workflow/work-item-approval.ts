import type { WorkItemApprovalBlocker } from '@repovio/schemas';

import { type Prisma, type PullRequest, type Repository, WorkItemDecisionKind } from '../../generated/prisma/client.js';
import { findChecks } from '../workflow-runs/commit-checks.js';

/**
 * Check whether a decision lets the automation start.
 *
 * @param kind - Decision of a user.
 * @returns Whether the decision needs content that the automation can handle.
 */
export function startsWork(kind: WorkItemDecisionKind): boolean {
  return (
    kind === WorkItemDecisionKind.APPROVE ||
    kind === WorkItemDecisionKind.REQUEST_CHANGES ||
    kind === WorkItemDecisionKind.RETRY
  );
}

/**
 * Find the reason why an item cannot be approved. Without automation, an approval has no such condition.
 *
 * @param client - Database client or running transaction.
 * @param item - Work item with its pull request and the settings of its repository.
 * @param item.pullRequest - Synchronized pull request, or null for an issue.
 * @param item.repository - Repository of the item.
 * @param item.repository.agentTasksEnabledAt - Start of the tasks for agents, or null while they are disabled.
 * @param item.repository.codingProjectKey - Project of the agent, if one is configured.
 * @param item.repository.mergesEnabledAt - Start of the merges, or null while they are disabled.
 * @returns The first reason, or null when an approval is possible.
 */
export async function findApprovalBlocker(
  client: Prisma.TransactionClient,
  item: {
    pullRequest: Pick<PullRequest, 'draft' | 'headSha' | 'id'> | null;
    repository: Pick<Repository, 'agentTasksEnabledAt' | 'codingProjectKey' | 'mergesEnabledAt'>;
  },
): Promise<WorkItemApprovalBlocker | null> {
  if (!item.pullRequest)
    return item.repository.agentTasksEnabledAt && !item.repository.codingProjectKey ? 'NO_PROJECT' : null;
  if (!item.repository.mergesEnabledAt) return null;
  if (item.pullRequest.draft) return 'DRAFT';
  return (await findChecks(client, item.pullRequest)).type === 'MISSING' ? 'NO_CHECKS' : null;
}
