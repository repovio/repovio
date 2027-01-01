import { createHash } from 'node:crypto';

import type { Issue, PullRequest, WorkItemPlan, WorkItemState } from '../../generated/prisma/client.js';

/** Issue fields covered by an approval. */
export type IssueContent = Pick<Issue, 'body' | 'title'>;
/** Pull request fields covered by an approval. */
export type PullRequestContent = Pick<PullRequest, 'headSha' | 'providerUpdatedAt' | 'targetBranch'>;

/**
 * Hash values without ambiguity between their boundaries.
 *
 * @param values - Values covered by the hash.
 * @returns Hexadecimal SHA-256 hash.
 */
function hash(values: unknown[]): string {
  return createHash('sha256').update(JSON.stringify(values)).digest('hex');
}

/**
 * Identify the title and description of an issue.
 *
 * @param issue - Synchronized issue.
 * @returns Fingerprint that changes with the approved content.
 */
export function fingerprintIssue(issue: IssueContent): string {
  return hash([issue.title, issue.body ?? '']);
}

/**
 * Identify the head commit and target branch of a pull request.
 *
 * Without a reported head commit, any later update counts as a change, so that an approval never covers unseen code.
 *
 * @param pullRequest - Synchronized pull request.
 * @returns Fingerprint that changes with the approved content.
 */
export function fingerprintPullRequest(pullRequest: PullRequestContent): string {
  return hash([pullRequest.headSha ?? pullRequest.providerUpdatedAt.toISOString(), pullRequest.targetBranch]);
}

/**
 * Identify everything that a user decides about: the content of the item, and its plan while it waits for approval.
 *
 * @param item - Work item with its issue or pull request, status, and plans.
 * @returns Fingerprint of the displayed content.
 */
export function fingerprintDisplayed(
  item: Parameters<typeof fingerprintWorkItem>[0] & {
    plans: Pick<WorkItemPlan, 'commitSha' | 'revision'>[];
    state: WorkItemState;
  },
): string {
  const content = fingerprintWorkItem(item);
  if (item.state !== 'PLANNED') return content;
  const plan = item.plans.reduce<Pick<WorkItemPlan, 'commitSha' | 'revision'> | undefined>(
    /** Combines two entries. */ (latest, candidate) =>
      latest && latest.revision > candidate.revision ? latest : candidate,
    undefined,
  );
  return hash([content, plan?.commitSha ?? null, plan?.revision ?? null]);
}

/**
 * Identify the current content of a work item.
 *
 * @param item - Work item with its issue or pull request.
 * @returns Fingerprint of the synchronized content.
 * @throws Error - The item has neither an issue nor a pull request.
 */
export function fingerprintWorkItem(item: {
  issue: IssueContent | null;
  pullRequest: PullRequestContent | null;
}): string {
  if (item.issue) return fingerprintIssue(item.issue);
  if (item.pullRequest) return fingerprintPullRequest(item.pullRequest);
  throw new Error('The work item has no content.');
}
